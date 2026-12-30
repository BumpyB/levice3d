package sk.bumpy.levice3d;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebChromeClient;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Obal hry: jeden WebView na celú obrazovku, súbory hry idú z balíka (assets/hra) alebo z novšej verzie, ktorú pred spustením stiahne Updater. */
public class MainActivity extends Activity {
  // Adresa webovej verzie hry: stránka má bezpečný pôvod (AudioWorklet, localStorage) a server Online ho už pozná.
  // Sťahuje z nej len Updater, požiadavky stránky na BASE vybaví shouldInterceptRequest zo súborov v telefóne.
  static final String HOST = "bumpyb.github.io", BASE = "/levice3d/";
  static final Map<String, String> MIME = new HashMap<>();
  static {
    MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("mp4", "video/mp4");
    MIME.put("txt", "text/plain"); MIME.put("png", "image/png");
  }
  private WebView web;
  private Updater upd;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    try {
      long code = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
      // priečinok bez zálohy: desiatky MB by prekročili limit a nezálohoval by sa ani postup v hre
      upd = new Updater(f -> getAssets().open("hra/" + f), new File(getNoBackupFilesDir(), "hra"), "https://" + HOST + BASE, (code + 29000000L) * 60000);      // číslo verzie = minúty, pozri apk.py
    } catch (Exception e) { throw new RuntimeException(e); }
    check();
  }

  // Pred hrou: je na webe novšia verzia? Bez siete alebo pri chybe sa hneď spustí tá, čo je v telefóne.
  private void check() {
    float d = getResources().getDisplayMetrics().density;
    LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setGravity(Gravity.CENTER); box.setBackgroundColor(0xFF000000);
    TextView t = new TextView(this); t.setTextColor(0xFFFFFFFF); t.setTextSize(16); t.setGravity(Gravity.CENTER); t.setText("Hľadám novú verziu hry");
    ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); bar.setIndeterminate(true);
    Button skip = new Button(this, null, android.R.attr.borderlessButtonStyle); skip.setText("Preskočiť"); skip.setAllCaps(false); skip.setTextColor(0xFFBBBBBB);
    skip.setOnClickListener(v -> launch());
    box.addView(t);
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams((int) (280 * d), LinearLayout.LayoutParams.WRAP_CONTENT); p.setMargins(0, (int) (16 * d), 0, (int) (8 * d)); box.addView(bar, p);
    box.addView(skip, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
    setContentView(box); immersive();
    new Thread(() -> {
      try {
        upd.update((i, n, b) -> runOnUiThread(() -> {
          t.setText(String.format(Locale.ROOT, "Sťahujem novú verziu: súbor %d z %d (%.1f MB)", i + 1, n, b / 1e6).replace('.', ','));
          bar.setIndeterminate(false); bar.setMax(n); bar.setProgress(i);
        }));
      } catch (Exception e) { Log.w("Levice3D", "nová verzia sa nestiahla: " + e); }
      runOnUiThread(this::launch);
    }, "nova-verzia").start();
  }

  private void launch() { if (upd.close() && !isFinishing() && !isDestroyed()) start(); }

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
          InputStream in = f.equals(Updater.PAGE) ? new ByteArrayInputStream(upd.page().getBytes("UTF-8")) : upd.open(f, u.getQueryParameter("v"));
          return new WebResourceResponse(m == null ? "application/octet-stream" : m, "video/mp4".equals(m) || "image/png".equals(m) ? null : "utf-8", in);
        } catch (IOException e) { /* taký súbor hra nemá */ }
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
  @Override protected void onDestroy() { upd.close(); if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

  // Späť rieši hra (appBack v app.js); len z hlavného menu appka odíde na pozadie
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    if (web == null) { moveTaskToBack(true); return; }
    web.evaluateJavascript("window.appBack? appBack() : 'exit'", r -> { if (r == null || r.contains("exit")) moveTaskToBack(true); });
  }
}
