# trees.json → data/trees.js (window.LEVICE_TREES; python3 tools/dmp_encode.py trees.json > data/trees.js) (Int16 x, Int16 z v 0,5 m; Uint8 polomer koruny v 0,1 m)
# okolie (dediny): python3 tools/dmp_encode.py --region obec1/trees.json obec2/trees.json … > data/region-trees.js
#   → window.LEVICE_REGION_TREES, súradnice relatívne k ox,oz (stred mapy okolia), aby sa zmestili do Int16
import json, sys, base64, numpy as np
region=sys.argv[1]=='--region'; files=sys.argv[2:] if region else sys.argv[1:2]
T=[]; [T.extend(json.load(open(f))) for f in files]; T.sort(key=lambda t:(t[1],t[0]))
ox,oz=(-1600,-2600) if region else (0,0)
x=np.array([round((t[0]-ox)*2) for t in T],'<i2'); z=np.array([round((t[1]-oz)*2) for t in T],'<i2'); r=np.array([min(255,round(t[2]*10)) for t in T],'u1')
b=base64.b64encode(x.tobytes()+z.tobytes()+r.tobytes()).decode()
print('/* stromy: DMP 1.0 – vysoká vegetácia © ÚGKK SR (CC BY 4.0), koruny vybrané z masky 0,5 m (tools/dmp_*.py)'+(' – dediny okolia' if region else '')+' */')
print('window.%s={"n":%d,"unit":0.5,%s"src":"DMP 1.0 \\u00a9 \\u00daGKK SR (CC BY 4.0)",b64:"%s"};'%('LEVICE_REGION_TREES' if region else 'LEVICE_TREES',len(T),('"ox":%d,"oz":%d,'%(ox,oz)) if region else '',b))
