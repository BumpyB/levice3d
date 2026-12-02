# jednosmerné cesty z OSM (oneway=yes|1|-1, junction=roundabout|circular – implicitne v smere bodov) → data/oneway.js
# python3 tools/oneway.py > data/oneway.js   (Overpass; pri preťažení skúsi záložný server)
# výstup: { id cesty: 1 = v smere bodov, -1 = proti } – hra (busOneway) ho uprednostní pred odhadom delených ciest
import json, sys, time, urllib.request, urllib.parse
S,W,N,E=48.088,18.393,48.378,18.751   # obdĺžnik okolo hranice mapy (tools/hranica.gpx)
Q=f'''[out:json][timeout:120];
(way["highway"]["oneway"~"^(yes|1|true|-1|reversible)$"]({S},{W},{N},{E});
 way["highway"]["junction"~"^(roundabout|circular)$"]({S},{W},{N},{E}););out tags;'''
d=None
for url in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'):
  try:
    req=urllib.request.Request(url, urllib.parse.urlencode({'data':Q}).encode(), {'User-Agent':'levice3d-tools'})
    d=json.load(urllib.request.urlopen(req, timeout=180)); break
  except Exception as e: print('chyba',url,e,file=sys.stderr); time.sleep(5)
if d is None: sys.exit('Overpass nedostupný')
out={}
for e in d['elements']:
  t=e.get('tags',{}); ow=t.get('oneway')
  if ow in ('no','false','0','reversible','alternating'): continue   # výslovne obojsmerná (aj na kruhovom objazde) / striedavá
  if t.get('highway') in ('footway','path','cycleway','steps','pedestrian','bridleway','corridor'): continue
  out[e['id']]= -1 if ow=='-1' else 1
print('/* jednosmerné cesty: OSM oneway / junction=roundabout © OpenStreetMap contributors, ODbL 1.0 (tools/oneway.py)')
print('   { id cesty OSM: 1 = jazda v smere bodov, -1 = proti smeru } */')
print('window.LEVICE_ONEWAY='+json.dumps(out,separators=(',',':'))+';')
print('oneway',len(out),'(z toho -1:',sum(1 for v in out.values() if v<0),')',file=sys.stderr)
