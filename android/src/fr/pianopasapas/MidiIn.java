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

/** Claviers MIDI branchés en USB : connexion automatique au premier trouvé. */
final class MidiIn extends MidiManager.DeviceCallback implements MidiManager.OnDeviceOpenedListener {
    private final MainActivity a;
    private MidiManager man;
    private MidiDevice dev;
    private MidiOutputPort port;
    private int openId = -1;

    MidiIn(MainActivity a) {
        this.a = a;
        if (!a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MIDI)) return;
        man = (MidiManager) a.getSystemService(MainActivity.MIDI_SERVICE);
        if (man == null) return;
        man.registerDeviceCallback(this, new Handler(Looper.getMainLooper()));
        for (MidiDeviceInfo i : man.getDevices()) onDeviceAdded(i);
    }

    @Override
    public void onDeviceAdded(MidiDeviceInfo i) {
        if (openId >= 0 || i.getOutputPortCount() == 0 || i.getType() == MidiDeviceInfo.TYPE_VIRTUAL) return;
        openId = i.getId();
        man.openDevice(i, this, new Handler(Looper.getMainLooper()));
    }

    @Override
    public void onDeviceOpened(MidiDevice d) {
        if (d == null) {
            openId = -1;
            return;
        }
        dev = d;
        port = d.openOutputPort(d.getInfo().getPorts()[firstOutput(d.getInfo())].getPortNumber());
        if (port == null) {
            drop();
            return;
        }
        port.connect(new MidiParser(a));
        Bundle p = d.getInfo().getProperties();
        String n = p.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
        if (n == null) n = p.getString(MidiDeviceInfo.PROPERTY_NAME);
        a.send("{\"type\":\"mididev\",\"name\":" + JSONObject.quote(n == null ? "clavier MIDI" : n) + "}");
    }

    private static int firstOutput(MidiDeviceInfo i) {
        MidiDeviceInfo.PortInfo[] p = i.getPorts();
        for (int k = 0; k < p.length; k++) if (p[k].getType() == MidiDeviceInfo.PortInfo.TYPE_OUTPUT) return k;
        return 0;
    }

    @Override
    public void onDeviceRemoved(MidiDeviceInfo i) {
        if (i.getId() != openId) return;
        drop();
        a.send("{\"type\":\"mididev\",\"name\":\"\"}");
    }

    private void drop() {
        try {
            if (port != null) port.close();
            if (dev != null) dev.close();
        } catch (Exception ignored) {
        }
        port = null;
        dev = null;
        openId = -1;
    }

    void close() {
        if (man != null) man.unregisterDeviceCallback(this);
        drop();
    }
}
