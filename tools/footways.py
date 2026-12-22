#!/usr/bin/env python3
# Pešie chodníky, cyklochodníky a schody z OSM (highway=footway/path/cycleway/steps) → data/footways.js
# použitie: python3 tools/footways.py [odpoveď_overpass.json]   (bez argumentu stiahne dáta z Overpass)
# výstup: window.LEVICE_FOOTWAYS = [[druh, povrch, x0, z0, dx, dz, …], …] – súradnice hry (project) v decimetroch, ďalšie body ako rozdiely
#   druh: 0 chodník, 1 chodník pri ceste, 2 priechod cez cestu, 3 ostrovček, 4 schody, 5 cyklochodník, 6 cestička
#   povrch: 0 neznámy, 1 asfalt, 2 dlažba, 3 betón, 4 nespevnený
import json, math, sys, urllib.parse, urllib.request

S, W, N, E = 48.12, 18.42, 48.36, 18.80
Q = f'[out:json][timeout:100];(way["highway"~"^(footway|path|cycleway|steps)$"]({S},{W},{N},{E}););out tags geom;'
LAT0, LON0 = 48.21632, 18.60009                       # CENTER v src/util.js
MLAT = 111320; MLON = 111320 * math.cos(math.radians(LAT0))
SURF = {'asphalt': 1, 'paved': 1, 'paving_stones': 2, 'sett': 2, 'cobblestone': 2, 'concrete': 3, 'concrete:plates': 3, 'metal': 3,
        'unpaved': 4, 'ground': 4, 'dirt': 4, 'grass': 4, 'gravel': 4, 'compacted': 4, 'fine_gravel': 4, 'sand': 4}

def load():
    if len(sys.argv) > 1:
        return json.load(open(sys.argv[1]))
    for url in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
        try:
            r = urllib.request.Request(url, urllib.parse.urlencode({'data': Q}).encode(), {'User-Agent': 'levice3d-tools'})
            return json.load(urllib.request.urlopen(r, timeout=120))
        except Exception as e:
            print('chyba', url, e, file=sys.stderr)
    sys.exit('Overpass nedostupný')

out = []
for e in load()['elements']:
    t = e['tags']; g = e.get('geometry') or []
    if len(g) < 2 or t.get('area') == 'yes' or t.get('indoor') == 'yes' or t.get('tunnel') in ('yes', 'building_passage') or t.get('bridge', 'no') != 'no':
        continue                                      # plochy, podchody a lávky majú v hre vlastné modely alebo chýbajú
    h, f = t['highway'], t.get('footway') or t.get('path')
    k = 4 if h == 'steps' else 5 if h == 'cycleway' else 2 if f == 'crossing' else 3 if f == 'traffic_island' else 1 if f == 'sidewalk' else 6 if h == 'path' else 0
    p = [(round((q['lon'] - LON0) * MLON * 10), round(-(q['lat'] - LAT0) * MLAT * 10)) for q in g if q]
    row = [k, SURF.get(t.get('surface'), 0), *p[0]]
    for a, b in zip(p, p[1:]):
        if a != b: row += [b[0] - a[0], b[1] - a[1]]
    if len(row) > 4: out.append(row)
with open('data/footways.js', 'w') as fo:
    fo.write('/* pešie chodníky – © OpenStreetMap contributors, ODbL 1.0 (tools/footways.py) */\n')
    fo.write('window.LEVICE_FOOTWAYS=' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(out), 'chodníkov')
