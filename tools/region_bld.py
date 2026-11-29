# budovy dedín okolia Levíc (etapa 3) z OSM – podľa administratívnej hranice obce
# použitie: python3 tools/region_bld.py out.json "Hronské Kľačany" ["Ďalšia obec" …]   (stiahne z Overpass API)
#           python3 tools/region_bld.py out.json --api juh,západ,sever,východ          (obdĺžnik z hlavného API OSM – keď je Overpass preťažený)
#           python3 tools/region_bld.py out.json --js data/region-bld.js                (z uloženého out.json vyrobí dátový súbor)
#           python3 tools/region_bld.py out.json --js data/region-bld.js --add          (pridá budovy k existujúcemu súboru, bez duplicít podľa id)
# viac obcí: stiahni každú do vlastného .json a potom --js s viacerými súbormi: out1.json out2.json --js data/region-bld.js
import sys, json, os, urllib.request, urllib.parse

args=sys.argv[1:]
if '--js' in args:
  add='--add' in args
  if add: args.remove('--add')
  k=args.index('--js'); files=args[:k]; out_js=args[k+1]
  KEEP=('building','building:levels','levels','name','amenity','historic','religion','roof:shape','height','man_made','tower:type')
  out=[]; seen=set(); note=''
  if add:   # existujúci súbor: hlavička s menami zdrojov + JSON za '='
    old=open(out_js,encoding='utf-8').read(); note=old[old.index('obce: ')+6:old.index(' */')]
    out=json.loads(old[old.index('=',old.index('LEVICE_REGION_BLD'))+1:].rstrip().rstrip(';'))['w']; seen={e[0] for e in out}
  for f in files:
    D=json.load(open(f,encoding='utf-8'))
    for el in D['elements']:
      if el['type']!='way' or el['id'] in seen: continue
      seen.add(el['id'])
      t={k:v for k,v in (el.get('tags') or {}).items() if k in KEEP}
      g=[]; la=lo=0
      for q in el.get('geometry',[]):
        a=round(q['lat']*1e6); o=round(q['lon']*1e6); g+=[a-la,o-lo]; la,lo=a,o
      if len(g)>=6: out.append([el['id'],t,g])
  js=('/* budovy dedín okolia – dáta © OpenStreetMap contributors, ODbL 1.0 (kompaktný formát ako osm.js); obce: '+note+(' + ' if note else '')+json.dumps([os.path.basename(f) for f in files],ensure_ascii=False)+' */\n'
      'window.LEVICE_REGION_BLD='+json.dumps({'v':1,'w':out},separators=(',',':'),ensure_ascii=False)+';\n')
  open(out_js,'w',encoding='utf-8').write(js); print(out_js,len(out),'budov',len(js)//1024,'kB'); sys.exit()

raw=args[0]; names=args[1:]
if names and names[0]=='--api':   # hlavné API OSM: všetky body a cesty v obdĺžniku → budovy s geometriou (ako Overpass `out geom`)
  import xml.etree.ElementTree as ET
  s_,w_,n_,e_=names[1].split(',')
  u=f'https://api.openstreetmap.org/api/0.6/map?bbox={w_},{s_},{e_},{n_}'
  X=ET.fromstring(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'levice3d-data-tool'}),timeout=120).read())
  nodes={nd.get('id'):(float(nd.get('lat')),float(nd.get('lon'))) for nd in X.iter('node')}
  for nd in X.iter('node'):
    tg={t.get('k'):t.get('v') for t in nd.iter('tag')}
    if tg.get('place'): print('obec v obdĺžniku:',tg.get('name'),tg.get('place'))
  els=[]
  for w in X.iter('way'):
    tg={t.get('k'):t.get('v') for t in w.iter('tag')}
    if 'building' not in tg and tg.get('man_made')!='chimney': continue   # komíny (Mochovce) nie sú budovy, ale treba ich
    g=[{'lat':nodes[r.get('ref')][0],'lon':nodes[r.get('ref')][1]} for r in w.iter('nd') if r.get('ref') in nodes]
    els.append({'type':'way','id':int(w.get('id')),'tags':tg,'geometry':g})
  json.dump({'elements':els},open(raw,'w',encoding='utf-8'),ensure_ascii=False); print('uložené',raw,len(els),'budov'); sys.exit()
parts=''.join(f'area["boundary"="administrative"]["admin_level"="9"]["name"="{n}"]->.a{i};way["building"](area.a{i});' for i,n in enumerate(names))
Q=f'[out:json][timeout:200];({parts});out geom;'
req=urllib.request.Request(os.environ.get('OVERPASS','https://overpass.private.coffee/api/interpreter'), data=urllib.parse.urlencode({'data':Q}).encode(), headers={'User-Agent':'levice3d-data-tool'})
open(raw,'wb').write(urllib.request.urlopen(req,timeout=300).read())
D=json.load(open(raw,encoding='utf-8')); print('uložené',raw,len(D['elements']),'budov')
