package sk.bumpy.levice3d;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebChromeClient;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Obal hry: jeden WebView na celú obrazovku, všetky súbory hry idú z balíka (assets/hra), nie zo siete. */
public class MainActivity extends Activity {
  // Adresa webovej verzie hry: stránka má bezpečný pôvod (AudioWorklet, localStorage) a server Online ho už pozná.
  // Nič sa z nej nesťahuje, každú požiadavku na BASE vybaví shouldInterceptRequest z balíka.
  static final String HOST = "bumpyb.github.io", BASE = "/levice3d/";
  static final Map<String, String> MIME = new HashMap<>();
  static {
    MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("mp4", "video/mp4");
    MIME.put("txt", "text/plain"); MIME.put("png", "image/png");
  }
  private WebView web;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    start();
  }

  private void start() {
    web = new WebView(this);
    web.setBackgroundColor(0xFF000000);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);                      // postup príbehu a rekordy (localStorage)
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setUseWideViewPort(true);
    s.setTextZoom(100);                                // veľké písmo v telefóne by rozbilo rozloženie ovládania
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    // proces s hrou má prednosť pred inými appkami, aj keď je hra chvíľu na pozadí
    web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new Client());
    setContentView(web);
    immersive();
    web.loadUrl("https://" + HOST + BASE + "levice-3d.html");
  }

  private class Client extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (!HOST.equals(u.getHost())) return null;
      String path = u.getPath() == null ? "" : u.getPath();
      if (path.startsWith(BASE) && !path.contains("..")) {
        String f = path.substring(BASE.length());
        String m = MIME.get(f.substring(f.lastIndexOf('.') + 1));
        try {
          return new WebResourceResponse(m == null ? "application/octet-stream" : m, "video/mp4".equals(m) || "image/png".equals(m) ? null : "utf-8", getAssets().open("hra/" + f));
        } catch (IOException e) { /* v balíku nie je */ }
      }
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    // odkazy v poďakovaniach (OpenStreetMap a pod.) patria do prehliadača
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(BASE)) return false;
      if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException e) { /* bez prehliadača */ }
      }
      return true;
    }

    // Telefónu došla pamäť a proces s hrou ukončil. Bez tohto by spadla celá appka; takto sa hra načíta znova
    // a podľa značky v localStorage (memCrashInit v texmem.js) si zníži kvalitu.
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      if (v == web) { web = null; v.destroy(); if (!isFinishing()) start(); }
      return true;
    }
  }

  @SuppressWarnings("deprecation")
  private void immersive() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

  @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }      // stránka dostane visibilitychange: pauza a ticho (app.js)
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); immersive(); }
  @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

  // Späť rieši hra (appBack v app.js); len z hlavného menu appka odíde na pozadie
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    if (web == null) { moveTaskToBack(true); return; }
    web.evaluateJavascript("window.appBack? appBack() : 'exit'", r -> { if (r == null || r.contains("exit")) moveTaskToBack(true); });
  }
}
