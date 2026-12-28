# dopravné značky z OSM (uzly give_way/stop, maxspeed, maxweight, kruhové objazdy, obytné a pešie zóny, zákazy odbočenia) → data/signs.js
# python3 tools/signs.py > data/signs.js   (Overpass; pri preťažení skúsi záložný server)
# do dotazu ide len obdĺžnik mapy; značky, ktoré OSM nemá, si hra odvodí sama (src/traffic-signs.js)
import json, sys, time, urllib.request, urllib.parse
S,W,N,E=48.088,18.393,48.378,18.751   # obdĺžnik okolo hranice mapy (tools/hranica.gpx)
B=f'({S},{W},{N},{E})'
Q=f'''[out:json][timeout:120];
node["highway"~"^(give_way|stop)$"]{B};out body;
(way["highway"]["maxspeed"]{B};way["highway"]["maxweight"]{B};way["highway"]["junction"~"^(roundabout|circular)$"]{B};way["highway"~"^(living_street|pedestrian)$"]{B};);out tags;
relation["type"="restriction"]{B};out geom;'''
d=None
for url in ('https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
  try:
    req=urllib.request.Request(url, urllib.parse.urlencode({'data':Q}).encode(), {'User-Agent':'osm-data-script'})
    d=json.load(urllib.request.urlopen(req, timeout=180)); break
  except Exception as e: print('chyba',url,e,file=sys.stderr); time.sleep(5)
if d is None: sys.exit('Overpass nedostupný')
TURN={'no_left_turn':'nl','no_right_turn':'nr','only_straight_on':'os','only_left_turn':'ol','only_right_turn':'or'}
def num(v):
  try: f=float(v.split()[0]); return int(f) if f==int(f) else f
  except ValueError: return None
O={'yield':[],'speed':{},'weight':{},'round':[],'zone':{},'turn':[]}
for e in d['elements']:
  t=e.get('tags',{})
  if e['type']=='node':
    O['yield'].append([round(e['lat'],7),round(e['lon'],7),int(t['highway']=='stop'),{'forward':1,'backward':-1}.get(t.get('direction'),0)])
  elif e['type']=='way':
    v=num(t.get('maxspeed','')) if t.get('maxspeed') else None
    if v and not str(t.get('source:maxspeed','')).startswith('SK:') and v not in (50,90,130): O['speed'][e['id']]=v   # 50/90/130 platí zo zákona, bez značky
    w=num(t.get('maxweight','')) if t.get('maxweight') else None
    if w: O['weight'][e['id']]=w
    if t.get('junction') in ('roundabout','circular'): O['round'].append(e['id'])
    if t.get('highway') in ('living_street','pedestrian'): O['zone'][e['id']]='l' if t['highway']=='living_street' else 'p'
  else:
    k=TURN.get(t.get('restriction')); M=e.get('members',[])
    f=[m for m in M if m['role']=='from' and m['type']=='way']; v=[m for m in M if m['role']=='via' and m['type']=='node']
    if k and len(f)==1 and len(v)==1 and 'lat' in v[0]: O['turn'].append([f[0]['ref'],round(v[0]['lat'],7),round(v[0]['lon'],7),k])
print('/* dopravné značky © OpenStreetMap contributors, ODbL 1.0 (tools/signs.py)')
print('   yield: [lat, lon, 1 = stop / 0 = daj prednosť, smer jazdy: 1 v smere bodov cesty, -1 proti, 0 neuvedený]; speed, weight, zone (l obytná, p pešia): podľa id cesty;')
print('   round: id kruhových objazdov; turn: [id cesty, z ktorej sa ide, lat, lon križovatky, nl/nr zákaz odbočenia, os/ol/or prikázaný smer] */')
print('window.LEVICE_SIGNS='+json.dumps(O,separators=(',',':'))+';')
print({k:len(v) for k,v in O.items()},file=sys.stderr)
