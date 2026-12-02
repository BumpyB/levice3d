# tabule začiatku/konca obce z OSM (node traffic_sign=city_limit) + stredy obcí (place=*) → data/city-limits.js
# python3 tools/city_limits.py > data/city-limits.js   (Overpass; pri preťažení skúsi záložný server)
import json, math, re, sys, time, urllib.request, urllib.parse
S,W,N,E=48.088,18.393,48.378,18.751   # obdĺžnik okolo hranice mapy (tools/hranica.gpx)
Q=f'''[out:json][timeout:120];
(node["traffic_sign"="city_limit"]({S},{W},{N},{E});
 node["place"~"^(city|town|village|hamlet|suburb|quarter|neighbourhood|isolated_dwelling|locality)$"]({S-.05},{W-.05},{N+.05},{E+.05}););out;'''
for url in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'):
  try:
    req=urllib.request.Request(url, urllib.parse.urlencode({'data':Q}).encode(), {'User-Agent':'levice3d-tools'})
    d=json.load(urllib.request.urlopen(req, timeout=180)); break
  except Exception as e: print('chyba',url,e,file=sys.stderr); time.sleep(5)
el=d['elements']
signs=[e for e in el if e['tags'].get('traffic_sign')=='city_limit']
places=[e for e in el if 'place' in e['tags'] and 'name' in e['tags']]
norm=lambda s: s.strip().lower()
def split(name):
  # „Obec časť Časť“, „Obec, časť Časť“, „Obec - Časť“ → (obec, časť)
  m=re.match(r'^(.*?),?\s+časť\s+(.+)$',name) or re.match(r'^(.*?)\s+-\s+(.+)$',name)
  return (m.group(1).strip(), m.group(2).strip()) if m else (name.strip(), None)
def dist(a,b): return math.hypot((a['lat']-b['lat'])*111320,(a['lon']-b['lon'])*111320*math.cos(math.radians(48.2)))
out=[]
for s in signs:
  obec,cast=split(s['tags']['name'])
  if obec.lower()=='nová dedina': obec='Nová Dedina'
  # stred: najbližší place s menom časti, inak obce, inak najbližší place vôbec (do 4 km)
  c=None
  for nm in [cast,obec]:
    if not nm: continue
    cand=[p for p in places if norm(p['tags']['name'])==norm(nm)]
    if cand: c=min(cand,key=lambda p:dist(p,s)); break
  if c is None or dist(c,s)>6000:
    near=[p for p in places if dist(p,s)<4000]
    c=min(near,key=lambda p:dist(p,s)) if near else None
  if c is None: print('bez stredu:',s['tags']['name'],file=sys.stderr); continue
  hu=s['tags'].get('name:hu')
  out.append([round(s['lat'],7),round(s['lon'],7),obec,cast or '',hu or '',round(c['lat'],6),round(c['lon'],6)])
out.sort()
print('/* tabule začiatku a konca obce: polohy z OSM (traffic_sign=city_limit) © OpenStreetMap contributors, ODbL 1.0 (tools/city_limits.py)')
print('   [lat, lon, obec, časť obce, maďarský názov, lat stredu, lon stredu] – stred obce/časti určuje smer vjazdu */')
print('window.LEVICE_CITY_LIMITS='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';')
print('signs',len(out),file=sys.stderr)
