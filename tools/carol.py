#!/usr/bin/env python3
"""Vianočná verzia hudby úvodu → data/music-carol.js: „Rolničky“ (Jingle Bells, J. L. Pierpont, 1857 – voľné dielo).

Znie tými istými nástrojmi ako hudba úvodu (data/music-menu.js, „Hurikán“ s harmonikou):
  - bicie sú 4 takty vybrané z tej nahrávky (oddelenie úderov od tónov mediánovým filtrom), preto má koleda aj jej tempo 126,15 BPM,
  - harmonika a ľavá ruka „um-pa“ používajú ten istý recept (jazýčky, formant mechu, dozvuk), ktorým vznikla.
Tónina E dur je paralelná k cis mol pôvodnej skladby, takže zvyšky tónov v bicích neruší.

  python3 tools/carol.py [výstup.wav]      (treba numpy, scipy a ffmpeg)
"""
import base64, re, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import median_filter
from scipy.signal import butter, fftconvolve, istft, lfilter, stft

ROOT = Path(__file__).resolve().parent.parent
TMP = Path('/tmp/levice/koleda'); TMP.mkdir(parents=True, exist_ok=True)
SR, BPM, PHASE, BAR0 = 44100, 126.15, .05877, 4      # tempo a začiatok prvého taktu v pôvodnej nahrávke (odmerané), odkiaľ sa berú bicie
BEAT = 60 / BPM
rng = np.random.default_rng(1224)

def drums():
    """4 takty bicích z hudby úvodu, stereo."""
    b64 = re.search(r'b64:\s*"([^"]+)"', (ROOT / 'data/music-menu.js').read_text()).group(1)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         input=base64.b64decode(b64), capture_output=True, check=True).stdout
    x, out = np.frombuffer(raw, np.float32).reshape(-1, 2).T, []
    for c in x:
        _, _, S = stft(c, SR, nperseg=2048, noverlap=1536); M = np.abs(S)
        H, P = median_filter(M, (1, 31)), median_filter(M, (25, 1))
        _, y = istft(S * P**2 / (P**2 + (1.6 * H)**2 + 1e-12), SR, nperseg=2048, noverlap=1536); out.append(y[:len(c)])
    a = int((PHASE + BAR0 * 4 * BEAT - .012) * SR); n = int(16 * BEAT * SR); f = 400       # 12 ms pred dobou, nech sa neodsekne nábeh úderu
    y = np.array(out)[:, a:a + n + f].copy(); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f)
    return y, float(np.sqrt((x**2).mean()))

def reeds(midi, env, det, wt, bright=1.):
    """Jazýčky harmoniky – rovnaké ako v hudbe úvodu."""
    out = np.zeros(len(env))
    for dc, w in zip(det, wt):
        f = 440 * 2**((midi - 69 + dc / 100) / 12); ph = 2 * np.pi * np.cumsum(f) / SR + rng.random() * 6.28
        for h in range(1, 26):
            out += w * (f * h < 11000) / h**.85 * (1. if h % 2 else .55) * bright**(h / 8) * np.sin(h * ph)
    return out * env

# melódia: (stupeň, dĺžka v dobách); do = E4
S_, L_, T_, D, R, M, F, S, L = -5, -3, -1, 0, 2, 4, 5, 7, 9
q = lambda *p: [(x, 1) for x in p]
VERSE = [q(S_, M, R, D), [(S_, 3), (S_, .5), (S_, .5)], q(S_, M, R, D), [(L_, 3), (L_, 1)], q(L_, F, M, R), [(T_, 4)], q(S, S, F, R), [(M, 4)],
         q(S_, M, R, D), [(S_, 4)], q(S_, M, R, D), [(L_, 3), (L_, 1)], q(L_, F, M, R), q(S, S, S, S), q(L, S, F, R), [(D, 2), (S, 2)]]
A = [[(M, 1), (M, 1), (M, 2)]] * 2 + [[(M, 1), (S, 1), (D, 1.5), (R, .5)], [(M, 4)]]
B = [[(F, 1), (F, 1), (F, 1.5), (F, .5)], [(F, 1), (M, 1), (M, 1), (M, .5), (M, .5)]]
CHORUS = A + B + [q(M, R, R, M), [(R, 2), (S, 2)]] + A + B + [q(S, S, F, R), [(D, 4)]]
I, IV, V, II = (0, 4, 7), (5, 9, 12), (7, 11, 14), (2, 6, 9)      # II = durový akord na 2. stupni pred V
CH = [I] * 2 + [I] * 3 + [IV, IV, V, V, I] + [I] * 3 + [IV, IV, V, V, I] + [I] * 4 + [IV, I, II, V] + [I] * 4 + [IV, I, V, I]
SONG = [[]] * 2 + VERSE + CHORUS      # 2 takty predohry len s ľavou rukou a bicími
SCALE = [0, 2, 4, 5, 7, 9, 11]
E4 = 64

def under(d):      # diatonická tercia pod tónom (druhý hlas v refréne)
    n = SCALE.index(d % 12) + 7 * (d // 12) - 2; return SCALE[n % 7] + 12 * (n // 7)

def render(out):
    assert len(CH) == len(SONG) and all(not b or sum(l for _, l in b) == 4 for b in SONG)
    dr, ref = drums(); N = int(round(len(SONG) * 4 * BEAT * SR)); EXT = int(2 * SR); W = N + EXT      # presah dozvuku sa vráti na začiatok
    ts = np.arange(W)
    midi, env, harm, henv = np.full(W, 64.), np.zeros(W), np.full(W, 60.), np.zeros(W)
    pos = 0.
    for i, bar in enumerate(SONG):
        p = i * 4.
        for d, l in bar:
            a, b = int(p * BEAT * SR), int((p + l) * BEAT * SR); e = b - int((.055 if l < 2 else .11) * SR)
            acc = 1.08 if p % 2 == 0 else .95
            midi[a:b] = E4 + d; env[a:e] = acc * np.linspace(1, .82 if l > 1 else .92, e - a)
            if i >= 26: harm[a:b] = E4 + under(d); henv[a:e] = env[a:e]      # druhá polovica refrénu dvojhlasne
            p += l
    ae = np.exp(-1 / (.012 * SR)); smooth = lambda x: lfilter([1 - ae], [1, -ae], x); env, henv = smooth(env), smooth(henv)
    trem = 1 + .025 * np.sin(2 * np.pi * 5.2 * ts / SR)
    lead = reeds(midi, env * trem, [0, 2.5, -2], [1, .6, .5]) + .45 * reeds(midi - 12, env, [0], [1], .8) + .5 * reeds(harm, henv * trem, [0, 2], [1, .5], .9)
    b, a = butter(2, [700 / (SR / 2), 1800 / (SR / 2)], 'band'); lead = lead + .6 * lfilter(b, a, lead)
    b, a = butter(2, 7000 / (SR / 2)); lead = lfilter(b, a, lead); lead /= np.abs(lead).max()
    left = np.zeros(W)
    for k in range(len(SONG) * 4):
        c = CH[k // 4]; s0, s1 = int(k * BEAT * SR), int((k + 1) * BEAT * SR); n = s1 - s0; t = np.arange(n)
        root = 40 + (c[0] if k % 2 == 0 else c[2]) % 12; root -= 12 if root > 47 else 0      # „um“: základ a kvinta striedavo
        left[s0:s1] += .9 * reeds(np.full(n, float(root)), np.minimum(1, t / (.01 * SR)) * np.exp(-t / (.09 * SR)) * (t < n * .45), [0, 1.5], [1, .6])
        h = n // 2; t = np.arange(n - h); e2 = np.minimum(1, t / (.008 * SR)) * np.exp(-t / (.07 * SR)) * (t < n * .4)
        for iv in c: m = 64 + iv % 12; left[s0 + h:s1] += .35 * reeds(np.full(n - h, float(m - (12 if m > 67 else 0))), e2, [0, 1.5], [1, .6])      # „pa“: akord
    left /= np.abs(left).max()
    def verb(x, wet):
        n = int(1.6 * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (.25 * SR)); return x + wet * fftconvolve(x, ir / np.sqrt((ir**2).sum()))[:len(x)]
    lead, left = verb(lead, .22), verb(left, .12)
    D2 = np.zeros((2, W)); loop = 16 * BEAT * SR
    for k in range(int(np.ceil(N / loop))):
        a = int(k * loop) - int(.012 * SR) ; s = max(0, -a); e = min(W, a + dr.shape[1]); D2[:, a + s:e] += dr[:, s:e - a]
    D2[:, N:] = 0
    mix = .72 * D2 / np.abs(D2).max() + np.array([.42 * lead + .24 * left, .39 * lead + .21 * left])
    mix[:, :EXT] += mix[:, N:]; mix = mix[:, :N]
    mix *= .7 * ref / np.sqrt((mix**2).mean()); pk = np.abs(mix).max()      # o 3 dB tichšia než hudba úvodu, aby sa neorezávali údery; dorovná ju hlasitosť v src/menu-music.js
    if pk > .95: mix = np.where(np.abs(mix) > .7, np.sign(mix) * (.7 + .25 * np.tanh((np.abs(mix) - .7) / .25)), mix)
    wav = out or TMP / 'koleda.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', str(wav)], input=mix.T.astype(np.float32).tobytes(), check=True)
    mp3 = TMP / 'koleda.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-b:a', '112k', str(mp3)], check=True); data = mp3.read_bytes()
    (ROOT / 'data/music-carol.js').write_text(f'/* hudba úvodu v zime: „Rolničky“ (Jingle Bells, 1857, voľné dielo) hrané nástrojmi hudby úvodu ({N/SR:.1f} s, slučka); vyrába tools/carol.py */\n'
        'window.LEVICE_CAROL_MUSIC={name:"Rolničky (harmonika)",mime:"audio/mpeg",b64:"' + base64.b64encode(data).decode() + '"};\n')
    print(f'{N/SR:.2f} s, {len(data)/1e6:.2f} MB, špička {pk:.2f}, orezané {(np.abs(mix)>.7).mean()*100:.2f} % vzoriek')

render(sys.argv[1] if len(sys.argv) > 1 else None)
