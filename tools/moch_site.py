#!/usr/bin/env python3
"""Areál Mochoviec z OSM → data/moch-site.js: ploty a múry (barrier=fence|wall), brány a závory (barrier=gate|lift_gate)
a obrys elektrárne (relácia power=plant „Jadrová elektráreň Mochovce“).

Sťahuje sa hlavné API OSM (/api/0.6/map) – Overpass býva preťažený. Voliteľne sa dá dať uložený súbor .osm.
  python3 tools/moch_site.py [uložený.osm] > data/moch-site.js
"""
import sys, json, urllib.request, xml.etree.ElementTree as ET

BBOX = (18.43, 48.235, 18.485, 48.272)   # W, S, E, N – okolie elektrárne
PLANT_REL = '6046981'

if len(sys.argv) > 1:
    root = ET.parse(sys.argv[1]).getroot()
else:
    url = 'https://api.openstreetmap.org/api/0.6/map?bbox=%s,%s,%s,%s' % BBOX
    root = ET.fromstring(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'levice3d-tools'}), timeout=180).read())

nodes = {n.get('id'): (round(float(n.get('lat')), 7), round(float(n.get('lon')), 7), {t.get('k'): t.get('v') for t in n.iter('tag')})
         for n in root.iter('node')}
ways = {}
for w in root.iter('way'):
    ways[w.get('id')] = ([x.get('ref') for x in w.iter('nd')], {t.get('k'): t.get('v') for t in w.iter('tag')})

W, S, E, N = BBOX
inside = lambda la, lo: S <= la <= N and W <= lo <= E

# ploty a múry: [typ, lat0, lon0, lat1, lon1, …] (0 = plot, 1 = múr)
barriers = []
for wid, (nd, t) in ways.items():
    b = t.get('barrier')
    if b not in ('fence', 'wall'): continue
    pts = [nodes[r][:2] for r in nd if r in nodes]
    if len(pts) < 2 or not any(inside(*p) for p in pts): continue
    barriers.append([1 if b == 'wall' else 0] + [c for p in pts for c in p])

# brány a závory: [lat, lon, typ] (0 = brána, 1 = závora) – len tie, ktoré ležia na plote/múre alebo na ceste
gates = []
for nid, (la, lo, t) in nodes.items():
    b = t.get('barrier')
    if b in ('gate', 'lift_gate') and inside(la, lo): gates.append([la, lo, 1 if b == 'lift_gate' else 0])

# obrys elektrárne: vonkajšie cesty relácie pospájané do kruhov
plant = []
for rel in root.iter('relation'):
    if rel.get('id') != PLANT_REL: continue
    segs = [ [nodes[r][:2] for r in ways[m.get('ref')][0] if r in nodes] for m in rel.iter('member')
             if m.get('type') == 'way' and m.get('role') == 'outer' and m.get('ref') in ways ]
    while segs:
        ring = segs.pop(0)
        grown = True
        while grown and ring[0] != ring[-1]:
            grown = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]: ring += s[1:]
                elif s[-1] == ring[-1]: ring += s[::-1][1:]
                elif s[-1] == ring[0]: ring = s + ring[1:]
                elif s[0] == ring[0]: ring = s[::-1] + ring[1:]
                else: continue
                segs.pop(i); grown = True; break
        if len(ring) > 3: plant.append([c for p in ring for c in p])

print('/* Areál JE Mochovce z OSM © OpenStreetMap contributors, ODbL 1.0 (tools/moch_site.py)')
print('   barriers: [typ 0 = plot / 1 = múr, lat, lon, …], gates: [lat, lon, typ 0 = brána / 1 = závora], plant: obrys elektrárne [lat, lon, …] */')
print('window.LEVICE_MOCH_SITE=' + json.dumps({'barriers': barriers, 'gates': gates, 'plant': plant}, separators=(',', ':')) + ';')
print('barriers %d, gates %d, plant rings %d' % (len(barriers), len(gates), len(plant)), file=sys.stderr)
