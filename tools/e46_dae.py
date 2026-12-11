#!/usr/bin/env python3
"""BMW M3 E46 (tuning) zo SketchUp exportu COLLADA → data/car-e46.js (GLB, gzip + base64).

Model dodal používateľ (2026-12-11, ~/Downloads/BMW+M3+E46+Tuning.zip: model.dae + textúra mriežky
Fencing_Diamond_Mesh.png). SketchUp 8, palce, Z hore; auto stojí v smere −y (predok pri malom y).

Výstup má rovnakú štruktúru ako modely Peugeota a M5 (src/cars.js, loadCarKit):
  uzol `body` (karoséria), uzly `wheel_frontLeft…` (natáčanie, brzdový strmeň) → `spin_…` (koleso),
  materiály podľa hry: paint, glass, headReflector, tail, …; metre, y hore, predok +z.

Úpravy:
  * mierka podľa rázvoru skutočného M3 E46 (2 731 mm) – model je v SketchUpe ~53× zväčšený,
  * dvere „lambo“ sú v modeli otvorené nahor → zavreté (otočenie = rozdiel matice dverí a karosérie,
    poloha podľa otvoru v karosérii, boku a strechy),
  * lak je v modeli biely (Color_000) → červený, aj čierna kapota a veko kufra sú v laku; ŠPZ (materiál „material“) sa vynechá, hra kreslí vlastnú,
  * trojuholníky v každom súvislom kuse sa otočia súhlasne, normály sa vyhladia s lomom 40°.

  python3 tools/e46_dae.py /cesta/model.dae /cesta/Fencing_Diamond_Mesh.png data/car-e46.js
"""
import sys, json, gzip, base64, struct, xml.etree.ElementTree as ET
from collections import defaultdict, deque
import numpy as np

NS = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
WHEELBASE = 2.731
CREASE = np.cos(np.radians(40))
DOOR_OPEN = 'SketchUp_Instance_14'             # dvere na strane +x DAE (druhé, _15, sú zrkadlové)
DOOR_MIRROR = 'SketchUp_Instance_15'
WHEELS = {'SketchUp_Instance_9': 'frontLeft', 'SketchUp_Instance_10': 'frontRight',
          'SketchUp_Instance_4': 'rearLeft', 'SketchUp_Instance_8': 'rearRight'}
HEAD = {'SketchUp_Instance_29', 'SketchUp_Instance_30', 'SketchUp_Instance_31', 'SketchUp_Instance_32'}
TAIL = {'SketchUp_Instance_11', 'SketchUp_Instance_13', 'SketchUp_Instance_18'}
HOOD = 'SketchUp_Instance_23'
TRUNK = 'SketchUp_Instance_18'
PLATES = {'SketchUp_Instance_28': 'front', 'SketchUp_Instance_2': 'rear'}


def lin(c):   # sRGB → lineárne (glTF); hra pri načítaní prepočíta späť
    c = np.asarray(c, float)
    return list(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


# materiály v hre: (farba sRGB, kovovosť, drsnosť, ďalšie)
MATS = {
    'paint':         ((.72, .035, .05), .35, .28, {'clearcoat': 1}),          # červená (Imola Red – odhad odtieňa)
    'glass':         ((.05, .06, .07), .1, .03, {'alpha': .82, 'clearcoat': 1}),
    'plastic':       ((.07, .07, .075), .05, .55, {}),                         # čierne diely, karbónová kapota
    'interior':      ((.16, .16, .165), 0, .8, {}),
    'leather':       ((.33, .33, .34), 0, .6, {}),
    'rimSilver':     ((.78, .79, .81), .9, .25, {}),
    'darkMetal':     ((.36, .37, .39), .85, .4, {}),
    'tire':          ((.06, .06, .065), 0, .9, {}),
    'caliper':       ((.8, .04, .04), .2, .35, {}),
    'chrome':        ((.85, .86, .88), 1, .12, {}),
    'grille':        ((.25, .25, .25), .5, .5, {'tex': True}),
    'headReflector': ((.9, .92, .94), 1, .08, {'emissive': (1, .95, .86)}),
    'tail':          ((.6, .03, .04), 0, .12, {'emissive': (1, .07, .07), 'clearcoat': 1}),
    'reverse':       ((.9, .9, .9), 0, .2, {}),
}
# materiál DAE → materiál hry (výnimky podľa dielu v classify)
BY_DAE = {'ID62': 'paint', 'ID20': 'glass', 'ID12': 'glass', 'ID50': 'plastic', 'ID6': 'interior',
          'ID124': 'leather', 'ID269': 'leather', 'ID553': 'darkMetal', 'ID591': 'caliper', 'ID204': 'grille',
          'ID785': 'tail', 'ID1125': 'plastic', 'ID1345': 'chrome', 'ID1525': 'headReflector'}


def classify(inst, mat, zc=0):
    if mat == 'ID99': return 'paint' if inst == 'SketchUp_Instance_2' else None   # zadná plocha ŠPZ v nárazníku (inak diera) v laku – ŠPZ je na kufri; predná a zatúlané trojuholníky preč
    if inst in WHEELS:
        return {'ID124': 'rimSilver', 'ID50': 'tire', 'ID553': 'darkMetal', 'ID591': 'caliper'}[mat]
    if inst == HOOD and mat == 'ID50': return 'paint'   # kapota bola v modeli čierna (karbón) → v laku auta
    if inst in HEAD: return 'headReflector'
    if inst == TRUNK and mat in ('ID50', 'ID1125'): return 'paint'   # veko kufra (spolu so zadnými svetlami) bolo čierne → v laku
    if inst in TAIL and mat in ('ID62', 'ID269') and inst != TRUNK:
        # svetlá na blatníkoch: rovnaké trojuholníky majú aj červený (ID785) aj biely (ID62) materiál → biela prekrývala červenú;
        # podľa fotky E46 kupé: spodná časť červená, horný pás biely (chróm horného pásu preč)
        return 'reverse' if mat == 'ID62' and zc > 1400 else None
    if inst in TAIL:
        return {'ID785': 'tail', 'ID62': 'reverse', 'ID269': 'chrome', 'ID1125': 'plastic', 'ID50': 'plastic'}[mat]
    return BY_DAE[mat]


def load(path):
    r = ET.parse(path).getroot()
    geos = {}
    for g in r.iterfind('.//c:library_geometries/c:geometry', NS):
        m = g.find('c:mesh', NS)
        srcs = {s.get('id'): np.array((s.find('c:float_array', NS).text or '').split(), float)
                .reshape(-1, int(s.find('.//c:accessor', NS).get('stride')))
                for s in m.iterfind('c:source', NS) if s.find('c:float_array', NS) is not None}
        vin = {i.get('semantic'): i.get('source')[1:] for i in m.find('c:vertices', NS).findall('c:input', NS)}
        parts = []
        for tr in m.findall('c:triangles', NS):
            sem = [(i.get('semantic'), int(i.get('offset')), i.get('source')[1:]) for i in tr.findall('c:input', NS)]
            stride = max(o for _, o, _ in sem) + 1
            p = np.array((tr.find('c:p', NS).text or '').split(), int).reshape(-1, stride)
            off = [o for s, o, _ in sem if s == 'VERTEX'][0]
            uv = None
            for s, o, src in sem:
                if s == 'TEXCOORD': uv = srcs[src][p[:, o]][:, :2]
            parts.append((tr.get('material'), srcs[vin['POSITION']][p[:, off]], uv))
        geos[g.get('id')] = parts
    lib = {n.get('id'): n for n in r.iterfind('.//c:library_nodes/c:node', NS)}
    out = []

    def geom(n, M, top):
        for ig in n.findall('c:instance_geometry', NS):
            bind = {im.get('symbol'): im.get('target')[1:] for im in ig.iterfind('.//c:instance_material', NS)}
            for sym, P, uv in geos[ig.get('url')[1:]]:
                if not len(P): continue
                Q = (M @ np.c_[P, np.ones(len(P))].T).T[:, :3].reshape(-1, 3, 3)
                if np.linalg.det(M[:3, :3]) < 0:            # zrkadlená inštancia → obrátené poradie vrcholov
                    Q = Q[:, [0, 2, 1]]
                    if uv is not None: uv = uv.reshape(-1, 3, 2)[:, [0, 2, 1]].reshape(-1, 2)
                out.append({'inst': top, 'mat': bind.get(sym, sym), 'T': Q,
                            'uv': None if uv is None else uv.reshape(-1, 3, 2)})
        for inn in n.findall('c:instance_node', NS):
            geom(lib[inn.get('url')[1:]], M, top)
        for ch in n.findall('c:node', NS):
            mm = ch.find('c:matrix', NS)
            geom(ch, M @ (np.array(mm.text.split(), float).reshape(4, 4) if mm is not None else np.eye(4)), top)

    scene = r.find('.//c:library_visual_scenes/c:visual_scene/c:node', NS)   # „SketchUp“
    mats = {}
    for ch in scene.findall('c:node', NS):
        mm = ch.find('c:matrix', NS)
        M = np.array(mm.text.split(), float).reshape(4, 4) if mm is not None else np.eye(4)
        mats[ch.get('name')] = M
        geom(ch, M, ch.get('name'))
    return out, mats


def weld(P, q=1e-4):
    _, inv = np.unique(np.round(P / q).astype(np.int64), axis=0, return_inverse=True)
    return inv.reshape(-1)


def orient(T):
    """Súhlasné otočenie trojuholníkov v súvislých kusoch (SketchUp má miestami obrátené plochy)."""
    I = weld(T.reshape(-1, 3), 1e-3).reshape(-1, 3)
    edges = defaultdict(list)
    for t in range(len(T)):
        for k in range(3):
            a, b = I[t, k], I[t, (k + 1) % 3]
            if a != b: edges[(min(a, b), max(a, b))].append((t, a < b))
    nb = defaultdict(list)
    for lst in edges.values():
        if len(lst) == 2:
            (t1, d1), (t2, d2) = lst
            nb[t1].append((t2, d1 == d2)); nb[t2].append((t1, d1 == d2))
    flip = np.zeros(len(T), bool); seen = np.zeros(len(T), bool)
    for s in range(len(T)):
        if seen[s]: continue
        seen[s] = True; dq = deque([s])
        while dq:
            t = dq.popleft()
            for u, same in nb[t]:
                if not seen[u]:
                    seen[u] = True; flip[u] = flip[t] ^ same; dq.append(u)
    T = T.copy(); T[flip] = T[flip][:, [0, 2, 1]]
    return T, flip


def normals(T):
    I = weld(T.reshape(-1, 3), 1e-3).reshape(-1, 3)
    cr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    fn = cr / np.maximum(np.linalg.norm(cr, axis=1, keepdims=True), 1e-12)
    at = defaultdict(list)
    for t in range(len(T)):
        for k in range(3): at[I[t, k]].append(t)
    N = np.zeros((len(T), 3, 3))
    for t in range(len(T)):
        for k in range(3):
            ts = at[I[t, k]]
            ok = fn[ts] @ fn[t] > CREASE
            v = cr[ts][ok].sum(0); l = np.linalg.norm(v)
            N[t, k] = v / l if l > 1e-12 else fn[t]
    return N


def close_door(T, Mo, Mbody, tc):
    """Otvorené dvere → zavreté: R = R_karoséria·R_dvere⁻¹, posun tc (poloha počiatku komponentu)."""
    R = Mbody[:3, :3] @ np.linalg.inv(Mo[:3, :3])
    return (T - Mo[:3, 3]) @ R.T + tc


def main(src, png, dst):
    parts, IM = load(src)
    # zavretie dverí: otočenie = rozdiel matice dverí a karosérie
    Mo, Mb = IM[DOOR_OPEN], IM['SketchUp_Instance_3']
    R = Mb[:3, :3] @ np.linalg.inv(Mo[:3, :3])
    ang = np.arccos((np.trace(R) - 1) / 2)
    w = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); w /= np.linalg.norm(w)
    # počiatok komponentu dverí po zatvorení (palce DAE): x a z lícujú s bokom a strechou, y podľa otvoru
    # v karosérii (zmerané: otvor −0,57…0,72 m od stredu rázvoru, dvere sú dlhé 1,36 m a prekrývajú blatník)
    tc = np.array([-519.5, 82.3, 8.5]) / .0254   # z: o ~4 cm nižšie, inak rám okna prečnieval nad strechu a pod dverami bolo vidno prah
    ty = tc[1]
    xc2 = Mo[0, 3] + IM[DOOR_MIRROR][0, 3]                     # 2·stred auta v x
    print('dvere: otočenie %.1f°, os %s, počiatok y %.1f' % (np.degrees(ang), w.round(3), ty * .0254))
    for p in parts:
        if p['inst'] == DOOR_OPEN:
            p['T'] = close_door(p['T'], Mo, Mb, tc)
        elif p['inst'] == DOOR_MIRROR:
            Q = p['T'].copy(); Q[..., 0] = xc2 - Q[..., 0]
            Q = close_door(Q, Mo, Mb, tc); Q[..., 0] = xc2 - Q[..., 0]
            p['T'] = Q
    # mierka a súradnice hry: x = x DAE, y = z DAE (hore), z = −y DAE (predok)
    wc = {WHEELS[p['inst']]: p['T'].reshape(-1, 3) for p in parts if p['inst'] in WHEELS and p['mat'] == 'ID50'}
    cen = {k: (P.min(0) + P.max(0)) / 2 for k, P in wc.items()}
    s = WHEELBASE / abs(cen['rearLeft'][1] - cen['frontLeft'][1])
    allP = np.concatenate([p['T'].reshape(-1, 3) for p in parts if p['inst'] not in WHEELS])
    x0 = (allP[:, 0].min() + allP[:, 0].max()) / 2
    zg = min(P[:, 2].min() for P in wc.values())                 # spodok pneumatík = zem
    ymid = (cen['frontLeft'][1] + cen['rearLeft'][1]) / 2         # stred medzi nápravami → z 0
    def tf(Q):
        Q = Q.reshape(-1, 3); return np.c_[(Q[:, 0] - x0) * s, (Q[:, 2] - zg) * s, -(Q[:, 1] - ymid) * s]
    # predok musí byť +z: v DAE je predok pri malom y
    assert tf(cen['frontLeft'][None])[0, 2] > 0
    wpos = {k: tf(c[None])[0] for k, c in cen.items()}
    # strany: ľavá (pri pohľade dopredu) je +x
    wname = {}
    for inst, k in WHEELS.items():
        c = wpos[k]; wname[inst] = ('front' if c[2] > 0 else 'rear') + ('Left' if c[0] > 0 else 'Right')
    wcen = {wname[i]: wpos[k] for i, k in WHEELS.items()}
    # ŠPZ: stred a normála tabuľky (plocha materiálu ID99 v nárazníkoch)
    plates = {}
    for p in parts:
        if p['mat'] == 'ID99' and p['inst'] in PLATES:
            P = tf(p['T']).reshape(-1, 3, 3)
            cr = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(cr, axis=1)
            n = (cr / np.maximum(a[:, None], 1e-12))
            k = a.argmax(); nn = n[k] * np.sign(n[k][2] if PLATES[p['inst']] == 'front' else -n[k][2])
            plates[PLATES[p['inst']]] = (P.reshape(-1, 3).min(0) + P.reshape(-1, 3).max(0)) / 2, nn
    # skupiny: (uzol, materiál hry) → trojuholníky (po inštanciách kvôli orientácii)
    groups = defaultdict(list)
    for inst in dict.fromkeys(p['inst'] for p in parts):
        P = [p for p in parts if p['inst'] == inst]
        keep = [(p, classify(inst, p['mat'], p['T'][..., 2].mean())) for p in P]
        keep = [(p, m) for p, m in keep if m]
        if not keep: continue
        T = np.concatenate([tf(p['T']).reshape(-1, 3, 3) for p, _ in keep])
        # UV mriežky: SketchUp model po otexturovaní ~50× zväčšili → oko by bolo pod milimeter (splynie do sivej);
        # zmenšené na ~1 oko / 3 cm, posunuté k nule kvôli presnosti float32
        UV = np.concatenate([(p['uv'] - np.floor(p['uv'].reshape(-1, 2).min(0))) / 40 if p['uv'] is not None
                             else np.zeros((len(p['T']), 3, 2)) for p, _ in keep])
        a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
        T, flip = orient(T)
        UV[flip] = UV[flip][:, [0, 2, 1]]
        N = normals(T)
        lab = np.concatenate([[m] * len(p['T']) for p, m in keep])
        ok = a > 1e-10
        node = 'body'
        if inst in WHEELS:
            node = wname[inst]
            c = wcen[node]; T = T - c
        for m in dict.fromkeys(lab):
            sel = ok & (lab == m)
            if inst in WHEELS: nd = ('wheel_' if m == 'caliper' else 'spin_') + node
            else: nd = 'body'
            groups[(nd, m)].append((T[sel], N[sel], UV[sel]))
    # --- GLB ---
    bin_ = bytearray(); views = []; accs = []
    def add(arr, target, comp, typ, minmax=False):
        b = arr.tobytes(); off = len(bin_); bin_.extend(b)
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), 'target': target})
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    mat_names = list(MATS); mats = []
    for nm in mat_names:
        col, met, rough, ex = MATS[nm]
        m = {'name': nm, 'doubleSided': True,
             'pbrMetallicRoughness': {'baseColorFactor': lin(col) + [ex.get('alpha', 1)], 'metallicFactor': met, 'roughnessFactor': rough}}
        if 'alpha' in ex: m['alphaMode'] = 'BLEND'
        if 'emissive' in ex: m['emissiveFactor'] = lin(ex['emissive'])
        if ex.get('clearcoat'): m['extensions'] = {'KHR_materials_clearcoat': {'clearcoatFactor': 1, 'clearcoatRoughnessFactor': .03}}
        if ex.get('tex'):
            m['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}; m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .5
            m['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1]
        mats.append(m)
    meshes = []; nodes = []; children = defaultdict(list)
    tri_total = 0
    for (nd, m), lst in groups.items():
        T = np.concatenate([x[0] for x in lst]); N = np.concatenate([x[1] for x in lst]); UV = np.concatenate([x[2] for x in lst])
        if not len(T): continue
        tri_total += len(T)
        P = T.reshape(-1, 3).astype('<f4'); NN = N.reshape(-1, 3).astype('<f4'); U = UV.reshape(-1, 2).astype('<f4')
        key = np.c_[np.round(P * 2000), np.round(NN * 100)] if m != 'grille' else np.c_[np.round(P * 2000), np.round(NN * 100), np.round(U * 1000)]
        _, first, inv = np.unique(key.astype(np.int64), axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        attrs = {'POSITION': add(P[first], 34962, 5126, 'VEC3', True), 'NORMAL': add(NN[first], 34962, 5126, 'VEC3')}
        if m == 'grille': attrs['TEXCOORD_0'] = add(np.c_[U[first, 0], 1 - U[first, 1]].astype('<f4'), 34962, 5126, 'VEC2')
        idx = add(inv.astype('<u4' if len(first) > 65535 else '<u2'), 34963, 5125 if len(first) > 65535 else 5123, 'SCALAR')
        meshes.append({'name': m, 'primitives': [{'attributes': attrs, 'indices': idx, 'material': mat_names.index(m)}]})
        nodes.append({'name': m, 'mesh': len(meshes) - 1}); children[nd].append(len(nodes) - 1)
    root_ch = []
    nodes.append({'name': 'body', 'children': children['body']}); root_ch.append(len(nodes) - 1)
    for w in ('frontLeft', 'frontRight', 'rearLeft', 'rearRight'):
        nodes.append({'name': 'spin_' + w, 'children': children['spin_' + w]}); sp = len(nodes) - 1
        nodes.append({'name': 'wheel_' + w, 'translation': [float(v) for v in wcen[w]], 'children': children['wheel_' + w] + [sp]})
        root_ch.append(len(nodes) - 1)
    nodes.append({'name': 'bmwE46', 'children': root_ch})
    img = open(png, 'rb').read(); off = len(bin_); bin_.extend(img)
    while len(bin_) % 4: bin_.append(0)
    views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(img)})
    j = {'asset': {'version': '2.0', 'generator': 'tools/e46_dae.py'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}],
         'nodes': nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views,
         'buffers': [{'byteLength': len(bin_)}], 'extensionsUsed': ['KHR_materials_clearcoat'],
         'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/png'}],
         'samplers': [{'wrapS': 10497, 'wrapT': 10497}], 'textures': [{'source': 0, 'sampler': 0}]}
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js \
        + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    gz = gzip.compress(glb, 9, mtime=0)
    with open(dst, 'w') as fo:
        fo.write('/* model BMW M3 E46 (SketchUp model.dae → tools/e46_dae.py, GLB gzip + base64) */\n')
        fo.write('window.LEVICE_CAR_GLB_E46="' + base64.b64encode(gz).decode() + '";\n')
    print('trojuholníkov', tri_total, 'GLB', len(glb), 'gzip', len(gz), 'mierka', round(s / .0254, 6))
    for w, c in wcen.items(): print('koleso', w, c.round(3))
    for k, (c, n) in plates.items(): print('ŠPZ', k, c.round(3), n.round(3))
    print('rozmery', [round(float(v), 3) for v in (tf(allP).max(0) - tf(allP).min(0))])
    # koncovky výfuku: zadný koniec výfukovej sústavy (Instance_21) a difúzor
    for p in parts:
        if p['inst'] == 'SketchUp_Instance_21':
            P = tf(p['T']); zr = P[:, 2].min(); E = P[P[:, 2] < zr + .03]
            print('výfuk: zadný koniec z %.3f, x %s, y %.3f' % (zr, np.unique(np.round(E[:, 0], 2)), E[:, 1].mean()))


if __name__ == '__main__':
    main(*sys.argv[1:4])
