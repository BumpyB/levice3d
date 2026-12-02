#!/usr/bin/env python3
"""Elektrické vedenia z OSM → data/power.js (window.LEVICE_POWER) pre src/power.js.

Overpass: way power=line|minor_line (vedenia), node power=tower|pole|portal (stožiare, stĺpy), way power=substation (rozvodne)
v obdĺžniku okolo hranice mapy. Voliteľne uložená odpoveď Overpass (JSON):
  python3 tools/power_lines.py [uložená.json] > data/power.js

Výstup (kompaktne):
  n: [[lat, lon, typ, výška_m|0], …]      typ: 0 = bez stožiara (bod vedenia), 1 = stožiar (tower), 2 = stĺp (pole), 3 = portál
  l: [[druh, napätie_kV, počet_vodičov|0, [index bodu, …]], …]   druh: 0 = line, 1 = minor_line
  s: [[lat0, lon0, lat1, lon1, …], …]     obrysy rozvodní
"""
import sys, json, urllib.request, urllib.parse

BBOX = (48.088, 18.393, 48.378, 18.751)   # S, W, N, E – hranica mapy (LEVICE_REGION_OSM.bounds) s rezervou
Q = '[out:json][timeout:240];(way["power"~"^(line|minor_line)$"](%s,%s,%s,%s);node["power"~"^(tower|pole|portal)$"](%s,%s,%s,%s);way["power"="substation"](%s,%s,%s,%s););out body;>;out skel qt;' % (BBOX*3)

if len(sys.argv) > 1:
    d = json.load(open(sys.argv[1]))
else:
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'levice3d-tools'})
    d = json.loads(urllib.request.urlopen(req, timeout=600).read())

nodes = {}
for e in d['elements']:   # „out skel“ vráti body znova bez značiek – neprepísať tie so značkami
    if e['type'] == 'node' and (e['id'] not in nodes or e.get('tags')): nodes[e['id']] = e
ways = [e for e in d['elements'] if e['type'] == 'way']
TYP = {'tower': 1, 'pole': 2, 'portal': 3}

def kv(v):   # napätie vo V (aj „110000;22000“) → najvyššie v kV
    try: return max(int(float(x)) for x in str(v).split(';') if x.strip()) // 1000
    except Exception: return 0

def num(v):
    try: return float(str(v).split(';')[0].replace('m', '').strip())
    except Exception: return 0

idx, N = {}, []
def nid(i):
    if i not in idx:
        e = nodes[i]; t = e.get('tags', {})
        idx[i] = len(N); N.append([round(e['lat'], 7), round(e['lon'], 7), TYP.get(t.get('power'), 0), round(num(t.get('height')), 1)])
    return idx[i]

L, S = [], []
for w in ways:
    t = w.get('tags', {}); p = t.get('power')
    nd = [i for i in w.get('nodes', []) if i in nodes]
    if p in ('line', 'minor_line') and len(nd) >= 2:
        L.append([0 if p == 'line' else 1, kv(t.get('voltage')) or (22 if p == 'minor_line' else 0), int(num(t.get('cables'))), [nid(i) for i in nd]])
    elif p == 'substation' and len(nd) >= 3:
        S.append([c for i in nd for c in (round(nodes[i]['lat'], 6), round(nodes[i]['lon'], 6))])

sys.stdout.write('/* elektrické vedenia z OSM (© OpenStreetMap contributors, ODbL) – tools/power_lines.py */\nwindow.LEVICE_POWER=' +
                 json.dumps({'n': N, 'l': L, 's': S}, separators=(',', ':')) + ';\n')
sys.stderr.write('bodov %d (stožiare %d, stĺpy %d), vedení %d, rozvodní %d\n' % (len(N), sum(1 for n in N if n[2] == 1), sum(1 for n in N if n[2] == 2), len(L), len(S)))
