# Ortofoto ZBGIS (© GKÚ, NLC) pre satelitný pohľad zo stíhačky (src/satellite.js): celé územie terénu okolia (LEVICE_REGION_DEM)
# stiahne po blokoch 4096 px (~2,5 m/px, EPSG:4326 – pixely lineárne v lat/lon ako herné súradnice), zmenší na M m/px
# (zmenšenie zároveň rozmaže vodoznaky) a zapíše jeden JPEG do data/sat-ortho.js (window.LEVICE_SAT)
#   python3 tools/sat_ortho.py <cache_dir> [m_na_px=8] [kvalita=78]
import sys,os,math,time,json,base64,io,urllib.request
from PIL import Image
cache=sys.argv[1]; os.makedirs(cache,exist_ok=True)
M=float(sys.argv[2]) if len(sys.argv)>2 else 8.; Q=int(sys.argv[3]) if len(sys.argv)>3 else 78
lat0,lon0=48.21632,18.60009; M_LAT=111320; M_LON=111320*math.cos(math.radians(lat0))
# rozsah = mriežka LEVICE_REGION_DEM (x0, z0, step, nx, nz) z data/region-dem.js
import re
_g=json.loads(re.search(r'LEVICE_REGION_DEM=(\{.*?),b64:',open(os.path.join(os.path.dirname(__file__),'..','data','region-dem.js')).read()).group(1)+'}')
X0,Z0=float(_g['x0']),float(_g['z0']); X1,Z1=X0+(_g['nx']-1)*_g['step'],Z0+(_g['nz']-1)*_g['step']
W,H=math.ceil((X1-X0)/M),math.ceil((Z1-Z0)/M); X1,Z1=X0+W*M,Z0+H*M
SRC=4096; BLK=10240.   # blok 10,24 km → 2,5 m/px zdroja
B="https://zbgis.skgeodesy.sk/zbgis/rest/services/Ortofoto/MapServer/export"
out=Image.new('RGB',(W,H))
nbx,nbz=math.ceil((X1-X0)/BLK),math.ceil((Z1-Z0)/BLK)
for j in range(nbz):
  for i in range(nbx):
    x0=X0+i*BLK; z0=Z0+j*BLK; x1=min(X1,x0+BLK); z1=min(Z1,z0+BLK)
    # ArcGIS export má štvorcové pixely v stupňoch (inak bbox roztiahne) → výška obrázka podľa pomeru stupňov
    sw=round(SRC*(x1-x0)/BLK); sh=round(sw*((z1-z0)/M_LAT)/((x1-x0)/M_LON))
    fn=f"{cache}/d_{j}_{i}.jpg"
    if not os.path.exists(fn):
      bbox=f"{lon0+x0/M_LON},{lat0-z1/M_LAT},{lon0+x1/M_LON},{lat0-z0/M_LAT}"
      u=f"{B}?bbox={bbox}&bboxSR=4326&imageSR=4326&size={sw},{sh}&format=jpg&f=image"
      for k in range(5):
        try: d=urllib.request.urlopen(u,timeout=180).read(); break
        except Exception as e: print('znova',e,flush=True); time.sleep(5)
      open(fn,'wb').write(d); print(fn,len(d),flush=True)
    im=Image.open(fn).convert('RGB')
    px0,pz0=round((x0-X0)/M),round((z0-Z0)/M); px1,pz1=round((x1-X0)/M),round((z1-Z0)/M)
    out.paste(im.resize((px1-px0,pz1-pz0),Image.LANCZOS),(px0,pz0))
buf=io.BytesIO(); out.save(buf,'JPEG',quality=Q,optimize=True,progressive=True)
js='/* ortofoto ZBGIS (© GKÚ, NLC), %g m/px, tools/sat_ortho.py */\nwindow.LEVICE_SAT=%s;\n'%(M,json.dumps(
  {'x0':X0,'z0':Z0,'x1':X1,'z1':Z1,'w':W,'h':H,'src':'Ortofoto © GKÚ, NLC','jpg':'data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()}))
open(os.path.join(os.path.dirname(__file__),'..','data','sat-ortho.js'),'w').write(js)
print('obrázok',W,'×',H,'px, JPEG',len(buf.getvalue())//1024,'kB')
