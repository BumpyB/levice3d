#!/usr/bin/env python3
"""Zostaví Android appku: dist/levice-3d.apk (bez Gradle, stačia nástroje z Android SDK).

Použitie:  python3 tools/apk.py [--install]      --install ju nahrá aj do telefónu pripojeného cez USB (ladenie USB musí byť zapnuté)

Appka je tenký obal (android/java): WebView, ktorý hrá súbory hry z balíka alebo novšie, ktoré si pred spustením stiahne z webu (Updater.java); novú APK treba len pri zmene obalu alebo videí. Hra sa nekopíruje do repozitára, len do dočasného priečinka.
SDK:  ANDROID_HOME alebo ~/Android/Sdk; treba platforms/android-35, build-tools/35.0.1, na --install platform-tools.
Kľúč: ~/Android/levice3d.keystore (vytvorí sa sám, heslo je vedľa v levice3d.pass). Telefón prijme novú verziu cez starú len s tým istým
      kľúčom – odlož si ho a nedávaj ho do repozitára.
"""
import hashlib, os, re, secrets, shutil, subprocess, sys, tempfile, time, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / 'android'
SDK = Path(os.environ.get('ANDROID_HOME') or Path.home() / 'Android/Sdk')
BT, JAR = SDK / 'build-tools/35.0.1', SDK / 'platforms/android-35/android.jar'
JDK = next((p for p in [Path(os.environ.get('JAVA_HOME', '/x')), Path('/usr/lib/jvm/java-21-openjdk-amd64'), Path('/usr/lib/jvm/java-17-openjdk-amd64')] if (p / 'bin/javac').exists()), None)
KS, PW = Path.home() / 'Android/levice3d.keystore', Path.home() / 'Android/levice3d.pass'


def run(*a):
    env = dict(os.environ, **({'JAVA_HOME': str(JDK), 'PATH': f'{JDK}/bin:' + os.environ['PATH']} if JDK else {}))
    subprocess.run([str(x) for x in a], check=True, env=env)


def key():
    if KS.exists() != PW.exists():
        sys.exit(f'Chýba jeden z dvojice {KS}, {PW} – obnov ho zo zálohy; s novým kľúčom by sa stará appka musela najprv odinštalovať.')
    if KS.exists():
        return
    fd = os.open(PW, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    os.write(fd, secrets.token_urlsafe(24).encode()); os.close(fd)
    run('keytool', '-genkeypair', '-keystore', KS, '-storetype', 'PKCS12', '-storepass:file', PW, '-alias', 'levice3d', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '12000', '-dname', 'CN=Levice 3D')
    KS.chmod(0o600)


def main():
    for p in (BT / 'aapt2', JAR):
        if not p.exists():
            sys.exit(f'Chýba {p} – pozri hlavičku skriptu')
    key()
    tmp = Path(tempfile.mkdtemp(prefix='levice-apk-'))
    try:
        game = tmp / 'assets/hra'; game.mkdir(parents=True)
        html = (ROOT / 'levice-3d.html').read_text(encoding='utf-8')
        html, n = re.subn(r'<head>', '<head>\n  <script src="app.js"></script>', html, count=1)
        if n != 1:
            sys.exit('V levice-3d.html sa nenašlo <head>')
        for s in re.findall(r'<script src="([^"]+)"', html):
            if s != 'app.js' and not (ROOT / s).exists():
                sys.exit('Chýba skript ' + s)
        # odtlačky ako v pages.yml: podľa nich appka spozná, ktoré súbory sú na webe novšie (Updater.java)
        sha = lambda s: hashlib.sha1((A / s if s == 'app.js' else ROOT / s).read_bytes()).hexdigest()[:10]
        html = re.sub(r'<script src="([^"?]+)"></script>', lambda m: f'<script src="{m[1]}?v={sha(m[1])}"></script>', html)
        (game / 'levice-3d.html').write_text(html, encoding='utf-8')
        shutil.copy(A / 'app.js', game)
        for d in ('src', 'lib', 'data', 'media'):
            shutil.copytree(ROOT / d, game / d)
        run(BT / 'aapt2', 'compile', '--dir', A / 'res', '-o', tmp / 'res.zip')
        code = int(time.time() // 60 - 29000000)      # minúty: každé zostavenie má vyššie číslo; MainActivity z neho počíta čas zostavenia
        run(BT / 'aapt2', 'link', '-o', tmp / 'a.apk', '-I', JAR, '--manifest', A / 'AndroidManifest.xml', '-A', tmp / 'assets', '--min-sdk-version', '26', '--target-sdk-version', '35',
            '--version-code', code, '--version-name', time.strftime('%Y.%m.%d'), tmp / 'res.zip')
        (tmp / 'cls').mkdir(); (tmp / 'dex').mkdir()
        run('javac', '-nowarn', '-Xlint:-options', '-source', '8', '-target', '8', '-encoding', 'UTF-8', '-bootclasspath', f'{JAR}:{BT}/core-lambda-stubs.jar', '-d', tmp / 'cls', *(A / 'java').rglob('*.java'))
        run(BT / 'd8', '--release', '--min-api', '26', '--lib', JAR, '--output', tmp / 'dex', *(tmp / 'cls').rglob('*.class'))
        with zipfile.ZipFile(tmp / 'a.apk', 'a', zipfile.ZIP_DEFLATED) as z:
            z.write(tmp / 'dex/classes.dex', 'classes.dex')
        run(BT / 'zipalign', '-f', '4', tmp / 'a.apk', tmp / 'b.apk')
        out = ROOT / 'dist/levice-3d.apk'; out.parent.mkdir(exist_ok=True)
        run(BT / 'apksigner', 'sign', '--ks', KS, '--ks-pass', f'file:{PW}', '--ks-key-alias', 'levice3d', '--v4-signing-enabled', 'false', '--out', out, tmp / 'b.apk')
        print(f'{out}  {out.stat().st_size / 1e6:.1f} MB, verzia {code}')
    finally:
        shutil.rmtree(tmp)
    if '--install' in sys.argv:
        run(SDK / 'platform-tools/adb', 'install', '-r', out)


main()
