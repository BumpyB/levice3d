# zbalí JSON z lidar_buildings.py do window.LEVICE_LIDAR_BLD (python3 tools/lidar_encode.py out.json > data/lidar-buildings.js)
# formát: Int16 prúd, pre každú budovu: n, výška·10, tvar strechy (0 plochá, 1 sedlová, 2 valbová, 3 ihlan, 4 pultová, 5 zložitá/neurčená) + 8·(hrebeň naprieč),
#         výška strechy·10, x0·10, z0·10, potom n−1 rozdielov (dx·10, dz·10)
# okolie (dediny): python3 tools/lidar_encode.py --region out1.json [out2.json …] > data/region-lidar.js
#   → window.LEVICE_REGION_LIDAR_BLD, súradnice od ox,oz (−1600, −2600), aby sa zmestili do Int16
# pridať k existujúcemu súboru: python3 tools/lidar_encode.py --region --add data/region-lidar.js out.json > nový.js (nové bloky sa pripíšu na koniec)
import sys,json,base64,struct
A=sys.argv[1:]; region=A[0]=='--region'; d=[]; prev=[]
if region and len(A)>2 and A[1]=='--add':
  # súbor nemusí byť čistý JSON (ručne doplnené bloky) – nové bloky sa pripíšu ako text
  t=open(A[2]).read().rstrip().rstrip(';'); t=t[t.index('=')+1:].strip(); prev=t[1:-1] if t.startswith('[') else t; A=A[:1]+A[3:]
for f in (A[1:] if region else A[0:1]): d+=json.load(open(f))
ox,oz=(-1600,-2600) if region else (0,0)
RS={'flat':0,'gabled':1,'hipped':2,'pyramidal':3,'skillion':4,'':5}
def pack(items, cx, cz):
  a=[]
  for b in items:
    p=b['p']
    if len(p)>3000: continue
    q=[(round((x-cx)*10),round((z-cz)*10)) for x,z in p]
    vals=[len(q), round(b['h']*10), RS.get(b['rs'],5)+(8 if b['ro']=='across' else 0), round(b['rh']*10), q[0][0], q[0][1]]
    for i in range(1,len(q)): vals+=[q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
    if not all(-32768<=v<32768 for v in vals): continue
    a+=vals
  return {'n':len(items),'ox':cx,'oz':cz,'src':'LLS: \u00daGKK SR (roof-trace, Freemap Slovakia)','b64':base64.b64encode(struct.pack('<%dh'%len(a),*a)).decode()}

if region:
  # rozdeľ do 5 km blokov, aby sa súradnice v 0,1 m vždy zmestili do Int16 (±3276 m od ox, oz)
  buckets={}
  for b in d:
    cx0=round(b['p'][0][0]/5000)*5000; cz0=round(b['p'][0][1]/5000)*5000
    buckets.setdefault((cx0,cz0),[]).append(b)
  chunks=[pack(items,cx0,cz0) for (cx0,cz0),items in sorted(buckets.items())]
  if prev:
    print('window.LEVICE_REGION_LIDAR_BLD=['+prev+','+','.join(json.dumps(c,separators=(',',':')) for c in chunks)+'];'); sys.exit()
  out_obj=chunks[0] if len(chunks)==1 else chunks
  print('window.LEVICE_REGION_LIDAR_BLD='+json.dumps(out_obj,separators=(',',':'))+';')
else:
  obj=pack(d,0,0); del obj['ox']; del obj['oz']
  print('window.LEVICE_LIDAR_BLD='+json.dumps(obj,separators=(',',':'))+';')   # → data/lidar-buildings.js
