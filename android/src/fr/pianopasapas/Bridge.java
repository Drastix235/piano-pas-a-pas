package fr.pianopasapas;

import android.content.pm.ActivityInfo;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** Fonctions appelées par l'interface (window.Native). Elles arrivent sur un fil à part. */
public class Bridge {
    private final MainActivity a;
    private Mic mic;
    private MidiIn midi;
    private boolean wanted, paused;
    private String expected = "";
    private float sensitivity = 1;
    private int tuning;

    Bridge(MainActivity a) {
        this.a = a;
    }

    @JavascriptInterface
    public double now() {
        return System.nanoTime() / 1e6;
    }

    @JavascriptInterface
    public void ready() {
        a.runOnUiThread(new Ui(a, Ui.READY, null));
    }

    @JavascriptInterface
    public synchronized void startMic() {
        wanted = true;
        if (!a.hasMic()) a.runOnUiThread(new Ui(a, Ui.ASK, null));
        else open();
    }

    @JavascriptInterface
    public synchronized void stopMic() {
        wanted = false;
        shut();
    }

    synchronized void micAllowed() {
        if (wanted) open();
    }

    private void open() {
        if (mic != null || paused) return;
        mic = new Mic(a, tuning);
        mic.setSensitivity(sensitivity);
        mic.setExpected(expected);
        mic.start();
    }

    private void shut() {
        if (mic != null) mic.quit();
        mic = null;
    }

    synchronized void pause() {
        paused = true;
        shut();
    }

    synchronized void resume() {
        paused = false;
        if (wanted && a.hasMic()) open();
        if (midi != null) midi.scan();
    }

    synchronized void openMidi() {
        if (midi == null) midi = new MidiIn(a);
    }

    synchronized void close() {
        shut();
        if (midi != null) midi.close();
        midi = null;
    }

    @JavascriptInterface
    public synchronized void setExpected(String s) {
        expected = s;
        if (mic != null) mic.setExpected(s);
    }

    @JavascriptInterface
    public synchronized void setSensitivity(float v) {
        sensitivity = v;
        if (mic != null) mic.setSensitivity(v);
    }

    /** Vrai si cette touche sonne après une frappe récente (voir NoteDetector.heard). */
    @JavascriptInterface
    public synchronized boolean heard(int midi) {
        return mic != null && mic.heard(midi);
    }

    /** Appareils USB vus par le téléphone et clavier MIDI connecté, en JSON. */
    @JavascriptInterface
    public String usb() {
        StringBuilder b = new StringBuilder("{\"names\":[");
        try {
            UsbManager m = (UsbManager) a.getSystemService(MainActivity.USB_SERVICE);
            int k = 0;
            for (UsbDevice d : m.getDeviceList().values()) {
                String n = d.getProductName();
                b.append(k++ > 0 ? "," : "").append(JSONObject.quote(n == null ? "appareil USB" : n.trim()));
            }
        } catch (Exception ignored) {
        }
        return b.append("]}").toString();
    }

    @JavascriptInterface
    public synchronized void rescan() {
        if (midi != null) a.runOnUiThread(new Ui(a, Ui.SCAN, midi));
    }

    @JavascriptInterface
    public synchronized void setTuning(int cents) {
        tuning = Math.max(-60, Math.min(60, cents));
    }

    @JavascriptInterface
    public boolean headphones() {
        AudioManager m = (AudioManager) a.getSystemService(MainActivity.AUDIO_SERVICE);
        for (AudioDeviceInfo d : m.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_USB_HEADSET
                    || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == 26 /* TYPE_BLE_HEADSET */) return true;
        }
        return false;
    }

    @JavascriptInterface
    public void orient(String o) {
        a.runOnUiThread(new Ui(a, Ui.ORIENT, "land".equals(o) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED));
    }

    @JavascriptInterface
    public void keepOn(boolean on) {
        a.runOnUiThread(new Ui(a, Ui.KEEP, on));
    }

    @JavascriptInterface
    public void pickMidi() {
        a.runOnUiThread(new Ui(a, Ui.PICK, null));
    }

    @JavascriptInterface
    public void exit() {
        a.runOnUiThread(new Ui(a, Ui.EXIT, null));
    }
}
