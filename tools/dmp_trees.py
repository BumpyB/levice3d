# z masky vysokej vegetácie (DMP 1.0) vyberie jednotlivé koruny: [x, z, polomer] v herných metroch
import numpy as np, json, sys, os
from scipy import ndimage as ndi
d=sys.argv[1]; veg=np.load(d+'/veg.npy')
M=json.load(open(d+'/meta.json')) if os.path.exists(d+'/meta.json') else {'cx':0,'cz':0,'half':1620}
PX=0.5; HALF=M['half']; CX=M['cx']; CZ=M['cz']
veg=ndi.binary_opening(veg, iterations=1)
lab,n=ndi.label(veg); sz=ndi.sum(veg,lab,range(1,n+1))
veg=np.isin(lab, np.nonzero(sz>=12)[0]+1)          # aspoň 3 m²
dist=ndi.distance_transform_edt(veg)*PX              # m k okraju koruny
sm=ndi.uniform_filter(dist,3)
mx=ndi.maximum_filter(sm,5)
RMAX=float(sys.argv[2]) if len(sys.argv)>2 else 4.5
cand=np.argwhere(veg & (dist>=0.9) & (sm>=mx-0.35))   # hrebene a vrcholy vzdialenosti
r=np.minimum(dist[cand[:,0],cand[:,1]], RMAX)
o=np.argsort(-r); cand=cand[o]; r=r[o]
CELL=10; grid={}; out=[]
K=float(sys.argv[3]) if len(sys.argv)>3 else .8
for (py,px),ri in zip(cand,r):
    x=CX-HALF+(px+.5)*PX; z=CZ-HALF+(py+.5)*PX
    if abs(x-CX)>HALF-22 or abs(z-CZ)>HALF-22: continue
    gx,gz=int((x+40000)//CELL),int((z+40000)//CELL); ok=True
    for a in range(gx-1,gx+2):
        for b in range(gz-1,gz+2):
            for (tx,tz,tr) in grid.get((a,b),()):
                if (tx-x)**2+(tz-z)**2 < (K*(tr+ri))**2: ok=False; break
            if not ok: break
        if not ok: break
    if ok:
        grid.setdefault((gx,gz),[]).append((x,z,ri)); out.append((round(x*2)/2,round(z*2)/2,round(ri*10)/10))
rs=np.array([t[2] for t in out])
print('stromy',len(out),'r: median %.1f'%np.median(rs),'hist',np.histogram(rs,[0,1.5,2.5,3.5,4.5,9])[0].tolist())
json.dump(out,open(d+'/trees.json','w'))
