#!/usr/bin/env python3
# Pešia zóna Levíc: OSM highway=pedestrian (čiary aj plochy area=yes) z hlavného API OSM (/map) → data/pedestrian.js
# použitie: python3 tools/pedestrian.py [uložená_odpoveď.osm]
# výstup: window.LEVICE_PEDESTRIAN = { l:[[id, šírka m, [lat, lon, …]]], a:[[id, [lat, lon, …]]] }
import sys, json, urllib.request, xml.etree.ElementTree as ET

BBOX = (18.5995, 48.2155, 18.6135, 48.2240)   # západ, juh, východ, sever – centrum mesta
URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=%s,%s,%s,%s' % BBOX

def load():
    if len(sys.argv) > 1:
        return ET.parse(sys.argv[1]).getroot()
    req = urllib.request.Request(URL, headers={'User-Agent': 'levice3d-tools/1.0'})
    return ET.fromstring(urllib.request.urlopen(req, timeout=120).read())

def main():
    r = load()
    N = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.iter('node')}
    lines, areas = [], []
    for w in r.iter('way'):
        t = {x.get('k'): x.get('v') for x in w.findall('tag')}
        if t.get('highway') != 'pedestrian':
            continue
        pts = [N[x.get('ref')] for x in w.findall('nd') if x.get('ref') in N]
        if len(pts) < 2:
            continue
        flat = [round(v, 7) for p in pts for v in p]
        if t.get('area') == 'yes' and pts[0] == pts[-1]:
            areas.append([int(w.get('id')), flat])
        else:
            # šírka: pomenované ulice pešej zóny širšie, spojovacie chodníky užšie (OSM šírku väčšinou neuvádza)
            try:
                wd = float(t.get('width', ''))
            except ValueError:
                wd = 9.0 if t.get('name') else 5.0
            lines.append([int(w.get('id')), wd, flat])
    out = {'l': lines, 'a': areas}
    with open('data/pedestrian.js', 'w') as f:
        f.write('/* pešia zóna Levíc – © OpenStreetMap contributors, ODbL 1.0 (tools/pedestrian.py) */\n')
        f.write('window.LEVICE_PEDESTRIAN=' + json.dumps(out, separators=(',', ':')) + ';\n')
    print('čiary', len(lines), 'plochy', len(areas))

if __name__ == '__main__':
    main()
