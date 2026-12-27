package fr.pianopasapas;

/** Petite tâche à faire sur le fil de l'interface. */
final class Ui implements Runnable {
    static final int READY = 0, ASK = 1, ORIENT = 2, KEEP = 3, PICK = 4, EXIT = 5, SEND = 6, SCAN = 7;
    private final MainActivity a;
    private final int what;
    private final Object arg;

    Ui(MainActivity a, int what, Object arg) {
        this.a = a;
        this.what = what;
        this.arg = arg;
    }

    @Override
    public void run() {
        if (a.isDestroyed()) return;
        switch (what) {
            case READY: a.bridge.openMidi(); a.onReady(); break;
            case ASK: a.askMic(); break;
            case ORIENT:
                a.setRequestedOrientation((Integer) arg);
                a.fullScreen((Integer) arg == android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                break;
            case KEEP: a.keepOn((Boolean) arg); break;
            case PICK: a.pick(); break;
            case SCAN: ((MidiIn) arg).scan(); break;
            case EXIT: a.finish(); break;
            default: a.send((String) arg);
        }
    }
}
