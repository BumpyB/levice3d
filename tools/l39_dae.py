#!/usr/bin/env python3
"""L-39 Albatros zo SketchUp exportu COLLADA (L-39_Plane.dae, prevod Convert3D) → data/l39-model.js.

Model dodal používateľ (2026-12-09). Postava „Stacy“ (štandardná figúrka SketchUpu) sa vynechá.
Podvozok model nemá – zostáva vlastný z src/l39.js.

Súradnice v hre (rovnaké ako doterajší model v src/l39.js): x = doľava, y = hore, z = dopredu,
z = L39_ZCG − d (d = vzdialenosť od hrotu nosa). Výška: hrot kýla v y 2,82 (os motora 1,95 m nad
zemou → celková výška 4,77 m ako skutočný L-39); stred rozpätia v x 0.

Úpravy geometrie:
  * vrcholy sa zvaria (1 mm), trojuholníky v každom súvislom kuse sa otočia súhlasne a navonok
    (SketchUp má miestami obrátené plochy),
  * normály sa vyhladia s lomom 45° – trup zo SketchUpu má prierezy z 8–16 rovných plôch,
    vyhladením nevyzerá hranato, ale nábežné a odtokové hrany a spoje krídla s trupom ostanú ostré,
  * trojuholníky trupu sa rozdelia na diely podľa polohy (trup, krídlo, výškovka, kýl, koncové nádrže),
    aby hra mohla každému dať vlastný náter (UV počíta src/l39.js zo súradníc),
  * kormidlové plochy (krídelká, klapky, výškovky, smerovka) sú samostatné diely – pre každú sa uloží
    závesová os (nábežná hrana plochy).

Formát: pozície Int16 v mm, normály Int8 (×127), trojuholníky bez indexov, base64.

  python3 tools/l39_dae.py /cesta/L-39_Plane.dae data/l39-model.js
"""
import sys, base64, json, xml.etree.ElementTree as ET
from collections import defaultdict, deque
import numpy as np

NS = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
ZCG = 6.2            # L39_ZCG v src/l39.js
FIN_TOP = 2.82       # hrot kýla nad osou motora (výška 4,77 m − 1,95 m)
CREASE = np.cos(np.radians(45))
DROP_MAT = {'material-%d' % i for i in range(4, 10)}          # Stacy (koža, tričko, topánky, vlasy, nohavice)
# diely modelu podľa poradia geometrie v súbore (overené vykreslením, /tmp/levice/dae)
PARTS = {
    'geometry-1': 'body',
    'geometry-2': 'nozzle',
    'geometry-3': 'lens',                      # priesvitné kryty svetiel na prednom konci koncových nádrží
    'geometry-4': 'ail+', 'geometry-5': 'ail+', 'geometry-6': 'ail+',     # krídelko (x > 0 = ľavé) a jeho koncové rebrá
    'geometry-9': 'ail-', 'geometry-10': 'ail-', 'geometry-11': 'ail-',
    'geometry-7': 'flp+', 'geometry-8': 'flp-',
    'geometry-12': 'stab+', 'geometry-13': 'stab-',
    'geometry-14': 'rud',
    'geometry-15': 'intake', 'geometry-16': 'intake',
    'geometry-25': 'frame',                    # rám prekrytu kabíny
    # sklo prekrytu: 24 (zadný), 30 (predný), 27 (čelné), 26 obruby; 23, 28, 29 sú tenké lemy okolo skiel
    'geometry-23': 'glass', 'geometry-24': 'glass', 'geometry-26': 'glass', 'geometry-27': 'glass',
    'geometry-28': 'glass', 'geometry-29': 'glass', 'geometry-30': 'glass',
}


def load(path):
    r = ET.parse(path).getroot()
    geos = {}
    for g in r.iterfind('.//c:library_geometries/c:geometry', NS):
        m = g.find('c:mesh', NS)
        srcs = {s.get('id'): np.array(s.find('c:float_array', NS).text.split(), float)
                .reshape(-1, int(s.find('.//c:accessor', NS).get('stride'))) for s in m.iterfind('c:source', NS)}
        vin = {i.get('semantic'): i.get('source')[1:] for i in m.find('c:vertices', NS).findall('c:input', NS)}
        tr = m.find('c:triangles', NS)
        sem = [(i.get('semantic'), int(i.get('offset'))) for i in tr.findall('c:input', NS)]
        stride = max(o for _, o in sem) + 1
        p = np.array(tr.find('c:p', NS).text.split(), int).reshape(-1, stride)
        off = [o for s, o in sem if s == 'VERTEX'][0]
        geos[g.get('id')] = srcs[vin['POSITION']][p[:, off]]
    out = []

    def walk(n, M):
        for ch in n.findall('c:node', NS):
            mm = ch.find('c:matrix', NS)
            W = M @ (np.array(mm.text.split(), float).reshape(4, 4) if mm is not None else np.eye(4))
            for ig in ch.findall('c:instance_geometry', NS):
                gid = ig.get('url')[1:]
                mt = ig.find('.//c:instance_material', NS).get('target')[1:]
                P = geos[gid]
                Q = (W @ np.c_[P, np.ones(len(P))].T).T[:, :3]
                out.append((gid, mt, Q.reshape(-1, 3, 3)))
            walk(ch, W)
    walk(r.find('.//c:library_visual_scenes/c:visual_scene', NS), np.eye(4))
    return out


def weld(T):
    key = np.round(T.reshape(-1, 3) * 1000).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    return inv.reshape(-1, 3)


def orient(T):
    """Súhlasné otočenie trojuholníkov v súvislých kusoch a otočenie každého kusa navonok."""
    T = T.copy()
    I = weld(T)
    n = len(T)
    edges = defaultdict(list)
    for t in range(n):
        for k in range(3):
            a, b = I[t, k], I[t, (k + 1) % 3]
            edges[(min(a, b), max(a, b))].append((t, a < b))
    flip = np.zeros(n, bool); seen = np.zeros(n, bool); comp = np.full(n, -1)
    nb = defaultdict(list)
    for e, lst in edges.items():
        if len(lst) == 2:
            (t1, d1), (t2, d2) = lst
            nb[t1].append((t2, d1 == d2)); nb[t2].append((t1, d1 == d2))   # rovnaký smer hrany = jeden z nich treba otočiť
    c = 0
    for s in range(n):
        if seen[s]: continue
        seen[s] = True; comp[s] = c; dq = deque([s])
        while dq:
            t = dq.popleft()
            for u, same in nb[t]:
                if seen[u]: continue
                seen[u] = True; comp[u] = c
                flip[u] = flip[t] ^ same
                dq.append(u)
        c += 1
    T[flip] = T[flip][:, [0, 2, 1]]
    # navonok: znamienko objemu kusa (pre otvorené kusy smer normál od ťažiska kusa)
    cr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    for k in range(c):
        m = comp == k
        vol = (T[m, 0] * cr[m]).sum()
        cen = T[m].reshape(-1, 3).mean(0)
        out = ((T[m].mean(1) - cen) * cr[m]).sum()
        sgn = vol if abs(vol) > 1e-6 else out
        if sgn < 0: T[m] = T[m][:, [0, 2, 1]]
    return T, c


def normals(T):
    """Normály rohov vyhladené s lomom CREASE (váha = plocha)."""
    I = weld(T)
    cr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    ln = np.linalg.norm(cr, axis=1, keepdims=True); fn = cr / np.maximum(ln, 1e-12)
    at = defaultdict(list)
    for t in range(len(T)):
        for k in range(3): at[I[t, k]].append(t)
    N = np.zeros((len(T), 3, 3))
    for t in range(len(T)):
        for k in range(3):
            ts = at[I[t, k]]
            f = fn[ts]; ok = (f @ fn[t]) > CREASE
            v = (cr[ts][ok]).sum(0); l = np.linalg.norm(v)
            N[t, k] = v / l if l > 1e-12 else fn[t]
    return N


def hinge(T, axis):
    """Závesová os plochy = nábežná hrana (najmenšie d) na oboch koncoch; axis 0 = rozpätie (x), 1 = výška (y)."""
    P = T.reshape(-1, 3); s = P[:, axis]
    ends = []
    for lo in (True, False):
        e = s.min() if lo else s.max()
        if axis == 0: e = (np.abs(s).min() if lo else np.abs(s).max()) * np.sign(s.mean())
        E = P[np.abs(s - e) < .03]
        d = ZCG - E[:, 2]; le = E[d < d.min() + .03]
        ends.append([float(e) if axis == 0 else float(le[:, 0].mean()), float(le[:, 1].mean()) if axis == 0 else float(e),
                     float(le[:, 2].max())])
    return ends            # [vnútorný/spodný koniec, vonkajší/horný koniec]


def classify(T):
    c = T.mean(1); x, y, d = np.abs(c[:, 0]), c[:, 1], ZCG - c[:, 2]
    kind = np.full(len(T), 'fuse', dtype=object)
    kind[(d > 4.9) & (d < 9.0) & (y < -.15) & (x > .64)] = 'wing'
    kind[(d > 10.3) & (y > .18) & (y < .62) & (x > .56)] = 'stab'
    kind[(d > 8.6) & (y > .74) & (x < .16)] = 'fin'
    kind[x > 4.36] = 'tank'
    return kind


def enc(T, N):
    p = np.clip(np.round(T.reshape(-1) * 1000), -32767, 32767).astype('<i2')
    n = np.clip(np.round(N.reshape(-1) * 127), -127, 127).astype('i1')
    return {'n': int(len(T)), 'p': base64.b64encode(p.tobytes()).decode(), 'q': base64.b64encode(n.tobytes()).decode()}


def main(src, dst):
    parts = load(src)
    body = [Q for g, m, Q in parts if g == 'geometry-1'][0]
    xc = (body[:, :, 0].min() + body[:, :, 0].max()) / 2
    yo = body[:, :, 1].max() - FIN_TOP

    def tf(Q):
        Q = Q.copy(); Q[:, :, 0] -= xc; Q[:, :, 1] -= yo; Q[:, :, 2] += ZCG; return Q   # z DAE = −d
    groups = defaultdict(list)
    for g, m, Q in parts:
        if m in DROP_MAT or g not in PARTS: continue
        groups[PARTS[g]].append(tf(Q))
    out = {'parts': {}, 'hinge': {}}
    for name, lst in groups.items():
        T = np.concatenate(lst)
        a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
        T = T[a > 1e-8]                               # zdegenerované trojuholníky
        T, nc = orient(T)
        N = normals(T)
        if name == 'body':
            K = classify(T)
            for k in ('fuse', 'wing', 'stab', 'fin', 'tank'):
                m = K == k; out['parts'][k] = enc(T[m], N[m])
                print(k, int(m.sum()))
        else:
            out['parts'][name] = enc(T, N)
            print(name, len(T), 'kusov', nc)
        if name[:3] in ('ail', 'flp') or name[:4] == 'stab':
            out['hinge'][name] = [[round(v, 4) for v in p] for p in hinge(T, 0)]
        elif name == 'rud':
            out['hinge'][name] = [[round(v, 4) for v in p] for p in hinge(T, 1)]
    P = groups['nozzle'][0].reshape(-1, 3)
    out['nozzle'] = {'x': round(float(P[:, 0].mean()), 4), 'y': round(float((P[:, 1].min() + P[:, 1].max()) / 2), 4),
                     'r': round(float((P[:, 1].max() - P[:, 1].min()) / 2), 4),
                     'd0': round(float(ZCG - P[:, 2].max()), 4), 'd1': round(float(ZCG - P[:, 2].min()), 4)}
    print('hinge', json.dumps(out['hinge']), 'nozzle', out['nozzle'])
    with open(dst, 'w') as f:
        f.write('// L-39 Albatros: model zo SketchUpu (L-39_Plane.dae) prevedený tools/l39_dae.py – pozície Int16 v mm, normály Int8\n')
        f.write('window.LEVICE_L39=' + json.dumps(out, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
