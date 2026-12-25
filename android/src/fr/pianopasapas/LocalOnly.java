package fr.pianopasapas;

import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** L'interface est entièrement embarquée : aucune navigation vers l'extérieur. */
public class LocalOnly extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !r.getUrl().toString().startsWith("file:///android_asset/web/");
    }
}
