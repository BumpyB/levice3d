#!/usr/bin/env python3
"""Zvuky mesta, nárazov a krokov → data/sfx-city.js (mp3 v base64, prehráva src/city-sound.js).

Použitie:  python3 tools/city_sounds.py <priečinok s nahrávkami>
Nahrávky sú z Freesoundu, od Kenneyho a z OpenGameArt v úprave projektu Streets of Prague (public/audio, zoznam v jeho SOURCES.md):
  CC0:        nárazy PauliusI, softwalls, squareal, RichieMcMullen, Pól, j1987, jawbutch, JonasTisell; ruch noci TRP, drozd nigelcoop,
              vtáky rionka; kroky Kenney a TinyWorlds
  CC BY 4.0:  ťažký náraz „metal crash 4 heavy“ Halleck, ťuknutia do karosérie j_soundeffects, doprava aUREa
  CC BY 3.0:  dav vonfleisch
Autorov CC BY uvádza menu hry (levice-3d.html). Slučky majú koniec prelnutý do začiatku a na konci 0,3 s zo začiatku navyše,
aby ich mp3 neprerušilo: hra opakuje úsek 0,15 – 0,15 + dĺžka.
"""
import base64, json, subprocess, sys
from pathlib import Path
import numpy as np

SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'data' / 'sfx-city.js'
SR = 32000

def load(name):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(SRC / name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4').astype(float)

def mp3(x, kbps):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                        '-b:a', f'{kbps}k', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True)
    return base64.b64encode(r.stdout).decode()

def hit(x, level, win, tail=None):
    """hlasitosť podľa najsilnejšieho okna, špička najviac 0,95"""
    if tail:
        x = x[:int(tail * SR)].copy(); n = int(.15 * SR); x[-n:] *= np.linspace(1, 0, n)
    w = max(1, int(win * SR)); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same').max())
    return x * min(level / e, .95 / np.abs(x).max())

def loop(x, sec, fade=1.5):
    n, f = int(sec * SR), int(fade * SR); x = x[:n + f]; n = len(x) - f
    y = x[:n].copy(); t = np.linspace(0, np.pi / 2, f); y[:f] = x[:f] * np.sin(t) + x[n:] * np.cos(t)
    y *= .05 / np.sqrt((y * y).mean()); y = np.clip(y, -.95, .95)
    return np.concatenate([y, y[:int(.3 * SR)]]), n / SR

out, loops = {}, {}
for key, name, tail in [('car1', 'crash-car-1', 2.2), ('car2', 'crash-car-2', 2.2), ('car3', 'crash-car-3', 1.8), ('mid', 'crash-mid', 1.8),
                        ('heavy', 'crash-heavy', 2.1), ('metal', 'crash-metal', 1.6), ('plast', 'crash-plastic', None), ('bump1', 'bump-1', None),
                        ('bump2', 'bump-2', None), ('bump3', 'bump-3', None), ('door', 'bump-door', None), ('body1', 'body-1', None), ('body2', 'body-2', None)]:
    out[key] = mp3(hit(load(name + '.m4a'), .16, .2, tail), 56)
for key, name, sec in [('garden', 'amb-garden', 23), ('drozd', 'amb-blackbird', 34), ('noc', 'amb-night', 24), ('auta', 'amb-traffic', 28), ('dav', 'amb-crowd', 28)]:
    y, L = loop(load(name + '.m4a'), sec); out[key] = mp3(y, 48); loops[key] = round(L, 4)
# banka krokov: 6× tvrdý povrch a dopad po 0,25 s, potom 5× tráva, 5× sneh a štrk po 0,5 s
b = load('footfalls.wav'); at = 0.
for key, n, d in [('tvrd', 6, .25), ('dopad', 1, .25), ('trava', 5, .5), ('sneh', 5, .5), ('strk', 1, .5)]:
    for i in range(n):
        out[f'{key}{i}'] = mp3(hit(b[int(at * SR):int((at + d) * SR)], .12, .06), 56); at += d
txt = '/* nárazy, ruch mesta, vtáky a kroky – tools/city_sounds.py (Freesound, Kenney, TinyWorlds; CC0, CC BY 3.0 a 4.0) */\n'
OUT.write_text(txt + 'window.LEVICE_SFX_CITY=' + json.dumps({'loops': loops, 'b64': out}, separators=(',', ':')) + ';\n', encoding='utf8')
print(len(out), 'zvukov', OUT.stat().st_size // 1024, 'kB', loops)
