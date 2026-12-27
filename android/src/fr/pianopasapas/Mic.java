package fr.pianopasapas;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.AudioTimestamp;
import android.media.MediaRecorder;
import android.os.Process;

import java.util.Locale;

/** Écoute le micro et envoie les notes reconnues à l'interface. Rien n'est enregistré. */
final class Mic extends Thread {
    private static final int SR = NoteDetector.RATE * 2;
    private final MainActivity a;
    private final NoteDetector det;
    private volatile boolean on = true;

    Mic(MainActivity a, int cents) {
        super("micro");
        this.a = a;
        det = new NoteDetector(cents);
    }

    void quit() {
        on = false;
    }

    boolean heard(int m) {
        return det.heard(m);
    }

    void setSensitivity(float s) {
        det.setSensitivity(s);
    }

    /** « * » = écoute libre, sinon « 60,64,67 » (vide = aucune note attendue pour l'instant). */
    void setExpected(String s) {
        if ("*".equals(s)) {
            det.setExpected(null);
            return;
        }
        if (s.isEmpty()) {
            det.setExpected(new int[0]);
            return;
        }
        String[] p = s.split(",");
        int[] m = new int[p.length];
        for (int i = 0; i < m.length; i++) m[i] = Integer.parseInt(p[i]);
        det.setExpected(m);
    }

    private void post(String json) {
        a.runOnUiThread(new Ui(a, Ui.SEND, json));
    }

    @SuppressLint("MissingPermission")
    private AudioRecord open(int source) {
        try {
            int min = AudioRecord.getMinBufferSize(SR, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            AudioRecord r = new AudioRecord(source, SR, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, 8192) * 2);
            if (r.getState() == AudioRecord.STATE_INITIALIZED) {
                r.startRecording();
                if (r.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) return r;
            }
            r.release();
        } catch (Exception ignored) {
        }
        return null;
    }

    @Override
    public void run() {
        Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO);
        // le son le plus brut possible : pas de suppression de bruit ni de gain automatique
        AudioManager am = (AudioManager) a.getSystemService(MainActivity.AUDIO_SERVICE);
        boolean raw = "true".equals(am.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        AudioRecord rec = raw ? open(MediaRecorder.AudioSource.UNPROCESSED) : null;
        float gain = rec != null ? 5f : 1f;
        if (rec == null) rec = open(MediaRecorder.AudioSource.VOICE_RECOGNITION);
        if (rec == null) rec = open(MediaRecorder.AudioSource.MIC);
        if (rec == null) {
            post("{\"type\":\"mic\",\"state\":\"error\"}");
            return;
        }
        post("{\"type\":\"mic\",\"state\":\"on\"}");
        try {
            listen(rec, gain / 32768f);
        } finally {
            try {
                rec.stop();
            } catch (Exception ignored) {
            }
            rec.release();
        }
    }

    private void listen(AudioRecord rec, float gain) {
        Halver half = new Halver();
        short[] in = new short[512];
        float[] out = new float[in.length];
        AudioTimestamp ts = new AudioTimestamp();
        long frames = 0;
        int tick = 0;
        while (on) {
            int n = rec.read(in, 0, in.length);
            if (n < 0) {
                post("{\"type\":\"mic\",\"state\":\"error\"}");
                return;
            }
            frames += n;
            int m = half.run(in, n, out, gain), p = 0;
            while (p < m) {
                p += det.feed(out, p, m - p);
                if (det.outCount > 0) {
                    // heure exacte de capture, si le système la donne
                    double end = System.nanoTime() / 1e6;
                    if (rec.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC) == AudioRecord.SUCCESS) {
                        double t = ts.nanoTime / 1e6 + (frames - ts.framePosition) * 1000.0 / SR;
                        if (Math.abs(t - end) < 500) end = Math.min(t, end);
                    }
                    StringBuilder b = new StringBuilder("{\"type\":\"notes\",\"n\":[");
                    for (int i = 0; i < det.outCount; i++) {
                        if (i > 0) b.append(',');
                        b.append(String.format(Locale.US, "[%d,%.2f,%.2f,%.1f]", det.outNote[i], det.outVel[i], det.outConf[i], end - det.outAgeMs[i]));
                    }
                    post(b.append("]}").toString());
                }
            }
            if (++tick % 10 == 0) post(String.format(Locale.US, "{\"type\":\"lvl\",\"rms\":%.5f}", det.getRms()));
        }
    }
}
