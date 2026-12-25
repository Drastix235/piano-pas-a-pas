package fr.pianopasapas;

/** Divise la fréquence d'échantillonnage par deux, avec un filtre qui évite le repliement. */
final class Halver {
    private static final int TAPS = 47;
    private final float[] h = new float[TAPS], buf = new float[TAPS];
    private int pos;
    private boolean odd;

    Halver() {
        double s = 0;
        for (int i = 0; i < TAPS; i++) {
            double x = i - (TAPS - 1) / 2.0, w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (TAPS - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (TAPS - 1));
            h[i] = (float) (w * (Math.abs(x) < 1e-9 ? 0.44 : Math.sin(Math.PI * 0.44 * x) / (Math.PI * x)));
            s += h[i];
        }
        for (int i = 0; i < TAPS; i++) h[i] /= s;
    }

    int run(short[] in, int n, float[] out, float gain) {
        int c = 0;
        for (int i = 0; i < n; i++) {
            buf[pos] = in[i] * gain;
            pos = pos + 1 == TAPS ? 0 : pos + 1;
            odd = !odd;
            if (odd) continue;
            float s = 0;
            for (int k = 0, q = pos; k < TAPS; k++) {
                s += buf[q] * h[k];
                q = q + 1 == TAPS ? 0 : q + 1;
            }
            out[c++] = s;
        }
        return c;
    }
}
