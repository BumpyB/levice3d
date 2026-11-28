# Budovy z LLS ÚGKK SR (roof-trace, https://download.freemap.sk/lidar-budovy/): z .osm súborov štvorcov vyberie budovy
# v okolí ±1620 m od centra Levíc a uloží ich do JSON v súradniciach hry (x = východ, z = juh, metre)
# použitie: python3 tools/lidar_buildings.py out.json štvorec1.osm [štvorec2.osm …]
#           iná oblasť (dedina): python3 tools/lidar_buildings.py out.json --area cx cz half štvorec1.osm …   (herné metre)
import re,sys,json,math
lat0,lon0=48.21632,18.60009; M_LAT=111320; M_LON=111320*math.cos(math.radians(lat0)); HALF=1620
out=sys.argv[1]; res=[]; args=sys.argv[2:]; CX=CZ=0.
if args and args[0]=='--area': CX,CZ,HALF=map(float,args[1:4]); args=args[4:]
seen=set()
rn=re.compile(r"<node id='(-?\d+)' lat='([-\d.]+)' lon='([-\d.]+)'")
rnd=re.compile(r"<nd ref='(-?\d+)'"); rtag=re.compile(r"<tag k='([^']+)' v='([^']*)'")
for fn in args:
  nodes={}; nd=None; tags=None
  for line in open(fn,encoding='utf-8'):
    m=rn.search(line)
    if m: nodes[m.group(1)]=((float(m.group(3))-lon0)*M_LON, -(float(m.group(2))-lat0)*M_LAT); continue
    if '<way' in line: nd=[]; tags={}; continue
    if nd is None: continue
    m=rnd.search(line)
    if m: nd.append(m.group(1)); continue
    m=rtag.search(line)
    if m: tags[m.group(1)]=m.group(2); continue
    if '</way>' in line:
      pts=[nodes[r] for r in nd if r in nodes]; t=tags; nd=None
      if len(pts)>1 and pts[0]==pts[-1]: pts=pts[:-1]
      if len(pts)<3 or not any(abs(x-CX)<HALF and abs(z-CZ)<HALF for x,z in pts): continue
      key=(round(pts[0][0],1),round(pts[0][1],1),len(pts))      # budova na hranici dvoch štvorcov len raz
      if key in seen: continue
      seen.add(key)
      if 'height' not in t: continue
      # roof:shape chýba = zložitá strecha (napr. kostol), height je potom jej najvyšší bod
      res.append({ 'p':[[round(x,2),round(z,2)] for x,z in pts], 'h':float(t['height']), 'rs':t.get('roof:shape',''),
        'rh':float(t.get('roof:height',0) or 0), 'ro':t.get('roof:orientation','') })
json.dump(res,open(out,'w')); print(len(res),'budov')
