# terén okolia Levíc (etapa 2): dlaždice Terrarium z13 → mriežka 25 m zarovnaná na stred mapy (±1600 m leží na čiare mriežky)
# použitie: python3 tools/region_dem.py hranica.gpx <dir> data/region-dem.js
#   <dir> = priečinok na dlaždice (chýbajúce sa stiahnu z https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/x/y.png)
# výšky sa posunú o medián rozdielu voči DMR 5.0 mesta (data/dem.js), aby okolie nadväzovalo na mesto
# výstup: uint16 (dm nad base), riadky po z, rozdiely susedov (delta) → gzip → base64 (hra rozbalí cez DecompressionStream)
import sys, re, os, math, json, gzip, base64, urllib.request, io
import numpy as np
from PIL import Image

gpx=open(sys.argv[1],encoding='utf-8').read(); D=sys.argv[2]; os.makedirs(D,exist_ok=True)
B=[(float(a),float(b)) for a,b in re.findall(r'lat="([0-9.]+)" lon="([0-9.]+)"',gpx)]
lat0,lon0=48.21632,18.60009; ML=111320; MO=111320*math.cos(math.radians(lat0))
xs=[(b-lon0)*MO for a,b in B]; zs=[-(a-lat0)*ML for a,b in B]
S=25; MARG=1200
i0=math.floor((min(xs)-MARG)/S); i1=math.ceil((max(xs)+MARG)/S); j0=math.floor((min(zs)-MARG)/S); j1=math.ceil((max(zs)+MARG)/S)
nx=i1-i0+1; nz=j1-j0+1
Z=13; N=2**Z; TS=256; tiles={}
def tile(tx,ty):
  k=(tx,ty)
  if k in tiles: return tiles[k]
  f=f'{D}/{Z}_{tx}_{ty}.png'
  if not os.path.exists(f):
    u=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png'
    open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'levice3d-data-tool'}),timeout=60).read())
  a=np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
  tiles[k]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768; return tiles[k]
def elev(lat,lon):
  fx=(lon+180)/360*N*TS; fy=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*N*TS
  x0=int(math.floor(fx-.5)); y0=int(math.floor(fy-.5)); u=fx-.5-x0; v=fy-.5-y0
  def px(x,y): return tile(x//TS,y//TS)[y%TS,x%TS]
  return px(x0,y0)*(1-u)*(1-v)+px(x0+1,y0)*u*(1-v)+px(x0,y0+1)*(1-u)*v+px(x0+1,y0+1)*u*v
H=np.zeros((nz,nx))
for j in range(nz):
  z=(j0+j)*S; lat=lat0-z/ML
  for i in range(nx):
    x=(i0+i)*S; H[j,i]=elev(lat,lon0+x/MO)
print('mriežka',nx,'×',nz,'dlaždíc',len(tiles))
# posun na výšky DMR 5.0 (mesto)
m=re.search(r'window.LEVICE_DEM=(\{.*?),b64:"([^"]+)"',open(os.path.join(os.path.dirname(__file__),'..','data','dem.js'),encoding='utf-8').read(),re.S)
meta=json.loads(m.group(1)+'}'); raw=base64.b64decode(m.group(2)); n=meta['n']
C=np.frombuffer(raw,dtype='<u2').reshape(n,n)*meta['unit']+meta['base']
diffs=[]
for jj in range(0,n,10):
  for ii in range(0,n,10):
    x=-meta['half']+ii*meta['step']; z=-meta['half']+jj*meta['step']
    diffs.append(C[jj,ii]-elev(lat0-z/ML,lon0+x/MO))
off=float(np.median(diffs)); print('posun voči DMR',round(off,2),'m, rozptyl',round(float(np.percentile(diffs,90)-np.percentile(diffs,10)),2),'m')
H+=off
base=math.floor(H.min())-1; U=np.round((H-base)*10).astype(np.int64)
d=U.copy(); d[:,1:]=U[:,1:]-U[:,:-1]; d=(d & 0xffff).astype('<u2')
b64=base64.b64encode(gzip.compress(d.tobytes(),9)).decode()
js=('/* terén okolia: Terrarium (Mapzen/AWS Open Data: SRTM, EU-DEM…) posunutý na výšky DMR 5.0 mesta; mriežka 25 m, uint16 dm nad base, delta po riadkoch, gzip */\n'
  'window.LEVICE_REGION_DEM='+json.dumps({'nx':nx,'nz':nz,'step':S,'x0':i0*S,'z0':j0*S,'base':base,'unit':.1})[:-1]+',b64:"'+b64+'"};\n')
open(sys.argv[3],'w').write(js); print(sys.argv[3],len(js)//1024,'kB, výšky',round(H.min()),'–',round(H.max()),'m')
