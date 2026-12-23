# Opravy zástavby Levíc (sídliská): zbúrané a falošné budovy, budovy s átriom (OSM relácie), výšky panelákov bez lidaru.
# použitie: python3 tools/estates.py data/estates.js      (budovy s átriom číta z hlavného API OSM)
# GONE: v OSM / LLS dátach hry sú, ale na ortofote ZBGIS 2023 je na ich mieste tráva, stromy alebo ihrisko (overené pohľadom)
# LV:   panelák bez LLS → [podlažia, výška m]; výška podľa susednej sekcie toho istého bloku, ktorá LLS má (inak podľa tieňa a fotiek)
# KIND: nesprávne odhadnutý typ (sklady a dielne sa kreslili ako paneláky)
import sys,json,math,urllib.request,xml.etree.ElementTree as E
lat0,lon0=48.21632,18.60009; ML=111320; MO=ML*math.cos(math.radians(lat0))
GONE=[1060966299,1060966300,                                      # parkoviská pri Hlbokej, v OSM omylom aj building=yes
  58382411,58382169,58380932,58398021,58793535,79915450,79915453,58382552,79915448,79915445,488665129,58380986,58381977,58396825,
  58793654,58398061,58397739,58398629,1179904788,1375971150,1378362065,1378362072,
  'lls4119','lls45343','lls1110','lls8556','lls6093','lls6091','lls3954','lls45050','lls1860','lls8449','lls4118','lls3973','lls1162','lls32939']
P9=[9,28.0]; P8=[8,24.8]
LV={ **{i:P9 for i in (124093945,124093951,124093954,124093955,124093966,124093967,124093968,124093970,124093971,   # Vinohrady
        124209595,124209610,124209615,124209623,124209628,124209634,124209655, 58381314,58382668,58388487,58398740)},  # Rybníky – typ so schodiskovými vežami
     **{i:P8 for i in (58380889,58382441,58387849,58396823,58397517,58397587,58398057,110300318,110300334,110300352,110300353,110300362)},
     1375962960:[6,19.1], 1375962961:[6,19.1], 124209652:[4,19.7], 45258827:[3,0], 45258828:[3,0], 58382026:[2,0] }
KIND={ **{i:'warehouse' for i in (58381177,58381705,58381937,58381985,58382636,58387800,58388319,58388732,58397020,58398198,58398207,58398454,
        58381893,58388927,58396364,58397905,58397940,58398241,662506140,58382026)},
       **{i:'house' for i in (58323694,1318885749,1378015485,947669117)}, 58396390:'school', 58381629:'retail', 1376595160:'retail' }
REL=[12745540,14373523,16663752,1282708,1411922,2654427,3209402,11994895,947838,14149331,18974218,1574820,18307344]    # vonkajší obrys chýbal
def area(p): return sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))/2
def rel(i):
    r=E.fromstring(urllib.request.urlopen(urllib.request.Request(f"https://api.openstreetmap.org/api/0.6/relation/{i}/full",headers={'User-Agent':'levice3d-data-tool'}),timeout=60).read())
    nd={n.get('id'):((float(n.get('lon'))-lon0)*MO,-(float(n.get('lat'))-lat0)*ML) for n in r.findall('node')}
    wy={w.get('id'):[nd[x.get('ref')] for x in w.findall('nd')] for w in r.findall('way')}
    R=[x for x in r.findall('relation') if x.get('id')==str(i)][0]; t={k.get('k'):k.get('v') for k in R.findall('tag')}
    def rings(role):
        segs=[wy[m.get('ref')] for m in R.findall('member') if m.get('type')=='way' and (m.get('role') or 'outer')==role and m.get('ref') in wy]; out=[]
        while segs:                                              # obrys môže byť z viacerých úsekov
            c=list(segs.pop(0))
            while c[0]!=c[-1]:
                for k,s in enumerate(segs):
                    if s[0]==c[-1]: c+=s[1:]; segs.pop(k); break
                    if s[-1]==c[-1]: c+=s[::-1][1:]; segs.pop(k); break
                else: break
            out.append(c[:-1] if c[0]==c[-1] else c)
        return out
    o=max(rings('outer'),key=lambda p:abs(area(p)))
    if area(o)<0: o=o[::-1]
    for h in rings('inner'):                                     # átrium: spojí sa s obrysom rezom (jeden mnohouholník bez diery)
        if area(h)>0: h=h[::-1]
        a,b=min(((a,b) for a in range(len(o)) for b in range(len(h))),key=lambda q:math.dist(o[q[0]],h[q[1]]))
        o=o[:a+1]+h[b:]+h[:b+1]+o[a:]
    lv=int(t.get('building:levels',0) or 0)
    return { 'id':i,'k':t['building'],'n':t.get('name'),'lv':lv,'p':[[round(x,2),round(z,2)] for x,z in o] }
out={ 'gone':GONE,'lv':LV,'kind':KIND,'add':[rel(i) for i in REL] }
open(sys.argv[1],'w').write('/* opravy zástavby Levíc: zbúrané budovy, budovy s átriom (© OpenStreetMap contributors, ODbL 1.0), výšky panelákov – tools/estates.py */\nwindow.LEVICE_ESTATES='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print('odstránených',len(GONE),'výšok',len(LV),'typov',len(KIND),'pridaných',len(REL))
