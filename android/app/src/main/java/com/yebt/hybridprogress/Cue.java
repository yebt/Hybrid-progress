package com.yebt.hybridprogress;

/** Aviso programado. `at` usa el reloj SystemClock.elapsedRealtime(). */
final class Cue {

    final long at;
    final int[][] tones;
    /** Amplitud de los tonos, de 0 a 1. */
    final double gain;
    final long[] vibrate;
    final String text;
    final String title;
    final long lengthMs;

    Cue(long at, int[][] tones, double gain, long[] vibrate, String text, String title, long lengthMs) {
        this.at = at;
        this.tones = tones;
        this.gain = gain;
        this.vibrate = vibrate;
        this.text = text;
        this.title = title;
        this.lengthMs = lengthMs;
    }
}
