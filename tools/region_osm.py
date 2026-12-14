# OSM dáta okolia Levíc (etapa 2 rozšírenia mapy): cesty, železnice, vodné toky a plochy, polia, lúky, lesy
# použitie: python3 tools/region_osm.py hranica.gpx out.json            (stiahne z Overpass API)
#           python3 tools/region_osm.py hranica.gpx out.json data/region-osm.js   (z uloženého out.json vyrobí dátový súbor)
#           python3 tools/region_osm.py hranica.gpx out.json --bbox j,z,s,v[;j,z,s,v…]  (stiahne len tieto obdĺžniky, napr. pásy pri rozšírení hranice)
#           python3 tools/region_osm.py hranica.gpx out.json data/region-osm.js --add     (pridá prvky k existujúcemu súboru bez duplicít podľa id
#                                                                                          a nastaví novú hranicu z hranica.gpx)
#           python3 tools/region_osm.py hranica.gpx out.json --water-rel   (stiahne len vodné multipolygóny – na doplnenie ostrovov cez --add)
# multipolygóny (relácie) sa poskladajú z vonkajších ciest do uzavretých obrysov; diery (inner) vodných plôch = ostrovy
# sa uložia ako samostatné prvky {hole:'water'} s id −(relácia·100 + 50 + k) – hra ich odčíta od hladiny (water.js)
import sys, json, re, math, os, urllib.request, urllib.parse

ADD='--add' in sys.argv
if ADD: sys.argv.remove('--add')
WREL='--water-rel' in sys.argv
if WREL: sys.argv.remove('--water-rel')
BBOX=None
if '--bbox' in sys.argv:
  k=sys.argv.index('--bbox'); BBOX=[tuple(map(float,b.split(','))) for b in sys.argv[k+1].split(';')]; del sys.argv[k:k+2]
gpx=open(sys.argv[1],encoding='utf-8').read()
B=[(float(a),float(b)) for a,b in re.findall(r'lat="([0-9.]+)" lon="([0-9.]+)"',gpx)]
s=min(p[0] for p in B)-.004; n=max(p[0] for p in B)+.004; w=min(p[1] for p in B)-.006; e=max(p[1] for p in B)+.006

def QQ(s,w,n,e): return f'''
 way["highway"~"^({HW})$"]({s},{w},{n},{e});
 way["railway"="rail"]({s},{w},{n},{e});
 way["waterway"~"^(river|canal|stream)$"]({s},{w},{n},{e});
 way["natural"~"^(water|wood|scrub|heath|wetland|grassland)$"]({s},{w},{n},{e});
 way["landuse"~"^(farmland|forest|meadow|orchard|vineyard|grass|allotments|farmyard|cemetery|quarry|reservoir|basin|residential|industrial)$"]({s},{w},{n},{e});
 relation["natural"~"^(water|wood|scrub|wetland)$"]({s},{w},{n},{e});
 relation["landuse"~"^(forest|farmland|meadow|orchard|vineyard|reservoir)$"]({s},{w},{n},{e});
 relation["waterway"="riverbank"]({s},{w},{n},{e});'''
def QW(s,w,n,e): return f'''
 relation["natural"="water"]({s},{w},{n},{e});
 relation["waterway"="riverbank"]({s},{w},{n},{e});
 relation["landuse"~"^(reservoir|basin)$"]({s},{w},{n},{e});'''
HW='motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|track|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link'
Q='[out:json][timeout:300];\n('+''.join((QW if WREL else QQ)(*b) for b in (BBOX or [(s,w,n,e)]))+'\n);\nout geom;'

raw=sys.argv[2]
if len(sys.argv)<4:
  req=urllib.request.Request(os.environ.get('OVERPASS','https://overpass-api.de/api/interpreter'), data=urllib.parse.urlencode({'data':Q}).encode(), headers={'User-Agent':'levice3d-data-tool'})
  open(raw,'wb').write(urllib.request.urlopen(req,timeout=400).read())
  print('uložené',raw,os.path.getsize(raw)//1024,'kB'); sys.exit()

D=json.load(open(raw,encoding='utf-8'))
KEEP=('highway','railway','waterway','natural','landuse','name','bridge','tunnel','layer','water','surface','tracktype','electrified','usage','service')
lat0=48.21632; ML=111320; MO=111320*math.cos(math.radians(lat0))
def rdp(pts,eps):
  if len(pts)<3: return pts
  a,b=pts[0],pts[-1]; dx=(b[1]-a[1])*MO; dz=(b[0]-a[0])*ML; L=math.hypot(dx,dz)
  best,bi=-1,0
  for i in range(1,len(pts)-1):
    px=(pts[i][1]-a[1])*MO; pz=(pts[i][0]-a[0])*ML
    d=abs(px*dz-pz*dx)/L if L>1e-9 else math.hypot(px,pz)
    if d>best: best,bi=d,i
  if best<=eps: return [a,b]
  return rdp(pts[:bi+1],eps)[:-1]+rdp(pts[bi:],eps)
def join(segs):   # spojí cesty do uzavretých obrysov
  segs=[list(x) for x in segs if len(x)>=2]; rings=[]
  while segs:
    cur=segs.pop(0)
    while cur[0]!=cur[-1]:
      for i,sg in enumerate(segs):
        if sg[0]==cur[-1]: cur+=sg[1:]; segs.pop(i); break
        if sg[-1]==cur[-1]: cur+=sg[::-1][1:]; segs.pop(i); break
        if sg[-1]==cur[0]: cur=sg+cur[1:]; segs.pop(i); break
        if sg[0]==cur[0]: cur=sg[::-1]+cur[1:]; segs.pop(i); break
      else: break
    if len(cur)>=4 and cur[0]==cur[-1]: rings.append(cur)
  return rings
out=[]; nrel=0; nhole=0; seen=set(); old=None
if ADD:   # existujúci súbor: prvky ostanú, pridajú sa len nové id
  old=json.loads(open(sys.argv[3],encoding='utf-8').read().split('window.LEVICE_REGION_OSM=',1)[1].rstrip().rstrip(';'))
  out=old['w']; seen={e[0] for e in out}
def emit(id,tags,pts,eps):
  if id in seen: return
  seen.add(id)
  pts=rdp(pts,eps)
  if len(pts)<2: return
  g=[]; la=lo=0
  for p in pts:
    a=round(p[0]*1e6); o=round(p[1]*1e6); g+=[a-la,o-lo]; la,lo=a,o
  out.append([id,tags,g])
for el in D['elements']:
  t={k:v for k,v in (el.get('tags') or {}).items() if k in KEEP}
  if el['type']=='way':
    pts=[(q['lat'],q['lon']) for q in el.get('geometry',[]) if q]
    area= not t.get('highway') and not t.get('railway') and not t.get('waterway')
    emit(el['id'],t,pts, 2.5 if area else (1.0 if t.get('railway') else 1.2))
  elif el['type']=='relation':
    outer=[[(q['lat'],q['lon']) for q in m.get('geometry',[]) if q] for m in el.get('members',[]) if m['type']=='way' and m.get('role') in ('outer','')]
    for k,r in enumerate(join(outer)):
      emit(-(el['id']*100+k),t,r,2.5); nrel+=1
    if t.get('natural')=='water' or t.get('waterway')=='riverbank' or t.get('landuse') in ('reservoir','basin'):   # ostrovy
      inner=[[(q['lat'],q['lon']) for q in m.get('geometry',[]) if q] for m in el.get('members',[]) if m['type']=='way' and m.get('role')=='inner']
      for k,r in enumerate(join(inner)[:50]):
        emit(-(el['id']*100+50+k),{'hole':'water'},r,2.5); nhole+=1
cnt={}
for _,t,_g in out:
  k=next((x+'='+t[x] for x in ('highway','railway','waterway','natural','landuse') if x in t),'?'); k=k.split('=')[0]+'='+t.get(k.split('=')[0],'')
  cnt[k]=cnt.get(k,0)+1
print(len(out),'prvkov,',nrel,'obrysov z relácií,',nhole,'ostrovov (dier vo vode)'); print(sorted(cnt.items(),key=lambda x:-x[1])[:30])
js=('/* okolie Levíc – dáta © OpenStreetMap contributors, ODbL 1.0 (cesty, železnice, voda, polia, lesy; kompaktný formát ako osm.js) */\n'
  'window.LEVICE_REGION_OSM='+json.dumps({'v':1,'bounds':[[round(a,6),round(b,6)] for a,b in B],'w':out},separators=(',',':'),ensure_ascii=False)+';\n')
open(sys.argv[3],'w',encoding='utf-8').write(js); print(sys.argv[3],len(js)//1024,'kB')
