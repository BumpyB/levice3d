# profil horizontu okolo Levíc z dlaždíc Terrarium (z10): pre každý smer maximálny výškový uhol terénu v pásmach vzdialenosti
import numpy as np, math, glob, os, sys, json
from PIL import Image
z=10; n=2**z; TS=256
D=sys.argv[1]; tiles={}
for f in glob.glob(D+'/10_*.png'):
  _,x,y=os.path.basename(f)[:-4].split('_'); a=np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
  tiles[(int(x),int(y))]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
def elev(lat,lon):
  fx=(lon+180)/360*n; fy=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n
  tx,ty=int(fx),int(fy); px=(fx-tx)*TS; py=(fy-ty)*TS; T=tiles.get((tx,ty))
  if T is None: return None
  i=min(TS-2,int(py)); j=min(TS-2,int(px)); u=py-i; v=px-j
  return T[i,j]*(1-u)*(1-v)+T[i+1,j]*u*(1-v)+T[i,j+1]*(1-u)*v+T[i+1,j+1]*u*v
lat0,lon0=48.21632,18.60009; M_LAT=111320; M_LON=111320*math.cos(math.radians(lat0))
h0=elev(lat0,lon0); eye=h0+25        # pohľad z mesta (strechy/kopec), nie zo dna ulice
Re=6371000; k=.13
BANDS=[(1700,7000),(7000,20000),(20000,60000)]
NA=720; prof=np.full((len(BANDS),NA),-90.0); dist=np.zeros((len(BANDS),NA))
for ai in range(NA):
  az=ai*360/NA; dx=math.sin(math.radians(az)); dn=math.cos(math.radians(az))   # azimut od severu na východ
  for bi,(r0,r1) in enumerate(BANDS):
    best=-90; bd=r0
    for r in np.arange(r0,r1,90.0):
      lat=lat0+dn*r/M_LAT; lon=lon0+dx*r/M_LON; h=elev(lat,lon)
      if h is None: continue
      ang=math.degrees(math.atan((h-eye-r*r*(1-k)/(2*Re))/r))
      if ang>best: best=ang; bd=r
    prof[bi,ai]=best; dist[bi,ai]=bd
print('výška centra',round(h0),'m')
for bi in range(3):
  p=prof[bi]; print('pásmo',BANDS[bi],'uhol min',round(p.min(),2),'max',round(p.max(),2),'pri az',int(np.argmax(p)*360/NA),'° vzdialenosť',int(dist[bi,np.argmax(p)]))
for az in range(0,360,30): ai=int(az*NA/360); print(az, [round(prof[b,ai],2) for b in range(3)])
json.dump({'na':NA,'prof':[[round(v,3) for v in prof[b]] for b in range(3)],'dist':[[int(v) for v in dist[b]] for b in range(3)],'h0':h0},open(sys.argv[2],'w'))
# dátový blok pre hru: uhly v stotinách stupňa, typická vzdialenosť pásma, veže Mochoviec (azimut, vzdialenosť, uhol päty)
# blok 1+2: štvorica (OSM, height 125); blok 3+4: rad štyroch veží ~1,6 km severnejšie (odčítané z ortofotosnímky,
# mierka podľa rozostupu štvorice ≈ 145 m: 3,2 m/px, juh štvorice y=660 px, x=147 px)
TW=[(48.253042,18.455842,0),(48.253114,18.457803,0),(48.251711,18.456067,0),(48.251806,18.458039,0)]
for px,py in [(220,80),(238,122),(250,163),(255,205)]:
  TW.append((48.2524+(660-py)*3.2/111320, 18.457+(px-147)*3.2/74196, 1))
tw=[]
for la,lo,grp in TW:
  e=(lo-lon0)*M_LON; nn=(la-lat0)*M_LAT; r=math.hypot(e,nn); az=math.degrees(math.atan2(e,nn))%360; h=elev(la,lo)
  tw.append([round(az,3),int(r),round(math.degrees(math.atan((h-eye-r*r*(1-k)/(2*Re))/r)),3),grp])
print('Mochovce',tw)
blk={'na':NA,'p':[[int(round(max(v,-.3)*100)) for v in prof[b]] for b in range(3)],'d':[int(np.median(dist[b])) for b in range(3)],'tw':tw}
open(sys.argv[3],'w').write('window.LEVICE_HORIZON='+json.dumps(blk,separators=(',',':'))+';'); print('blok',len(json.dumps(blk)),'B', blk['d'])
