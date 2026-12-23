# Farby striech Levíc z ortofota ZBGIS 2023 (© GKÚ, NLC, CC BY 4.0) → data/roof-colors.js (window.LEVICE_ROOFS = { id budovy: 'rgb' po 4 bitoch })
# použitie: python3 tools/roof_colors.py budovy.json <priečinok na dlaždice> data/roof-colors.js
#   budovy.json = [{id,p:[[x,z],…]}] v herných metroch (export WORLD.buildings z hry v okruhu ±2,7 km)
# farba = medián pixlov vnútri obrysu zmenšeného o 0,8 m; strechy zakryté stromami (zelené a nerovnomerné) sa vynechajú
import json,math,urllib.request,concurrent.futures as cf,io,os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
Image.MAX_IMAGE_PIXELS=None
src,D,out=sys.argv[1:4]; lat0,lon0=48.21632,18.60009; ML=111320; MO=ML*math.cos(math.radians(lat0)); PX=.5; H=2720; N=4; T=2*H/N; S=round(T/PX); os.makedirs(D,exist_ok=True)
def tile(a):
    i,j=a; fn=f'{D}/{j}_{i}.jpg'; x0=-H+i*T; z0=-H+j*T
    if not os.path.exists(fn):
        b=f"{lon0+x0/MO},{lat0-(z0+T)/ML},{lon0+(x0+T)/MO},{lat0-z0/ML}"
        u=f"https://zbgis.skgeodesy.sk/zbgis/rest/services/Ortofoto/MapServer/export?bbox={b}&bboxSR=4326&imageSR=4326&size={S},{round(S*MO/ML)}&format=jpg&f=image"
        open(fn,'wb').write(urllib.request.urlopen(u,timeout=90).read())
    return i,j,Image.open(fn).convert('RGB').resize((S,S))
A=Image.new('RGB',(N*S,N*S))
with cf.ThreadPoolExecutor(4) as ex:
    for i,j,im in ex.map(tile,[(i,j) for j in range(N) for i in range(N)]): A.paste(im,(i*S,j*S))
im=np.asarray(A).astype(np.int16); R={}; skip=0
for b in json.load(open(src)):
    P=[((x+H)/PX,(z+H)/PX) for x,z in b['p']]; x0=int(min(p[0] for p in P)); y0=int(min(p[1] for p in P)); x1=int(max(p[0] for p in P))+2; y1=int(max(p[1] for p in P))+2
    if x0<0 or y0<0 or x1>=N*S or y1>=N*S: continue
    m=Image.new('L',(x1-x0+4,y1-y0+4)); ImageDraw.Draw(m).polygon([(x-x0+2,y-y0+2) for x,y in P],fill=255); e=m.filter(ImageFilter.MinFilter(3)); m=np.asarray(e if np.asarray(e).sum()>255*30 else m)[2:-2,2:-2]>0
    q=im[y0:y1,x0:x1][m[:y1-y0,:x1-x0]]
    if len(q)<16: continue
    c=np.median(q,0); g=2*q[:,1]-q[:,0]-q[:,2]; gr=((g>16)&(q.sum(1)<480)).mean(); sd=q.std(0).mean()
    if (gr>.5 and sd>17) or (gr>.8 and c.sum()<270): skip+=1; continue                          # stromy nad strechou
    l=q.sum(1); br=q[l>=np.percentile(l,45)]; c=np.median(br,0)                       # svetlejšia (osvetlená) strana strechy
    R[str(b['id'])]=''.join('%x'%int(min(15,max(0,round(v/17)))) for v in c)
open(out,'w').write('/* farby striech Levíc z ortofota ZBGIS 2023 (© GKÚ, NLC, CC BY 4.0) – tools/roof_colors.py */\nwindow.LEVICE_ROOFS='+json.dumps(R,separators=(',',':'))+';\n')
print('striech',len(R),'vynechaných pod stromami',skip,'súbor',os.path.getsize(out)//1024,'kB')
