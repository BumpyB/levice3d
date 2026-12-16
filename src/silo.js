// ================================================================
//  Obilné silá na juhozápadnom okraji Levíc (OSM man_made=silo, 58382216, 58397903, 58397214)
//  Pôdorysy sú z OSM, výšky nadstavieb a strojových veží z LLS, rozloženie valcov, hál a zásobníkov z ortofota ZBGIS.
//  Odhad: výška samotných valcov, hál a plechových zásobníkov, okná a farby stien (fotku zo zeme nemáme).
// ================================================================
'use strict';

const SILO_IDS=[58382216,58397903,58397214];                     // tri bloky betónových valcov 3 × 7
const SILO_LINK=58380557, SILO_HALL=58388361, SILO_HALL2=1375981521;   // veža s halou medzi blokmi 1 a 2, hala pri vlečke, západná hala
const SILO_HEAPS=['lls1149','lls1154','lls1155','lls1156'];      // LLS „budovy“, ktoré sú na ortofote kopy štrku a piesku
// výrobný areál západne od síl (okolo −1360, 1030): haly, nie bytovky
const SILO_WORKS=['58397573','lls7','lls343','lls342','lls176','lls185','lls179','lls175','lls182','lls178','lls183','lls174','lls184','lls173','lls186'];
const SILO={ B:{}, hc:33.5 };       // hc = výška valcov (odhad; nadstavba nad nimi má 39 m z LLS)

function siloMark(){
  const want=new Set([...SILO_IDS,SILO_LINK,SILO_HALL,SILO_HALL2].map(String)), works=new Set(SILO_WORKS), heaps=new Set(SILO_HEAPS);
  for(const b of WORLD.buildings){ const id=String(b.id);
    if(want.has(id)){ b.custom='silo'; b.namSigns=true; SILO.B[id]=b; if(!b.obb) b.obb=footprintOBB(b.pts,b.area); }
    else if(heaps.has(id)){ b.custom='silo-heap'; b.noRender=true; b.ghost=true; }
    else if(works.has(id) && !b.custom) b.kind='industrial'; }
  WORLD.paved.push({ pts:[[-878,1212],[-865,1193],[-808,1198],[-758,1211],[-746,1238],[-748,1268],[-753,1284],[-860,1272],[-879,1262]].map(p=>({ x:p[0], z:p[1] })) });   // betónový dvor okolo síl
}
function siloClear(){ for(const [x,z,r] of [[-840,1237,34],[-805,1242,34],[-770,1247,32],[-828,1307,14],[-775,1322,14]]) artClear(x,z,r); }

// betón valcov: záberové pásy, zvislé stekance
function siloConcrete(){
  const t=new THREE.CanvasTexture(texCanvas(256,512,(g,w,h)=>{ const r=artRnd(58382); g.fillStyle='#cfccc3'; g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=19){ g.fillStyle='rgba(70,68,60,'+(.05+r()*.09)+')'; g.fillRect(0,y,w,1.5); }
    for(let k=0;k<90;k++){ const x=r()*w, l=h*(.15+r()*.7), gr=g.createLinearGradient(0,0,0,l), a=.05+r()*.17; gr.addColorStop(0,'rgba(72,70,62,'+a+')'); gr.addColorStop(1,'rgba(72,70,62,0)'); g.fillStyle=gr; g.fillRect(x,0,2+r()*9,l); }
    for(let k=0;k<26;k++){ g.fillStyle=r()<.5? 'rgba(255,255,250,.13)' : 'rgba(90,86,76,.08)'; g.fillRect(r()*w,r()*h,12+r()*45,10+r()*50); } }));
  t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return new THREE.MeshLambertMaterial({ map:t }); }

function siloBuildBlocks(){
  const con=siloConcrete(), slab=vmMat('siS',0xbcb9b0), gal=vmMat('siG',0xc9c6bd), roof=vmMat('siR',0xb4b3ad), tow=vmMat('siT',0xc4c1b7), win=vmMat('siW',0x39434c), steel=vmMat('siM',0x8b9297);
  for(const id of SILO_IDS){ const b=SILO.B[id]; if(!b) continue; const o=b.obb, k=o.uz>0? 1 : -1, ux=o.ux*k, uz=o.uz*k, ry=Math.atan2(ux,uz), c=Math.cos(ry), s=Math.sin(ry), loc=p=>[(p.x-o.cx)*c-(p.z-o.cz)*s,(p.x-o.cx)*s+(p.z-o.cz)*c];
    let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z)); const P=farmParts(), H=SILO.hc, T=b.lid? b.lid.h : 39;
    const r=Math.min(o.b/3,3.7), sx=o.b-r, zN=-o.a+r, n=7, L=2*o.a-7.5-2*r, dz=L/(n-1), zS=zN+L;                       // +z miestne = juh (strojová veža)
    for(let i=0;i<3;i++) for(let j=0;j<n;j++) if(i!==1 || j===0 || j===n-1) P.cyl(con,r*1.03,r*1.03,H+1,18,(i-1)*sx,(H-1)/2,zN+j*dz);
    P.box(slab,2*sx,H-.6,L,0,(H-.6)/2,(zN+zS)/2);                                                                     // výplň medzi valcami
    P.box(slab,2*sx+1.2,.5,L+1.2,0,H+.1,(zN+zS)/2);
    const gw=Math.min(12,2*sx-1), gz0=zN+2.5, gz1=zS+r; P.box(gal,gw,T-H-.4,gz1-gz0,0,(T+H)/2-.1,(gz0+gz1)/2); P.box(roof,gw+.6,.35,gz1-gz0+.6,0,T-.15,(gz0+gz1)/2);
    for(const e of [-1,1]) for(let z=gz0+2.5;z<gz1-2;z+=4.4) P.box(win,.08,1.1,1.9,e*(gw/2+.02),H+2.6,z);              // okná dopravníkovej chodby (odhad)
    for(const e of [-1,1]){ P.rod(steel,.04,[e*(sx+r*.6),H+1.35,zN],[e*(sx+r*.6),H+1.35,zS],4); for(let j=0;j<=12;j++) P.box(steel,.05,1.1,.05,e*(sx+r*.6),H+.8,zN+j*L/12); }
    P.box(tow,Math.min(13,2*o.b-4),T,5,0,T/2-.5,o.a-5);                                                                 // telo strojovej veže pod časťami z LLS
    for(const t of b.lid? b.lid.towers : []){ let q=t.pts.map(loc); vmPrism(P,tow,q,-1,t.h); const X=q.map(v=>v[0]), Z=q.map(v=>v[1]), x0=Math.min(...X), x1=Math.max(...X), z1=Math.max(...Z); vmPrism(P,roof,q,t.h,t.h+.25);
      if(x1-x0>5) for(let y=4;y<t.h-2;y+=4.2) for(const e of [.3,.7]) P.box(win,1.1,1.3,.1,x0+(x1-x0)*e,y,z1+.03); }
    for(let j=1;j<n;j+=2) for(const e of [-1,1]) P.box(win,.12,2.4,1.5,e*(sx+r*1.03),1.0,zN+j*dz);                     // výpustné dvere pri päte valcov (odhad)
    vmPut(P,o.cx,g0,o.cz,ry); b.yT=g0+T; b.yG=g0+4; }
}
// časť mnohouholníka, kde f(bod) ≥ 0 (orezanie polrovinou)
function siloClip(q, f){ const out=[]; for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length], A=f(a), B=f(b); if(A>=0) out.push(a); if((A>=0)!==(B>=0)){ const t=A/(A-B); out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); } } return out; }
function siloBuildHalls(){
  const X0=-805, Z0=1262, gy=groundH(X0,Z0), P=farmParts(), green=vmMat('siGr',0x5fae8b), wall=vmMat('siHw',0xc7c9c4), rib=vmMat('siHr',0xa9ada9), tow=vmMat('siT',0xc4c1b7), roof=vmMat('siR',0xb4b3ad), win=vmMat('siW',0x39434c), st=vmMat('siB',0xbfc6c9), gate=vmMat('siGt',0x6f7c7a), L=p=>[p.x-X0,p.z-Z0];
  const hall=(b,h)=>{ if(!b) return; const q=b.pts.map(L), T=(b.passages||[])[0], tw=T? T.hw+.45 : 0; let off=()=>1e9;
    if(T){ const l=Math.hypot(T.bx-T.ax,T.bz-T.az), nx=-(T.bz-T.az)/l, nz=(T.bx-T.ax)/l; off=(x,z)=>(x+X0-T.ax)*nx+(z+Z0-T.az)*nz;      // prejazd celou dĺžkou haly (príjem obilia): steny po stranách, nad ním strop
      for(const e of [-1,1]){ const half=siloClip(q,v=>e*off(v[0],v[1])-tw); if(half.length>2) vmPrism(P,wall,half,-1.2,5); } vmPrism(P,wall,q,5,h); }
    else vmPrism(P,wall,q,-1.2,h); const c=insetPolygon(b.pts,-.5)||b.pts; vmPrism(P,green,c.map(L),h,h+.35); b.yT=gy+h+.35; b.yG=gy+4;
    for(let i=0;i<b.pts.length;i++){ const a=L(b.pts[i]), e=L(b.pts[(i+1)%b.pts.length]), dx=e[0]-a[0], dz=e[1]-a[1], l=Math.hypot(dx,dz); if(l<8) continue; const ry=Math.atan2(-dz,dx), n=Math.round(l/3), nx=dz/l, nz=-dx/l;
      for(let k=1;k<n;k++){ const f=k/n, x=a[0]+dx*f, z=a[1]+dz*f; const lo=Math.abs(off(x,z))<tw+.1? 5 : 0; P.box(rib,.12,h-lo,.12,x+nx*.04,(h+lo)/2,z+nz*.04,0,ry,0); if(Math.abs(off(x,z))<tw+1.9){ if(k%2) P.box(win,1.8,.8,.08,x+nx*.05,h-1.4,z+nz*.05,0,ry,0); } else if(k%4===2) P.box(gate,3.4,4.2,.1,x+nx*.06,2.05,z+nz*.06,0,ry,0); else if(k%2) P.box(win,1.8,.8,.08,x+nx*.05,h-1.4,z+nz*.05,0,ry,0); } } };
  hall(SILO.B[SILO_HALL],8.5); hall(SILO.B[SILO_HALL2],8);                                                              // výšky hál sú odhad (LLS sa tu zmiešal s vežami)
  const b=SILO.B[SILO_LINK]; if(b){ hall(b,9); const h=b.lid? b.lid.h : 34.6; vmPrism(P,tow,[[-826.2,1261.7],[-824.7,1251],[-815.5,1251.5],[-817.1,1263.1]].map(p=>[p[0]-X0,p[1]-Z0]),0,h); P.box(roof,9.8,.35,12,-821-X0,h+.1,1256.9-Z0,0,-.14,0); for(let y=12;y<h-2;y+=4.2) P.box(win,1.2,1.2,.1,-819.6-X0,y,1262.95-Z0,0,-.13,0); b.yT=gy+h; }
  P.box(rib,6.5,4.6,17,-807.5-X0,10.9,1286-Z0,0,-.14,0); P.box(roof,7,.3,17.4,-807.5-X0,13.3,1286-Z0,0,-.14,0);       // krytý dopravník z veže nad halou k vlečke
  // plechové zásobníky a sušička západne od prvého bloku
  for(const [x,z,r,h] of [[-864,1252,2.7,12],[-865,1257.2,2.5,12],[-856,1245.5,2.1,10]]){ P.cyl(st,r,r,h,18,x-X0,h/2-.3,z-Z0); for(let y=1.5;y<h;y+=1.6) P.cyl(rib,r+.04,r+.04,.1,18,x-X0,y,z-Z0); P.geo(new THREE.ConeGeometry(r+.1,1.4,18),rib,x-X0,h+.4,z-Z0); artBarrier(x,z,r*1.8,r*1.8,0,'silo-bin'+Math.round(z),gy+h+1); }
  P.box(st,4.6,13,6,-852.5-X0,6.2,1236-Z0,0,-.15,0); P.box(green,5,.4,6.4,-852.5-X0,12.9,1236-Z0,0,-.15,0); P.rod(st,.35,[-852.5-X0,13,1238-Z0],[-845-X0,SILO.hc+2,1246-Z0],8); artBarrier(-852.5,1236,4.6,6,.15,'silo-dry',gy+13);
  vmPut(P,X0,gy,Z0,0);
}
// kopy štrku a piesku za vlečkou (stavebniny; polohy z ortofota, výška podľa LLS ~7 m)
function siloBuildHeaps(){
  const M=[vmMat('siH0',0xb58f6c),vmMat('siH1',0xa7a59d),vmMat('siH2',0xc0b295)];
  for(const [x,z,r,h,m] of [[-834,1307,8.5,6.5,0],[-842,1315,6,4.5,1],[-828,1316,6,4.2,0],[-787,1321,7,5,2],[-777,1323,8.5,6.5,1],[-767,1324,7.5,5.5,1],[-759,1322,5,3.6,2]]){
    const g=new THREE.ConeGeometry(r,h,15,3), A=g.attributes.position, rn=q=>{ const s=Math.sin(q*12.9898+x)*43758.5; return s-Math.floor(s)-.5; };
    for(let i=0;i<A.count;i++){ const a=A.getX(i), b=A.getZ(i), t=A.getY(i)/h+.5; if(t>.02 && t<.98){ const k=1+rn(Math.round(a*5)+Math.round(b*5)*3)*.22; A.setX(i,a*k); A.setZ(i,b*k); } else if(t>=.98) A.setY(i,h*.43); }
    const f=g.toNonIndexed(); f.computeVertexNormals(); const P=farmParts(), gy=groundH(x,z); P.geo(f,M[m],0,h/2-.5,0); vmPut(P,x,gy,z,0); artBarrier(x,z,r*1.25,r*1.25,0,'silo-kopa'+x,gy+h*.8); }
}
function siloBuild(){ for(const f of [siloBuildBlocks,siloBuildHalls,siloBuildHeaps]){ try{ f(); }catch(e){ console.warn('Silá '+f.name+': '+e.message); } } }
