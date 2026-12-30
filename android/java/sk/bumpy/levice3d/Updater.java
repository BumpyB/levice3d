package sk.bumpy.levice3d;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Nová verzia hry z webu bez novej inštalácie. Webová stránka má pri každom skripte odtlačok obsahu (?v=, dopĺňa ho pages.yml, v balíku apk.py),
 * preto sa stiahnu len súbory, ktoré sa zmenili. Ukladajú sa pod odtlačkom; stránka, ktorá na ne ukazuje, sa zapíše až nakoniec,
 * takže prerušené sťahovanie hru nepokazí a nabudúce pokračuje. Trieda nepoužíva nič z Androidu, dá sa skúšať na počítači.
 */
class Updater {
  interface Bundle { InputStream open(String path) throws IOException; }      // súbory hry v balíku
  interface Progress { void at(int done, int all, long bytes); }

  static final String PAGE = "levice-3d.html";
  private static final Pattern SCRIPT = Pattern.compile("<script src=\"([\\w./-]+)(?:\\?v=([0-9a-f]{10}))?\"></script>");
  private final Bundle pack; private final File dir, saved; private final String base; private final long built;
  private final Map<String, String> packed;      // skripty v balíku → odtlačok
  private String page;                           // stránka, ktorá sa spustí
  private boolean closed;                        // hra sa už spúšťa, súbory sa nesmú meniť

  /** built = čas zostavenia balíka v ms: staršia verzia z webu novší balík neprepíše */
  Updater(Bundle pack, File dir, String base, long built) throws IOException {
    this.pack = pack; this.dir = dir; this.base = base; this.built = built;
    saved = new File(dir, "stranka-" + built + ".html");      // po inštalácii novej appky sa stará stiahnutá stránka nepoužije
    String own = new String(read(pack.open(PAGE), null), "UTF-8"); packed = scripts(own); page = own;
    if (saved.exists()) { String s = new String(read(new FileInputStream(saved), null), "UTF-8"); if (missing(s).isEmpty()) page = s; }
  }

  static Map<String, String> scripts(String html) throws IOException {
    Map<String, String> m = new LinkedHashMap<>(); Matcher q = SCRIPT.matcher(html);
    while (q.find()) { if (q.group(2) == null || q.group(1).contains("..")) throw new IOException("bez odtlačku: " + q.group(1)); m.put(q.group(1), q.group(2)); }
    return m;
  }

  private boolean have(String path, String v) { return v.equals(packed.get(path)) || new File(dir, v).exists(); }
  private List<String> missing(String html) throws IOException {
    List<String> l = new ArrayList<>(); for (Map.Entry<String, String> e : scripts(html).entrySet()) if (!have(e.getKey(), e.getValue())) l.add(e.getKey()); return l;
  }

  synchronized String page() { return page; }
  /** Hra sa ide spustiť; false = už ju spustil niekto iný. */
  synchronized boolean close() { if (closed) return false; closed = true; return true; }
  synchronized boolean closed() { return closed; }

  /** súbor hry; v = odtlačok z adresy, null pri videách */
  InputStream open(String path, String v) throws IOException {
    if (v != null && v.matches("[0-9a-f]{10}") && !v.equals(packed.get(path))) return new FileInputStream(new File(dir, v));
    return pack.open(path);
  }

  /** Stiahne novú verziu, ak je; true = page() je nová. Pri chybe ostáva doterajšia. */
  boolean update(Progress p) throws IOException {
    HttpURLConnection c = get(PAGE); String html;
    try { html = new String(read(c.getInputStream(), null), "UTF-8"); if (c.getLastModified() < built) return false; } finally { c.disconnect(); }
    if (scripts(html).size() < 50 || !html.contains("</html>")) throw new IOException("neúplná stránka");
    byte[] app = fetch("android/app.js", null); String av = sha(app);      // doplnok appky musí sedieť s hrou
    html = html.replaceFirst("<head>", "<head>\n  <script src=\"app.js?v=" + av + "\"></script>");
    if (!scripts(html).containsKey("app.js")) throw new IOException("stránka bez <head>");
    if (html.equals(page())) return false;
    dir.mkdirs(); if (!have("app.js", av)) write(new File(dir, av), app);
    final List<String> l = missing(html); final long[] n = { 0 }; Map<String, String> m = scripts(html);
    for (int i = 0; i < l.size(); i++) {
      final int k = i; p.at(k, l.size(), n[0]); String f = l.get(i), v = m.get(f);
      byte[] b = fetch(f + "?v=" + v, r -> { n[0] += r; p.at(k, l.size(), n[0]); });
      if (!v.equals(sha(b))) throw new IOException("nesedí odtlačok: " + f);
      write(new File(dir, v), b);
    }
    synchronized (this) {
      if (closed) return false;
      write(saved, html.getBytes("UTF-8")); page = html;
      Set<String> keep = new HashSet<>(m.values()); keep.add(saved.getName());
      File[] all = dir.listFiles(); if (all != null) for (File f : all) if (!keep.contains(f.getName())) f.delete();      // súbory starších verzií
    }
    return true;
  }

  private interface Count { void add(int bytes) throws IOException; }
  private HttpURLConnection get(String path) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(base + path).openConnection();
    c.setConnectTimeout(5000); c.setReadTimeout(10000); c.setUseCaches(false); c.setRequestProperty("Cache-Control", "no-cache"); c.setRequestProperty("User-Agent", "Levice3D");
    if (c.getResponseCode() != 200) { int r = c.getResponseCode(); c.disconnect(); throw new IOException(r + " " + path); }
    return c;
  }
  private byte[] fetch(String path, Count n) throws IOException { HttpURLConnection c = get(path); try { return read(c.getInputStream(), n); } finally { c.disconnect(); } }
  private byte[] read(InputStream in, Count n) throws IOException {
    try (InputStream i = in) {
      ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int r;
      while ((r = i.read(b)) > 0) { if (n != null) { if (closed()) throw new IOException("preskočené"); n.add(r); } o.write(b, 0, r); }
      return o.toByteArray();
    }
  }
  private static void write(File f, byte[] b) throws IOException {
    File t = new File(f.getPath() + ".part"); try (OutputStream o = new FileOutputStream(t)) { o.write(b); }
    if (!t.renameTo(f)) throw new IOException("nedá sa zapísať " + f.getName());
  }
  static String sha(byte[] b) throws IOException {
    try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-1").digest(b)) s.append(String.format("%02x", x)); return s.substring(0, 10); }
    catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
  }
}
