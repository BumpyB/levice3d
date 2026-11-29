#!/usr/bin/env python3
"""Vrtuľník Mi-8 zo SketchUp exportu COLLADA (Helicopter1.zip → model.dae + textúry .tga)
→ zjednodušený model (~2 000 trojuholníkov) s farbami plôch prenesenými z textúr → data/heli-mi8.js.

Postup: každý diel sa zvarí (vrcholy do 1 mm) a zjednoduší kvadrikovým zjednodušením (pyfqmr) na vlastný
cieľový počet trojuholníkov; rohy nových trojuholníkov dostanú plošne vážený
priemer farieb blízkych pôvodných plôch (priemer textúry na ploche). Listy rotorov sú nahradené kvádrami (rovnaký polomer a šírka listu).
Potrebuje balík pyfqmr (napr. vo venv: pip install pyfqmr numpy pillow).
Súradnice v hre: x = doľava, y = hore, z = dopredu (predok modelu +z), počiatok = os hlavného rotora.

  python3 tools/heli_mi8.py /cesta/model.dae data/heli-mi8.js [police|original]
(police = náter ako policajná Felicia – biela so zeleným pásom, nápis POLÍCIA; original = bielo-modrý z modelu)
"""
import sys, os, base64, json, xml.etree.ElementTree as ET
import numpy as np
from PIL import Image

NS = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
DROP = ('Lisanne', '_0', 'Mi_8_cabina_', 'Mi_8_suelo_', 'Mi_8_pared_', 'Mi_8_fuselage_toberas_interior')  # postava, duplicitné nádrže, vnútro
ROTOR_BLADES, ROTOR_HUB = 'rotor_elices_superior', ('rotor_elices_superior02', 'base_rotor_superior')
TAIL_BLADES, TAIL_HUB = 'elices_traseras', ('rotor_trasero', 'rotor_trasero01')
MIN_PIECE = .15   # m – menšie samostatné súčiastky sa vynechajú
# cieľový počet trojuholníkov dielu podľa časti názvu; prvá zhoda vyhráva (malé diely ostanú, ak sú menšie)
TARGET = [('Mi_8_fuselage_puerta_trasera', 24), ('Mi_8_fuselage_puerta', 16), ('Mi_8_fuselage_ventana', 12),
          ('Mi_8_fuselage_depositos', 90), ('Mi_8_fuselage_toberas', 60), ('Mi_8_fuselage_alerones', 24),
          ('Mi_8_fuselage', 1150), ('Box01', 110), ('neumaticos', 72), ('rueda', 24), ('ventanas_circulares', 60),
          ('cristal', 8), ('ventana_frontal', 10), ('rotor_elices_superior02', 60), ('base_rotor', 24),
          ('rotor_trasero', 24), ('', 40)]


def load(path):
    r = ET.parse(path).getroot()
    base = os.path.dirname(path)
    imgs = {i.get('id'): os.path.join(base, i.find('c:init_from', NS).text) for i in r.iterfind('.//c:library_images/c:image', NS)}
    eff = {}
    for e in r.iterfind('.//c:library_effects/c:effect', NS):
        col = e.find('.//c:diffuse/c:color', NS)
        if col is not None:
            eff[e.get('id')] = ('c', np.array(col.text.split(), float)[:3])
        else:
            surf = e.find('.//c:surface/c:init_from', NS)
            eff[e.get('id')] = ('t', imgs[surf.text]) if surf is not None else ('c', np.array([.5, .5, .5]))
    mats = {m.get('id'): eff[m.find('c:instance_effect', NS).get('url')[1:]] for m in r.iterfind('.//c:library_materials/c:material', NS)}
    geos = {}
    for g in r.iterfind('.//c:library_geometries/c:geometry', NS):
        mesh = g.find('c:mesh', NS)
        src = {}
        for s in mesh.findall('c:source', NS):
            a = s.find('c:float_array', NS)
            st = int(s.find('.//c:accessor', NS).get('stride'))
            src[s.get('id')] = np.array(a.text.split() if a is not None and a.text else [], float).reshape(-1, st)
        vin = {}
        for v in mesh.findall('c:vertices', NS):
            vin[v.get('id')] = {i.get('semantic'): src[i.get('source')[1:]] for i in v.findall('c:input', NS)}
        tris = []
        for tr in mesh.findall('c:triangles', NS):
            ins = tr.findall('c:input', NS)
            st = max(int(i.get('offset')) for i in ins) + 1
            p = np.array(tr.find('c:p', NS).text.split(), int).reshape(-1, st)
            P = UV = None
            for i in ins:
                idx = p[:, int(i.get('offset'))]
                if i.get('semantic') == 'VERTEX':
                    V = vin[i.get('source')[1:]]
                    P = V['POSITION'][idx]
                    if 'TEXCOORD' in V: UV = V['TEXCOORD'][idx][:, :2]
                elif i.get('semantic') == 'TEXCOORD':
                    UV = src[i.get('source')[1:]][idx][:, :2]
            tris.append((tr.get('material'), P.reshape(-1, 3, 3), None if UV is None else UV.reshape(-1, 3, 2)))
        geos[g.get('id')] = tris
    out = []

    def walk(n, M, name):
        m = n.find('c:matrix', NS)
        if m is not None: M = M @ np.array(m.text.split(), float).reshape(4, 4)
        nm = n.get('name') or name
        for ig in n.findall('c:instance_geometry', NS):
            bind = {im.get('symbol'): im.get('target')[1:] for im in ig.iterfind('.//c:instance_material', NS)}
            for sym, P, UV in geos[ig.get('url')[1:]]:
                Q = np.c_[P.reshape(-1, 3), np.ones(len(P) * 3)] @ M.T
                out.append((nm, mats.get(bind.get(sym)), Q[:, :3].reshape(-1, 3, 3) * 0.0254, UV))
        for c in n.findall('c:node', NS): walk(c, M, nm)
        for c in n.findall('c:instance_node', NS):
            walk(r.find(".//c:node[@id='%s']" % c.get('url')[1:], NS), M, nm)
    for n in r.find('.//c:visual_scene', NS).findall('c:node', NS): walk(n, np.eye(4), '')
    return out


_img = {}
def tri_colors(mat, UV, n):
    """farba každej plochy: pevná farba materiálu alebo priemer 4 vzoriek textúry v rámci plochy"""
    if mat is None: return np.full((n, 3), .5)
    if mat[0] == 'c': return np.tile(mat[1], (n, 1))
    if mat[1] not in _img:
        _img[mat[1]] = np.asarray(Image.open(mat[1]).convert('RGB'), float) / 255
    im = _img[mat[1]]; h, w = im.shape[:2]
    c = UV.mean(1)
    pts = [c] + [(c + UV[:, k]) / 2 for k in range(3)]
    acc = 0
    for p in pts:
        x = (np.mod(p[:, 0], 1) * (w - 1)).astype(int)
        y = ((1 - np.mod(p[:, 1], 1)) * (h - 1)).astype(int)
        acc = acc + im[y, x]
    return acc / len(pts)


def cluster(P, C, cell):
    """zhlukovanie vrcholov do mriežky; prežité trojuholníky si nechajú svoju farbu"""
    V = P.reshape(-1, 3)
    k = np.floor(V / cell).astype(np.int64)
    u, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.reshape(-1)
    cen = np.zeros((len(u), 3)); np.add.at(cen, inv, V); cen /= np.bincount(inv)[:, None]
    t = inv.reshape(-1, 3)
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    t, C = t[ok], C[ok]
    _, first = np.unique(np.sort(t, 1), axis=0, return_index=True)   # duplicitné plochy (aj otočené) len raz
    first.sort()
    return cen[t[first]], C[first]


def corner_colors(Q, P0, C0, rad=.22):
    """farba každého rohu zjednodušeného trojuholníka = plošne vážený priemer pôvodných plôch do rad m od bodu
    kúsok dnu od rohu → hrany pruhov sú plynulé, nie zubaté podľa veľkých plôch"""
    cen0 = P0.mean(1)
    area0 = np.linalg.norm(np.cross(P0[:, 1] - P0[:, 0], P0[:, 2] - P0[:, 0]), axis=1) / 2 + 1e-6
    pts = Q * .7 + Q.mean(1, keepdims=True) * .3
    out = np.zeros(Q.shape)
    for i, p in enumerate(pts.reshape(-1, 3)):
        d2 = ((cen0 - p) ** 2).sum(1)
        w = area0 * (d2 < rad * rad)
        out.reshape(-1, 3)[i] = (C0 * w[:, None]).sum(0) / w.sum() if w.sum() > 0 else C0[np.argmin(d2)]
    return out


def decimate(P, C, target):
    """zvarenie vrcholov + kvadrikové zjednodušenie; farba = najbližšia pôvodná plocha (podľa ťažiska)"""
    if len(P) <= target: return P, C
    import pyfqmr
    k = np.round(P.reshape(-1, 3) * 1000).astype(np.int64)
    u, inv = np.unique(k, axis=0, return_inverse=True)
    t = inv.reshape(-1, 3)
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    t = t[ok]
    # drobné súčiastky (skrutky, matice, krúžky) zhora nevidno a zjednodušenie ich nevie zmenšiť → preč
    lab = np.arange(len(u))
    while True:
        m = lab[t].min(1)
        new = lab.copy()
        for k in range(3): np.minimum.at(new, t[:, k], m)
        new = new[new]
        if (new == lab).all(): break
        lab = new
    fl = lab[t[:, 0]]
    V = u / 1000.
    big = np.zeros(len(u), bool)
    for c in np.unique(fl):
        vv = V[np.unique(t[fl == c])]
        big[c] = np.linalg.norm(vv.max(0) - vv.min(0)) >= MIN_PIECE
    t = t[big[fl]]
    if len(t) <= target: return V[t], C[ok][big[fl]]
    s = pyfqmr.Simplify()
    s.setMesh(V, t.astype(np.int32))
    s.simplify_mesh(target_count=target, aggressiveness=7, max_iterations=400, preserve_border=False, verbose=False)
    V, F, _ = s.getMesh()
    Q = V[F]
    cen0, cen1 = P.mean(1), Q.mean(1)
    near = np.array([np.argmin(((cen0 - c) ** 2).sum(1)) for c in cen1])
    Q, Cq = Q, C[near]
    # otvorené valce (vzpery, kolesá) kvadrikové zjednodušenie nezmenší → zhlukovanie s rastúcou bunkou
    cell = .03
    while len(Q) > target * 1.3 and cell < .5:
        Q, Cq = cluster(Q, Cq, cell); cell *= 1.25
    return Q, Cq


def blade_box(r0, r1, chord, thick, ang, y):
    """list rotora ako kváder od polomeru r0 po r1 v smere uhla ang (rovina xz), 12 trojuholníkov"""
    c, s = np.cos(ang), np.sin(ang)
    ax, side = np.array([c, 0, s]), np.array([-s, 0, c])
    v = [ax * r + side * w + np.array([0, y + h, 0]) for r in (r0, r1) for w in (-chord / 2, chord / 2) for h in (-thick / 2, thick / 2)]
    v = np.array(v)   # index = 4*ri + 2*wi + hi
    f = [(0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5)]
    return v[np.array(f)]


# policajný náter ako Škoda Felicia (tools/felicia/convert.js): biela #f4f4f0, zelený pás #2a9d78
TEX_CREAM, TEX_BLUE = np.array([.901, .875, .83]), np.array([.075, .183, .572])   # priemery z textúry modelu
POL_WHITE, POL_GREEN = np.array([244, 244, 240]) / 255, np.array([42, 157, 120]) / 255


def police_livery(C):
    """farby na priamke krémová–modrá (aj prelínanie na okrajoch pruhu) → biela–zelená; ostatné (sklo, čierna) ostanú"""
    d = TEX_BLUE - TEX_CREAM
    X = C.reshape(-1, 3)
    t = ((X - TEX_CREAM) @ d) / (d @ d)
    res = np.linalg.norm(X - (TEX_CREAM + t[:, None] * d), axis=1)
    on = (res < .14) & (t > -.25) & (t < 1.25)
    tc = np.clip(t, 0, 1)[:, None]
    out = X.copy()
    out[on] = (POL_WHITE * (1 - tc) + POL_GREEN * tc)[on]
    return out.reshape(C.shape)


def side_decal(G, y0, y1, z0, z1, gap=.06):
    """rovinná nálepka na boku kabíny: rohy na oboch bokoch tesne nad povrchom (najvzdialenejší bod pásu)"""
    V = G.reshape(-1, 3)
    out = []
    for sg in (1, -1):
        xs = []
        for y in (y0, y1):
            m = (np.abs(V[:, 1] - y) < .12) & (V[:, 2] > z0 - .2) & (V[:, 2] < z1 + .2)
            xs.append(float((V[m, 0] * sg).max()) + gap)
        # rohy v poradí: vľavo dole, vpravo dole, vpravo hore, vľavo hore (z pohľadu diváka z boku)
        za, zb = (z1, z0) if sg > 0 else (z0, z1)     # na boku +x je predok vľavo, na boku −x vpravo
        out.append([[sg * xs[0], y0, za], [sg * xs[0], y0, zb], [sg * xs[1], y1, zb], [sg * xs[1], y1, za]])
    return np.round(np.array(out), 3).tolist()


def main(dae, dst, livery='police'):
    parts = load(dae)
    # dae: x dopredu, y doľava, z hore → hra: (y, z, x); počiatok = os hlavného rotora
    hub = np.concatenate([P.reshape(-1, 3) for n, m, P, U in parts if n == 'Mi_8_' + ROTOR_HUB[0]])
    o = (hub.min(0) + hub.max(0)) / 2
    def tog(P): Q = P - o; return np.stack([Q[..., 1], Q[..., 2], Q[..., 0]], -1)

    body, rotor, tail, raw = [], [], [], 0
    blade_P, blade_C, tblade_P, tblade_C = [], [], [], []
    by_node = {}
    for n, m, P, UV in parts:
        if n in DROP or any(d in n for d in DROP if d.endswith('_')): continue
        raw += len(P)
        C = tri_colors(m, UV, len(P))
        G = tog(P)
        if n.endswith(ROTOR_BLADES):
            blade_P.append(G); blade_C.append(C); continue
        if n.endswith(TAIL_BLADES):
            tblade_P.append(G); tblade_C.append(C); continue
        by_node.setdefault(n, []).append((G, C))
    for n, lst in by_node.items():
        G = np.concatenate([a for a, _ in lst]); C = np.concatenate([c for _, c in lst])
        tg = next(c for k, c in TARGET if k in n)
        Q, Cq = decimate(G, C, tg)
        Cq = corner_colors(Q, G, C) if len(Q) < len(G) else np.repeat(Cq[:, None], 3, 1)
        if livery == 'police' and not any(n.endswith(h) for h in ROTOR_HUB + TAIL_HUB): Cq = police_livery(Cq)
        if any(n.endswith(h) for h in ROTOR_HUB): rotor.append((Q, Cq))
        elif any(n.endswith(h) for h in TAIL_HUB): tail.append((Q, Cq))
        else: body.append((Q, Cq))
        if os.environ.get("HELI_DEBUG"): print(f"  {n:42s} {len(G):6d} → {len(Q):5d}")

    # hlavný rotor: 5 listov, polomer a šírka z modelu; uhly listov z histogramu smerov vrcholov
    B = np.concatenate(blade_P).reshape(-1, 3); bc = np.concatenate(blade_C).mean(0)
    rr = np.hypot(B[:, 0], B[:, 2]); R = rr.max()
    far = B[rr > R * .8]; ang = np.arctan2(far[:, 2], far[:, 0])
    a0 = np.angle(np.exp(5j * ang).mean()) / 5
    by = B[rr > R * .5, 1].mean()
    chord = .53                                                    # Mi-8: hĺbka listu 0,52 m
    for i in range(5):
        rotor.append((blade_box(.45, R, chord, .1, a0 + i * 2 * np.pi / 5, by), np.tile(bc, (12, 3, 1))))
    # chvostový rotor: os = x (bok), stred listov, 3 listy v rovine yz
    T = np.concatenate(tblade_P).reshape(-1, 3); tc = np.concatenate(tblade_C).mean(0)
    tcen = (T.min(0) + T.max(0)) / 2; tR = (T[:, 1].max() - T[:, 1].min()) / 2
    tx = T[:, 0].mean()
    for i in range(3):
        b = blade_box(.2, tR, .3, .06, i * 2 * np.pi / 3, 0)       # v rovine xz okolo y → otočiť do roviny yz okolo x
        b = np.stack([b[..., 1], b[..., 0], b[..., 2]], -1)
        tail.append((b + np.array([tx, tcen[1], tcen[2]]), np.tile(tc, (12, 3, 1))))
    tpiv = np.array([tx, tcen[1], tcen[2]])

    def pack(lst, piv):
        P = np.concatenate([a for a, _ in lst]) - piv; C = np.concatenate([c for _, c in lst])
        q = np.round(P.reshape(-1) * 100).astype('<i2')     # cm
        col = np.clip(np.round(C * 255), 0, 255).astype(np.uint8)
        return {'n': len(P), 'p': base64.b64encode(q.tobytes()).decode(), 'c': base64.b64encode(col.tobytes()).decode()}
    zero = np.zeros(3)
    rotor_piv = np.array([0, by, 0])
    data = {'body': pack(body, zero), 'rotor': pack(rotor, rotor_piv), 'tail': pack(tail, tpiv),
            'rotorAt': np.round(rotor_piv, 3).tolist(), 'tailAt': np.round(tpiv, 3).tolist()}
    allb = np.concatenate([a for a, _ in body]).reshape(-1, 3)
    data['minY'] = round(float(allb[:, 1].min()), 3)
    if livery == 'police':   # nápis POLÍCIA nad pásom okien (dolu sú nádrže)
        F = np.concatenate([a for a, _ in by_node['Mi_8_fuselage']])
        data['decal'] = {'text': 'POLÍCIA', 'quads': side_decal(F, -2.47, -2.02, -1.45, 1.75)}
    nb, nr, nt = data['body']['n'], data['rotor']['n'], data['tail']['n']
    print(f'pôvodne {raw} → trup {nb}, rotor {nr}, chvost {nt}, spolu {nb + nr + nt} trojuholníkov; '
          f'polomer rotora {R:.2f} m, chvostového {tR:.2f} m; rozmery trupu {np.round(allb.max(0) - allb.min(0), 2)}')
    with open(dst, 'w') as f:
        f.write('// Vrtuľník Mi-8: zjednodušený model (tools/heli_mi8.py), pozície Int16 v cm, farby rohov RGB\n')
        f.write('window.LEVICE_HELI_MI8=' + json.dumps(data, separators=(',', ':')) + ';\n')
    print(dst, os.path.getsize(dst), 'B')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *(sys.argv[3:4] or ['police']))
