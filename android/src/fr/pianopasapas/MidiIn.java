package fr.pianopasapas;

import android.content.pm.PackageManager;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiManager;
import android.media.midi.MidiOutputPort;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Claviers MIDI branchés en USB : détection à chaud, connexion automatique, nouvelle recherche au retour
 * dans l'appli. Toutes les sorties de l'appareil sont écoutées, car certains claviers n'envoient pas
 * leurs notes sur la première.
 */
final class MidiIn extends MidiManager.DeviceCallback implements MidiManager.OnDeviceOpenedListener, Runnable {
    private final MainActivity a;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<MidiOutputPort> ports = new ArrayList<>();
    private MidiManager man;
    private MidiDevice dev;
    private int openId = -1, tries;

    MidiIn(MainActivity a) {
        this.a = a;
        if (!a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MIDI)) return;
        man = (MidiManager) a.getSystemService(MainActivity.MIDI_SERVICE);
        if (man == null) return;
        man.registerDeviceCallback(this, main);
        scan();
    }

    /** Cherche un clavier déjà branché (sans effet si l'un d'eux est connecté). */
    void scan() {
        if (man == null || dev != null) return;
        openId = -1;
        for (MidiDeviceInfo i : man.getDevices()) onDeviceAdded(i);
    }

    @Override
    public void run() {
        scan();
    }

    @Override
    public void onDeviceAdded(MidiDeviceInfo i) {
        if (openId >= 0 || i.getOutputPortCount() == 0 || i.getType() == MidiDeviceInfo.TYPE_VIRTUAL) return;
        openId = i.getId();
        man.openDevice(i, this, main);
    }

    @Override
    public void onDeviceOpened(MidiDevice d) {
        if (d == null) {
            retry();
            return;
        }
        if (dev != null || man == null) {
            shut(d);
            return;
        }
        dev = d;
        for (MidiDeviceInfo.PortInfo p : d.getInfo().getPorts()) {
            if (p.getType() != MidiDeviceInfo.PortInfo.TYPE_OUTPUT) continue;
            MidiOutputPort o = d.openOutputPort(p.getPortNumber());
            if (o == null) continue;
            o.connect(new MidiParser(a));
            ports.add(o);
        }
        if (ports.isEmpty()) {
            drop();
            retry();
            return;
        }
        tries = 0;
        openId = d.getInfo().getId();
        Bundle p = d.getInfo().getProperties();
        String n = p.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
        if (n == null) n = p.getString(MidiDeviceInfo.PROPERTY_NAME);
        a.send("{\"type\":\"mididev\",\"name\":" + JSONObject.quote(n == null || n.trim().isEmpty() ? "clavier MIDI" : n.trim()) + "}");
    }

    /** Le clavier peut mettre un instant à être prêt, ou être encore tenu par une autre appli. */
    private void retry() {
        openId = -1;
        if (tries++ < 4) main.postDelayed(this, 700);
        else tries = 0;
    }

    @Override
    public void onDeviceRemoved(MidiDeviceInfo i) {
        if (i.getId() != openId) return;
        boolean was = dev != null;
        drop();
        if (was) a.send("{\"type\":\"mididev\",\"name\":\"\"}");
        scan();
    }

    private static void shut(java.io.Closeable c) {
        try {
            if (c != null) c.close();
        } catch (Exception ignored) {
        }
    }

    private void drop() {
        for (MidiOutputPort p : ports) shut(p);
        ports.clear();
        shut(dev);
        dev = null;
        openId = -1;
    }

    void close() {
        main.removeCallbacks(this);
        if (man != null) man.unregisterDeviceCallback(this);
        man = null;
        drop();
    }
}
