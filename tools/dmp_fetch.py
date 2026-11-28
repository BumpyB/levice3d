# 1. krok: stiahne zlúčený obrázok DMP 1.0 (reliéf + vegetácia + budovy) pre ±1620 m okolo centra Levíc, 1 px ≈ 0.5 m
# iná oblasť (dedina): python3 tools/dmp_fetch.py <dir> cx cz half   (stred v herných metroch x = východ, z = juh; polovica strany)
import math,urllib.request,sys,os,time,json
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
CX,CZ,HALF=(float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4])) if len(sys.argv)>4 else (0.,0.,1620.)
lat0,lon0=48.21632,18.60009; R=6378137
mx=lambda lon: R*math.radians(lon)
my=lambda lat: R*math.log(math.tan(math.pi/4+math.radians(lat)/2))
M_LAT=111320; M_LON=111320*math.cos(math.radians(lat0))
half=HALF; N=max(1,math.ceil(2*half/810)); tile=2*half/N; T=round(tile*2)   # dlaždice po ≤ 810 m, 0,5 m/px
json.dump({'cx':CX,'cz':CZ,'half':half,'N':N,'T':T},open(f'{out}/meta.json','w'))
B="https://zbgis.skgeodesy.sk/zbgis/rest/services/LLS_DMP1_cache/MapServer/export"
for j in range(N):
  for i in range(N):
    fn=f"{out}/t_{j}_{i}.png"
    if os.path.exists(fn): continue
    x0=CX-half+i*tile; x1=x0+tile; z0=CZ-half+j*tile; z1=z0+tile   # z = juh
    lonA=lon0+x0/M_LON; lonB=lon0+x1/M_LON; latN=lat0-z0/M_LAT; latS=lat0-z1/M_LAT
    bbox=f"{mx(lonA)},{my(latS)},{mx(lonB)},{my(latN)}"
    u=f"{B}?bbox={bbox}&bboxSR=3857&imageSR=3857&size={T},{T}&format=png24&f=image"
    for k in range(4):
      try: d=urllib.request.urlopen(u,timeout=120).read(); break
      except Exception as e: print('retry',e); time.sleep(3)
    open(fn,'wb').write(d); print(fn,len(d),flush=True)
