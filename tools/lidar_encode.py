# zbalí JSON z lidar_buildings.py do window.LEVICE_LIDAR_BLD (python3 tools/lidar_encode.py out.json > data/lidar-buildings.js)
# formát: Int16 prúd, pre každú budovu: n, výška·10, tvar strechy (0 plochá, 1 sedlová, 2 valbová, 3 ihlan, 4 pultová, 5 zložitá/neurčená) + 8·(hrebeň naprieč),
#         výška strechy·10, x0·10, z0·10, potom n−1 rozdielov (dx·10, dz·10)
import sys,json,base64,struct
d=json.load(open(sys.argv[1])); RS={'flat':0,'gabled':1,'hipped':2,'pyramidal':3,'skillion':4,'':5}; a=[]
for b in d:
  p=b['p']
  if len(p)>3000: continue
  q=[(round(x*10),round(z*10)) for x,z in p]
  a+= [len(q), round(b['h']*10), RS.get(b['rs'],5)+(8 if b['ro']=='across' else 0), round(b['rh']*10), q[0][0], q[0][1]]
  for i in range(1,len(q)): a+= [q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
assert all(-32768<=v<32768 for v in a)
b64=base64.b64encode(struct.pack('<%dh'%len(a),*a)).decode()
print('window.LEVICE_LIDAR_BLD={"n":%d,"src":"LLS: \\u00daGKK SR (roof-trace, Freemap Slovakia)",b64:"%s"};'%(len(d),b64))   # → data/lidar-buildings.js
