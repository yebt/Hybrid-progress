package com.yebt.hybridprogress;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import java.util.ArrayList;
import java.util.List;

/** Mantiene los avisos y el GPS funcionando con la pantalla apagada o la app en segundo plano. */
public class WorkoutService extends Service implements LocationListener, SensorEventListener {

    private static final String CHANNEL = "workout";
    private static final int NOTIFICATION = 1;
    private static final long MAX_WAKE_MS = 6 * 60 * 60 * 1000L;

    private static final List<double[]> points = new ArrayList<>();
    private static final List<Long> steps = new ArrayList<>();
    private static volatile WorkoutService instance;
    private static volatile List<Cue> cues = new ArrayList<>();

    private final Object cueToken = new Object();
    private final Object stopToken = new Object();
    private HandlerThread thread;
    private Handler handler;
    private CuePlayer player;
    private PowerManager.WakeLock wakeLock;
    private String title = "";
    private long autoStopMs;
    private boolean tracking;
    private boolean counting;
    private float lastCount = -1;
    private long lastCountAt;

    static boolean isRunning() {
        return instance != null;
    }

    static void setCues(List<Cue> next) {
        cues = next;
        WorkoutService s = instance;
        if (s != null) s.handler.post(s::reschedule);
    }

    static void requestStop(long delayMs) {
        cues = new ArrayList<>();
        WorkoutService s = instance;
        if (s != null) s.stopIn(delayMs);
    }

    static void clearPoints() {
        synchronized (points) {
            points.clear();
        }
        synchronized (steps) {
            steps.clear();
        }
    }

    static List<Long> stepsSince(long t) {
        List<Long> out = new ArrayList<>();
        synchronized (steps) {
            for (long s : steps) if (s > t) out.add(s);
        }
        return out;
    }

    static List<double[]> pointsSince(double t) {
        List<double[]> out = new ArrayList<>();
        synchronized (points) {
            for (double[] p : points) if (p[0] > t) out.add(p);
        }
        return out;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        thread = new HandlerThread("workout-cues");
        thread.start();
        handler = new Handler(thread.getLooper());
        player = new CuePlayer(this, handler);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Entrenamiento en curso", NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        wakeLock = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hybridprogress:workout");
        wakeLock.setReferenceCounted(false);
        instance = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        handler.removeCallbacksAndMessages(stopToken);
        title = intent.getStringExtra("title");
        autoStopMs = intent.getLongExtra("autoStopMs", 0);
        boolean gps = intent.getBooleanExtra("gps", false);

        Notification n = notification(title, 0);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            if (gps) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
            startForeground(NOTIFICATION, n, type);
        } else {
            startForeground(NOTIFICATION, n);
        }
        wakeLock.acquire(MAX_WAKE_MS);
        track(gps);
        count(intent.getBooleanExtra("steps", false));
        handler.post(this::reschedule);
        return START_NOT_STICKY;
    }

    private void track(boolean on) {
        LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        if (on == tracking) return;
        if (!on) {
            lm.removeUpdates(this);
            tracking = false;
            return;
        }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        if (!lm.getAllProviders().contains(LocationManager.GPS_PROVIDER)) return;
        lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, thread.getLooper());
        tracking = true;
    }

    private void count(boolean on) {
        SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (on == counting) return;
        if (!on) {
            sm.unregisterListener(this);
            counting = false;
            return;
        }
        // El detector avisa cada paso; el contador, más común, entrega acumulados.
        Sensor sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
        if (sensor == null) sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null) return;
        lastCount = -1;
        counting = sm.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL, 0, handler);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        long now = System.currentTimeMillis();
        long age = (SystemClock.elapsedRealtimeNanos() - e.timestamp) / 1_000_000;
        // Algunos fabricantes usan otro reloj en el evento; en ese caso vale la hora de llegada.
        long at = age >= 0 && age < 60_000 ? now - age : now;
        if (e.sensor.getType() == Sensor.TYPE_STEP_DETECTOR) {
            addStep(at);
            return;
        }
        int fresh = lastCount < 0 ? 0 : (int) (e.values[0] - lastCount);
        for (int i = 1; i <= fresh; i++) addStep(lastCountAt + ((at - lastCountAt) * i) / fresh);
        lastCount = e.values[0];
        lastCountAt = at;
    }

    /** Siempre crecientes: la app pide solo los posteriores al último que ya tiene. */
    private static void addStep(long at) {
        synchronized (steps) {
            long last = steps.isEmpty() ? 0 : steps.get(steps.size() - 1);
            steps.add(Math.max(at, last + 1));
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    private void reschedule() {
        handler.removeCallbacksAndMessages(cueToken);
        List<Cue> list = cues;
        if (list.isEmpty()) getSystemService(NotificationManager.class).notify(NOTIFICATION, notification(title, 0));
        // Handler usa uptimeMillis; con el wake lock activo avanza igual que elapsedRealtime.
        long offset = SystemClock.uptimeMillis() - SystemClock.elapsedRealtime();
        for (int i = 0; i < list.size(); i++) {
            Cue cue = list.get(i);
            boolean last = i == list.size() - 1;
            handler.postAtTime(() -> fire(cue, last), cueToken, cue.at + offset);
        }
    }

    private void fire(Cue cue, boolean last) {
        player.play(cue);
        if (cue.title != null) getSystemService(NotificationManager.class).notify(NOTIFICATION, notification(cue.title, cue.lengthMs));
        if (last) stopIn(autoStopMs);
    }

    private void stopIn(long delayMs) {
        handler.removeCallbacksAndMessages(stopToken);
        handler.postAtTime(this::stopSelf, stopToken, SystemClock.uptimeMillis() + delayMs);
    }

    private Notification notification(String text, long lengthMs) {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_workout)
            .setContentTitle(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE));
        if (!text.equals(title)) b.setContentText(title);
        if (lengthMs > 0) b.setWhen(System.currentTimeMillis() + lengthMs).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true);
        else b.setShowWhen(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    @Override
    public void onLocationChanged(Location l) {
        // La hora del GPS puede diferir de la del teléfono; se convierte al reloj que usa la app.
        long age = SystemClock.elapsedRealtime() - l.getElapsedRealtimeNanos() / 1_000_000;
        double[] p = { System.currentTimeMillis() - age, l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 999 };
        synchronized (points) {
            points.add(p);
        }
    }

    // Abstractos antes de Android 11.
    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {}

    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {}

    @Override
    public void onDestroy() {
        instance = null;
        track(false);
        count(false);
        handler.removeCallbacksAndMessages(null);
        player.shutdown();
        thread.quitSafely();
        if (wakeLock.isHeld()) wakeLock.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
