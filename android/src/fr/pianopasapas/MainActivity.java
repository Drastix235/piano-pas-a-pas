package fr.pianopasapas;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;


/** Fenêtre unique : l'interface web embarquée, reliée au micro et aux claviers MIDI. */
public class MainActivity extends Activity {
    static final int ASK_MIC = 1, PICK = 2;
    WebView web;
    Bridge bridge;
    private Uri waiting;
    private boolean ready, immersive;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new LocalOnly());
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "Native");
        web.loadUrl("file:///android_asset/web/index.html");
        take(getIntent());
    }

    void take(Intent i) {
        if (i != null && Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) {
            waiting = i.getData();
            if (ready) deliver();
        }
    }

    void onReady() {
        ready = true;
        deliver();
    }

    private void deliver() {
        if (waiting == null) return;
        Uri u = waiting;
        waiting = null;
        read(Collections.singletonList(u));
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        take(i);
    }

    void send(String json) {
        web.evaluateJavascript("onNative(" + json + ")", null);
    }

    void pick() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/midi", "audio/x-midi", "audio/mid", "audio/sp-midi", "application/octet-stream", "application/zip", "application/x-zip-compressed"});
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
            startActivityForResult(i, PICK);
        } catch (Exception e) {
            fail("Aucune appli de fichiers trouvée.");
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != PICK || res != RESULT_OK || data == null) return;
        List<Uri> l = new ArrayList<>();
        ClipData c = data.getClipData();
        for (int i = 0; c != null && i < c.getItemCount(); i++) if (c.getItemAt(i).getUri() != null) l.add(c.getItemAt(i).getUri());
        if (l.isEmpty() && data.getData() != null) l.add(data.getData());
        if (!l.isEmpty()) read(l);
    }

    private void fail(String m) {
        send("{\"type\":\"file\",\"error\":" + JSONObject.quote(m) + "}");
    }

    private void read(List<Uri> l) {
        new Thread(new Importer(this, l)).start();
    }

    boolean hasMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void askMic() {
        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_MIC);
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        if (req != ASK_MIC) return;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) bridge.micAllowed();
        else send("{\"type\":\"mic\",\"state\":\"denied\"}");
    }

    void fullScreen(boolean on) {
        immersive = on;
        int land = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
        web.setSystemUiVisibility(on ? land : 0);
    }

    void keepOn(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f && immersive) fullScreen(true);
    }

    @Override
    public void onBackPressed() {
        send("{\"type\":\"back\"}");
    }

    @Override
    protected void onPause() {
        super.onPause();
        send("{\"type\":\"pause\"}");
        bridge.pause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        bridge.resume();
    }

    @Override
    protected void onDestroy() {
        bridge.close();
        web.destroy();
        super.onDestroy();
    }
}
