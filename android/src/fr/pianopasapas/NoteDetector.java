package fr.pianopasapas;

/**
 * Reconnaissance des notes de piano en temps réel, plusieurs notes à la fois.
 *
 * Le son (ramené à 22 050 Hz) est découpé toutes les 23 ms. Son spectre est décomposé en une somme de
 * modèles de touches (NMF à modèles fixes, bêta-divergence 0,5), puis on cherche les touches dont
 * l'énergie vient de monter. L'appli peut annoncer les notes attendues : elles sont alors acceptées plus
 * facilement, et les autres plus difficilement.
 *
 * Aucune dépendance à Android : la même classe est testée sur PC (tools/DetectorTest.java).
 */
public final class NoteDetector {
    public static final int RATE = 22050;
    public static final int HOP = 512;
    public static final int LOW = 33, HIGH = 100;          // La1 .. Mi7
    private static final int NOTES = HIGH - LOW + 1;
    private static final int TIMBRES = 2;
    private static final int NOISE = 7;
    private static final int COMPS = NOTES * TIMBRES + NOISE;
    private static final int PER_SEMI = 4;
    private static final double F_MIN = 80, F_MAX = 5200;
    private static final int ITER = 18;
    private static final int HIST = 12;
    private static final int[] SIZES = {8192, 4096, 2048};
    private static final double[] LIMITS = {330, 1300, 1e9};  // quelle fenêtre pour quelle fréquence

    private final int bins;
    private final double[] binFreq;
    private final int[] binFft;
    private final float[][] w;                               // [composante][bin]
    private final float[] h = new float[COMPS];
    private final float[] x, y, q1, q2;
    private final Fft[] fft = new Fft[SIZES.length];
    private final float[][] win = new float[SIZES.length][];
    private final float[][] mag = new float[SIZES.length][];
    private final float[] re = new float[SIZES[0]], im = new float[SIZES[0]];

    private final float[] ring = new float[SIZES[0]];
    private int ringPos;
    private int pending;
    private long samples;

    private final float[][] hist = new float[HIST][NOTES];
    private final float[] act = new float[NOTES];
    private final float[] smoothRms = new float[HIST];
    private long frame;
    private final long[] lastOnset = new long[NOTES];
    private final float[] lastPeak = new float[NOTES];
    private final int[] pend = new int[NOTES];
    private final boolean[] sounding = new boolean[NOTES];
    private float level, noise = 1e-4f, rms;
    private double tuningCents;

    // attaque (marteau) : montée brusque du spectre court
    private final float[] fluxA = new float[SIZES[2] / 2], fluxB = new float[SIZES[2] / 2];
    private final float[] fluxHist = new float[48], fluxSort = new float[48];
    private long lastAttack = -1000, lastSoft = -1000, softStart = -1000;
    private final long[] since = new long[HIGH - LOW + 1];   // depuis quand la note est attendue
    private float flux, prevFlux, fluxMed;

    private boolean guided;
    private final boolean[] expected = new boolean[NOTES];
    /** 0,5 = peu sensible, 1 = normal, 2 = très sensible. */
    private volatile float sensitivity = 1f;

    // résultats de la dernière analyse
    public final int[] outNote = new int[NOTES];
    public final float[] outVel = new float[NOTES];
    public final float[] outConf = new float[NOTES];
    public final int[] outAgeMs = new int[NOTES];
    public int outCount;

    public NoteDetector() {
        this(0);
    }

    public NoteDetector(double cents) {
        tuningCents = cents;
        bins = (int) Math.ceil(12 * PER_SEMI * Math.log(F_MAX / F_MIN) / Math.log(2));
        binFreq = new double[bins];
        binFft = new int[bins];
        for (int b = 0; b < bins; b++) {
            binFreq[b] = F_MIN * Math.pow(2, b / (12.0 * PER_SEMI));
            int k = 0;
            while (binFreq[b] > LIMITS[k]) k++;
            binFft[b] = k;
        }
        x = new float[bins]; y = new float[bins]; q1 = new float[bins]; q2 = new float[bins];
        for (int k = 0; k < SIZES.length; k++) {
            int n = SIZES[k];
            fft[k] = new Fft(n);
            win[k] = new float[n];
            for (int i = 0; i < n; i++) win[k][i] = (float) ((1 - Math.cos(2 * Math.PI * i / (n - 1))) / n);
            mag[k] = new float[n / 2];
        }
        w = new float[COMPS][bins];
        buildTemplates();
        java.util.Arrays.fill(h, 1e-3f);
        java.util.Arrays.fill(lastOnset, -1000);
        java.util.Arrays.fill(fluxHist, 0.3f);
    }

    /** Réponse d'une fenêtre de Hann à un écart de fréquence donné en « cases » de FFT. */
    private static double hann(double d) {
        d = Math.abs(d);
        if (d < 1e-6) return 1;
        if (d >= 2) return 0;
        if (Math.abs(d - 1) < 1e-6) return 0.5;
        return Math.abs(Math.sin(Math.PI * d) / (Math.PI * d) / (1 - d * d));
    }

    private void buildTemplates() {
        for (int n = 0; n < NOTES; n++) {
            int midi = LOW + n;
            double f0 = 440 * Math.pow(2, (midi - 69 + tuningCents / 100) / 12);
            double inh = 0.00012 * Math.pow(2, (midi - 48) / 9.0);
            if (midi < 48) inh = 0.00012 * Math.pow(2, (48 - midi) / 18.0);
            for (int t = 0; t < TIMBRES; t++) {
                float[] row = w[n * TIMBRES + t];
                double decay = t == 0 ? 0.50 : 0.80;
                if (midi < 55) decay = t == 0 ? 0.72 : 0.90;
                for (int p = 1; p <= 24; p++) {
                    double f = p * f0 * Math.sqrt(1 + inh * p * p);
                    if (f > F_MAX * 1.02) break;
                    double a = Math.pow(decay, p - 1);
                    a *= f / Math.sqrt(f * f + 110.0 * 110.0);   // micro de téléphone : peu de graves
                    for (int b = 0; b < bins; b++) {
                        double ratio = binFreq[b] / f;
                        if (ratio < 0.9 || ratio > 1.1) continue;
                        double cell = RATE / (double) SIZES[binFft[b]];
                        double v = a * hann((binFreq[b] - f) / cell);
                        // tolérance d'accord : le pic garde environ 20 cents de largeur
                        double c = Math.abs(12 * Math.log(ratio) / Math.log(2));
                        v = Math.max(v, a * Math.exp(-c * c / (2 * 0.17 * 0.17)));
                        if (v > row[b]) row[b] = (float) v;
                    }
                }
                normalize(row);
            }
        }
        for (int k = 0; k < NOISE; k++) {
            float[] row = w[NOTES * TIMBRES + k];
            double c = (k + 0.5) * bins / NOISE, s = bins / (double) NOISE * 0.6;
            for (int b = 0; b < bins; b++) row[b] = (float) Math.exp(-(b - c) * (b - c) / (2 * s * s));
            normalize(row);
        }
    }

    private static void normalize(float[] r) {
        double s = 0;
        for (float v : r) s += v;
        for (int i = 0; i < r.length; i++) r[i] = (float) (r[i] / Math.max(s, 1e-9)) + 1e-7f;
    }

    /** Notes MIDI attendues par l'exercice ; null = jeu libre. */
    public synchronized void setExpected(int[] midi) {
        guided = midi != null;
        boolean[] before = expected.clone();
        java.util.Arrays.fill(expected, false);
        if (midi != null) for (int m : midi) {
            if (m < LOW || m > HIGH) continue;
            expected[m - LOW] = true;
            if (!before[m - LOW]) since[m - LOW] = frame;
        }
    }

    public void setSensitivity(float s) {
        sensitivity = Math.max(0.3f, Math.min(3f, s));
    }

    public float getRms() { return rms; }
    public float getLevel() { return level; }
    public float getNoise() { return noise; }
    public float activation(int midi) { return midi < LOW || midi > HIGH ? 0 : act[midi - LOW]; }
    public static double frameMs() { return 1000.0 * HOP / RATE; }

    /**
     * Ajoute des échantillons (22 050 Hz). Renvoie le nombre consommé : s'il est inférieur à len, une
     * trame vient d'être analysée et les résultats sont dans out*.
     */
    public synchronized int feed(float[] data, int off, int len) {
        int n = Math.min(len, HOP - pending);
        for (int i = 0; i < n; i++) {
            ring[ringPos] = data[off + i];
            ringPos = (ringPos + 1) & (ring.length - 1);
        }
        pending += n;
        samples += n;
        outCount = 0;
        if (pending == HOP) {
            pending = 0;
            analyze();
        }
        return n;
    }

    private void analyze() {
        spectrum();
        attack();
        decompose();
        onsets();
        frame++;
    }

    private void spectrum() {
        int mask = ring.length - 1;
        double e = 0;
        for (int i = 1; i <= 1024; i++) {
            float v = ring[(ringPos - i) & mask];
            e += v * v;
        }
        rms = (float) Math.sqrt(e / 1024);
        for (int k = 0; k < SIZES.length; k++) {
            int n = SIZES[k];
            float[] wk = win[k];
            int start = ringPos - n;
            for (int i = 0; i < n; i++) {
                re[i] = ring[(start + i) & mask] * wk[i];
                im[i] = 0;
            }
            fft[k].run(re, im);
            float[] m = mag[k];
            for (int i = 0; i < n / 2; i++) m[i] = (float) Math.sqrt(re[i] * re[i] + im[i] * im[i]);
        }
        for (int b = 0; b < bins; b++) {
            float[] m = mag[binFft[b]];
            double pos = binFreq[b] * SIZES[binFft[b]] / RATE;
            int i = (int) pos;
            float fr = (float) (pos - i);
            x[b] = m[i] * (1 - fr) + m[i + 1] * fr + 1e-7f;
        }
    }

    private void attack() {
        float[] m = mag[2];
        float up = 0, tot = 1e-6f;
        for (int i = 7; i < 480; i++) {                  // 75 Hz .. 5,1 kHz
            float v = (float) Math.sqrt(m[i]);
            float d = v - fluxB[i];
            if (d > 0) up += d;
            tot += v;
            fluxB[i] = fluxA[i];
            fluxA[i] = v;
        }
        flux = up / tot;
        System.arraycopy(fluxHist, 0, fluxSort, 0, fluxHist.length);
        java.util.Arrays.sort(fluxSort);
        fluxMed = fluxSort[fluxSort.length / 2];
        if (frame > 20 && flux > fluxMed * 1.3f + 0.035f) lastAttack = frame;
        if (frame > 20 && flux > fluxMed * 1.12f + 0.014f) {
            if (frame - lastSoft > 2 || flux > prevFlux * 1.2f) softStart = frame;
            lastSoft = frame;
        }
        prevFlux = flux;
        fluxHist[(int) (frame % fluxHist.length)] = flux;
    }

    public float getFlux() { return flux; }
    public float getFluxMed() { return fluxMed; }

    private void decompose() {
        float sum = 0;
        for (int b = 0; b < bins; b++) sum += x[b];
        for (int c = 0; c < COMPS; c++) h[c] = Math.max(h[c] * 0.7f, sum * 2e-3f);
        for (int it = 0; it < ITER; it++) {
            java.util.Arrays.fill(y, 1e-9f);
            for (int c = 0; c < COMPS; c++) {
                float hc = h[c];
                if (hc < 1e-9f) continue;
                float[] row = w[c];
                for (int b = 0; b < bins; b++) y[b] += hc * row[b];
            }
            for (int b = 0; b < bins; b++) {
                float r = 1f / (float) Math.sqrt(y[b]);   // y^-0,5
                q2[b] = r;
                q1[b] = x[b] * r / y[b];                  // x * y^-1,5
            }
            for (int c = 0; c < COMPS; c++) {
                if (h[c] < 1e-9f) continue;
                float[] row = w[c];
                float a = 0, d = 1e-12f;
                for (int b = 0; b < bins; b++) {
                    a += row[b] * q1[b];
                    d += row[b] * q2[b];
                }
                h[c] *= a / d;
            }
        }
        for (int n = 0; n < NOTES; n++) {
            float s = 0;
            for (int t = 0; t < TIMBRES; t++) s += h[n * TIMBRES + t];
            act[n] = s;
        }
    }

    private float past(int n, int back) {
        return hist[(int) ((frame - back + HIST * 4L) % HIST)][n];
    }

    private void onsets() {
        float max = 0, total = 0;
        for (int n = 0; n < NOTES; n++) {
            max = Math.max(max, act[n]);
            total += act[n];
        }
        level = Math.max(max, level * 0.988f);
        // plancher de bruit : descend vite, remonte très lentement
        if (max < noise) noise += (max - noise) * 0.2f;
        else noise *= 1.0015f;
        noise = Math.max(noise, 2e-5f);

        float sens = sensitivity;
        float floor = Math.max(noise * 3.0f, 2.5e-4f) / sens;
        for (int n = 0; n < NOTES; n++) {
            float a = act[n];
            // l'indulgence ne vaut que pour une frappe survenue après la demande : sinon les harmoniques
            // de la note précédente valideraient aussitôt la suivante
            boolean exp = guided && expected[n] && softStart >= since[n] - 1;
            float relNow = exp ? 0.11f : guided ? 0.42f : 0.27f;
            float relRise = exp ? 0.065f : guided ? 0.26f : 0.16f;
            float grow = exp ? 1.22f : guided ? 1.7f : 1.45f;

            float base = Float.MAX_VALUE;
            for (int k = 1; k <= 7; k++) base = Math.min(base, past(n, k));
            float rise = a - base;

            // harmoniques d'une autre touche plus forte : on exige davantage
            float mask = 0;
            int m = LOW + n;
            for (int d = 0; d < HARM.length; d++) {
                int lower = n - HARM[d];
                if (lower >= 0) mask = Math.max(mask, act[lower] * HARM_W[d]);
            }
            for (int d = -1; d <= 1; d += 2) {        // demi-ton voisin : fuite spectrale
                int o = n + d;
                if (o >= 0 && o < NOTES) mask = Math.max(mask, act[o] * 0.6f);
            }
            if (n + 12 < NOTES) mask = Math.max(mask, act[n + 12] * 0.35f);
            if (exp) mask *= 0.45f;

            boolean ok = a > floor && a > relNow * max && rise > relRise * level && a > base * grow
                    && a > mask && a >= past(n, 1) * 0.98f;
            // une vraie attaque récente, et postérieure à la dernière frappe de cette même touche
            // (frappe douce acceptée pour une note attendue, ou nettement au-dessus du bruit)
            boolean again = frame - lastOnset[n] < 20;
            long hit = !again && (exp || a > floor * 2.5f && a > 0.5f * max) ? lastSoft : lastAttack;
            ok = ok && frame - hit <= 7 && hit - lastOnset[n] >= 3;
            boolean free = frame - lastOnset[n] > 5;
            if (free && frame - lastOnset[n] < 14 && a < lastPeak[n] * 1.12f && base > 0.45f * lastPeak[n]) free = false;
            pend[n] = ok && free ? pend[n] + 1 : 0;
            int need = exp ? 1 : guided ? 3 : 2;
            if (pend[n] >= need && outCount < NOTES) {
                int back = 1;                          // retrouve le début de la montée
                float start = base + rise * 0.12f;
                while (back < 8 && past(n, back) > start) back++;
                outNote[outCount] = m;
                outVel[outCount] = Math.min(1f, (float) Math.sqrt(a / 0.08f));
                outConf[outCount] = Math.min(1f, a / Math.max(max, 1e-9f));
                outAgeMs[outCount] = (int) ((back - 0.5) * frameMs());
                outCount++;
                lastOnset[n] = frame;
                lastPeak[n] = a;
                pend[n] = 0;
                sounding[n] = true;
            }
            if (frame - lastOnset[n] < 14) lastPeak[n] = Math.max(lastPeak[n], a);
        }
        System.arraycopy(act, 0, hist[(int) (frame % HIST)], 0, NOTES);
    }

    private static final int[] HARM = {12, 19, 24, 28, 31, 36};
    private static final float[] HARM_W = {0.55f, 0.5f, 0.45f, 0.4f, 0.35f, 0.3f};

    /**
     * Deuxième avis avant de déclarer une note oubliée : une frappe vient d'avoir lieu et cette touche
     * sonne nettement, même si son attaque n'a pas été reconnue (jeu très doux, accord serré, pédale).
     */
    public synchronized boolean heard(int midi) {
        int n = midi - LOW;
        if (n < 0 || n >= NOTES || frame - lastSoft > 30) return false;
        float a = act[n], max = 0, mask = 0;
        for (int i = 0; i < NOTES; i++) max = Math.max(max, act[i]);
        for (int d = 0; d < HARM.length; d++) if (n - HARM[d] >= 0) mask = Math.max(mask, act[n - HARM[d]] * HARM_W[d]);
        for (int d = -1; d <= 1; d += 2) if (n + d >= 0 && n + d < NOTES) mask = Math.max(mask, act[n + d] * 0.6f);
        return a > noise * 3 && a > 2.5e-4f && a > 0.14f * max && a > mask * 0.8f;
    }

    /** Notes encore en train de sonner (pour l'affichage en jeu libre). */
    public synchronized int sustained(int[] out) {
        int c = 0;
        for (int n = 0; n < NOTES && c < out.length; n++) {
            if (!sounding[n]) continue;
            if (act[n] < lastPeak[n] * 0.12f || act[n] < noise * 2) sounding[n] = false;
            else out[c++] = LOW + n;
        }
        return c;
    }
}
