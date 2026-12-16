# počet a smer jazdných pruhov, odbočovacie šípky a cyklopruhy z OSM (lanes, lanes:forward/backward, turn:lanes, cycleway) → data/lanes.js
# python3 tools/lanes.py [odpoveď_overpass.json] > data/lanes.js   (bez argumentu stiahne dáta z Overpass; pri preťažení skúsi záložný server)
# výstup: { id cesty: [pruhy spolu, v smere bodov, proti smeru, šípky v smere, šípky proti, príznaky] }
#   šípky: pruhy zľava doprava v smere jazdy oddelené |, s = rovno, l = vľavo, r = vpravo; príznaky: 1 cyklopruhy, 2 kruhový objazd, 4 bez čiar
import json, sys, time, urllib.request, urllib.parse
S,W,N,E=48.088,18.393,48.378,18.751   # obdĺžnik okolo hranice mapy (tools/hranica.gpx)
Q=f'''[out:json][timeout:120];
(way["highway"]["lanes"]({S},{W},{N},{E}); way["highway"]["turn:lanes"]({S},{W},{N},{E}); way["highway"]["cycleway"="lane"]({S},{W},{N},{E});
 way["highway"]["oneway"="yes"]["highway"~"_link$"]({S},{W},{N},{E}); way["highway"]["junction"~"^(roundabout|circular)$"]({S},{W},{N},{E}););out tags;'''
d=None
if len(sys.argv)>1: d=json.load(open(sys.argv[1]))
else:
  for url in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'):
    try:
      req=urllib.request.Request(url, urllib.parse.urlencode({'data':Q}).encode(), {'User-Agent':'levice3d-tools'})
      d=json.load(urllib.request.urlopen(req, timeout=180)); break
    except Exception as e: print('chyba',url,e,file=sys.stderr); time.sleep(5)
if d is None: sys.exit('Overpass nedostupný')
OK={p+s for p in ('motorway','trunk','primary','secondary','tertiary') for s in ('','_link')}|{'residential','unclassified','living_street','service'}
def num(t,k):
  try: return int(t.get(k,'0').split(';')[0])
  except ValueError: return 0
def turns(v):
  L=[]
  for lane in (v or '').split('|') if v else []:
    p=lane.split(';'); L.append(('s' if 'through' in p else '')+('l' if any(x in p for x in ('left','slight_left','sharp_left')) else '')+('r' if any(x in p for x in ('right','slight_right','sharp_right')) else ''))
  return '|'.join(L) if any(L) else ''
out={}
for e in d['elements']:
  t=e.get('tags',{}); h=t.get('highway')
  if e['type']!='way' or h not in OK: continue
  rb=t.get('junction') in ('roundabout','circular'); ow=t.get('oneway') in ('yes','1','true','-1') or (rb and t.get('oneway')!='no')
  n=num(t,'lanes')
  if not n: n=1 if rb or (ow and h.endswith('_link')) else 2
  f=num(t,'lanes:forward'); b=num(t,'lanes:backward')
  if ow: f,b=n,0
  elif f and not b: b=max(0,n-f)
  elif b and not f: f=max(0,n-b)
  elif not f and not b and n%2==0: f=b=n//2
  if not ow and f+b!=n: f=b=0                  # rozdelenie do smerov neznáme
  tf=turns(t.get('turn:lanes:forward') or (t.get('turn:lanes') if ow and t.get('oneway')!='-1' else '')); tb=turns(t.get('turn:lanes:backward'))
  if tf.count('|')+1!=f: tf=''
  if tb.count('|')+1!=b: tb=''
  fl=(1 if t.get('cycleway')=='lane' or t.get('cycleway:both')=='lane' else 0)|(2 if rb else 0)|(4 if t.get('lane_markings')=='no' else 0)
  if not ow and n==2 and not fl and not tf and not tb: continue   # bežná obojsmerná cesta
  out[e['id']]=[n,f,b,tf,tb,fl]
print('/* jazdné pruhy: OSM lanes / turn:lanes / cycleway © OpenStreetMap contributors, ODbL 1.0 (tools/lanes.py)')
print('   { id cesty OSM: [pruhy, v smere bodov, proti smeru, šípky v smere, šípky proti, príznaky 1 cyklopruhy 2 objazd 4 bez čiar] } */')
print('window.LEVICE_LANES='+json.dumps(out,separators=(',',':'))+';')
print('cesty',len(out),'3+ pruhy',sum(v[0]>2 for v in out.values()),'šípky',sum(bool(v[3] or v[4]) for v in out.values()),file=sys.stderr)
