# trees.json → data/trees.js (window.LEVICE_TREES; python3 tools/dmp_encode.py trees.json > data/trees.js) (Int16 x, Int16 z v 0,5 m; Uint8 polomer koruny v 0,1 m)
import json, sys, base64, numpy as np
T=json.load(open(sys.argv[1])); T.sort(key=lambda t:(t[1],t[0]))
x=np.array([round(t[0]*2) for t in T],'<i2'); z=np.array([round(t[1]*2) for t in T],'<i2'); r=np.array([min(255,round(t[2]*10)) for t in T],'u1')
b=base64.b64encode(x.tobytes()+z.tobytes()+r.tobytes()).decode()
print('/* stromy: DMP 1.0 – vysoká vegetácia © ÚGKK SR (CC BY 4.0), koruny vybrané z masky 0,5 m (tools/dmp_*.py) */')
print('window.LEVICE_TREES={"n":%d,"unit":0.5,"src":"DMP 1.0 \\u00a9 \\u00daGKK SR (CC BY 4.0)",b64:"%s"};'%(len(T),b))   # → data/trees.js
