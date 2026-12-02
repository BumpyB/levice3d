#!/usr/bin/env python3
"""Mená obcí a ich častí z OSM (body place=town|village|suburb|hamlet|quarter|neighbourhood) v obdĺžniku mapy → data/places.js
(window.LEVICE_PLACES = [[lat, lon, meno, maďarské meno, druh], …]). Používa ich bublina s názvom obce pri prelete stíhačkou.
  python3 tools/places.py > data/places.js
"""
import sys, json, urllib.request, urllib.parse

S, W, N, E = 48.088, 18.393, 48.378, 18.751          # obal hranice mapy (tools/hranica.gpx) s rezervou
Q = f'[out:json][timeout:90];node["place"~"^(town|village|suburb|hamlet|quarter|neighbourhood)$"]["name"]({S},{W},{N},{E});out;'
data = None
for url in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'):
    try:
        req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'levice3d-data-tool'})
        data = json.load(urllib.request.urlopen(req, timeout=120)); break
    except Exception as e:
        print('Overpass', url, 'zlyhal:', e, file=sys.stderr)
if data is None: sys.exit('Overpass nedostupný')
out = []
for el in data['elements']:
    t = el.get('tags', {})
    out.append([round(el['lat'], 6), round(el['lon'], 6), t['name'], t.get('name:hu', ''), t['place']])
out.sort(key=lambda r: (r[4], r[2]))
print('/* obce a časti obcí – © OpenStreetMap contributors, ODbL 1.0 (tools/places.py) */')
print('window.LEVICE_PLACES=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';')
print(len(out), 'miest', file=sys.stderr)
