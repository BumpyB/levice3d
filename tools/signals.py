#!/usr/bin/env python3
# svetelné križovatky a riadené priechody z OSM (highway=traffic_signals, crossing=traffic_signals) → data/signals.js
# použitie: python3 tools/signals.py [odpoveď_overpass.json]   (bez argumentu stiahne dáta z Overpass)
# výstup: window.LEVICE_SIGNALS = [[lat, lon, 1 = riadený priechod pre chodcov], …]
import json, sys, urllib.parse, urllib.request
B = '(48.088,18.393,48.378,18.751)'   # obdĺžnik okolo hranice mapy (tools/hranica.gpx)
Q = f'[out:json][timeout:60];(node["highway"="traffic_signals"]{B};node["crossing"="traffic_signals"]{B};);out;'

def load():
    if len(sys.argv) > 1:
        return json.load(open(sys.argv[1]))
    for url in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
        try:
            r = urllib.request.Request(url, urllib.parse.urlencode({'data': Q}).encode(), {'User-Agent': 'levice3d-tools'})
            return json.load(urllib.request.urlopen(r, timeout=90))
        except Exception as e:
            print('chyba', url, e, file=sys.stderr)
    sys.exit('Overpass nedostupný')

out = [[round(e['lat'], 6), round(e['lon'], 6), int(e['tags'].get('crossing') == 'traffic_signals')]
       for e in load()['elements'] if e['type'] == 'node' and 48.088 < e['lat'] < 48.378 and 18.393 < e['lon'] < 18.751]
with open('data/signals.js', 'w') as fo:
    fo.write('/* svetelné križovatky – © OpenStreetMap contributors, ODbL 1.0 (tools/signals.py) */\n')
    fo.write('window.LEVICE_SIGNALS=' + json.dumps(out, separators=(',', ':')) + ';\n')
print('semafory:', len(out))
