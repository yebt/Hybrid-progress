package com.yebt.hybridprogress;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "Workout",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "steps", strings = { "android.permission.ACTIVITY_RECOGNITION" }),
        @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class WorkoutPlugin extends Plugin {

    /** Los permisos que aún no existen en versiones antiguas de Android cuentan como concedidos. */
    @Override
    public Map<String, PermissionState> getPermissionStates() {
        Map<String, PermissionState> states = new HashMap<>(super.getPermissionStates());
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) states.put("steps", PermissionState.GRANTED);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) states.put("notifications", PermissionState.GRANTED);
        return states;
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        boolean gps = call.getBoolean("gps", false) && getPermissionState("location") == PermissionState.GRANTED;
        Intent intent = new Intent(ctx, WorkoutService.class)
            .putExtra("gps", gps)
            .putExtra("steps", call.getBoolean("steps", false) && getPermissionState("steps") == PermissionState.GRANTED)
            .putExtra("title", call.getString("title", ""))
            .putExtra("autoStopMs", call.getInt("autoStopMs", 0).longValue());
        if (call.getBoolean("resetPoints", false)) WorkoutService.clearPoints();
        WorkoutService.setCues(new ArrayList<>());
        try {
            // La app está visible: startService basta y evita el plazo de startForegroundService.
            ctx.startService(intent);
            call.resolve();
        } catch (IllegalStateException e) {
            call.reject("No se pudo iniciar el servicio", e);
        }
    }

    @PluginMethod
    public void setCues(PluginCall call) {
        try {
            JSArray raw = call.getArray("cues", new JSArray());
            long now = SystemClock.elapsedRealtime();
            List<Cue> cues = new ArrayList<>();
            for (int i = 0; i < raw.length(); i++) cues.add(parse(raw.getJSONObject(i), now));
            WorkoutService.setCues(cues);
            call.resolve();
        } catch (JSONException e) {
            call.reject("Avisos inválidos", e);
        }
    }

    private static Cue parse(JSONObject o, long now) throws JSONException {
        JSONArray t = o.optJSONArray("tones");
        int[][] tones = new int[t == null ? 0 : t.length()][];
        for (int i = 0; i < tones.length; i++) {
            JSONArray pair = t.getJSONArray(i);
            tones[i] = new int[] { pair.getInt(0), pair.getInt(1) };
        }
        JSONArray v = o.optJSONArray("vibrate");
        long[] vibrate = v == null ? null : new long[v.length()];
        for (int i = 0; vibrate != null && i < vibrate.length; i++) vibrate[i] = v.getLong(i);
        return new Cue(
            now + (long) o.getDouble("inMs"),
            tones,
            o.optDouble("gain", 0.35),
            vibrate,
            o.isNull("text") ? null : o.optString("text", null),
            o.isNull("title") ? null : o.optString("title", null),
            o.optLong("lengthMs", 0)
        );
    }

    @PluginMethod
    public void stop(PluginCall call) {
        WorkoutService.requestStop(call.getInt("delayMs", 0));
        call.resolve();
    }

    @PluginMethod
    public void points(PluginCall call) {
        double since = call.getDouble("since", 0.0);
        JSArray out = new JSArray();
        for (double[] p : WorkoutService.pointsSince(since)) {
            JSObject o = new JSObject();
            o.put("t", (long) p[0]);
            o.put("lat", p[1]);
            o.put("lng", p[2]);
            o.put("acc", p[3]);
            out.put(o);
        }
        JSArray steps = new JSArray();
        for (long t : WorkoutService.stepsSince(call.getDouble("stepsSince", 0.0).longValue())) steps.put(t);
        JSObject result = new JSObject();
        result.put("points", out);
        result.put("steps", steps);
        call.resolve(result);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        Context ctx = getContext();
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        result.put("running", WorkoutService.isRunning());
        result.put("gpsOn", lm.isProviderEnabled(LocationManager.GPS_PROVIDER));
        result.put("batteryFree", pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
        call.resolve(result);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = "gps".equals(call.getString("page"))
            ? new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
