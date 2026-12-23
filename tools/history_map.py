#!/usr/bin/env python3
"""Historická zástavba okolia Levíc z mapy III. vojenského mapovania (reambulované listy z rokov 1920–1934).

Zdroj: ZBGIS, služba HM_III_VM (MO SR – Topografický ústav Banská Bystrica, Stavebná fakulta STU, GKÚ Bratislava).
Budovy sú na mape čierne plné bloky. Skript ich oddelí od čiar a písma (prah + morfologické otvorenie), bloky rozdelí
na domy (obdĺžnik so smerom podľa okolia) a uloží ich do data/history.js spolu so zmenšenou mapou pre minimapu.
Je to strojový odhad: niekoľko hrubých písmen a násypov ostane ako domček, spojené rady domov sú rozdelené približne.

Použitie:  python3 tools/history_map.py [--cache priečinok] [--bld budovy.json] [--view náhľad.jpg]
"""
import argparse, base64, json, math, os, sys, time, urllib.request
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT0, LON0 = 48.21632, 18.60009                      # stred mapy hry (project() v src/util.js)
ML, MO = 111320.0, 111320.0 * math.cos(math.radians(LAT0))
X0, Z0, T, NI, NJ = -10500, -4250, 2500, 6, 5         # výrez: 6 × 5 dielov po 2,5 km (Hron od Kalnej po Šarovce, Levice a juh)
PX = 1.25                                            # m na bod pri rozpoznávaní
MAP_M = 5.0                                          # m na bod uloženej mapy


def tile(cache, i, j):
    p = os.path.join(cache, f't_{i}_{j}.png')
    if not (os.path.exists(p) and os.path.getsize(p) > 5000):
        x0, z0 = X0 + i * T, Z0 + j * T
        b = f'{LON0 + x0 / MO},{LAT0 - (z0 + T) / ML},{LON0 + (x0 + T) / MO},{LAT0 - z0 / ML}'
        w = 3000; h = round(w * MO / ML)              # služba drží pomer strán v stupňoch, preto nerovnaké rozlíšenie osí
        u = (f'https://zbgis.skgeodesy.sk/zbgis/rest/services/HM_III_VM/MapServer/export?bbox={b}&bboxSR=4326&imageSR=4326'
             f'&size={w},{h}&format=png&transparent=false&f=image')
        d = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'levice-tool/1.0'}), timeout=90).read()
        if d[:4] != b'\x89PNG': sys.exit(f'diel {i},{j}: služba nevrátila obrázok')
        open(p, 'wb').write(d); time.sleep(.4)
    im = cv2.imread(p)
    if im is None: sys.exit(f'diel {i},{j}: nečitateľný obrázok')
    n = int(T / PX)
    return cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA)


def solid(im):
    """plné čierne plochy bez čiar: západný list (žltkastý papier) má hrubšie čiary, preto väčšie jadro otvorenia"""
    bw = (im.max(axis=2) < 85).astype(np.uint8); ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    a = cv2.morphologyEx(bw, cv2.MORPH_OPEN, ell(7)); b = cv2.dilate(cv2.morphologyEx(bw, cv2.MORPH_OPEN, ell(9)), ell(5)) & a
    s = cv2.resize(im, None, fx=1 / 40, fy=1 / 40, interpolation=cv2.INTER_AREA).astype(np.int16); west = (s[:, :, 1] - s[:, :, 0] > 27).astype(np.uint8)   # G − B: žltkastý papier
    west = cv2.resize(cv2.medianBlur(west, 5), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_NEAREST)
    return np.where(west > 0, b, a).astype(np.uint8)


def houses(op):
    """zoznam (cx, cz, dĺžka, šírka, uhol) v bodoch obrázka"""
    n, lab, st, _ = cv2.connectedComponentsWithStats(op, connectivity=4)
    out = []
    for c in range(1, n):
        x, y, w, h, a = st[c]
        if a < 44: continue
        P = 3; m = np.zeros((h + 2 * P, w + 2 * P), np.uint8); m[P:P + h, P:P + w] = (lab[y:y + h, x:x + w] == c)
        src = m.copy(); ys, xs = np.nonzero(src); (_, (rw, rh), ang) = cv2.minAreaRect(np.column_stack([xs, ys]).astype(np.float32))
        base = math.radians(ang + (90 if rh > rw else 0))
        inside = lambda q, r: 0 <= int(round(r)) < m.shape[0] and 0 <= int(round(q)) < m.shape[1] and m[int(round(r)), int(round(q))]
        for _k in range(400):
            dt = cv2.distanceTransform(m, cv2.DIST_L2, 3); _, r, _, (px, py) = cv2.minMaxLoc(dt)
            if r < 2.8: break
            R = int(max(9, 2.4 * r)); y0, y1, x0, x1 = max(0, py - R), py + R + 1, max(0, px - R), px + R + 1
            yy, xx = np.nonzero(src[y0:y1, x0:x1]); xx = xx + x0 - px; yy = yy + y0 - py
            k = xx * xx + yy * yy <= R * R; xx, yy = xx[k], yy[k]; an = base
            if len(xx) > 12:
                C = np.cov(np.vstack([xx, yy])); ev, V = np.linalg.eigh(C)
                if ev[1] > 1.35 * max(ev[0], 1e-6): an = math.atan2(V[1, 1], V[0, 1])
            ux, uy = math.cos(an), math.sin(an)
            def reach(dx, dy, lim):
                t = 0
                while t < lim and inside(px + dx * (t + 1), py + dy * (t + 1)): t += 1
                return t + .5
            a1, a2, b1, b2 = reach(ux, uy, 7), reach(-ux, -uy, 7), reach(-uy, ux, 6), reach(uy, -ux, 6)
            L, W = a1 + a2, b1 + b2; cx = px + ux * (a1 - a2) / 2 - uy * (b1 - b2) / 2; cy = py + uy * (a1 - a2) / 2 + ux * (b1 - b2) / 2
            box = cv2.boxPoints(((cx, cy), (L + 2, W + 2), math.degrees(an))); cv2.fillPoly(m, [np.round(box).astype(np.int32)], 0); m[py, px] = 0
            if L * W < 34 or min(L, W) < 5: continue
            if W > L: L, W, an = W, L, an + math.pi / 2
            out.append((x - P + cx, y - P + cy, L, W, an))
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cache', default='/tmp/levice/hist/vm'); ap.add_argument('--view'); ap.add_argument('--bld'); A = ap.parse_args()
    os.makedirs(A.cache, exist_ok=True); n = int(T / PX); big = np.zeros((NJ * n, NI * n, 3), np.uint8)
    for j in range(NJ):
        for i in range(NI): big[j * n:(j + 1) * n, i * n:(i + 1) * n] = tile(A.cache, i, j)
    print('mapa', big.shape)
    H = []; O = 80
    for j in range(NJ):
        for i in range(NI):
            y0, y1, x0, x1 = max(0, j * n - O), min(big.shape[0], (j + 1) * n + O), max(0, i * n - O), min(big.shape[1], (i + 1) * n + O)
            k = 0
            for cx, cy, L, W, an in houses(solid(big[y0:y1, x0:x1])):
                gx, gy = cx + x0, cy + y0
                if i * n <= gx < (i + 1) * n and j * n <= gy < (j + 1) * n: H.append((X0 + gx * PX, Z0 + gy * PX, L * PX, W * PX, an)); k += 1
            print(i, j, k, flush=True)
    H = np.array(H)
    # osamelé drobné škvrny (značky stromov, písmo, násypy) preč: aspoň jeden sused do 45 m alebo väčší objekt
    keep = np.ones(len(H), bool); cell = {}
    for k, h in enumerate(H): cell.setdefault((int(h[0] // 45), int(h[1] // 45)), []).append(k)
    for k, h in enumerate(H):
        if h[2] * h[3] > 110: continue
        c = (int(h[0] // 45), int(h[1] // 45)); near = [q for a in (-1, 0, 1) for b in (-1, 0, 1) for q in cell.get((c[0] + a, c[1] + b), []) if q != k and math.hypot(H[q][0] - h[0], H[q][1] - h[1]) < 45]
        if len(near) < 2: keep[k] = False
    # --bld: JSON so stredmi dnešných budov [[x, z], …] (z hry: WORLD.buildings) – obce ostali na svojich miestach, čo je ďalej než 45 m, býva písmo alebo značka
    if A.bld:
        g = {}
        for x, z in json.load(open(A.bld)): g.setdefault((int(x // 45), int(z // 45)), []).append((x, z))
        for k, h in enumerate(H):
            c = (int(h[0] // 45), int(h[1] // 45)); keep[k] &= any(math.hypot(x - h[0], z - h[1]) < 45 for a in (-1, 0, 1) for b in (-1, 0, 1) for x, z in g.get((c[0] + a, c[1] + b), []))
    H = H[keep]; print('domov', len(H), 'vyradených', int((~keep).sum()))
    b = np.zeros((len(H), 5), '<i2'); b[:, 0] = np.round(H[:, 0] - X0) ; b[:, 1] = np.round(H[:, 1] - Z0); b[:, 2] = np.round(H[:, 2] * 10); b[:, 3] = np.round(H[:, 3] * 10); b[:, 4] = np.round((H[:, 4] % math.pi) * 1000)
    s = cv2.resize(big, None, fx=PX / MAP_M, fy=PX / MAP_M, interpolation=cv2.INTER_AREA); ok, jp = cv2.imencode('.webp', s, [cv2.IMWRITE_WEBP_QUALITY, 38]); assert ok
    D = dict(x0=X0, z0=Z0, w=NI * T, h=NJ * T, n=len(H), houses=base64.b64encode(b.tobytes()).decode(), map='data:image/webp;base64,' + base64.b64encode(jp.tobytes()).decode())
    f = os.path.join(ROOT, 'data', 'history.js')
    open(f, 'w', encoding='utf-8').write('/* zástavba okolia Levíc z mapy III. vojenského mapovania, reambulácia 1920–1934 (ZBGIS HM_III_VM: MO SR – TOPÚ Banská Bystrica, SvF STU, GKÚ Bratislava); tools/history_map.py */\nwindow.LEVICE_HISTORY=' + json.dumps(D, separators=(',', ':')) + ';\n')
    print('uložené', os.path.getsize(f) // 1024, 'KB, mapa', len(jp) // 1024, 'KB')
    if A.view:
        v = big.copy()
        for h in H:
            q = cv2.boxPoints((((h[0] - X0) / PX, (h[1] - Z0) / PX), (h[2] / PX, h[3] / PX), math.degrees(h[4]))); cv2.polylines(v, [np.round(q).astype(np.int32)], True, (0, 0, 255), 1)
        cx, cy = int((505 - X0) / PX), int((-421 - Z0) / PX); cv2.imwrite(A.view, v[cy - 500:cy + 500, cx - 650:cx + 650], [cv2.IMWRITE_JPEG_QUALITY, 90])


if __name__ == '__main__': main()
