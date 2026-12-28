package com.yebt.hybridprogress;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Handler;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import java.util.Locale;

/** Reproduce tonos sintetizados, voz y vibración, atenuando la música mientras suena el aviso. */
final class CuePlayer {

    private static final int RATE = 44100;
    private static final int VOICE_MS = 5000;

    private final Handler handler;
    private final AudioManager audio;
    private final Vibrator vibrator;
    private final AudioAttributes attributes = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build();
    private final AudioFocusRequest focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(attributes)
        .build();
    private final Runnable releaseFocus;
    private final TextToSpeech tts;
    private volatile boolean ttsReady;

    CuePlayer(Context ctx, Handler handler) {
        this.handler = handler;
        audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
        releaseFocus = () -> audio.abandonAudioFocusRequest(focus);
        tts = new TextToSpeech(ctx, status -> ttsReady = status == TextToSpeech.SUCCESS);
    }

    void play(Cue cue) {
        if (cue.vibrate != null && vibrator != null) vibrator.vibrate(VibrationEffect.createWaveform(cue.vibrate, -1));
        if (cue.tones.length == 0 && cue.text == null) return;

        handler.removeCallbacks(releaseFocus);
        audio.requestAudioFocus(focus);
        int ms = playTones(cue.tones);
        if (cue.text != null) handler.postDelayed(() -> speak(cue.text), ms);
        handler.postDelayed(releaseFocus, ms + (cue.text == null ? 200 : VOICE_MS));
    }

    private void speak(String text) {
        if (!ttsReady) return;
        Locale locale = Locale.getDefault().getLanguage().equals("es") ? Locale.getDefault() : new Locale("es", "ES");
        if (tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) tts.setLanguage(new Locale("es"));
        tts.setAudioAttributes(attributes);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "cue");
    }

    private int playTones(int[][] tones) {
        int total = 0;
        for (int[] t : tones) total += t[1];
        if (total == 0) return 0;

        short[] pcm = new short[(int) ((long) total * RATE / 1000)];
        int offset = 0;
        for (int[] t : tones) {
            int n = Math.min((int) ((long) t[1] * RATE / 1000), pcm.length - offset);
            int fade = RATE / 125;
            for (int i = 0; t[0] > 0 && i < n; i++) {
                double phase = (2 * Math.PI * t[0] * i) / RATE;
                double wave = 0.8 * Math.sin(phase) + 0.2 * Math.sin(3 * phase);
                double envelope = Math.min(1, Math.min(i, n - i) / (double) fade);
                pcm[offset + i] = (short) (wave * envelope * 0.95 * Short.MAX_VALUE);
            }
            offset += n;
        }

        try {
            AudioTrack track = new AudioTrack.Builder()
                .setAudioAttributes(attributes)
                .setAudioFormat(
                    new AudioFormat.Builder()
                        .setSampleRate(RATE)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setTransferMode(AudioTrack.MODE_STATIC)
                .setBufferSizeInBytes(pcm.length * 2)
                .build();
            track.write(pcm, 0, pcm.length);
            track.play();
            handler.postDelayed(track::release, total + 500L);
        } catch (IllegalStateException | UnsupportedOperationException e) {
            return 0;
        }
        return total;
    }

    void shutdown() {
        tts.shutdown();
        audio.abandonAudioFocusRequest(focus);
    }
}
