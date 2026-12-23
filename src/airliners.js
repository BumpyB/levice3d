'use strict';
// Levice 3D – dopravné lietadlá vo výške podľa skutočných preletov nad Levicami
// Dáta: data/airliners.js (jeden celý deň z ADS-B, adsb.lol, ODbL 1.0; tools/airliners.py). Lietajú v skutočnom čase:
// o 14:30 na hodinách počítača je nad mestom to, čo tam bolo v ten deň o 14:30. Hra je offline, živé dáta nesťahuje.
// Ďaleké lietadlo (až 110 km) sa kreslí zmenšené v ALN_R od kamery v tom istom smere – dohľad hry je len pár kilometrov.
// Letové hladiny (9 – 12 km) sú pri strope stíhačky (11 km nad terénom) alebo nad ním, preto je výška nad 4 km stlačená (alnAlt): 12 km → 7,9 km.
// Tvary sú zjednodušené (rozmery podľa typu), nátery sú odhad podľa farieb dopravcov, dĺžka a výskyt kondenzačných stôp tiež odhad.
const ALN_R=2030, ALN_FAR=110000, ALN_SEG=44;   // ALN_R: tesne pred obláčikmi a za prstencom kopcov (sky.js)
const ALN_LOW=4000, ALN_SQ=.488, ALN_ICE=alnAlt(8200);   // ALN_ICE: odtiaľto hore vznikajú kondenzačné stopy
function alnAlt(h){ return h>ALN_LOW? ALN_LOW+(h-ALN_LOW)*ALN_SQ : h; }
const ALN={ ok:false, t:0, list:[], act:[], geo:{}, tex:{}, trail:null, pts:null, scanT:0, off:0, on:true };

// typ: názov, dĺžka, rozpätie, polomer trupu, počet motorov, polomer motora, zvláštnosti
// w = winglety, r = motory na chvoste a kýl v tvare T, h = hrb 747, d = dve paluby
const ALN_TYPE={
  A19N:['Airbus A319neo',33.8,35.8,1.98,2,1.2,'w'], A20N:['Airbus A320neo',37.6,35.8,1.98,2,1.2,'w'], A21N:['Airbus A321neo',44.5,35.8,1.98,2,1.2,'w'],
  A319:['Airbus A319',33.8,34.1,1.98,2,1,''], A320:['Airbus A320',37.6,34.1,1.98,2,1,''], A321:['Airbus A321',44.5,34.1,1.98,2,1,''],
  B734:['Boeing 737-400',36.4,28.9,1.88,2,.95,''], B737:['Boeing 737-700',33.6,35.8,1.88,2,.95,'w'], B738:['Boeing 737-800',39.5,35.8,1.88,2,.95,'w'],
  B739:['Boeing 737-900',42.1,35.8,1.88,2,.95,'w'], B38M:['Boeing 737 MAX 8',39.5,35.9,1.88,2,1.05,'w'], B39M:['Boeing 737 MAX 9',42.2,35.9,1.88,2,1.05,'w'],
  B752:['Boeing 757-200',47.3,38,1.88,2,1.2,''], B762:['Boeing 767-200',48.5,47.6,2.51,2,1.35,''], B763:['Boeing 767-300',54.9,47.6,2.51,2,1.35,''],
  B772:['Boeing 777-200',63.7,60.9,3.1,2,1.8,''], B77L:['Boeing 777-200LR',63.7,64.8,3.1,2,1.95,''], B77W:['Boeing 777-300ER',73.9,64.8,3.1,2,1.95,''],
  B788:['Boeing 787-8',56.7,60.1,2.9,2,1.7,''], B789:['Boeing 787-9',62.8,60.1,2.9,2,1.7,''], B78X:['Boeing 787-10',68.3,60.1,2.9,2,1.7,''],
  A306:['Airbus A300-600',54.1,44.8,2.82,2,1.35,''], A332:['Airbus A330-200',58.8,60.3,2.82,2,1.45,'w'], A333:['Airbus A330-300',63.7,60.3,2.82,2,1.45,'w'],
  A339:['Airbus A330-900',63.7,64,2.82,2,1.7,'w'], A343:['Airbus A340-300',63.7,60.3,2.82,4,1.05,'w'], A346:['Airbus A340-600',75.3,63.5,2.82,4,1.3,'w'],
  A359:['Airbus A350-900',66.8,64.8,2.98,2,1.75,'w'], A35K:['Airbus A350-1000',73.8,64.8,2.98,2,1.8,'w'], A388:['Airbus A380',72.7,79.8,3.57,4,1.6,'d'],
  B742:['Boeing 747-200',70.7,59.6,3.25,4,1.3,'h'], B744:['Boeing 747-400',70.7,64.4,3.25,4,1.3,'hw'], B748:['Boeing 747-8',76.3,68.4,3.25,4,1.45,'h'],
  BCS1:['Airbus A220-100',35,35.1,1.75,2,1.05,'w'], BCS3:['Airbus A220-300',38.7,35.1,1.75,2,1.05,'w'], E170:['Embraer 170',29.9,26,1.55,2,.8,'w'],
  E75L:['Embraer 175',31.7,28.7,1.55,2,.8,'w'], E190:['Embraer 190',36.2,28.7,1.55,2,.88,'w'], E195:['Embraer 195',38.7,28.7,1.55,2,.88,'w'],
  E290:['Embraer E190-E2',36.2,33.7,1.55,2,1.05,''], E295:['Embraer E195-E2',41.5,35.1,1.55,2,1.05,''],
  CRJ9:['Bombardier CRJ900',36.2,24.9,1.35,2,.75,'rw'], CRJX:['Bombardier CRJ1000',39.1,26.2,1.35,2,.75,'rw'] };

// dopravca (kód ICAO): názov, nápis, farba nápisu, kýl, vzor kýla, farba vzoru, ďalšie farby (b trup, s spodok, e motory, r zadok trupu, n nos, c nákladné bez okien)
const ALN_AIR={
  RYR:['Ryanair','RYANAIR','#0b2f86','#0b2f86','disc','#f2c800',{ s:'#0b2f86' }], WZZ:['Wizz Air','WIZZ','#c6007e','#c6007e','','',{ r:'#c6007e', e:'#c6007e' }],
  THY:['Turkish Airlines','TURKISH AIRLINES','#17305e','#c8102e','disc','#ffffff',{}], TKJ:['AJet','AJet','#1b4fb0','#1b4fb0','band','#35c3e8',{}],
  PGT:['Pegasus','PEGASUS','#c8102e','#ffc20e','band','#d2202e',{ e:'#ffc20e' }], SXS:['SunExpress','SunExpress','#00508f','#00508f','disc','#f7a800',{ e:'#00508f' }],
  KLM:['KLM','KLM','#ffffff','#f4f6f7','text','#00a1de',{ t:'#00a1de', l:'#003145', ft:'KLM' }], SIA:['Singapore Airlines','SINGAPORE AIRLINES','#13224f','#13224f','band','#e0a526',{}],
  UAE:['Emirates','Emirates','#b8892b','#ffffff','flag','',{}], QTR:['Qatar Airways','QATAR','#6b1338','#d9d6d0','disc','#6b1338',{ b:'#e4e2dd' }],
  ETD:['Etihad','ETIHAD','#6d5526','#c9a45c','band','#efe2c4',{ b:'#e6dcc8' }], DLH:['Lufthansa','Lufthansa','#05164d','#05164d','ring','#ffffff',{}],
  GEC:['Lufthansa Cargo','Lufthansa Cargo','#05164d','#05164d','ring','#ffffff',{ c:1 }], EWG:['Eurowings','Eurowings','#97144d','#97144d','band','#5aa9c9',{}],
  SAS:['SAS','SAS','#0a1f5c','#0a1f5c','text','#ffffff',{ ft:'SAS' }], KAL:['Korean Air','KOREAN AIR','#0b3d8c','#8fcbe6','disc','#0b3d8c',{ t:'#8fcbe6' }],
  LOT:['LOT','LOT','#11397e','#11397e','ring','#ffffff',{}], NOZ:['Norwegian','norwegian','#14224f','#d81939','','',{ n:'#d81939' }], NSZ:['Norwegian','norwegian','#14224f','#d81939','','',{ n:'#d81939' }],
  AUA:['Austrian','Austrian','#d8121a','#d8121a','band','#ffffff',{ s:'#d8121a', e:'#d8121a' }], SWR:['SWISS','SWISS','#d8121a','#d8121a','cross','#ffffff',{}],
  BAW:['British Airways','BRITISH AIRWAYS','#14285e','#14285e','band','#c8102e',{ s:'#14285e', e:'#14285e' }], THA:['Thai Airways','THAI','#4b1f78','#4b1f78','band','#d9a227',{}],
  BCS:['DHL (European Air Transport)','DHL','#d40511','#ffcc00','text','#d40511',{ b:'#ffcc00', ft:'DHL', c:1 }], UPS:['UPS','UPS','#4a2c17','#4a2c17','disc','#ffb500',{ c:1 }],
  AIC:['Air India','AIR INDIA','#9e1b32','#9e1b32','band','#d9a227',{}], TVS:['Smartwings','Smartwings','#e8641b','#e8641b','','',{}], ROT:['TAROM','TAROM','#13397a','#13397a','','',{}],
  CAI:['Corendon Airlines','Corendon','#d2202e','#d2202e','','',{}], EXS:['Jet2','Jet2','#d2202e','#d2202e','','',{ b:'#dfe2e4' }], TOM:['TUI','TUI','#d2202e','#70b5dc','','',{ b:'#dceef7' }],
  EJU:['easyJet','easyJet','#ff6600','#ff6600','','',{ e:'#ff6600' }], CSH:['Shanghai Airlines','SHANGHAI AIRLINES','#c8102e','#c8102e','','',{}], CLX:['Cargolux','cargolux','#c8102e','#c8102e','band','#7f8c93',{ c:1 }],
  CAL:['China Airlines','CHINA AIRLINES','#1c2f66','#b3a3cf','disc','#d6448c',{}], GIA:['Garuda Indonesia','Garuda Indonesia','#0f4c81','#0f6f8f','band','#8fd0d8',{}], MSR:['EgyptAir','EGYPTAIR','#10285a','#10285a','disc','#d9a227',{}],
  AHY:['Azerbaijan Airlines','AZERBAIJAN','#12407c','#12407c','','',{}], MPH:['Martinair Cargo','Martinair','#c8102e','#c8102e','','',{ c:1 }], VKG:['Sunclass Airlines','Sunclass','#f08a00','#f08a00','','',{}],
  BOX:['AeroLogic','AeroLogic','#12305e','#12305e','','',{ c:1 }], HVN:['Vietnam Airlines','Vietnam Airlines','#d9a227','#0d5b78','disc','#d9a227',{ t:'#0d5b78' }], QFA:['Qantas','QANTAS','#d8121a','#d8121a','','',{}],
  ELY:['El Al','EL AL','#12397c','#ffffff','band','#12397c',{}], FDB:['flydubai','flydubai','#0a5ca8','#0a5ca8','band','#f08a00',{}], GFA:['Gulf Air','GULF AIR','#8a6d2f','#b08d3f','','',{}],
  CMB:null, CPA:['Cathay Pacific','CATHAY PACIFIC','#0a5f5c','#0a5f5c','','',{}], EIN:['Aer Lingus','AerLingus','#00695e','#00695e','','',{}], AEE:['Aegean','AEGEAN','#14285e','#14285e','','',{}],
  ETH:['Ethiopian','Ethiopian','#0b7a3b','#0b7a3b','band','#f7c600',{}], RJA:['Royal Jordanian','ROYAL JORDANIAN','#2b2b2f','#2b2b2f','','',{}], BTI:['airBaltic','airBaltic','#10285a','#bfd630','','',{ e:'#bfd630' }],
  VIR:['Virgin Atlantic','virgin atlantic','#5b2a86','#d8121a','','',{ e:'#d8121a' }], KZR:['Air Astana','air astana','#8a6d2f','#0f7f86','','',{}], FIN:['Finnair','FINNAIR','#0b1560','#0b1560','','',{}],
  MSC:['Air Cairo','AIR CAIRO','#12407c','#12407c','','',{}], ISR:['Israir','ISRAIR','#12407c','#12407c','','',{}], MNB:['MNG Airlines','MNG','#d2202e','#d2202e','','',{ c:1 }], ASL:['Air Serbia','AirSERBIA','#14285e','#14285e','','',{}],
  SYR:['Syrian Air','SYRIANAIR','#12407c','#12407c','','',{}], HYM:null };
ALN_AIR.WMT=ALN_AIR.WUK=ALN_AIR.WZZ; ALN_AIR.EZY=ALN_AIR.EJU;
function alnAir(call){ return ALN_AIR[call.slice(0,3)]||null; }

/* ---------- model: jedna sieť a jedna textúra na lietadlo ---------- */
// plátno 2048 × 512 (mobil polovičné): ľavý bok, pravý bok, kýl z oboch strán a vzorky farieb pre krídla a motory
const ALN_ROW=168, ALN_SW=['wing','eng','dark','metal','tip'];
function alnUV(x,y){ return [x/2048,1-y/512]; }
function alnSw(k){ return alnUV(1030+ALN_SW.indexOf(k)*80,420); }
function alnGeo(type){
  if(ALN.geo[type]) return ALN.geo[type];
  const [,L,span,r,ne,re,fl]=ALN_TYPE[type], pos=[], uv=[], idx=[], V=(x,y,z,t)=>{ pos.push(x,y,z); uv.push(t[0],t[1]); return pos.length/3-1; };
  const strip=(A,B)=>{ for(let i=0;i<A.length-1;i++) idx.push(A[i],B[i],A[i+1], A[i+1],B[i],B[i+1]); };
  // trup: [podiel dĺžky od nosa, polomer, zdvih osi] v násobkoch polomeru
  const hump=f=>fl.includes('h')? (f<.33? Math.min(1,Math.max(0,(f-.02)/.06)) : Math.max(0,1-(f-.33)/.09))*.42 : 0, tall=fl.includes('d')? 1.18 : 1;
  const S=[[0,.03,-.28],[.008,.3,-.22],[.022,.55,-.13],[.045,.79,-.05],[.075,.94,-.01],[.11,1,0],[.2,1,0],[.33,1,0],[.42,1,0],[.67,1,0],[.76,.89,.08],[.85,.66,.22],[.93,.38,.37],[.985,.16,.47],[1,.05,.5]], NA=10;
  for(const s of [1,-1]){ let prev=null;   // +x je ľavý bok (predok +z)
    for(const [f,q,dy] of S){ const row=[];
      for(let i=0;i<=NA;i++){ const a=i/NA*Math.PI, c=Math.cos(a); row.push(V(s*Math.sin(a)*q*r,(c*q*tall+(c>0? c*hump(f)*q : 0)+dy)*r,(.5-f)*L,
        alnUV(s>0? 3+f*2042 : 2045-f*2042,(s>0? 0 : ALN_ROW)+2+i/NA*(ALN_ROW-4)))); }
      if(prev) strip(prev,row); prev=row; } }
  // plocha z rezov [x, y, z nábežnej hrany, hĺbka, hrúbka]; fin = hrúbka do strán
  const surf=(R,t,fin)=>{ let prev=null; for(const q of R){ const [x,y,z,c,h]=q, P=[[0,0],[.3,.5],[1,0],[.3,-.5],[0,0]], row=P.map(([k,o])=>V(x+(fin? o*h : 0),y+(fin? 0 : o*h),z-k*c,typeof t==='function'? t(q,k,o) : t)); if(prev) strip(prev,row); prev=row; } };
  const wide=span>42, b=span/2, sw=wide? .62 : .5, z0=L*.13+(wide? 0 : -.6), rear=fl.includes('r'), wy=-r*.62*tall, tw=alnSw('wing');
  const LE=x=>z0-(rear? L*.09 : 0)-sw*x, wY=x=>wy+(x-r*.6)*.095;
  const ring=(x,y,z,R,n,t)=>{ const o=[]; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2; o.push(V(x+Math.cos(a)*R,y+Math.sin(a)*R,z,t)); } return o; };
  const engine=(x,y,z)=>{ const e=alnSw('eng'), d=alnSw('dark'), m=alnSw('metal'), l=re*3.4;
    const A=[[0,.9,m],[-.12*l,1,m]], B=[[-.12*l,1,e],[-.45*l,1,e],[-.78*l,.78,e]], C=[[-.78*l,.55,m],[-1.05*l,.2,m]];
    for(const Q of [A,B,C]){ let p=null; for(const [dz,k,t] of Q){ const w=ring(x,y,z+dz,re*k,12,t); if(p) strip(p,w); p=w; } }
    strip(ring(x,y,z-.1*l,.01,12,d),ring(x,y,z-.1*l,re*.9,12,d)); strip(ring(x,y,z-.78*l,.01,12,d),ring(x,y,z-.78*l,re*.78,12,d)); };
  for(const s of [-1,1]){
    const c0=span*.185, c1=span*.1, c2=span*.038, R=[[s*r*.3,wY(r*.3),LE(r*.3),c0,c0*.11],[s*b*.36,wY(b*.36),LE(b*.36),c1,c1*.1],[s*b*.97,wY(b*.97),LE(b*.97),c2,c2*.09]];
    surf(R,tw);
    const x1=b*.97, y1=wY(x1), z1=LE(x1), wl=b*(fl.includes('h')? .5 : wide? .75 : .9);
    if(fl.includes('w')) surf([[s*x1,y1,z1,c2,c2*.09],[s*(x1+.03*wl),y1+.045*wl,z1-.03*wl,c2*.8,c2*.07],[s*(x1+.045*wl),y1+.125*wl,z1-.1*wl,c2*.35,c2*.03]],alnSw('tip'),true);
    else surf([[s*x1,y1,z1,c2,c2*.09],[s*b,wY(b),z1-.05*b,c2*.45,c2*.04]],tw);
    if(rear){ engine(s*(r+re*1.35),r*.35,-L*.24); surf([[s*r*.7,r*.35,-L*.25,re*2.2,.25],[s*(r+re),r*.35,-L*.25,re*2.2,.25]],tw); }
    else for(const k of ne===4? [.38,.67] : [.33]){ const x=b*k, y=wY(x)-re*1.12, z=LE(x)+re*2.1; engine(s*x,y,z); surf([[s*x,y+re*.8,z-re*1.2,re*3.4,.3],[s*x,wY(x)+.05,z-re*2,re*3.6,.3]],tw,true); }
    const hs=span*.18, hy=rear? r*.8+span*.2 : r*.35, hz=-L/2+(rear? span*.06 : span*.15), h0=span*.1;
    surf([[0,hy,hz,h0,h0*.1],[s*hs,hy+hs*(rear? 0 : .09),hz-hs*.68,h0*.38,h0*.04]],tw);
  }
  const fh=span*(rear? .2 : .165), zr=-L/2+fh*1.14, yb=r*.75, zT=-L/2-fh*.05;
  // kýl má textúru z oboch strán: ľavá strana (+x) číta prvé políčko, pravá druhé
  const finUV=(q,k)=>{ const z=q[2]-k*q[3], fx=Math.max(0,Math.min(1,(zr-z)/(zr-zT))), y=336+4+(1-(q[1]-yb)/fh)*168; return alnUV(4+fx*392,y); };
  for(const s of [1,-1]){ const T=[[0,yb,zr,fh*1.02,fh*.1],[0,yb+fh,zr-fh*.78,fh*.4,fh*.035]]; let prev=null;
    for(const q of T){ const row=[[0,0],[.3,.5],[1,0]].map(([k,o])=>{ const u=finUV(q,k); return V(s*o*q[4],q[1],q[2]-k*q[3],s>0? u : [800/2048-u[0],u[1]]); }); if(prev) strip(prev,row); prev=row; } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  g.userData.shared=true; g.userData.lamps=[[b,wY(b),LE(b)-1],[-b,wY(b),LE(b)-1],[0,r*.5,-L/2],[0,r*1.05*tall,0]];   // ľavé červené, pravé zelené, chvost biele, maják
  return ALN.geo[type]=g;
}
function alnTexture(call,type){
  const code=call.slice(0,3), A=alnAir(call), key=(A? code : '-')+type; if(ALN.tex[key]){ ALN.tex[key].n++; return ALN.tex[key]; }
  const [,L,,r,,,fl]=ALN_TYPE[type], [,title,tc,fin,pat,pc,o]=A||['','','#555','#e9ecee','','',{}], q=IS_TOUCH? .5 : 1;
  const cv=texCanvas(2048*q,512*q,g=>{ g.scale(q,q); const base=o.b||'#f3f5f6'; g.fillStyle=base; g.fillRect(0,0,2048,512);
    const kx=(2048/L)/(ALN_ROW/(Math.PI*r));   // vodorovne je na meter viac bodov ako zvislo – písmo a kruhy treba roztiahnuť
    for(const left of [true,false]){ g.save(); g.beginPath(); g.rect(0,left? 0 : ALN_ROW,2048,ALN_ROW); g.clip(); g.translate(0,left? 0 : ALN_ROW);
      const X=f=>left? f*2048 : (1-f)*2048, box=(a,b,y,h,c)=>{ g.fillStyle=c; g.fillRect(Math.min(X(a),X(b)),y,Math.abs(X(b)-X(a)),h); };
      if(o.t) box(0,1,0,ALN_ROW*.52,o.t);                                     // farebný vrch trupu
      if(o.l) box(0,1,ALN_ROW*.52,5,o.l);
      box(0,1,ALN_ROW*.78,ALN_ROW*.22,o.s||(o.b? o.b : '#cfd4d8'));
      if(o.n) box(0,.14,0,ALN_ROW,o.n);
      const slant=(f,c)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(X(f+.1),0); g.lineTo(X(1),0); g.lineTo(X(1),ALN_ROW); g.lineTo(X(f),ALN_ROW); g.closePath(); g.fill(); };
      if(o.r) slant(.74,o.r);
      box(.017,.034,ALN_ROW*.2,ALN_ROW*.13,'#1b2228');                       // okná kabíny
      if(!o.c) for(const y of fl.includes('d')? [.33,.5] : [.44]) for(let f=.1;f<.84;f+=.53/L) box(f,f+.24/L,ALN_ROW*y,ALN_ROW*.35/(Math.PI*r)*1.15,'#2a333b');
      for(const f of [.085,.47,.86]) { g.strokeStyle='rgba(60,70,80,.45)'; g.lineWidth=2; g.strokeRect(X(f)-.45*2048/L,ALN_ROW*.36,.9*2048/L,ALN_ROW*1.75/(Math.PI*r)*.8); }
      if(title){ g.save(); g.fillStyle=tc; g.font='800 38px Arial, sans-serif'; g.textBaseline='middle'; const w=g.measureText(title).width*kx, m=Math.min(1,620/w); g.translate(left? X(.13) : X(.13)-w*m,ALN_ROW*(fl.includes('d')? .2 : .28)); g.scale(kx*m,1); g.fillText(title,0,0); g.restore(); }
      g.restore(); }
    for(const left of [true,false]){ g.save(); g.translate(left? 0 : 400,336); g.beginPath(); g.rect(0,0,400,176); g.clip(); g.fillStyle=fin; g.fillRect(0,0,400,176);
      const cx=left? 235 : 165, cy=88, el=(R,s)=>{ g.beginPath(); g.ellipse(cx,cy,R*1.9,R,0,0,Math.PI*2); s? g.stroke() : g.fill(); }; g.fillStyle=g.strokeStyle=pc||'#fff'; g.lineWidth=8;
      if(pat==='disc') el(38); if(pat==='ring') el(38,true);
      if(pat==='band'){ g.beginPath(); const d=left? 1 : -1, x=left? 0 : 400; g.moveTo(x+d*60,176); g.lineTo(x+d*330,0); g.lineTo(x+d*400,0); g.lineTo(x+d*170,176); g.fill(); }
      if(pat==='cross'){ g.fillRect(cx-60,cy-11,120,22); g.fillRect(cx-21,cy-32,42,64); }
      if(pat==='text'){ g.save(); g.translate(cx,cy); g.scale(1.8,1); g.font='800 46px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(o.ft,0,0); g.restore(); }
      if(pat==='flag'){ ['#0b8a43','#ffffff','#1a1a1a'].forEach((c,i)=>{ g.fillStyle=c; g.fillRect(0,i*59,400,59); }); g.fillStyle='#d8121a'; g.fillRect(left? 0 : 260,0,140,176); }
      g.restore(); }
    const col={ wing:'#b9c0c5', eng:o.e||base, dark:'#1d2226', metal:'#9aa1a6', tip:fin }; ALN_SW.forEach((k,i)=>{ g.fillStyle=col[k]; g.fillRect(990+i*80,340,80,170); }); });
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const mat=new THREE.MeshLambertMaterial({ map:tex, fog:false, side:THREE.DoubleSide }); mat.userData.shared=true;
  return ALN.tex[key]={ key, tex, mat, n:1 };
}

/* ---------- dráha letu ---------- */
// poloha v čase t (s od začiatku letu) lineárne medzi bodmi záznamu
function alnRaw(F,t,out){
  const P=F.p, n=P.length/4; if(t<0 || t>P[(n-1)*4]) return false;
  let i=F.i||0; if(P[i*4]>t) i=0; while(i<n-2 && P[(i+1)*4]<t) i++; F.i=i;
  const a=i*4, b=a+4, k=Math.min(1,(t-P[a])/Math.max(1,P[b]-P[a]));
  return out.set((P[a+1]+(P[b+1]-P[a+1])*k)*10,alnAlt((P[a+3]+(P[b+3]-P[a+3])*k)*10)-ALN.off,(P[a+2]+(P[b+2]-P[a+2])*k)*10);
}
const _alA=new THREE.Vector3(), _alB=new THREE.Vector3(), _alC=new THREE.Vector3(), _alD=new THREE.Vector3(), _alE=new THREE.Euler();
// priemer ± 6 s: body záznamu sú ďaleko od seba, bez neho by lietadlo v lome trasy skočilo do nového kurzu
function alnPos(F,t,out){ if(!alnRaw(F,t-6,_alA) || !alnRaw(F,t+6,_alB) || !alnRaw(F,t,out)) return false; return out.multiplyScalar(2).add(_alA).add(_alB).multiplyScalar(.25); }

function alnInit(){
  const D=window.LEVICE_AIRLINERS; ALN.ok=!!D; if(!D) return;
  ALN.off=typeof DEM!=='undefined' && DEM.ok? DEM.base-GEOID_N : 0;
  // stopy: každá je z rovnakej predlohy, kvôli hash-u z volacieho znaku vyzerá pri každom hraní rovnako
  ALN.list=D.f.map(([t0,call,type,leg,p])=>{ let h=7; for(const c of call) h=(h*31+c.charCodeAt(0))%9973; const u=h/9973; return { t0, call, type, leg, p, dur:p[p.length-4], trail:u<.15? 0 : 18+u*u*150, ph:u }; });
  const d=new Date(); let T=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
  if(T<6*3600) T+=43200;   // medzi polnocou a šiestou takmer nič nelieta – beží popoludňajšia prevádzka
  ALN.t=T;
  const N=IS_TOUCH? 8 : 18, n=N*ALN_SEG, g=new THREE.BufferGeometry(), U=new Float32Array(n*4), I=[];
  for(let k=0;k<N;k++) for(let i=0;i<ALN_SEG;i++){ const v=(k*ALN_SEG+i)*2; U.set([i/(ALN_SEG-1),0,i/(ALN_SEG-1),1],v*2); if(i) I.push(v-2,v-1,v, v,v-1,v+1); }
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*6),3)); g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*8).fill(1),4)); g.setAttribute('uv',new THREE.BufferAttribute(U,2)); g.setIndex(I);
  // priečny profil: hneď za motormi dva pruhy, ktoré sa rozšíria a spoja
  const cv=texCanvas(128,64,c=>{ const im=c.createImageData(128,64); for(let x=0;x<128;x++) for(let y=0;y<64;y++){ const v=(y+.5)/64*2-1, k=x/127, m=Math.min(1,k*3), s=.13+.2*m, o=.42*(1-m*.75), a=Math.exp(-(((v-o)/s)**2))+Math.exp(-(((v+o)/s)**2));
    im.data.set([255,255,255,255*Math.min(1,a)*Math.min(1,(1-Math.abs(v))*6)],(y*128+x)*4); } c.putImageData(im,0,0); });
  const m=ALN.trail=new THREE.Mesh(g,new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), vertexColors:true, transparent:true, depthWrite:false, fog:false, side:THREE.DoubleSide }));
  m.name='kondenzačné stopy'; m.frustumCulled=false; m.renderOrder=1; m.userData.max=N;
  const lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*12),3)); lg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*12),3));
  const lm=new THREE.PointsMaterial({ map:jetPuffTex(), size:5*renderer.getPixelRatio(), sizeAttenuation:false, vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); lm.userData.glow=true;
  const p=ALN.pts=new THREE.Points(lg,lm); p.frustumCulled=false; p.renderOrder=2;
  for(const o of [m,p]){ o.userData.sat=true; o.layers.enable(SAT_LAYER); scene.add(o); }
}
function alnDrop(F){ F.alive=false; F.vis=false; if(F.mesh){ scene.remove(F.mesh); F.mesh=null; } if(F.T){ if(--F.T.n<=0){ F.T.tex.dispose(); F.T.mat.dispose(); delete ALN.tex[F.T.key]; } F.T=null; } F.i=0; }
function alnScan(){
  const T=ALN.t%86400, L=[];
  for(const F of ALN.list){ let t=T-F.t0; if(t<0) t+=86400; if(F.dead) continue; if(F.wr){ L.push(F); continue; } F.t=t; if(t<F.dur && L.length<ALN.trail.userData.max) L.push(F); }
  for(const F of ALN.act) if(!L.includes(F)) alnDrop(F);
  ALN.act=L;
}
// každý snímok po konečnej polohe kamery
function updateAirliners(dt,run){
  ALN.dt=dt; if(!ALN.ok) return; if(run) ALN.t+=dt;
  if((ALN.scanT-=dt)<=0){ ALN.scanT=1; alnScan(); }
  const c=camera.position, G=ALN.trail.geometry, P=G.attributes.position.array, C=G.attributes.color.array, LP=ALN.pts.geometry.attributes.position.array, LC=ALN.pts.geometry.attributes.color.array, N=typeof DN!=='undefined'? DN.N : 0;
  let k=0, nl=0; const now=performance.now()/1000;
  for(const F of ALN.act){
    if(F.wr){ if(!F.wr.down) alnWreckStep(F,run? dt : 0); else F.wr.t+=run? dt : 0; if(F.trail && F.wr.t<25){ alnTrail(F,k,c,(1-F.wr.t/25)*Math.max(0,Math.min(1,(ALN_FAR-F.d)/35000)),P,C,ALN_TYPE[F.type][1]); k++; } if(F.wr.down && F.wr.t>25) F.dead=true; continue; }
    if(run) F.t+=dt; F.vis=false; F.alive=false; const p=F.pos||(F.pos=new THREE.Vector3());
    if(!alnPos(F,F.t,p)){ if(F.mesh) F.mesh.visible=false; continue; }
    const d=F.d=p.distanceTo(c), fade=Math.max(0,Math.min(1,(ALN_FAR-d)/35000)); if(fade<=0){ if(F.mesh) F.mesh.visible=false; continue; }
    if(!F.mesh){ F.T=alnTexture(F.call,F.type); const m=F.mesh=new THREE.Mesh(alnGeo(F.type),F.T.mat); m.name='lietadlo '+F.call; m.rotation.order='YXZ'; m.userData.sat=true; m.layers.enable(SAT_LAYER); scene.add(m); }
    F.vis=F.alive=true; const m=F.mesh, L=ALN_TYPE[F.type][1]; m.visible=true;
    if(alnPos(F,F.t+2,_alC) && alnPos(F,F.t-2,_alD)){ const dx=_alC.x-_alD.x, dy=_alC.y-_alD.y, dz=_alC.z-_alD.z, h=Math.atan2(dx,dz), hz=Math.hypot(dx,dz); F.V=Math.hypot(hz,dy)/4;
      // náklon podľa zmeny kurzu, najviac 25°
      const w=F.h===undefined || !run || dt<=0? 0 : angWrap(h-F.h)/dt, bk=Math.max(-.44,Math.min(.44,-Math.atan(w*F.V/9.81))); F.bank=(F.bank||0)+(bk-(F.bank||0))*Math.min(1,dt*.5); F.h=h;
      m.rotation.set(-Math.atan2(dy,hz)-.035,h,F.bank); }
    // ďaleké lietadlo aspoň ~3 body a stopa ~4 body, inak by na bledej oblohe zanikli
    const s=Math.min(1,ALN_R/d), big=Math.max(1,d*.0034/L); m.position.copy(c).addScaledVector(_alC.copy(p).sub(c),s); m.scale.setScalar(s*big); m.updateMatrixWorld();
    // svetlá: v noci polohové a maják, cez deň len záblesky
    const fl=(now*.9+F.ph)%1, W=fl<.05 || fl>.12 && fl<.17, B=(now*1.1+F.ph*3)%1<.12, LM=m.geometry.userData.lamps, n0=N*fade;
    [[n0,n0*.1,n0*.05],[n0*.05,n0,n0*.25],W? [fade*(.35+.65*N),fade*(.35+.65*N),fade*(.35+.65*N)] : [n0*.45,n0*.45,n0*.4],B? [fade*(.3+.7*N),0,0] : [0,0,0]].forEach((q,i)=>{ _alC.set(...LM[i]).applyMatrix4(m.matrixWorld); LP.set([_alC.x,_alC.y,_alC.z],nl*3); LC.set(q,nl*3); nl++; });
    if(F.trail && p.y+ALN.off>ALN_ICE){ alnTrail(F,k,c,fade,P,C,L); k++; }
  }
  alnSmokeStep(run? dt : 0);
  G.setDrawRange(0,k*(ALN_SEG-1)*6); G.attributes.position.needsUpdate=G.attributes.color.needsUpdate=true; ALN.trail.visible=k>0;
  const A=ALN.pts.geometry; A.setDrawRange(0,nl); A.attributes.position.needsUpdate=A.attributes.color.needsUpdate=true; ALN.pts.visible=nl>0;
}
function alnTrail(F,k,c,fade,P,C,L){
  if(P.length<(k+1)*ALN_SEG*6) return;
  const t0=L*.55/Math.max(120,F.V||230), eng=ALN_TYPE[F.type][2]*.36; let last=null;
  for(let i=0;i<ALN_SEG;i++){ const u=i/(ALN_SEG-1), a=t0+F.trail*Math.pow(u,1.8), v=(k*ALN_SEG+i), ok=alnPos(F,F.t-a,_alC); let al=0;
    if(ok){ alnPos(F,Math.max(6,F.t-a-3),_alD); _alA.copy(F.wr? F.wr.p0 : F.pos).sub(_alD).normalize(); (last=last||new THREE.Vector3()).copy(_alC); al=fade*Math.min(1,i/2)*Math.pow(1-u,.55)*(_alC.y+ALN.off>ALN_ICE? 1 : 0); }
    else if(last) _alC.copy(last); else _alC.copy(F.wr? F.wr.p0 : F.pos);
    _alB.copy(_alC).sub(c); const d=_alB.length(), s=Math.min(1,ALN_R/d), w=Math.max(eng+a*.55,d*.0065)/2; _alA.cross(_alB); const l=_alA.length(); _alA.multiplyScalar(l>1e-6? w/l : 0);
    for(let q=0;q<2;q++){ const j=(v*2+q)*3, g=q? 1 : -1; P[j]=c.x+(_alB.x+_alA.x*g)*s; P[j+1]=c.y+(_alB.y+_alA.y*g)*s; P[j+2]=c.z+(_alB.z+_alA.z*g)*s; C[(v*2+q)*4+3]=al; }
  }
}

/* ---------- hráč v lietadle: zrážka, menovky, mapa ---------- */
function alnHit(){
  pmgStep(state==='drive'? Math.min(.05,ALN.dt||0) : 0);
  if(!JET.on || JET.ground || JET.crashT>0) return;
  const F=alnAt(JET.pos,3); if(F){ alnKill(F); jetCrash('💥 Zrážka s dopravným lietadlom '+F.call); }
}
const _alQ=new THREE.Quaternion(), _alR=new THREE.Quaternion();
// letiace lietadlo, ktorého trup alebo krídla (+ m metrov) obsahujú bod p
function alnAt(p,m){
  for(const F of ALN.act){ if(!F.alive || Math.abs(p.y-F.pos.y)>60 || p.distanceToSquared(F.pos)>4900) continue;
    const [,L,span,r]=ALN_TYPE[F.type], q=_alC.copy(p).sub(F.pos).applyQuaternion(_alQ.copy(F.mesh.quaternion).conjugate());
    if(Math.abs(q.z)<L/2+m && Math.abs(q.x)<r+m && Math.abs(q.y)<r+m || Math.abs(q.x)<span/2+m && Math.abs(q.y)<m+1 && q.z<L*.15+m && q.z>-L*.2-m) return F; }
  return null;
}

/* ---------- zostrelenie (háčiky volá missions.js: zámok a rakety MiG-29, kanóny oboch strojov) ---------- */
function alnLockTargets(L){ if(PMG.on) for(const T of PMG.list) if(T.alive) L.push({ kind:'air', o:T });
  if(MIS.phase==='run') return;   // v misii sa nezamykajú, aby neodviedli raketu od cieľa
  for(const F of ALN.act) if(F.alive && F.d<12000) L.push({ kind:'air', o:F }); }
function alnWreckNear(p){ const T=pmgNear(p,16); if(T){ pmgKill(T); return true; } const F=alnAt(p,14); if(F) alnKill(F); return !!F; }   // výbuch rakety v blízkosti
function alnGunBoxes(L){
  if(PMG.on) for(const T of PMG.list) if(T.alive) L.push({ x:T.pos.x, z:T.pos.z, y:T.pos.y-1.6, h:Math.PI/2-T.h, hl:8, hw:4.5, ht:4, F:T });
  for(const F of ALN.act){ if(!F.alive || F.d>4000) continue; const [,l,span,r]=ALN_TYPE[F.type], h=Math.PI/2-F.h, p=F.pos;
    L.push({ x:p.x, z:p.z, y:p.y-r, h, hl:l/2, hw:r, ht:2*r, F },{ x:p.x-Math.cos(h)*l*.04, z:p.z-Math.sin(h)*l*.04, y:p.y-r, h, hl:span*.12, hw:span/2, ht:r*1.4, F }); }
}
function alnGunHit(F){ if(!F.alive) return; if(F.pm){ if(--F.hp<=0) pmgKill(F); return; } F.hp=(F.hp===undefined? 5+Math.round(ALN_TYPE[F.type][1]/10) : F.hp)-1;   // väčší stroj vydrží viac zásahov
  if(F.hp<=0){ alnKill(F); showMsg(JET_WRECK_MSG.air,1600); } }
function alnKill(F){
  if(F.wr) return; F.alive=F.vis=false; const V=F.V||230;
  F.wr={ t:0, em:0, p0:F.pos.clone(), v:new THREE.Vector3(Math.sin(F.h)*V,0,Math.cos(F.h)*V), roll:(F.ph<.5? -1 : 1)*(.35+F.ph*.5), b2:1.2+F.ph*2 };
  misBlast(F.pos,ALN_TYPE[F.type][1]/16); pmgAlert();   // policajné MiGy (police-migs.js)
}
// vrak: padá s odporom vzduchu, nos sa skláňa do smeru pádu, prevaľuje sa a dymí až po dopad
function alnWreckStep(F,dt){
  const W=F.wr, p=F.pos, v=W.v, m=F.mesh, V=v.length(), kd=9.81/(190*190); W.t+=dt;
  v.addScaledVector(v,-kd*V*dt); v.y-=9.81*dt; p.addScaledVector(v,dt);
  if(dt>0){ _alC.copy(v).normalize(); _alD.set(0,0,1).applyQuaternion(m.quaternion); _alR.setFromUnitVectors(_alD,_alC); _alQ.identity().slerp(_alR,Math.min(1,dt*.7)); m.quaternion.premultiply(_alQ);
    m.quaternion.multiply(_alR.setFromAxisAngle(_alD.set(0,0,1),W.roll*Math.min(1,W.t/3)*dt)); }
  const c=camera.position, d=F.d=p.distanceTo(c), s=Math.min(1,ALN_R/d); m.visible=d<ALN_FAR; m.position.copy(c).addScaledVector(_alC.copy(p).sub(c),s); m.scale.setScalar(s*Math.max(1,d*.0034/ALN_TYPE[F.type][1]));
  if(W.b2 && W.t>W.b2){ W.b2=0; misBlast(p,2); }                    // druhý výbuch – palivo
  if(dt>0 && (W.em-=dt)<=0){ W.em=.05; alnSmoke(p,ALN_TYPE[F.type][3]); }
  const gh=groundH(p.x,p.z); if(p.y<gh+2){ p.y=gh+2; W.down=true; W.t=0; m.visible=false; misBlast(p,ALN_TYPE[F.type][1]/10); }
}
// dym a oheň za vrakom: 190 obláčikov dookola; ďaleko od kamery zmenšené v ALN_R ako lietadlá
function alnSmoke(p,r){
  const A=ALN.smoke||(ALN.smoke=[]), i=ALN.si=((ALN.si===undefined? -1 : ALN.si)+1)%190; let S=A[i];
  if(!S){ S=A[i]=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), transparent:true, depthWrite:false, fog:false })); S.material.userData.glow=true; S.userData={ sat:true, p:new THREE.Vector3() }; S.layers.enable(SAT_LAYER); scene.add(S); }
  const u=S.userData; u.p.copy(p); u.t=0; u.r=r; S.visible=true;
}
function alnSmokeStep(dt){
  if(!ALN.smoke) return; const c=camera.position, L=typeof DN!=='undefined'? .25+.75*DN.L : 1;
  for(const S of ALN.smoke){ if(!S.visible) continue; const u=S.userData, q=(u.t+=dt)/9.5; if(q>=1){ S.visible=false; continue; }
    const f=Math.max(0,1-u.t/.5), g=(.16+.2*q)*L, d=u.p.distanceTo(c), s=Math.min(1,ALN_R/d), z=u.r*(6+15*q)*s;   // pri vraku oranžový, potom tmavý dym
    S.material.color.setRGB(g+(1-g)*f,g+(.5-g)*f,g+(.12-g)*f); S.material.opacity=.8*(1-q); S.scale.set(z,z,1); S.position.copy(c).addScaledVector(_alC.copy(u.p).sub(c),s); }
}
function alnName(F){ const A=alnAir(F.call); return (A? A[0]+' ' : '')+F.call; }
// menovky najbližších lietadiel v zábere (HUD oboch strojov); počas misie sa nekreslia, aby sa nepomýlili s cieľmi
function alnHudDraw(g,W,H,S){
  pmgHudDraw(g,W,H,S);
  if(!ALN.ok || JET.crashT>0 || typeof MIS!=='undefined' && MIS.phase==='run') return;
  const L=ALN.act.filter(F=>F.vis && F.d<40000).sort((a,b)=>a.d-b.d).slice(0,4); if(!L.length) return;
  g.save(); g.setLineDash([]); g.shadowColor='rgba(0,0,0,.7)'; g.shadowBlur=3; g.textAlign='left'; g.textBaseline='middle'; g.lineWidth=1.4;
  const fs=Math.round(Math.max(10,10*S)); g.font='600 '+fs+'px Consolas,"DejaVu Sans Mono",monospace';
  for(const F of L){ const v=_alC.copy(F.mesh.position).applyMatrix4(camera.matrixWorldInverse); if(v.z>0) continue; v.applyMatrix4(camera.projectionMatrix);
    const x=(v.x+1)/2*W, y=(1-v.y)/2*H; if(x<20 || x>W-20 || y<50*S || y>H-60*S) continue; const r=8*S; g.strokeStyle='#fff'; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.stroke();
    [alnName(F),ALN_TYPE[F.type][0],F.leg? F.leg[0]+' → '+F.leg[1] : '',Math.round((F.pos.y+ALN.off)/100)/10+' km · '+Math.round(F.V*3.6)+' km/h · '+(F.d/1000).toFixed(F.d<9950? 1 : 0)+' km ďaleko'].filter(Boolean).forEach((t,i,T)=>{ t=t.replace(/(\d)\.(\d)/g,'$1,$2'); const X=x+r+8*S, Y=y+(i-.5)*(fs+3);
      if(!i){ g.fillStyle='rgba(16,24,34,.62)'; g.fillRect(X-4,Y-fs*.75,Math.max(...T.map(q=>g.measureText(q).width))+8,T.length*(fs+3)+2); }   // tmavý podklad: na bledej oblohe by text zanikol
      g.fillStyle=i? '#d5ecfa' : '#fff'; g.fillText(t,X,Y); }); }
  g.restore();
}
// mapa (kontext posunutý na hráča, otočený o rot); big = veľká mapa aj s popisom
function alnMapDraw(g,s,rot,R,big){
  pmgMapDraw(g,s,R);
  if(!ALN.ok) return; g.save(); g.fillStyle='#fff'; g.strokeStyle='#14202e'; g.lineWidth=1.4;
  for(const F of ALN.act){ if(!F.vis) continue; const x=(F.pos.x-car.x)*s, z=(F.pos.z-car.z)*s; if(Math.hypot(x,z)>R) continue;
    g.save(); g.translate(x,z); g.save(); g.rotate(Math.PI-F.h); const k=big? 1.5 : 1; g.scale(k,k);   // F.h: 0 = juh (+z)
    g.beginPath(); for(const [a,b] of [[0,-7],[1.2,-3],[7,1.5],[7,3],[1.2,1.2],[1,5],[3,6.8],[-3,6.8],[-1,5],[-1.2,1.2],[-7,3],[-7,1.5],[-1.2,-3]]) g.lineTo(a,b); g.closePath(); g.stroke(); g.fill(); g.restore();
    if(big){ g.rotate(-rot); g.font='600 11px Segoe UI, sans-serif'; g.textAlign='left'; g.textBaseline='middle'; g.lineWidth=3; const t=[alnName(F),F.leg? F.leg.join(' → ') : ALN_TYPE[F.type][0]]; t.forEach((q,i)=>{ g.strokeText(q,14,i*13-6); g.fillText(q,14,i*13-6); }); g.lineWidth=1.4; }
    g.restore(); }
  g.restore();
}
