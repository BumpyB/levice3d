// ================================================================
//  Ďalšie stavby z okolia: kaštiele Bardoňovo a Kalinčiakovo, dom rodiny Engel, Tekovská hvezdáreň,
//  kúpalisko Margita-Ilona, vysielače, zvonica v Krškanoch, klopačka v Pukanci, ruina kúrie v Horši.
//  Kaštiele a dom Engel podľa fotiek z Wikimedia Commons, ostatné podľa ortofota ZBGIS a OSM.
//  Čo je odhad, je uvedené pri každej stavbe.
// ================================================================
'use strict';

const RG_BA=51125031, RG_KA=863233378, RG_EN=58396693, RG_HV=290388840, RG_HO=1306058040;
// vysielače (OSM tower:type=communication): [x, z, výška, 'rw' červeno-biely / 'g' sivý, šírka päty]. Farba z ortofota; výška je odhad, len 51 m pri Podlužanoch je z OSM
const RG_MASTS=[[8795,-11887,30,'rw',2.2],[-6997,-7793,36,'rw',3],[1299,-7471,51,'g',5],[-10732,7830,42,'g',4],[-5896,1671,42,'rw',4.5],[3221,3686,24,'rw',1.5],[442,315,34,'rw',3.6],[-4252,-3221,45,'g',4],
  [-9408,-5358,45,'rw',6.5],[-12466,-14622,42,'rw',5],[8771,-11890,36,'g',4],[6560,1158,45,'rw',4],[-2076,-8229,42,'g',6.5],[7256,-2860,24,'g',2],[-3407,-14077,30,'rw',2.4],[-220,1173,45,'g',6],
  [151,3144,36,'g',4],[4162,4030,36,'g',3.6],[5102,2188,40,'g',3.6],[-12237,-5634,36,'g',5],[-11937,-4887,48,'rw',5]];
// bazény kúpaliska: obrys hladiny z ortofota
const RG_POOLS=[[[4667.9,2892.1],[4691.2,2889.4],[4694.3,2942.2],[4670.6,2944.9]],[[4653,2861.7],[4682,2859.1],[4683.8,2873.6],[4654.7,2876.2]],[[4759,3010],[4770.9,3004.3],[4777,3018.8],[4764.3,3024.5]],[[4676.3,3024.5],[4715,3027.6],[4715.9,3065],[4684.2,3065],[4684.2,3038.6],[4676.3,3036.4]]];
const RG_BELL=[5402,-763], RG_KLOP=[8849.7,-15237.7];
// amfiteáter (letné kino) na Vinohradoch: pódium, šatne a premietacia budova z LLS, stĺpy z ortofota
const RG_AMF={ c:[1541.5,-8.5], ry:.891, stage:'lls8899', back:['lls8900','lls8898'], booth:'lls8897', posts:[[1586.8,-1.8],[1595.8,1.5],[1590.2,6.8],[1599,7],[1584.7,12],[1605.5,9.2],[1581,20],[1588.5,20.5]] };
const RG={ B:{} };

function rgMark(){ const C={ [RG_BA]:'rg-ba', [RG_KA]:'rg-ka', [RG_HV]:'rg-hv', [RG_HO]:'rg-ho' };
  for(const b of WORLD.buildings){ if(C[b.id]){ b.custom=C[b.id]; b.namSigns=true; RG.B[b.id]=b; if(!b.obb) b.obb=footprintOBB(b.pts,b.area); }
    else if(b.id===RG_AMF.stage || RG_AMF.back.includes(b.id) || b.id===RG_AMF.booth){ b.custom='rg-amf'; b.namSigns=true; RG.B[b.id]=b; }
    else if(b.id===RG_EN){ b.manor=true; b.lv=2; b.namSigns=true; b.wallHex=0xf1efe9; b.roofHex=0xb9603c; RG.B[b.id]=b; } } }        // telo kreslí všeobecný kód, uličné priečelie rgBuildEngel
function rgClear(){ artClear(1543,-7,15); artClear(1556,3,14); artClear(1574,8,14); artClear(1592,6,13); for(const m of RG_MASTS) artClear(m[0],m[1],m[4]+2); artClear(RG_BELL[0],RG_BELL[1],3.5); artClear(RG_KLOP[0],RG_KLOP[1],3); artClear(-574,1221.5,6); artClear(7097,-3023,9);
  for(const q of RG_POOLS){ const c=centroid(q.map(p=>({ x:p[0], z:p[1] }))), r=Math.max(...q.map(p=>Math.hypot(p[0]-c.x,p[1]-c.z))); artClear(c.x,c.z,r+2); } artClear(-12919,11704,13); }

/* ---- stavebné diely v miestnych súradniciach [u,v] ---- */
// steny podľa obrysu, textúra sa opakuje po poliach šírky bay; v = 0 dole, 1 hore
function rgWalls(P,mat,pts,y0,y1,bay,skip){ const q=pts.slice(); if(polyArea(q.map(p=>({ x:p[0], z:p[1] })))<0) q.reverse(); const pos=[], uv=[];
  for(let i=0;i<q.length;i++){ const a=q[i], c=q[(i+1)%q.length], l=Math.hypot(c[0]-a[0],c[1]-a[1]); if(l<.05 || (skip && skip(a,c))) continue; const n=bay? Math.max(l<bay*.6? .12 : 1,Math.round(l/bay)) : 1;   // úzka stena: hladký okraj poľa bez okna
    pos.push(a[0],y0,a[1], c[0],y1,c[1], c[0],y0,c[1], a[0],y0,a[1], a[0],y1,a[1], c[0],y1,c[1]); uv.push(0,0,n,1,n,0,0,0,0,1,n,1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); P.geo(g,mat,0,0,0); }
// valbová strecha nad obdĺžnikom v krokoch [odsadenie, výška]; posledné odsadenie môže siahať po hrebeň
function rgRoof(P,mat,u0,u1,v0,v1,y,steps,ov){ const pos=[], uv=[]; let d0=-(ov===undefined? .45 : ov), h0=0; const half=Math.min(u1-u0,v1-v0)/2;
  const R=(d,h)=>[[u0+d,y+h,v0+d],[u1-d,y+h,v0+d],[u1-d,y+h,v1-d],[u0+d,y+h,v1-d]], tri=(a,b,c,ua,ub,uc)=>{ pos.push(...a,...b,...c); uv.push(...ua,...ub,...uc); };
  let s0=0; for(const [d1r,h1] of steps){ const d1=Math.min(d1r,half-.01), A=R(d0,h0), B=R(d1,h1), sl=Math.hypot(d1-d0,h1-h0)/2;
    for(let i=0;i<4;i++){ const j=(i+1)%4, L=Math.hypot(A[j][0]-A[i][0],A[j][2]-A[i][2])/2, o=(d1-d0)/2; tri(A[i],B[j],A[j],[0,s0],[L-o,s0+sl],[L,s0]); tri(A[i],B[i],B[j],[0,s0],[o,s0+sl],[L-o,s0+sl]); } d0=d1; h0=h1; s0+=sl; }
  const T=R(d0,h0); tri(T[0],T[2],T[1],[0,0],[1,1],[1,0]); tri(T[0],T[3],T[2],[0,0],[0,1],[1,1]);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); P.geo(g,mat,0,0,0); }
function rgRect(u0,u1,v0,v1){ return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]]; }
function rgTile(key,hex){ return VM.M[key]||(VM.M[key]=new THREE.MeshLambertMaterial({ map:BLD_TEX[M_TILE], color:hex, side:THREE.DoubleSide })); }
function rgTex(w,h,draw){ const t=new THREE.CanvasTexture(texCanvas(w,h,draw)); t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return new THREE.MeshLambertMaterial({ map:t }); }
// okno na plátne (s nočným svetlom); arch = polkruhový záklenok
function rgWin(g,x,y,w,h,o){ const a=o.arch? w/2 : 0; g.fillStyle=o.trim; g.beginPath(); if(a) g.arc(x+w/2,y+a,w/2+o.t,Math.PI,0); else g.rect(x-o.t,y-o.t,w+2*o.t,o.t); g.fill(); g.fillRect(x-o.t,y+a,w+2*o.t,h-a+o.t);
  g.fillStyle='#2c3640'; g.beginPath(); if(a) g.arc(x+w/2,y+a,w/2,Math.PI,0); else g.rect(x,y,w,2); g.fill(); g.fillRect(x,y+a,w,h-a); g.strokeStyle=o.frame; g.lineWidth=3; g.strokeRect(x+1.5,y+a,w-3,h-a-1.5); g.beginPath(); g.moveTo(x+w/2,y+(a? 3 : 0)); g.lineTo(x+w/2,y+h); g.moveTo(x,y+a+(h-a)*.35); g.lineTo(x+w,y+a+(h-a)*.35); g.stroke(); facWinMark(g,x+2,y+a,w-4,h-a-2); }
function rgGround(b){ let a=1e9, c=-1e9; for(const p of b.pts){ const g=groundH(p.x,p.z); a=Math.min(a,g); c=Math.max(c,g); } return [a,c]; }

/* ---------------- Kaštieľ Bardoňovo ----------------
   Fotky Commons Bardoňovo-Barsbaracska-manor-*.JPG, pôdorys OSM, strechy z ortofota, výška 12 m z LLS.
   Odhad: výška odkvapu krídel, vzhľad nádvornej strany, fontána. */
function rgBuildBardonovo(){
  const b=RG.B[RG_BA]; if(!b) return; const [g0,gm]=rgGround(b), g1=g0+(gm-g0)*.45, P=farmParts(), y=-(g1-g0)-1, roof=rgTile('rgBaR',0xc8683f), dark=vmMat('rgBaD',0x3f4449), trim=vmMat('rgBaT',0xe0b04e), plain=vmMat('rgBaP',0xf0dc8c), glass=vmMat('rgGl',0x2c3640), E=4.6;
  const wall=rgTex(256,384,(g,w,h)=>{ g.fillStyle='#f0dc8c'; g.fillRect(0,0,w,h); g.fillStyle='rgba(120,90,20,.13)'; for(let k=30;k<h-60;k+=26) g.fillRect(0,k,w,2); g.fillStyle='#e0b04e'; g.fillRect(0,14,w,9); g.fillRect(0,118,w,8); g.fillStyle='#cfae9c'; g.fillRect(0,h-52,w,52); g.fillStyle='rgba(0,0,0,.14)'; g.fillRect(0,h-54,w,3); rgWin(g,94,112,68,172,{ arch:1, t:10, trim:'#e0b04e', frame:'#6b4126' }); });
  const wing=(u0,u1,v0,v1)=>{ P.box(plain,u1-u0,-y,v1-v0,(u0+u1)/2,y/2,(v0+v1)/2); rgWalls(P,wall,rgRect(u0,u1,v0,v1),0,E,3.1); P.box(trim,u1-u0+.5,.22,v1-v0+.5,(u0+u1)/2,E+.02,(v0+v1)/2); rgRoof(P,roof,u0,u1,v0,v1,E+.12,[[1.9,2.9],[9,4.6]],.5); };
  wing(-25.4,25.4,.1,11.2); wing(-25.5,-13.8,0,31); wing(15.9,25.5,0,30.3);
  for(const [u,v] of [[-19.6,12],[-19.6,24],[20.7,12],[20.7,23],[-15,2.2],[14,2.2]]) P.box(dark,.8,.75,.9,u+(v<3? 0 : u<0? 4.2 : -3.4),E+1.9,v+(v<3? -1.2 : 0));                // vikiere
  // stredný pavilón s manzardou a polkruhovým salónikom do parku (sever)
  P.box(plain,14,-y+8.1,12.6,0,(8.1+y)/2,4.9); P.box(trim,14.6,.3,13.2,0,8.1,4.9); rgRoof(P,roof,-7,7,-1.4,11.2,8.25,[[1.5,2.3],[5.9,3.8]],.6);
  for(const u of [-4.6,4.6]) P.box(glass,1.2,.6,.1,u,6.9,-1.43); P.cyl(glass,.65,.65,.12,16,0,7.1,-1.4,Math.PI/2,0,0); P.box(trim,14.1,.18,.1,0,6.1,-1.42);
  { const R=4.1; P.cyl(plain,R,R,E-y,24,0,(E+y)/2,-1.4); P.cyl(trim,R+.22,R+.22,.25,24,0,E,-1.4); P.geo(new THREE.SphereGeometry(R+.15,24,8,0,Math.PI*2,0,Math.PI/2).scale(1,.62,1),dark,0,E+.1,-1.4);
    for(let k=-2;k<=2;k++){ const a=k*.52, s=Math.sin(a), c=Math.cos(a); P.box(trim,1.35,2.75,.1,s*(R+.02),2.35,-1.4-c*(R+.02),0,a,0); P.box(k? glass : vmMat('rgBrD',0x6b4126),.95,k? 2.1 : 2.7,.14,s*(R+.04),k? 2.3 : 2,-1.4-c*(R+.04),0,a,0); P.cyl(glass,.47,.47,.14,14,s*(R+.04),3.35,-1.4-c*(R+.04),Math.PI/2,0,-a); } }
  // dve vežičky s oválnym oknom a vstupná prízemná časť medzi nimi (nádvorie, juh)
  rgWalls(P,wall,rgRect(-5.8,5.8,11,15.3),0,E-.4,2.9); P.box(plain,11.6,-y,4.3,0,y/2,13.1); rgRoof(P,roof,-5.8,5.8,11,15.3,E-.4,[[2.2,1.5]],.3); P.box(vmMat('rgBrD',0x6b4126),1.7,2.9,.12,0,1.45,15.34); P.box(trim,2.2,.25,.2,0,3.05,15.36);
  for(const s of [-1,1]){ P.box(plain,4.3,7.3-y,5.4,s*7.8,(7.3+y)/2,13.8); P.box(trim,4.8,.25,5.9,s*7.8,7.35,13.8); rgRoof(P,roof,s*7.8-2.15,s*7.8+2.15,11.1,16.5,7.45,[[1,1.1],[2.1,1.9]],.45); const z=16.53; P.cyl(trim,.72,.72,.1,18,s*7.8,5.9,z,Math.PI/2,0,0); P.cyl(glass,.5,.5,.14,18,s*7.8,5.9,z,Math.PI/2,0,0);
    for(const e of [-.62,.62]){ P.box(glass,.72,1.5,.12,s*7.8+e,1.95,z); P.cyl(glass,.36,.36,.12,12,s*7.8+e,2.7,z,Math.PI/2,0,0); } P.cyl(trim,1.15,1.15,.06,18,s*7.8,3.2,z-.02,Math.PI/2,0,0); }
  for(const [u,v] of [[-11,6],[11,5.5],[-19.6,20],[20.7,18]]) P.box(vmMat('rgCh',0xb0866a),.7,1.8,.9,u,E+5,v);
  vmPut(P,-12920.95,g1,11677.15,.128); b.yT=g1+9; b.yG=g1+4;
  // fontána na nádvorí
  const F=farmParts(), st=vmMat('rgSt',0xc9c5ba), c=Math.cos(.128), s=Math.sin(.128), fx=-12920.95+2*c+27.6*s, fz=11677.15-2*s+27.6*c, gy=groundH(fx,fz); F.cyl(st,1.9,2,.55,20,0,.2,0); F.cyl(vmMat('rgWa',0x5f9db0),1.65,1.65,.06,20,0,.47,0); F.cyl(st,.18,.28,1.2,10,0,.9,0); F.cyl(st,.75,.2,.25,14,0,1.55,0); vmPut(F,fx,gy,fz,0); artBarrier(fx,fz,3.4,3.4,0,'rg-fontana',gy+1.6);
}
/* ---------------- Kaštieľ Kalinčiakovo ----------------
   Fotky Commons Hontvarsány-kastély-(6–19).jpg, pôdorys OSM, výška 8,9 m z LLS. Odhad: výška odkvapu a spojovacích chodieb. */
function rgBuildKalinciakovo(){
  const b=RG.B[RG_KA]; if(!b) return; const [g0,gm]=rgGround(b), g1=g0+(gm-g0)*.45, P=farmParts(), y=-(g1-g0)-1, roof=rgTile('rgKaR',0xd06f3e), plain=vmMat('rgKaP',0xe9dfbb), white=vmMat('rgKaW',0xf4f0e2), brick=vmMat('rgKaB',0xa85c3c), E=4.4;
  const wall=rgTex(256,320,(g,w,h)=>{ g.fillStyle='#e9dfbb'; g.fillRect(0,0,w,h); for(let k=0;k<60;k++){ g.fillStyle='rgba(130,115,80,.06)'; g.fillRect(Math.random()*w,Math.random()*h,20+Math.random()*40,8+Math.random()*30); } g.fillStyle='#f5f1e4'; g.fillRect(0,10,w,16); g.fillRect(0,212,w,7); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,26,w,3); g.fillStyle='#b9b3a2'; g.fillRect(0,h-26,w,26);
    g.fillStyle='#f7f4ea'; g.beginPath(); g.arc(w/2,78,32,Math.PI,0); g.fill(); g.fillRect(84,82,88,7); rgWin(g,98,102,60,96,{ t:0, trim:'#e9dfbb', frame:'#51483a' }); });
  const blk=(u0,u1,v0,v1,e,st,m)=>{ P.box(plain,u1-u0,-y,v1-v0,(u0+u1)/2,y/2,(v0+v1)/2); rgWalls(P,m||wall,rgRect(u0,u1,v0,v1),0,e,3.3); P.box(white,u1-u0+.4,.18,v1-v0+.4,(u0+u1)/2,e,(v0+v1)/2); rgRoof(P,roof,u0,u1,v0,v1,e+.1,st,.45); };
  blk(-9.3,.6,-20.1,19,E,[[4.9,4.1]]); blk(-9.4,2.6,-20.2,-12.4,E+.05,[[3.8,3.3]]); blk(-9.4,2.2,11.8,19.1,E+.05,[[3.6,3.2]]);             // hlavné krídlo s nárožnými rizalitmi
  blk(-8.6,10.8,-34.6,-28.6,4,[[3,2.5]]); blk(-9.5,10,28.4,34.4,4,[[3,2.5]]);                                                // bočné pavilóny
  for(const [u0,u1,v0,v1] of [[-1.6,2.6,-28.6,-20.1],[-2.4,2.2,19,28.4]]){ P.box(plain,.35,3.3-y,v1-v0,u0+.2,(3.3+y)/2,(v0+v1)/2); P.box(vmMat('rgPa',0xb9b5aa),u1-u0,.3-y,v1-v0,(u0+u1)/2,(.3+y)/2-.2,(v0+v1)/2); for(let k=0;k<4;k++) P.cyl(white,.2,.24,3.2,12,u1-.35,1.6,v0+1.1+k*(v1-v0-2.2)/3); P.box(white,u1-u0,.4,v1-v0,(u0+u1)/2,3.4,(v0+v1)/2); rgRoof(P,roof,u0,u1,v0,v1,3.6,[[2,1.2]],.3); }   // stĺpové chodby
  { const v0=-3.9, v1=3.7, u1=6.65, m=(v0+v1)/2; P.box(vmMat('rgPa',0xb9b5aa),6.4,.35-y,v1-v0+.6,3.6,(.35+y)/2-.1,m); for(const v of [v0+.5,v0+2.7,v1-2.7,v1-.5]){ P.cyl(white,.27,.33,E-.5,14,u1-.5,E/2,v); P.box(white,.8,.2,.8,u1-.5,E-.3,v); P.box(white,.85,.25,.85,u1-.5,.45,v); }
    for(let k=0;k<6;k++) P.box(vmMat('rgPa',0xb9b5aa),.36,2,v1-v0-1.4,u1+.35+k*.34,-.85-k*.17,m);   // schody k portiku (počet odhad)
    P.box(white,6.4,.5,v1-v0+.2,3.5,E+.05,m); const g=new THREE.Shape([[-4,0],[4,0],[0,2.1]].map(p=>new THREE.Vector2(...p))); P.geo(new THREE.ExtrudeGeometry(g,{ depth:.4, bevelEnabled:false }).rotateY(Math.PI/2),plain,u1-.4,E+.3,m);   // portikus s tympanónom
    const sl=Math.hypot(4.3,2.25); for(const s of [-1,1]) P.box(brick,8.5,.16,sl,2.6,E+1.45,m+s*2.1,s*Math.atan2(2.25,4.3),0,0); P.box(vmMat('rgBrD',0x6b4126),.12,2.8,1.7,.68,1.7,m); }
  for(const [u,v] of [[-4.4,-13],[-4.4,12],[-1,0]]) P.box(brick,.8,2,1,u,E+4.6,v);
  vmPut(P,4236,g1,1919,-.036); b.yT=g1+8.5; b.yG=g1+4;
}
/* ---------------- Dom rodiny Engel, Levice ----------------
   Fotka Commons „Bývalý dom rodiny Engel v Leviciach.JPG“ (uličné priečelie). Odhad: výška (v dátach nie je). */
function rgBuildEngel(){
  const b=RG.B[RG_EN]; if(!b) return; bldProps(b); const a={ x:634, z:-410.9 }, c={ x:652.4, z:-397 }, L=Math.hypot(c.x-a.x,c.z-a.z), ux=(c.x-a.x)/L, uz=(c.z-a.z)/L; let nx=uz, nz=-ux; if(pointInPoly((a.x+c.x)/2+nx,(a.z+c.z)/2+nz,b.pts)){ nx=-nx; nz=-nz; }
  let gy=1e9, gt=-1e9; for(const q of [a,c]){ const g=groundH(q.x,q.z); gy=Math.min(gy,g); gt=Math.max(gt,g); } const H=(b.yT||gt+7.8)-gt+.2, P=farmParts(), iron=vmMat('iron',0x35383a), white=vmMat('rgEnW',0xf1efe9), cream=vmMat('rgEnC',0xe6d6a4), roofM=vmMat('rgEnM',0x5a4a42), px=44;
  const tex=rgTex(Math.round(L*px),Math.round(H*px),(g,w,h)=>{ const m=v=>v*px; g.fillStyle='#f1efe9'; g.fillRect(0,0,w,h); g.fillStyle='rgba(0,0,0,.07)'; for(const [x0,x1] of [[0,5],[18,L]]) for(let y=m(.8);y<h;y+=m(.42)) g.fillRect(m(x0),y,m(x1-x0),2); g.fillStyle='#e6d6a4'; g.fillRect(0,h-m(.75),w,m(.75)); g.fillRect(0,h-m(4.05),w,5); g.fillRect(0,m(.25),w,6);
    const o={ t:9, trim:'#e6d6a4', frame:'#f4f1e6' }; for(const x of [1.6,2.6,6.6,7.9,14,15.3,19.6,20.7]){ const s=x<5||x>18? .85 : .95; rgWin(g,m(x),h-m(3.3),m(s),m(1.95),o); rgWin(g,m(x),h-m(7.0),m(s),m(2.2),o); g.fillStyle='#3b3a36'; g.fillRect(m(x),h-m(.6),m(s),m(.4)); } rgWin(g,m(11.2),h-m(6.9),m(.8),m(1.8),o);
    g.fillStyle='#e6d6a4'; g.fillRect(m(10.4),h-m(3.5),m(2.4),m(3.5)); g.fillStyle='#4a3222'; g.beginPath(); g.arc(m(11.6),h-m(2.4),m(.8),Math.PI,0); g.fill(); g.fillRect(m(10.8),h-m(2.4),m(1.6),m(2.4)); g.strokeStyle='#35231a'; g.lineWidth=3; g.strokeRect(m(11.6),h-m(3.1),1,m(3.1)); });
  P.geo(new THREE.PlaneGeometry(L,H),tex,0,H/2,.2); P.box(white,L,H+(gt-gy)+1,.18,0,(H-(gt-gy)-1)/2,.09); const X=x=>x-L/2, s=1;
  for(const x of [7.75,14.95]){ P.box(white,3.6,1.1,.4,X(x),H+.45,.15); for(let k=0;k<9;k++) P.box(vmMat('rgEnS',0x8d8a82),.16,.5,.05,X(x)-1.4+k*.35,H+.5,.37); P.box(cream,3.8,.14,.55,X(x),H+1.05,.18); const g=new THREE.TorusGeometry(1.5,.16,6,14,Math.PI*.62).rotateZ(Math.PI*.19); P.geo(g,roofM,X(x),H-1.75,.3); P.box(cream,3,.14,.35,X(x),H-.82,.3); P.box(cream,3,.16,.35,X(x),H-3.55,.3); }   // atiky s balustrádou, segmentové rímsy
  P.box(cream,2.6,.18,.5,X(11.6),3.62,.35); P.geo(new THREE.TorusGeometry(1.1,.14,6,12,Math.PI*.7).rotateZ(Math.PI*.15),roofM,X(11.6),3.1,.35);
  for(const x of [2.4,20.5]){ P.box(iron,3,.12,1,X(x),4.0,.7); for(let k=0;k<=10;k++) P.box(iron,.035,.95,.035,X(x)-1.45+k*.29,4.5,1.15); P.box(iron,3,.05,.05,X(x),4.98,1.15); for(const e of [-1.45,1.45]){ P.box(iron,.05,.05,1,X(x)+e,4.98,.7); P.box(iron,.05,.9,.05,X(x)+e,4.5,.7); P.rod(iron,.04,[X(x)+e*.8,3.95,1],[X(x)+e*.8,3.2,.22],4); } }   // kované balkóny
  P.box(white,L+.2,.22,.5,0,H+.02,.2); vmPut(P,(a.x+c.x)/2,gt,(a.z+c.z)/2,Math.atan2(nx,nz));
}
/* ---------------- Tekovská hvezdáreň ---------------- valec a poloha OSM, výška 5,8 m z LLS, plechová kupola so štrbinou z ortofota; detaily sú odhad */
function rgBuildHvezdaren(){
  const b=RG.B[RG_HV]; if(!b) return; const x=-574.4, z=1221.6, gy=groundH(x,z), P=farmParts(), w=vmMat('rgHvW',0xe9e6dc), m=vmMat('rgHvM',0xaeb9bf), d=vmMat('rgHvD',0x22282d), st=vmMat('rgHvS',0x7d878d), R=3.55, H=2.7;
  P.cyl(w,R,R,H+1,28,0,(H-1)/2,0); P.cyl(st,R+.15,R+.15,.22,28,0,H+.05,0); P.geo(new THREE.SphereGeometry(R+.02,30,12,0,Math.PI*2,0,Math.PI/2).scale(1,.88,1),m,0,H+.15,0); for(let k=0;k<12;k++){ const a=k/12*Math.PI*2; let q=null; for(let i=0;i<=6;i++){ const e=i/6*Math.PI/2, n=[Math.cos(a)*Math.cos(e)*(R+.05),H+.15+Math.sin(e)*(R+.05)*.88,Math.sin(a)*Math.cos(e)*(R+.05)]; if(q) P.rod(st,.025,q,n,4); q=n; } }
  let q=null; for(let i=0;i<=8;i++){ const e=.15+i/8*1.55, n=[0,H+.15+Math.sin(e)*(R+.04)*.88,Math.cos(e)*(R+.04)]; if(q){ const mid=[(q[0]+n[0])/2,(q[1]+n[1])/2,(q[2]+n[2])/2], l=Math.hypot(n[1]-q[1],n[2]-q[2]); P.box(d,1.0,.06,l+.05,0,mid[1],mid[2],Math.atan2(q[1]-n[1],n[2]-q[2]),0,0); for(const s of [-.55,.55]) P.rod(st,.06,[s,q[1]+.05,q[2]+.03],[s,n[1]+.05,n[2]+.03],5); } q=n; }   // štrbina kupoly s koľajnicami
  P.box(vmMat('rgBrD',0x6b4126),.95,2,.12,0,1,-R-.01); vmPut(P,x,gy,z,.9); b.yT=gy+5.8; b.yG=gy+3;
}
/* ---------------- Kúpalisko Margita-Ilona ---------------- obrysy bazénov, dlažba a trasa tobogana z ortofota; výška tobogana, dĺžky schodíkov a lehátka sú odhad */
function rgBuildKupalisko(){
  const water=new THREE.MeshPhongMaterial({ color:0x4fb3d6, shininess:90, specular:0x88aabb }), rim=vmMat('rgPoR',0xe7e3d8), pave=vmMat('rgPoP',0xd08a5f), wh=vmMat('rgPoW',0xf2f4f4), blue=vmMat('rgPoB',0x3a7fb8), line=vmMat('rgPoL',0x27608c);
  RG_POOLS.forEach((q,i)=>{ let gy=-1e9, lo=1e9; for(const p of q){ const g=groundH(p[0],p[1]); gy=Math.max(gy,g); lo=Math.min(lo,g); } const cx=q.reduce((s,p)=>s+p[0],0)/q.length, cz=q.reduce((s,p)=>s+p[1],0)/q.length, pts=q.map(p=>({ x:p[0], z:p[1] })), P=farmParts(), L=a=>a.map(p=>[p.x-cx,p.z-cz]); if(polyArea(pts)<0) pts.reverse();
    const o1=insetPolygon(pts,-.5)||pts, o2=insetPolygon(pts,i===0? -4 : -2.2)||o1; vmPrism(P,i===0? pave : rim,L(o2),lo-gy-.8,.12); vmPrism(P,rim,L(o1),0,.34); vmPrism(P,water,L(pts),.1,.36);
    const a=L(pts), n=a.length; if(i===0) for(let k=1;k<8;k++){ const f=k/8, A=[a[0][0]+(a[1][0]-a[0][0])*f,a[0][1]+(a[1][1]-a[0][1])*f], B=[a[3][0]+(a[2][0]-a[3][0])*f,a[3][1]+(a[2][1]-a[3][1])*f]; P.rod(k%2? wh : blue,.07,[A[0],.4,A[1]],[B[0],.4,B[1]],5); }   // dráhy 50 m bazéna
    for(const k of [0,Math.floor(n/2)]){ const p=a[k], e=a[(k+1)%n], l=Math.hypot(e[0]-p[0],e[1]-p[1]), dx=(e[0]-p[0])/l, dz=(e[1]-p[1])/l; for(const t of [1.2,1.8]) P.rod(wh,.03,[p[0]+dx*t,.2,p[1]+dz*t],[p[0]+dx*t,1.15,p[1]+dz*t],4); }
    for(let k=0;k<n;k++){ const p=a[k], e=a[(k+1)%n], l=Math.hypot(e[0]-p[0],e[1]-p[1]), dx=(e[0]-p[0])/l, dz=(e[1]-p[1])/l; if(i!==0) continue; for(let t=4;t<l-3;t+=5.5){ const x=p[0]+dx*t+dz*2.6, z=p[1]+dz*t-dx*2.6, ry=Math.atan2(dz,-dx); P.box(wh,.65,.1,1.8,x,.5,z,0,ry,0); P.box(wh,.6,.06,.7,x+dz*.9,.72,z-dx*.9,.5,ry,0); } }
    const G=vmPut(P,cx,gy,cz,0); });
  // tobogan: biely žľab na stĺpikoch z veže k dojazdu
  const path=[[1322,619],[1316,611],[1306,607],[1298,612],[1298,622],[1300,632],[1293,639],[1284,632],[1280,618],[1276,606],[1268,606],[1266,617],[1272,630],[1274,642]].map(p=>[4594+(p[0]-1000)*.44,2845+(p[1]-500)*.44]), X=path[0][0], Z=path[0][1], gy=groundH(X,Z), P=farmParts(), cv=new THREE.CatmullRomCurve3(path.map((p,i)=>new THREE.Vector3(p[0]-X,groundH(p[0],p[1])-gy+6.2*(1-i/13)+.6,p[1]-Z)));
  const tube=new THREE.TubeGeometry(cv,90,.62,8,false); tube.scale(1,1,1); P.geo(tube,wh,0,0,0); for(let i=1;i<12;i++){ const p=cv.getPointAt(i/12), g=groundH(X+p.x,Z+p.z)-gy; P.rod(blue,.09,[p.x,g-.3,p.z],[p.x,p.y-.5,p.z],6); }
  P.box(blue,2.4,.15,2.4,1.2,6.1,.6); for(const a of [0,2.4]) for(const c of [-.6,1.8]) P.box(blue,.14,7.4,.14,a,3.4,c); P.box(line,2.6,.15,2.6,1.2,8.1,.6); for(const a of [0,2.4]) for(const c of [-.6,1.8]) P.box(blue,.1,2,.1,a,7.1,c); for(let k=0;k<16;k++) P.box(wh,1,.06,.3,1.2,.3+k*.37,6.6-k*.33); vmPut(P,X,gy,Z,0); artBarrier(X+1.2,Z+.6,2.6,2.6,0,'rg-tobogan',gy+8);
}
/* ---------------- Amfiteáter na Vinohradoch (Levice) ----------------
   Pôdorysy a výšky z LLS, tvar strechy pódia, lavice a stĺpy z ortofota ZBGIS (stav 2023: hľadisko zarastené trávou,
   zvyšky lavíc na severovýchode). Odhad: výška javiska, vnútro pódia, okná a dvere, výška stĺpov. Plátno = biela zadná stena (odhad). */
function rgBuildAmfi(){
  const [cx,cz]=RG_AMF.c, ry=RG_AMF.ry, c=Math.cos(ry), s=Math.sin(ry), W=(u,v)=>[cx+u*c+v*s,cz-u*s+v*c], f=W(0,9), gy=groundH(f[0],f[1]), P=farmParts();
  const conc=vmMat('rgAmC',0xb3ada0), side=vmMat('rgAmS',0xd6cfbe), white=vmMat('rgAmW',0xf3f2ee), floor=vmMat('rgAmF',0x8d8172), rust=vmMat('rgAmR',0x8a4a30), dark=vmMat('rgGl',0x2c3640), tar=vmMat('rgAmT',0x55575a), door=vmMat('rgBrD',0x6b4126), post=vmMat('rgAmP',0x8b8f90), roofT=7.9;
  const roof=[[-9.3,-7],[9,-7],[11.5,6.2],[8,7.8],[0,8.4],[-8,7.7],[-11.8,6.2]], apron=[[-9.2,-6.8],[8.9,-6.8],[11,6],[8.5,8.6],[4.5,10],[0,10.5],[-4.5,10],[-8.5,8.6],[-11.2,6]];
  vmPrism(P,conc,apron,-4,1.15); vmPrism(P,floor,apron.map(q=>[q[0]*.985,q[1]*.985]),1.15,1.2); vmPrism(P,side,roof,7.2,roofT-.1); vmPrism(P,conc,roof.map(q=>[q[0]*1.02,q[1]*1.02]),roofT-.1,roofT);
  const wall=(a,b,y0,y1,t,m)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); P.box(m,l,y1-y0,t,(a[0]+b[0])/2,(y0+y1)/2,(a[1]+b[1])/2,0,Math.atan2(-(b[1]-a[1]),b[0]-a[0]),0); };
  wall([-9.2,-6.9],[8.9,-6.9],-4,7.3,.4,side); wall([-9.2,-6.9],[-11.4,5.6],-4,7.3,.4,side); wall([8.9,-6.9],[11.1,5.6],-4,7.3,.4,side);
  P.box(side,18.2,6.1,.5,-.15,4.2,-6.5); P.box(white,15,5,.12,0,4.2,-6.21); for(const u of [-8.2,7.9]) P.box(door,.95,2.1,.1,u,2.25,-6.22);                          // plátno na zadnej stene, vchody zo šatní
  for(let k=0;k<14;k++){ const t=k/13*2-1, u0=t*9.2, v0=-7-1.1*(1-t*t); P.box(white,1.5,1.5,.35,u0-.1,roofT+.65,v0,0,-t*.24,0); }       // oblúková biela atika nad zadnou stenou
  for(const u of [-10.6,10.3]) P.box(side,.5,6.1,.5,u,4.2,6);
  for(const q of [-1,1]) for(let k=0;k<4;k++) P.box(conc,1.6,1.15-k*.28,.36,q*9.6,(1.15-k*.28)/2,8.9+k*.36);                       // schodíky na javisko
  vmPut(P,cx,gy,cz,ry); const b=RG.B[RG_AMF.stage]; if(b){ b.yT=gy+roofT; b.yG=gy+4; }
  // šatne za pódiom a premietacia budova nad hľadiskom
  for(const [id,h,m] of [[RG_AMF.back[0],6.6,side],[RG_AMF.back[1],6.2,side],[RG_AMF.booth,3.6,white]]){ const b=RG.B[id]; if(!b) continue; const Q=farmParts(), g=rgGround(b), y=id===RG_AMF.booth? g[1] : g[0], q=b.pts.map(p=>[p.x-b.cx,p.z-b.cz]); vmPrism(Q,m,q,-3,h); const o=insetPolygon(b.pts,id===RG_AMF.booth? -.3 : .35)||b.pts; vmPrism(Q,id===RG_AMF.booth? vmMat('rgAmB',0xd5dadc) : tar,o.map(p=>[p.x-b.cx,p.z-b.cz]),h,h+.22);
    if(id!==RG_AMF.back[0]) for(let i=0;i<b.pts.length;i++){ const a=q[i], e=q[(i+1)%q.length], l=Math.hypot(e[0]-a[0],e[1]-a[1]); if(l<6) continue; const nx=(e[1]-a[1])/l, nz=-(e[0]-a[0])/l, r=Math.atan2(nx,nz), n=Math.floor(l/3), booth=id===RG_AMF.booth, toS=nx*(cx-b.cx)+nz*(cz-b.cz)>.7*Math.hypot(cx-b.cx,cz-b.cz); for(let k=0;k<n;k++){ const t=(k+.5)/n, x=a[0]+(e[0]-a[0])*t+nx*.02, z=a[1]+(e[1]-a[1])*t+nz*.02; if(booth){ if(toS) Q.box(dark,.5,.5,.08,x,2.5,z,0,r,0); else if(k===0) Q.box(door,.95,2.05,.08,x,1.0,z,0,r,0); } else for(const yy of [1.9,4.7]) Q.box(dark,1.1,1.2,.08,x,yy,z,0,r,0); } }   // premietacie okienka smerom na plátno
    vmPut(Q,b.cx,y,b.cz,0); b.yT=y+h; b.yG=y+3; }
  // zvyšky lavíc: hrdzavé konštrukcie, niekoľko ešte s doskami
  const L=farmParts(), X=1592, Z=3, g0=groundH(X,Z); for(const [x0,z0,x1,z1,w] of [[1587.2,-5.4,1598.2,-3.6,1],[1587.6,-3.4,1598.6,-1.4,0],[1588,-1.5,1599,.7,1],[1584.6,1.2,1600.6,4,0],[1585.2,3,1601,5.6,1],[1587.6,5.4,1601.2,7.6,0]]){ const n=Math.round(Math.hypot(x1-x0,z1-z0)/1.9); for(let k=0;k<n;k++){ const xa=x0+(x1-x0)*k/n, za=z0+(z1-z0)*k/n, xb=x0+(x1-x0)*(k+1)/n, zb=z0+(z1-z0)*(k+1)/n, ya=groundH(xa,za)-g0, yb=groundH(xb,zb)-g0; for(const o of [-.16,.16]) L.rod(rust,.03,[xa-X,ya+.45,za-Z+o],[xb-X,yb+.45,zb-Z+o],4); for(const o of [-.16,.16]) L.rod(rust,.03,[xa-X,ya-.3,za-Z+o],[xa-X,ya+.45,za-Z+o],4);
      if(w && k%4!==2){ const l=Math.hypot(xb-xa,zb-za); L.box(door,l*.97,.05,.36,(xa+xb)/2-X,(ya+yb)/2+.5,(za+zb)/2-Z,0,Math.atan2(-(zb-za),xb-xa),Math.atan2(yb-ya,l)); } } }
  for(const [x,z] of RG_AMF.posts){ const g=groundH(x,z)-g0; L.cyl(post,.07,.1,5.4,8,x-X,g+2.4,z-Z); L.rod(post,.035,[x-X,g+5,z-Z],[x-X-.8*s,g+5.15,z-Z-.8*c],5); L.box(dark,.34,.14,.34,x-X-.85*s,g+5.1,z-Z-.85*c); artBarrier(x,z,.3,.3,0,'rg-amf'+x,g0+g+5); }
  vmPut(L,X,g0,Z,0);
}
/* ---------------- vysielače ---------------- priehradový stožiar: 4 nárožníky, zužuje sa do dvoch tretín, anténne panely navrchu, domček pri päte */
function rgBuildMasts(){
  const red=vmMat('rgMr',0xc23b2e), wht=vmMat('rgMw',0xeceae4), gry=vmMat('rgMg',0xa3a9ad), ant=vmMat('rgMa',0xe6e8e8), conc=vmMat('rgMc',0xaeaaa0), cab=vmMat('rgMd',0xc4c7c4), lamp=vmMat('rgMl',0xff3a2a); lamp.userData.glow=true; lamp.emissive=new THREE.Color(0x8a1208);
  RG_MASTS.forEach((M,i)=>{ const [x,z,H,k,w]=M, gy=groundH(x,z), P=farmParts(), n=Math.max(8,Math.round(H/3.2)), wd=t=>(w*(t<.7? 1-t*1.05 : .265)+.35*Math.min(1,t*1.4))/2; P.box(conc,w+1.2,1.4,w+1.2,0,-.45,0);
    for(let j=0;j<n;j++){ const y0=H*j/n, y1=H*(j+1)/n, a=wd(j/n), b=wd((j+1)/n), m=k==='rw'? (Math.floor(j*7/n)%2? wht : red) : gry, r0=.05+.05*(1-j/n), C=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(let q=0;q<4;q++){ const u=C[q], v=C[(q+1)%4]; P.rod(m,r0,[u[0]*a,y0,u[1]*a],[u[0]*b,y1,u[1]*b],4); P.rod(m,.035,[u[0]*a,y0,u[1]*a],[v[0]*b,y1,v[1]*b],3); P.rod(m,.035,[v[0]*a,y0,v[1]*a],[u[0]*b,y1,u[1]*b],3); P.rod(m,.035,[u[0]*b,y1,u[1]*b],[v[0]*b,y1,v[1]*b],3); } }
    const t=wd(1); for(const h of [H-1.6,H-5.5]) for(let q=0;q<3;q++){ const a=q/3*Math.PI*2+i; P.box(ant,.32,2.2,.16,Math.sin(a)*(t+.45),h,Math.cos(a)*(t+.45),0,a,0); } for(let q=0;q<2;q++){ const a=i*1.7+q*2.2, h=H*(.72+q*.08), r=wd(.75)+.45; P.cyl(ant,.55,.55,.3,14,Math.sin(a)*r,h,Math.cos(a)*r,Math.PI/2,0,-a); }   // sektorové antény, mikrovlnné paraboly (počet odhad)
    P.rod(gry,.04,[0,H,0],[0,H+3,0],4); P.geo(new THREE.SphereGeometry(.2,8,6),lamp,0,H+.3,0); P.box(cab,2.4,2.4,1.8,w/2+2.2,1,0); vmPut(P,x,gy,z,(i*.7)%1.5); artBarrier(x,z,w+.6,w+.6,-(i*.7)%1.5,'rg-mast'+i,gy+H); });
}
/* ---------------- drobné stavby ---------------- zvonica v Krškanoch a replika klopačky v Pukanci: druh stavby z OSM, pôdorys a strecha z ortofota, výška a detaily odhad */
function rgBuildSmall(){
  const wood=vmMat('rgWo',0x7a5233), woodD=vmMat('rgWd',0x553822), tin=vmMat('rgTi',0xc3c9cc), bell=vmMat('rgBe',0x9a7a34), shin=vmMat('rgSh',0xb07a48);
  { const [x,z]=RG_BELL, gy=groundH(x,z), P=farmParts(); P.box(vmMat('rgSt',0xc9c5ba),3,.9,3,0,-.1,0); for(const a of [-1,1]) for(const c of [-1,1]) P.box(wood,.24,4.6,.24,a*1.15,2.5,c*1.15); for(let y=.5;y<2.7;y+=.24) for(const s of [-1,1]){ P.box(y%.48<.24? wood : woodD,2.5,.22,.07,0,y,s*1.17); P.box(wood,.07,.22,2.5,s*1.17,y,0); }
    for(const s of [-1,1]){ P.box(woodD,2.6,.18,.18,0,4.5,s*1.15); P.box(woodD,.18,.18,2.6,s*1.15,4.5,0); P.box(woodD,2.6,.14,.14,0,2.75,s*1.15); P.box(woodD,.14,.14,2.6,s*1.15,2.75,0); } P.box(woodD,.16,.16,2.4,0,4.35,0); P.cyl(bell,.16,.4,.55,14,0,3.95,0); P.geo(new THREE.ConeGeometry(2.35,1.7,4).rotateY(Math.PI/4),tin,0,5.45,0); P.rod(tin,.03,[0,6.2,0],[0,7.1,0],4); P.box(tin,.4,.05,.05,0,6.85,0);
    vmPut(P,x,gy,z,.75); artBarrier(x,z,2.6,2.6,-.75,'rg-zvonica',gy+6); }
  { const [x,z]=RG_KLOP, gy=groundH(x,z), P=farmParts(); for(const a of [-1,1]) for(const c of [-.7,.7]) P.box(wood,.16,2.7,.16,a*.8,1.3,c); P.box(wood,1.8,.14,.14,0,2.6,-.7); P.box(wood,1.8,.14,.14,0,2.6,.7); P.box(woodD,.14,.14,1.6,0,2.55,0); P.box(shin,1.1,.34,.06,0,2.0,0); P.rod(woodD,.02,[-.4,2.15,0],[-.4,2.55,0],4); P.rod(woodD,.02,[.4,2.15,0],[.4,2.55,0],4); P.rod(woodD,.04,[.1,1.75,.16],[.55,2.05,.2],5);   // klopacia doska s kladivkom
    for(const s of [-1,1]) P.box(shin,2.3,.07,1.35,0,3.0,s*.52,s*.72,0,0); vmPut(P,x,gy,z,.72); artBarrier(x,z,1.9,1.7,-.72,'rg-klopacka',gy+3.2); }
  // ruina barokovej kúrie Belházyovcov v Horši (1755): obvodové múry z pôdorysu OSM, výška a otvory odhad
  const b=RG.B[RG_HO]; if(b){ const P=farmParts(), rock=vmRockMat('rock',0xffffff,1), cx=b.cx, cz=b.cz, gy=groundH(cx,cz), r=artRnd(1755); let hp=2.4; for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length], l=Math.hypot(c.x-a.x,c.z-a.z), n=Math.max(2,Math.round(l/1.1)), ry=Math.atan2(-(c.z-a.z),c.x-a.x); for(let k=0;k<n;k++){ const f=(k+.5)/n, x=a.x+(c.x-a.x)*f, z=a.z+(c.z-a.z)*f, g=groundH(x,z)-gy, h=k%6===3? Math.max(.7,hp-1.1) : (hp=Math.max(.9,Math.min(3.6,hp+(r()-.5)*1.1))); P.box(rock,l/n+.03,h+.6,.65,x-cx,g+h/2-.3,z-cz,0,ry,0); } } vmPut(P,cx,gy,cz,0); b.yT=gy+3; b.yG=gy+2; }
}
function rgBuild(){ for(const f of [rgBuildBardonovo,rgBuildKalinciakovo,rgBuildEngel,rgBuildHvezdaren,rgBuildKupalisko,rgBuildAmfi,rgBuildMasts,rgBuildSmall]){ try{ f(); }catch(e){ console.warn('Okolie '+f.name+': '+e.message); } } }
