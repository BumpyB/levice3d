# zbalí JSON z lidar_buildings.py do window.LEVICE_LIDAR_BLD (python3 tools/lidar_encode.py out.json > data/lidar-buildings.js)
# formát: Int16 prúd, pre každú budovu: n, výška·10, tvar strechy (0 plochá, 1 sedlová, 2 valbová, 3 ihlan, 4 pultová, 5 zložitá/neurčená) + 8·(hrebeň naprieč),
#         výška strechy·10, x0·10, z0·10, potom n−1 rozdielov (dx·10, dz·10)
# okolie (dediny): python3 tools/lidar_encode.py --region out1.json [out2.json …] > data/region-lidar.js
#   → window.LEVICE_REGION_LIDAR_BLD, súradnice od ox,oz (−1600, −2600), aby sa zmestili do Int16
import sys,json,base64,struct
region=sys.argv[1]=='--region'; d=[]
for f in (sys.argv[2:] if region else sys.argv[1:2]): d+=json.load(open(f))
ox,oz=(-1600,-2600) if region else (0,0)
RS={'flat':0,'gabled':1,'hipped':2,'pyramidal':3,'skillion':4,'':5}; a=[]
for b in d:
  p=b['p']
  if len(p)>3000: continue
  q=[(round((x-ox)*10),round((z-oz)*10)) for x,z in p]
  a+= [len(q), round(b['h']*10), RS.get(b['rs'],5)+(8 if b['ro']=='across' else 0), round(b['rh']*10), q[0][0], q[0][1]]
  for i in range(1,len(q)): a+= [q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
assert all(-32768<=v<32768 for v in a)
b64=base64.b64encode(struct.pack('<%dh'%len(a),*a)).decode()
print('window.%s={"n":%d,%s"src":"LLS: \\u00daGKK SR (roof-trace, Freemap Slovakia)",b64:"%s"};'%('LEVICE_REGION_LIDAR_BLD' if region else 'LEVICE_LIDAR_BLD',len(d),('"ox":%d,"oz":%d,'%(ox,oz)) if region else '',b64))   # → data/lidar-buildings.js
