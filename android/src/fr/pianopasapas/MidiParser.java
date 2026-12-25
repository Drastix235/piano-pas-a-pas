package fr.pianopasapas;

import android.media.midi.MidiReceiver;

import java.util.Locale;

/** Découpe le flux MIDI (statut courant compris) et transmet les notes. */
final class MidiParser extends MidiReceiver {
    private final MainActivity a;
    private int status, d1 = -1;

    MidiParser(MainActivity a) {
        this.a = a;
    }

    @Override
    public void onSend(byte[] b, int off, int n, long time) {
        for (int i = off; i < off + n; i++) {
            int v = b[i] & 0xFF;
            if (v >= 0xF8) continue;                 // horloge, active sensing
            if (v >= 0x80) {
                status = v;
                d1 = -1;
                continue;
            }
            int k = status >> 4;
            if (k == 0xF || k < 8) continue;
            if (k == 0xC || k == 0xD) continue;      // un seul octet de données, sans intérêt ici
            if (d1 < 0) {
                d1 = v;
                continue;
            }
            if (k == 9 || k == 8) {
                double t = (time > 0 ? Math.min(time, System.nanoTime()) : System.nanoTime()) / 1e6;
                a.runOnUiThread(new Ui(a, Ui.SEND, String.format(Locale.US, "{\"type\":\"midi\",\"m\":%d,\"v\":%d,\"t\":%.1f}", d1, k == 9 ? v : 0, t)));
            }
            d1 = -1;
        }
    }
}
