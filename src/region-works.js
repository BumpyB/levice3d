// ================================================================
//  Technické a spoločenské stavby okolia: priehrada Veľké Kozmálovce, hať a malá elektráreň Nový Tekov,
//  čističky vôd, solárne elektrárne, továrenské komíny, amfiteáter v Tlmačoch, Dom bojovej slávy v Kalnej,
//  hrobka rodiny Kelecsényi v Bardoňove, Koháryho kaplnka.
//  Polohy a pôdorysy: OSM a ortofoto ZBGIS 2023. Komíny: výšky, typ a fotky z databázy KODA (koda.kominari.cz).
//  Čo je odhad, je uvedené pri každej stavbe.
// ================================================================
'use strict';

const RW_MUZ=['58798020','lls25585'], RW_KEL='51124626', RW_KOH='318086659', RW_BAXI='58382178', RW_TEH='197700942';
const RW_DAM=['669318652','96129692'], RW_MVE=['975063234','lls21323'], RW_ATL=['505880232','1340408413'];
const RW_TANK=['58382019','58388915','58381481','471968579','lls34020'], RW_COV=['121732137','lls41646'];
// prevádzkové budovy čističky Levice: predtým domy a panelák s oknami
const RW_IND=['58381196','58381632','58381888','58388973','58397297','471968570','471968582','471968583','471968592','471968593','471968595','471968596','58397097'];
// komíny [x, z, výška, polomer dole, hore, druh]: 'b' tehla, 'h' tehla s obručami, 'c' betón s červeno-bielym vrchom
const RW_CHIM=[[-85,2139,118,4.1,2.2,'c'],[985,3141,68,2.9,1.3,'b'],[8870.5,-14549,66,3.3,1.2,'b'],[2355.8,-23.4,50,2.2,1,'h'],[-4088.8,-7370.8,27,1.7,1.25,'b']];
const RW={ B:{} };

function rwMark(){
  const own=new Map(); for(const [k,L] of [['rw-muz',RW_MUZ],['rw-kel',[RW_KEL]],['rw-koh',[RW_KOH]],['rw-baxi',[RW_BAXI]],['rw-teh',[RW_TEH]],['rw-dam',RW_DAM],['rw-mve',RW_MVE],['rw-atl',RW_ATL],['rw-tank',RW_TANK],['rw-cov',RW_COV]]) for(const id of L) own.set(id,k);
  const ind=new Set(RW_IND);
  for(const b of WORLD.buildings){ const id=String(b.id);
    if(own.has(id)){ b.custom=own.get(id); b.namSigns=true; RW.B[id]=b; if(!b.obb) b.obb=footprintOBB(b.pts,b.area); if(id==='669318652' || id==='lls34020') b.ghost=true; }   // cez elektráreň na priehrade vedie cesta
    else if(ind.has(id) && !b.custom) b.kind='industrial'; } }
function rwClear(){
  for(const c of RW_CHIM) artClear(c[0],c[1],c[3]+3);
  for(const q of [[-5932,-8172,17],[-5917,-8162,13],[-5927,-8185,13],[-5941,-8168,13],[-5645,1640,9],[-5634,1642,12],[-5643,1616,4],[-13870,11874,9],[-2199,-5530,7],[-5650,-3400,18],[-5390,-5836,15],[-5283,-5893,14],[-5554,-3426,11],[509,-5024,16],[9021,-4886,15],[13.5,4293.5,12],[137,4247,13],[1806,-9488,12],[-3665,-12025,12]]) artClear(q[0],q[1],q[2]);
  for(const [x0,x1,z] of rwSolarRows()) for(let x=x0;x<=x1;x+=14) artClear(x,typeof z==='number'? z : z[0]+(z[1]-z[0])*(x-x0)/(x1-x0),9); }
// rady panelov z ortofota: [x0, x1, z] alebo [x0, x1, [z0, z1]]
function rwSolarRows(){ if(RW.rows) return RW.rows; const R=[];
  const M=[[218,348],[170,360],[144,372],[145,382],[146,393],[147,402],[148,412],[149,422],[150,433],[151,445],[151,458],[151,470],[156,482],[155,495],[171,507],[200,520]];
  M.forEach((m,i)=>R.push([-11493+m[0]*.394,-11493+m[1]*.394,-5015+(159+i*24.6)*.394]));
  for(const [a,b,c,d] of [[829,190,874,186],[903,184,991,179],[803,223,1037,205],[820,252,1068,232],[837,281,1099,260],[853,308,1116,288],[870,335,1133,313],[887,360,1150,339],[903,385,1166,365],[920,411,1182,390],[936,437,1170,418],[953,462,1113,448],[970,487,1057,482]]) R.push([6489+(a-660)*.4545,6489+(c-660)*.4545,[-7513+b*.4545,-7513+d*.4545]]);
  return RW.rows=R; }

/* ---- pomôcky ---- */
// nepravidelný štvorholník [roh0…roh3] → stred, rozmery a natočenie (strana 0–1 je šírka)
function rwQuad(q){ const dx=q[1][0]-q[0][0], dz=q[1][1]-q[0][1]; return { x:(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4, z:(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4, w:Math.hypot(dx,dz), d:Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]), ry:Math.atan2(-dz,dx) }; }
function rwMax(pts){ return Math.max(...pts.map(p=>groundH(p[0],p[1]))); }
function rwFoamMat(){ return VM.M.rwFoam||(VM.M.rwFoam=(()=>{ const cv=texCanvas(256,256,(g,w,h)=>{ g.clearRect(0,0,w,h); const r=artRnd(17), gr=g.createLinearGradient(0,0,0,h);   // pena: hore pri hati súvislá, po prúde sa trhá
    gr.addColorStop(0,'rgba(238,244,244,.95)'); gr.addColorStop(.35,'rgba(226,236,236,.7)'); gr.addColorStop(1,'rgba(200,216,216,0)'); g.fillStyle=gr; g.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){ const t=r(), x=r()*w, y=t*h*.9, q=5+r()*16, e=g.createRadialGradient(x,y,0,x,y,q), a=(.5*(1-t)).toFixed(2); e.addColorStop(0,`rgba(250,252,252,${a})`); e.addColorStop(1,'rgba(250,252,252,0)'); g.fillStyle=e; g.fillRect(x-q,y-q,2*q,2*q); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return new THREE.MeshLambertMaterial({ map:t, transparent:true, depthWrite:false, side:THREE.DoubleSide }); })()); }
// penový pás: od (v0,y0) po (v1,y1), šírka u0–u1; v = 1 textúry je pri hati
function rwFoam(P,u0,u1,v0,v1,y0,y1){ const g=new THREE.BufferGeometry(), n=(u1-u0)/14; g.setAttribute('position',new THREE.Float32BufferAttribute([u0,y0,v0, u0,y1,v1, u1,y1,v1, u0,y0,v0, u1,y1,v1, u1,y0,v0],3)); g.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,n,0,0,1,n,0,n,1],2)); g.computeVertexNormals(); P.geo(g,rwFoamMat(),0,0,0); }

// pena nevrhá tieň (inak si tieni sama a vznikajú jemné pruhy)
function rwFoamNoShadow(G){ G.traverse(m=>{ if(m.isMesh && m.material===VM.M.rwFoam) m.castShadow=false; }); }

/* ---------------- komíny ----------------
   Výška, tvar a farby podľa KODA; polomer päty z ortofota, polomer vrchu a výška ochodzí podľa fotiek (odhad).
   userData.sat: z lietadla ich vidno aj za dlaždicami a v satelitnom pohľade (satellite.js). */
function rwBrick(key,hex){ return VM.M[key]||(VM.M[key]=(()=>{ const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#fff'; g.fillRect(0,0,w,h); const r=artRnd(5); for(let y=0;y<32;y++) for(let x=-1;x<16;x++){ const v=205+r()*50|0; g.fillStyle=`rgb(${v},${v},${v})`; g.fillRect(x*16+(y%2)*8+1,y*8+1,14,6); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(4,14); t.anisotropy=4; return new THREE.MeshLambertMaterial({ map:t, color:hex }); })()); }
function rwBuildChimneys(){
  const conc=vmMat('rwChC',0xbdb9b0), red=vmMat('rwChR',0xb0524c), white=vmMat('rwChW',0xeeeae4), dark=vmMat('rwChD',0x25221f), steel=vmMat('rwChS',0x6f6a66);
  RW_CHIM.forEach(([x,z,h,r0,r1,k],i)=>{ const P=farmParts(), g=groundH(x,z), R=y=>r0+(r1-r0)*y/h, seg=k==='c'? 28 : 18;
    if(k==='c'){ const top=h*.75, n=6; P.cyl(conc,R(top),r0,top+2,seg,0,top/2-1,0);
      for(let j=0;j<n;j++){ const a=top+(h-top)*j/n, b=top+(h-top)*(j+1)/n; P.cyl(j%2? red : white,R(b),R(a),b-a,seg,0,(a+b)/2,0); }
      for(const y of [17,66,110]){ P.cyl(steel,R(y)+1,R(y)+1,.18,seg,0,y,0); for(let a=0;a<14;a++){ const q=a*Math.PI/7; P.rod(steel,.035,[Math.cos(q)*(R(y)+.95),y,Math.sin(q)*(R(y)+.95)],[Math.cos(q)*(R(y)+.95),y+1.1,Math.sin(q)*(R(y)+.95)],4); } P.geo(new THREE.TorusGeometry(R(y)+.95,.045,5,28),steel,0,y+1.1,0,Math.PI/2,0,0); } }
    else { const m=rwBrick('rwBr'+i,[0,0xc99a68,0x9a6f52,0xa9593f,0x9c5f45][i]); P.cyl(m,r1,r0,h+2,seg,0,h/2-1,0); P.cyl(m,r1+.14,r1+.1,.9,seg,0,h-.45,0);
      if(k==='h') for(let y=3;y<h-1;y+=1.9) P.cyl(steel,R(y)+.035,R(y)+.035,.11,seg,0,y,0); }
    P.cyl(dark,r1*.72,r1*.72,.1,seg,0,h+.04,0);
    for(let y=2.5;y<h-1;y+=.9) P.box(steel,.42,.04,.3,0,y,R(y)+.13);                                                                         // stúpačky
    vmPut(P,x,g,z,k==='c'? .4 : 1.1).userData.sat=true; artBarrier(x,z,r0*1.8,r0*1.8,.4,'rw-komin'+i,g+h); });
  // BAXI, Dopravná: nízka hala s hranatým betónovým komínom 20 m (LLS dalo výšku komína celej budove)
  const b=RW.B[RW_BAXI]; if(b){ const P=farmParts(), [g0,g1]=rgGround(b), q=b.pts.map(p=>[p.x-b.cx,p.z-b.cz]), h=5.6, w=vmMat('rwBxW',0xcfc8b8), gl=vmMat('rgGl',0x2c3640); vmPrism(P,w,q,g0-g1-1,h); const o=(insetPolygon(b.pts,-.25)||b.pts).map(p=>[p.x-b.cx,p.z-b.cz]); vmPrism(P,vmMat('rgAmT',0x55575a),o,h,h+.3);
    for(let i=0;i<q.length;i++){ const a=q[i], c=q[(i+1)%q.length], l=Math.hypot(c[0]-a[0],c[1]-a[1]); if(l<8) continue; const n=Math.floor(l/4), nx=(c[1]-a[1])/l, nz=-(c[0]-a[0])/l; for(let k=0;k<n;k++){ const t=(k+.5)/n; P.box(gl,2,1.2,.08,a[0]+(c[0]-a[0])*t+nx*.02,3.4,a[1]+(c[1]-a[1])*t+nz*.02,0,Math.atan2(nx,nz),0); } }
    const cx=-199-b.cx, cz=827.5-b.cz, cw=vmMat('rwBxC',0xd9d7d0); P.box(cw,2.6,20,3.6,cx,10,cz,0,.416,0); P.box(steel,2.8,.12,3.8,cx,19.4,cz,0,.416,0); P.box(dark,1.9,.1,2.9,cx,20.02,cz,0,.416,0);
    vmPut(P,b.cx,g1,b.cz,0).userData.sat=true; b.yT=g1+h; b.yG=g1+3; artBarrier(-199,827.5,2.6,3.6,-.416,'rw-baxi',g1+20); }
}

/* ---------------- solárne elektrárne Mochovce a Drženice ----------------
   Rady panelov z ortofota. Odhad: výška a sklon (25° na juh), stĺpiky. */
function rwBuildSolar(){
  const t=new THREE.CanvasTexture(texCanvas(256,128,(g,w,h)=>{ g.fillStyle='#24385f'; g.fillRect(0,0,w,h); g.fillStyle='rgba(130,160,215,.28)'; for(let x=0;x<w;x+=8) g.fillRect(x,0,1,h); for(let y=0;y<h;y+=8) g.fillRect(0,y,w,1); g.fillStyle='#b9c2cc'; for(let x=0;x<=w;x+=64) g.fillRect(x-1,0,3,h); for(let y=0;y<=h;y+=64) g.fillRect(0,y-1,w,3); })); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8;
  const pv=new THREE.MeshLambertMaterial({ map:t }), back=vmMat('rwPvB',0x8d9398), A=.436, sets=[null,null];
  rwSolarRows().forEach(([x0,x1,zz],i)=>{ const s=i<16? 0 : 1, P=sets[s]||(sets[s]={ P:farmParts(), x:x0, z:typeof zz==='number'? zz : zz[0] }), D=s? 4.7 : 3.7, n=Math.max(1,Math.round((x1-x0)/10)), L=(x1-x0)/n, Z=x=>typeof zz==='number'? zz : zz[0]+(zz[1]-zz[0])*(x-x0)/(x1-x0);
    for(let k=0;k<n;k++){ const xa=x0+k*L, xb=xa+L, x=(xa+xb)/2, z=Z(x), ya=groundH(xa,Z(xa)), yb=groundH(xb,Z(xb)), g=(ya+yb)/2, y=g+.75+D/2*Math.sin(A), ry=Math.atan2(-(Z(xb)-Z(xa)),L), rz=Math.atan2(yb-ya,L);
      const q=new THREE.PlaneGeometry(L,D); for(let j=0,u=q.attributes.uv;j<u.count;j++) u.setX(j,u.getX(j)*Math.round(L/4)); q.rotateX(-Math.PI/2+A); q.rotateZ(rz); P.P.geo(q,pv,x-P.x,y+.04,z-P.z,0,ry,0);
      P.P.geo(new THREE.PlaneGeometry(L,D).rotateX(Math.PI/2+A).rotateZ(rz),back,x-P.x,y,z-P.z,0,ry,0);
      for(const q2 of [.2,.7]){ const px=xa+L*q2, pg=groundH(px,Z(px)); P.P.box(back,.1,1.7,.1,px-P.x,pg+.55,Z(px)-P.z+.9); P.P.box(back,.1,2.5,.1,px-P.x,pg+.95,Z(px)-P.z-.9); }
      artBarrier(x,z,L,D*.8,-ry,'rw-pv'+i+'-'+k,g+1.8); } });
  for(const S of sets) if(S) vmPut(S.P,S.x,0,S.z,0);
}

/* ---------------- čističky vôd ----------------
   Levice (kruhové usadzovacie a vyhnívacie nádrže), Podlužany a Kalinčiakovo-sever: polohy z ortofota. Odhad: výšky. */
function rwBuildSewage(){
  const conc=vmMat('rwCvC',0xa9a69c), rail=vmMat('rwCvR',0x7f8a90), wat=vmMat('rwCvW',0x41605a), rust=vmMat('rwCvU',0xa4553c), sil=vmMat('rwCvS',0xc3c7c8), sand=vmMat('rwCvP',0xb7a27c);
  const ring=(P,x,z,y,r,w,h)=>{ const g=new THREE.RingGeometry(r-w,r,32).rotateX(-Math.PI/2); P.geo(g,conc,x,y+h,z); P.geo(new THREE.CylinderGeometry(r,r,h+2.5,32,1,true),conc,x,y+(h-2.5)/2,z); const i=new THREE.CylinderGeometry(r-w,r-w,h+1.5,32,1,true); i.scale(-1,1,1); P.geo(i,VM.M.rwCvI||(VM.M.rwCvI=new THREE.MeshLambertMaterial({ color:0x8f8c83, side:THREE.DoubleSide })),x,y+(h-1.5)/2,z); };
  const P=farmParts(), X=170, Z=4140;
  [[215.3,4121.8,8.7,1.57],[198.5,4137.4,8.7,1.4],[167.6,4167.4,8.5,-.75],[150.9,4182.9,8.5,1.45],[195,4097.9,6,.4],[180.8,4111.9,6,-.5]].forEach(([x,z,r,a],i)=>{ const y=Math.max(...[0,1,2,3,4,5,6,7].map(k=>groundH(x+Math.cos(k*.785)*(r+2.5),z+Math.sin(k*.785)*(r+2.5)))), h=.7;
    ring(P,x-X,z-Z,y,r,.45,h); P.cyl(wat,r-.4,r-.4,.05,32,x-X,y+.2,z-Z); P.cyl(conc,.7,.7,1.6,12,x-X,y+.4,z-Z);
    const c=Math.cos(a), s=Math.sin(a); P.box(rail,r,.14,1,x-X+c*r/2,y+1.15,z-Z-s*r/2,0,a,0); for(const o of [-.48,.48]) P.rod(rail,.04,[x-X+s*o,y+2.1,z-Z+c*o],[x-X+c*r+s*o,y+2.1,z-Z-s*r+c*o],5);      // zhrabovací most so zábradlím
    for(let k=0;k<=4;k++) for(const o of [-.48,.48]) P.rod(rail,.03,[x-X+c*r*k/4+s*o,y+1.2,z-Z-s*r*k/4+c*o],[x-X+c*r*k/4+s*o,y+2.1,z-Z-s*r*k/4+c*o],4);
    artBarrier(x,z,r*1.6,r*1.6,.4,'rw-cov'+i,y+.8); });
  // otvorená nádrž, plechové nádrže s kužeľovou strechou, základ plynojemu s pieskom
  const own=(id,fn)=>{ const b=RW.B[id]; if(!b) return; const y=rgGround(b)[1], r=Math.sqrt(b.area/Math.PI); fn(b.cx-X,b.cz-Z,y,r); };
  own('58388915',(x,z,y,r)=>{ ring(P,x,z,y,r,.35,2.2); P.cyl(wat,r-.3,r-.3,.05,32,x,y+1.6,z); RW.B['58388915'].yT=y+2.2; });
  own('58382019',(x,z,y,r)=>{ ring(P,x,z,y,r,.9,1.1); P.cyl(wat,r-.8,r-.8,.05,32,x,y+.7,z); P.cyl(sand,12.4,12.8,.14,36,x,y+.02,z); RW.B['58382019'].yT=y+1.1; });
  own('58381481',(x,z,y,r)=>{ P.cyl(conc,r,r,5,28,x,y+1.5,z); P.cyl(rust,.3,r+.2,1.1,28,x,y+4.55,z); RW.B['58381481'].yT=y+4; });
  own('471968579',(x,z,y,r)=>{ P.cyl(sil,r,r,7,28,x,y+2.5,z); P.cyl(sil,.4,r+.2,1.3,28,x,y+6.65,z); P.cyl(rust,.5,.6,.5,12,x,y+7.5,z); RW.B['471968579'].yT=y+6; });
  // kalové šneky: päť dlhých žľabov
  { const q=rwQuad([[109,4197],[130,4177],[144,4192],[123,4212]]), y=groundH(q.x,q.z); for(let k=0;k<5;k++){ const o=(k-2)*3.6, c=Math.cos(q.ry), s=Math.sin(q.ry); P.box(conc,q.w,1.2,.5,q.x-X+s*o,y+.35,q.z-Z+c*o,0,q.ry,0); P.cyl(vmMat('rgGl',0x2c3640),.75,.75,q.w-.6,10,q.x-X+s*(o+1.6),y+.5,q.z-Z+c*(o+1.6),Math.PI/2,0,Math.PI/2-q.ry); } artBarrier(q.x,q.z,q.w,18,-q.ry,'rw-sneky',y+1.2); }
  vmPut(P,X,0,Z,0);
  // malé čističky: prevádzková budova so sedlovou strechou a otvorené betónové nádrže
  const small=(bq,tq,roof,h,id)=>{ const b=rwQuad(bq), Q=farmParts(), g0=Math.min(...bq.map(p=>groundH(p[0],p[1]))), y=rwMax([...bq,...tq]), wall=vmMat('rwCvH',0xdcd5c4), hw=b.w/2, hd=b.d/2, rh=1.7;
    Q.box(wall,b.w,h+y-g0+1,b.d,0,(h-(y-g0)-1)/2,0); const sh=new THREE.Shape([new THREE.Vector2(-hd,0),new THREE.Vector2(hd,0),new THREE.Vector2(0,rh)]); Q.geo(new THREE.ExtrudeGeometry(sh,{ depth:b.w, bevelEnabled:false }).translate(0,0,-hw).rotateY(Math.PI/2),wall,0,h,0);
    const l=Math.hypot(hd+.4,rh*(hd+.4)/hd), an=Math.atan2(rh,hd); for(const s of [-1,1]) Q.box(roof,b.w+.7,.12,l,0,h+rh/2-.04,s*(hd+.4)/2,s*an,0,0);
    for(const u of [-.28,0,.28]) for(const s of [-1,1]) Q.box(vmMat('rgGl',0x2c3640),1.3,.9,.06,u*b.w,h*.6,s*(hd+.02)); Q.box(rail,1.1,2.1,.08,-.42*b.w,1.05,hd+.03);
    vmPut(Q,b.x,y,b.z,b.ry);
    const t=rwQuad(tq), T=farmParts(), H=1.5; for(const s of [-1,1]){ T.box(conc,t.w,H+1.5,.35,0,(H-1.5)/2,s*(t.d/2-.17)); T.box(conc,.35,H+1.5,t.d,s*(t.w/2-.17),(H-1.5)/2,0); } T.box(conc,.3,H+1,t.d,0,(H-1)/2,0); T.box(wat,t.w-.4,.1,t.d-.4,0,H-.5,0); T.box(rail,t.w,.1,.8,0,H+.1,-t.d*.12); for(const o of [-.4,.4]) T.box(rail,t.w,.05,.05,0,H+1.1,-t.d*.12+o); for(let k=0;k<=6;k++) for(const o of [-.4,.4]) T.box(rail,.05,1,.05,-t.w/2+t.w*k/6,H+.6,-t.d*.12+o);
    vmPut(T,t.x,y,t.z,t.ry); const B=RW.B[id]; if(B){ B.yT=y+h; B.yG=y+2; } if(id==='lls41646') artBarrier(t.x,t.z,t.w,t.d,-t.ry,'rw-cov-n',y+H); };
  small([[515,-5026],[519.1,-5021.3],[507.6,-5011],[503.5,-5015.7]].slice(1).concat([[515,-5026]]),[[499.9,-5027.2],[506.9,-5020.2],[515.7,-5029],[508.8,-5035.8]].slice(1).concat([[499.9,-5027.2]]),vmMat('rwCvG',0x7b7f80),3.4,'121732137');
  small([[9012.7,-4877.1],[9027.6,-4878],[9027.3,-4884.2],[9012.3,-4883.3]].reverse(),[[9015,-4884.6],[9028.4,-4885],[9028.2,-4895],[9014.8,-4894.5]].reverse(),vmMat('rwCvO',0xd9622f),3.2,'lls41646');
}

/* ---------------- priehrada Veľké Kozmálovce ----------------
   Piliere, tri polia hate a elektráreň (5,32 MW, OSM) z ortofota; vozovku stavia bridges.js. Odhad: výšky, hradiace tabule, strojovne.
   Hladina v hre je nad aj pod hrádzou rovnaká – pod hradidlami je preto len pena. */
function rwBuildDam(){
  const OX=-5325, OZ=-5848.5, ry=.52, w=11.42, deck=Math.max(w+1.5,surfaceH(OX,OZ,99).h), P=farmParts(), conc=vmMat('rwDmC',0xa8a498), conc2=vmMat('rwDmD',0x8f8c82), blue=vmMat('rwDmB',0x3f86d0), steel=vmMat('rwDmS',0x5d6d78), white=vmMat('rwDmW',0xeceae2), dark=vmMat('rgGl',0x2c3640), low=w-4, top=deck+.15;
  const c=Math.cos(ry), s=Math.sin(ry), W=(u,v)=>[OX+u*c+v*s,OZ-u*s+v*c], bar=(u,v,wd,d,id,y)=>{ const q=W(u,v); artBarrier(q[0],q[1],wd,d,-ry,'rw-dam'+id,y); };
  // piliere: zaoblené hlavy, medzera pre vozovku (|v| < 4) ostáva voľná
  const pier=(u,v0,v1,t,k)=>{ if(v0<-4.6){ P.box(conc,t,top+.5-low,-4.6-v0,u,(top+.5+low)/2,(v0-4.6)/2); P.cyl(conc,t/2,t/2,top+.5-low,14,u,(top+.5+low)/2,v0); bar(u,(v0-4.6)/2,t,-4.6-v0,k+'a',top+.5); P.box(blue,t*.8,1.9,2.6,u,top+1.45,v0+3); }
    P.box(conc,t,top+.5-low,v1-4.6,u,(top+.5+low)/2,(v1+4.6)/2); P.cyl(conc,t/2,t/2,top+.5-low,14,u,(top+.5+low)/2,v1); bar(u,(v1+4.6)/2,t,v1-4.6,k+'b',top+.5); P.box(conc2,t*.9,deck-.9-low,9.4,u,(deck-.9+low)/2,0); for(const v of [7,11]) P.box(blue,t*.75,1.7,1.9,u,top+1.35,v); };
  pier(-53.7,-4.6,19,4,0); pier(-28.8,-12,15.5,4,1); pier(-1.1,-12,15.5,4,2); pier(24,-4.6,19,4.4,3);
  // deliaci múr medzi haťou a elektrárňou sa zužuje po prúde, pravý múr výtoku
  vmPrism(P,conc,[[21.8,19],[26.2,19],[21.6,45],[20.6,45]],low,w+1.6); bar(22.6,31,3,26,'d',w+1.6); vmPrism(P,conc,[[42,10],[47,10],[49,43],[45,43]],low,w+2); bar(45.8,26.5,4.4,33,'e',w+2);
  for(const [a,b] of [[-51.7,-30.8],[-26.8,-3.1],[.9,21.8]]){ const m=(a+b)/2, l=b-a; P.box(steel,l,2.3,.35,m,w+.85,5.2,-.16,0,0); for(let u=a+2;u<b;u+=3.4) P.box(conc2,.22,2.2,.3,u,w+.85,5.5,-.16,0,0); P.box(blue,l,.16,.3,m,w+2,5.1);
    rwFoam(P,a,b,5.5,9.5,w+.75,w+.16); rwFoam(P,a,b,9.3,34,w+.15,w+.1); }
  // elektráreň: vtokový objekt s hrablicami nad cestou, výtokový pod ňou
  P.box(conc,20.5,top-low,17,37.2,(top+low)/2,-13.2); P.box(conc,25,top-low,6,38.5,(top+low)/2,7.7); P.box(conc2,9,.2,6,32,top+.1,-9); P.box(conc2,7,.2,6,42.5,top+.1,-9);
  for(let u=28;u<46;u+=.6) P.box(steel,.08,2.6,.12,u,w+.6,-21.9,.2,0,0); bar(37.2,-13.2,20.5,17,'f',top); bar(38.5,7.7,25,6,'g',top);
  for(const u of [30,41]){ P.box(blue,.35,4.2,.35,u,top+2.1,-20); P.box(blue,.35,4.2,.35,u,top+2.1,-15); P.box(blue,.4,.4,5.4,u,top+4.2,-17.5); } P.box(blue,11.6,.5,.5,35.5,top+4.3,-17.5); P.box(blue,2.4,1.6,2,35.5,top+3.4,-17.5);     // čistiaci stroj hrablíc
  P.box(blue,4,2.2,3,44,top+1.1,7.6); P.box(white,2.2,2.4,2,30,top+1.2,7.6);
  rwFoamNoShadow(vmPut(P,OX,0,OZ,ry)); const A=RW.B['669318652']; if(A){ A.yT=w; }
  // strojovňa: biela plochá stavba s modrým lemom
  const b=RW.B['96129692']; if(b){ const Q=farmParts(), [g0,g1]=rgGround(b), q=b.pts.map(p=>[p.x-b.cx,p.z-b.cz]), h=6; vmPrism(Q,white,q,g0-g1-1,h); const o=(insetPolygon(b.pts,-.3)||b.pts).map(p=>[p.x-b.cx,p.z-b.cz]); vmPrism(Q,blue,o,h-.1,h+.35); vmPrism(Q,white,q,h+.35,h+.42);
    for(let i=0;i<q.length;i++){ const a=q[i], e=q[(i+1)%q.length], l=Math.hypot(e[0]-a[0],e[1]-a[1]), nx=(e[1]-a[1])/l, nz=-(e[0]-a[0])/l; Q.box(dark,l*.7,1.1,.08,(a[0]+e[0])/2+nx*.02,4.3,(a[1]+e[1])/2+nz*.02,0,Math.atan2(nx,nz),0); }
    vmPut(Q,b.cx,g1,b.cz,0); b.yT=g1+h; b.yG=g1+3; }
  // prístrešok hradidiel na ľavom brehu s modrou strechou
  { const x=-5390, z=-5835.7, r=-1.04, y=Math.max(groundH(x,z),w+.6), Q=farmParts(); Q.box(conc,27,y-low,9,0,(low-y)/2,0); for(let k=0;k<6;k++) for(const e of [-2.2,2.2]) Q.box(steel,.22,3.6,.22,-11.8+k*4.72,1.8,e); Q.box(blue,25,.22,5.4,0,3.75,0,.06,0,0); for(let k=0;k<5;k++) Q.box(steel,8,.5,1.1,-6+(k%2)*11,.25+(k>>1)*.55,-.6+(k%2)*.9); vmPut(Q,x,y,z,r); artBarrier(x,z,25,5.4,-r,'rw-hradidla',y+3.8); }
}

/* ---------------- hať a malá vodná elektráreň Nový Tekov ----------------
   Ortofoto + OSM 975063234. Odhad: výška haly, výška prepadovej hrany (hladina v hre je na oboch stranách rovnaká). */
function rwBuildWeir(){
  const OX=-5600, OZ=-3415.5, ry=.054, w=9.45, P=farmParts(), conc=vmMat('rwDmC',0xa8a498), conc2=vmMat('rwDmD',0x8f8c82), blue=vmMat('rwDmB',0x3f86d0), steel=vmMat('rwDmS',0x5d6d78), white=vmMat('rwDmW',0xeceae2), dark=vmMat('rgGl',0x2c3640), slate=vmMat('rwWrR',0x56626b), low=w-4, yd=Math.max(groundH(-5662,-3396),w+1.6)+.2;
  P.box(conc2,73,w+.3-low,1.6,0,(w+.3+low)/2,0); P.box(conc,73,w+.1-low,5,0,(w+.1+low)/2,2.6,.0,0,0); P.box(steel,73,.35,.2,0,w+.4,-.6);
  for(const [a,b] of [[-35.5,-.5],[1.5,36.5]]){ rwFoam(P,a,b,-.4,5.5,w+.6,w+.2); rwFoam(P,a,b,5,24,w+.2,w+.1); }
  P.box(conc,1,w+1.5-low,12,.5,(w+1.5+low)/2,-3.6); P.box(steel,.3,1.4,1.6,1.5,w+1.6,-.6); rwFoamNoShadow(vmPut(P,OX,0,OZ,ry)); artBarrier(OX,OZ,73,2,-ry,'rw-hat',w+.6); artBarrier(OX+.5,OZ-3.6,1,12,-ry,'rw-hat-p',w+1.5);
  const Q=farmParts(), X=-5650, Z=-3396, B=(m,x0,x1,z0,z1,y0,y1)=>Q.box(m,x1-x0,y1-y0,z1-z0,(x0+x1)/2-X,(y0+y1)/2,(z0+z1)/2-Z);
  B(conc,-5659,-5640.6,-3410,-3382,low,yd); for(const x of [-5656,-5648.7]) for(const [a,b] of [[-3402,-3396.5],[-3395,-3392]]) B(white,x,x+4.6,a,b,yd,yd+.5);
  B(vmMat('rwWrW',0xd8dad6),-5658,-5642,-3390,-3383.4,yd,yd+4.6); Q.box(slate,17,.25,7.6,-5650-X,yd+4.85,-3386.7-Z,.07,0,0); for(let k=0;k<5;k++) B(dark,-5656.6+k*3,-5655+k*3,-3383.42,-3383.3,yd+2.4,yd+3.6); B(steel,-5654,-5651,-3390.1,-3389.95,yd,yd+3);
  for(const x of [-5655,-5647.5]){ B(conc,x-3.5,x-3,-3414,-3406,low,yd+.3); B(blue,x-.2,x+.2,-3410.8,-3404.5,yd+1.8,yd+2.1); B(blue,x-.2,x+.2,-3410.8,-3410.4,yd,yd+2); } B(conc,-5644,-5640.6,-3421,-3410,low,yd); B(conc,-5635.8,-5635,-3423,-3411,low,w+1.6); B(conc,-5643,-5639,-3423,-3414,low,w+1.7); B(blue,-5639.2,-5635.6,-3416.3,-3415.9,w-.5,w+2.6); B(steel,-5639.2,-5635.6,-3422,-3417,w+1.4,w+1.6);
  for(const [a,b] of [[[-5642,-3423],[-5645,-3440]],[[-5645,-3440],[-5649,-3453]],[[-5658.6,-3410],[-5658,-3426]],[[-5658,-3426],[-5654.5,-3440]],[[-5654.5,-3440],[-5648,-3453]],[[-5641.6,-3382],[-5639,-3374.5]],[[-5657,-3382],[-5656,-3368]],[[-5656,-3368],[-5648,-3345]]]){ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); Q.box(conc,l,w+1.3-low,.7,(a[0]+b[0])/2-X,(w+1.3+low)/2,(a[1]+b[1])/2-Z,0,Math.atan2(-(b[1]-a[1]),b[0]-a[0]),0); }
  vmPut(Q,X,0,Z,0); artBarrier(-5649.8,-3396,18.4,28,0,'rw-mve',yd); for(const id of RW_MVE){ const b=RW.B[id]; if(b){ b.yT=yd+4.8; b.yG=yd+2; } }
  // betónová plocha na pravom brehu
  const R=farmParts(), q=[[-5563.5,-3431],[-5547.5,-3442.5],[-5546.5,-3415],[-5563.5,-3415]], gy=Math.max(rwMax(q),w+.7)+.05; vmPrism(R,conc,q.map(p=>[p[0]+5555,p[1]+3425]),low-gy,0); vmPut(R,-5555,gy,-3425,0);
}

/* ---------------- amfiteáter v Tlmačoch ----------------
   Ortofoto + OSM 4957143969: tri sektory lavíc (krajné červené, stredný modrý), premietacia kabína, pódium s oblúkovou stenou.
   Odhad: prevýšenie radov, výška stien; maľba na zadnej strane steny je z výšky nečitateľná – len okrová plocha. */
function rwBuildAmfTlmace(){
  const X=-5928, Z=-8172, P=farmParts(), conc=vmMat('rwAtC',0xa19c90), red=vmMat('rwAtR',0x8e4a3c), blue=vmMat('rwAtB',0x4f7fae), floor=vmMat('rwAtF',0x6d6c68), ochre=vmMat('rwAtO',0xb39a5a), wall=vmMat('rwAtW',0xcfc7b6), cap=vmMat('rwAtK',0xa14a35), dark=vmMat('rgGl',0x2c3640);
  const S=[[[-5935.9,-8156.2],[-5930,-8166.7],[-5951.6,-8163.3],[-5944.7,-8175],11,red],[[-5929.4,-8167.8],[-5922.5,-8176],[-5938.6,-8173.9],[-5930.7,-8183.8],9,blue],[[-5922.2,-8176.7],[-5912,-8183.5],[-5932.8,-8188.6],[-5921.5,-8198.2],11,red]];
  const y0=Math.max(...S.map(s=>Math.max(groundH(...s[0]),groundH(...s[1]))))+.05; let yTop=y0;
  for(const [a,b,d,c,n,m] of S){ const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    for(let k=0;k<n;k++){ const t0=k/n, t1=(k+1)/n, p=mix(a,d,t0), q=mix(b,c,t0), r=mix(b,c,t1), s=mix(a,d,t1), y=Math.max(y0+k*.36,rwMax([p,q,r,s])+.05); yTop=Math.max(yTop,y); const L=[p,q,r,s].map(e=>[e[0]-X,e[1]-Z]); vmPrism(P,conc,L,y0-4,y);
      const u=mix(p,s,.6), v=mix(q,r,.6), l=Math.hypot(v[0]-u[0],v[1]-u[1]), an=Math.atan2(-(v[1]-u[1]),v[0]-u[0]), mx=(u[0]+v[0])/2-X, mz=(u[1]+v[1])/2-Z; P.box(m,l-.5,.07,.42,mx,y+.45,mz,0,an,0); for(let e=0;e<=6;e++){ const g=mix(u,v,.04+e*.92/6); P.box(conc,.16,.42,.34,g[0]-X,y+.21,g[1]-Z,0,an,0); } }
    const f=rwQuad([a,b,c,d]), h=yTop; artBarrier(f.x,f.z,(f.w+Math.hypot(c[0]-d[0],c[1]-d[1]))/2,f.d,-f.ry,'rw-atl'+a[0],h); }
  // zadný oporný múr po oblúku
  const C=[-5863.2,-8114.5], R=102.3, A=p=>Math.atan2(p[1]-C[1],p[0]-C[0]), a0=A([-5953,-8162]), a1=A([-5921,-8198.6]); for(let k=0;k<12;k++){ const t=a0+(a1-a0)*(k+.5)/12, l=Math.abs(a1-a0)*R/12+.1, x=C[0]+Math.cos(t)*R, z=C[1]+Math.sin(t)*R; P.box(wall,l,yTop+1.1-(y0-3),.35,x-X,(yTop+1.1+y0-3)/2,z-Z,0,Math.PI/2-t,0); P.box(cap,l,.08,.5,x-X,yTop+1.13,z-Z,0,Math.PI/2-t,0); }
  // premietacia kabína za modrým sektorom
  { const b=RW.B['505880232'], q=b? b.pts.map(p=>[p.x,p.z]) : null; if(b){ vmPrism(P,wall,q.map(p=>[p[0]-X,p[1]-Z]),y0-3,yTop+2.7); vmPrism(P,blue,(insetPolygon(b.pts,-.35)||b.pts).map(p=>[p.x-X,p.z-Z]),yTop+2.7,yTop+3); vmPrism(P,floor,q.map(p=>[p[0]-X,p[1]-Z]),yTop+3,yTop+3.05); const t=Math.atan2(.72,-.69); for(const e of [-2.6,0,2.6]) P.box(dark,.6,.6,.1,-5934.95-X+e*.7,yTop+1.7,-8179.25-Z-e*.72,0,Math.PI/4,0); b.yT=yTop+2.9; b.yG=yTop+1; } }
  // pódium a oblúková stena
  const gs=rwMax([[-5917,-8171],[-5926,-8158],[-5914,-8162]])+.75, b=RW.B['1340408413']; vmPrism(P,conc,[[-5917.1,-8171.5],[-5921,-8164.3],[-5926,-8157.9],[-5921.8,-8152.6],[-5918,-8155],[-5914.5,-8157.5],[-5911.8,-8160.8],[-5910,-8163.4],[-5907.9,-8168.3]].map(p=>[p[0]-X,p[1]-Z]),gs-4,gs); P.box(floor,.01,.01,.01,0,gs,0);
  const w=[[-5921.8,-8152.6],[-5918,-8155],[-5914.5,-8157.5],[-5911.8,-8160.8],[-5910,-8163.4],[-5907.9,-8168.3]]; for(let i=0;i<5;i++){ const a=w[i], e=w[i+1], l=Math.hypot(e[0]-a[0],e[1]-a[1])+.25, an=Math.atan2(-(e[1]-a[1]),e[0]-a[0]), mx=(a[0]+e[0])/2-X, mz=(a[1]+e[1])/2-Z, nx=-(e[1]-a[1])/l, nz=(e[0]-a[0])/l; P.box(wall,l,9.5,.3,mx,gs+1.25,mz,0,an,0); P.box(cap,l,.1,.5,mx,gs+6.03,mz,0,an,0); P.box(ochre,l,6,.12,mx+nx*.21,gs+2.9,mz+nz*.21,0,an,0); }
  if(b){ b.yT=gs+6; b.yG=gs+2; } for(const [x,z,wd,d,r] of [[-5919,-8163,9,16,.95]]) artBarrier(x,z,wd*.7,d*.8,-r+Math.PI/2,'rw-atl-p',gs);
  vmPut(P,X,0,Z,0);
  // zvyšky starých amfiteátrov: Deberča (Čajkov) a pod Krivínom (Rybník) – len betónová plocha pódia
  for(const q of [[[1796.9,-9493.8],[1812.5,-9496.5],[1815,-9481],[1799,-9485]],[[-3667,-12032.8],[-3655,-12026],[-3664.8,-12016.6],[-3674,-12025]]]){ const Q=farmParts(), y=rwMax(q)+.15, f=rwQuad(q); vmPrism(Q,conc,q.map(p=>[p[0]-f.x,p[1]-f.z]),-4,0); const r=artRnd(q[0][0]|0); for(let k=0;k<4;k++) Q.box(vmMat('rwAtG',0x5f7a45),9+r()*3,.03,.3,(r()-.5)*2,.01,(r()-.5)*8,0,(k%2)*1.5+.2-f.ry,0); vmPut(Q,f.x,y,f.z,0); artBarrier(f.x,f.z,f.w*.95,f.d*.95,-f.ry,'rw-podium'+(q[0][0]|0),y); }
}

/* ---------------- Dom bojovej slávy, Kalná nad Hronom ----------------
   Fotky Commons Kálna- (17, 19).JPG a Fénykép-0004.jpg, pôdorys OSM + LLS. Odhad: zadná a bočné steny, poloha húfnice je z OSM, tvar odhad. */
function rwBuildMuseum(){
  const a=RW.B[RW_MUZ[0]], b=RW.B[RW_MUZ[1]]; if(!a) return; const x=-5634.9, z=1641.2, ry=-1.456, P=farmParts(), W=19, D=7.5, H=3.9, g=Math.max(groundH(x,z),rgGround(a)[1])+.15, wall=vmMat('rwMzW',0xf1ead6), base=vmMat('rwMzB',0xd9c79b), wood=vmMat('rwMzD',0x9a6a35), fr=vmMat('rwMzF',0x6b4126), gl=vmMat('rgGl',0x2c3640);
  P.box(wall,W,H+1.5,D,0,(H-1.5)/2,0); P.box(base,W+.1,1.9,D+.1,0,-.5,0); P.box(fr,W+.9,.16,D+.9,0,H,0); rgRoof(P,rgTile('rwMzR',0xd8642f),-W/2,W/2,-D/2,D/2,H+.06,[[2.5,2.6],[3.7,3.3]],.55);
  const win=(u,v,r)=>{ const s=Math.sin(r), c=Math.cos(r); P.box(fr,1.25,1.6,.08,u+s*.02,2.15,v+c*.02,0,r,0); for(const e of [-.28,.28]) P.box(gl,.46,1.36,.1,u+e*c+s*.03,2.15,v-e*s+c*.03,0,r,0); };
  for(const u of [-6.6,-3.6,3.6,6.6]) win(u,D/2,0); for(const u of [-6,-2,2,6]) win(u,-D/2,Math.PI); P.box(fr,1.5,2.5,.08,0,1.25,D/2+.03); for(const e of [-.34,.34]) P.box(wood,.62,2.3,.1,e,1.2,D/2+.05); P.box(vmMat('rwMzN',0x3a3a38),.9,.5,.06,0,3.15,D/2+.03); for(let k=0;k<2;k++) P.box(base,2.6-k*.5,.16,.5,0,-.05-k*-.12,D/2+.9-k*.4);
  vmPut(P,x,g,z,ry); for(const q of [a,b]) if(q){ q.yT=g+H+1.5; q.yG=g+2; }
  const c=kasCannonModel(), cy=groundH(-5643,1616); c.position.set(-5643,cy,1616); c.rotation.y=-2.4; scene.add(c); artBarrier(-5643,1616,2.2,4.4,2.4,'rw-hufnica',cy+1.6);
}

/* ---------------- Hrobka rodiny Kelecsényi, Bardoňovo ----------------
   Fotky visitpodhajska.sk, pôdorys OSM. Odhad: rozmery na výšku (podľa pomeru strán na fotke), strana s priečelím. */
function rwBuildTomb(){
  const b=RW.B[RW_KEL]; if(!b) return; const P=farmParts(), W=4.3, H=6, g=rgGround(b)[1], wall=vmMat('rwKeW',0xefece4), grey=vmMat('rwKeG',0xb9b5ab), dark=vmMat('rwKeD',0x4a4842), gl=vmMat('rgGl',0x2c3640), roof=rgTile('rwKeR',0xb8603f), h=W/2, rh=2.7;
  P.cyl(vmMat('rwKeE',0x8d8a5a),4.4,6.6,1,20,0,-.35,0); P.box(grey,W+.35,2,W+.35,0,-.45,0); P.box(wall,W,H,W,0,H/2,0);
  const gable=new THREE.Shape([[-h-.15,0],[h+.15,0],[h+.15,.35],[0,rh+.45],[-h-.15,.35]].map(p=>new THREE.Vector2(...p))); for(const z of [h-.2,-h-.15]) P.geo(new THREE.ExtrudeGeometry(gable,{ depth:.35, bevelEnabled:false }),wall,0,H,z);
  for(const s of [-1,1]) P.box(roof,Math.hypot(h+.3,rh),.12,W-.4,s*(h+.3)/2,H+rh/2+.08,0,0,0,-s*Math.atan2(rh,h+.3));
  for(const s of [-1,1]) for(let k=0;k<5;k++){ const u=s*(.3+k*.44); P.box(dark,.2,.5,.06,u,H+rh-.75-k*.5,h+.17); }                            // stúpajúci vlys v štíte
  P.box(wall,.5,1.5,.5,0,H+rh+.75,h); P.geo(new THREE.ConeGeometry(.38,.9,4),wall,0,H+rh+1.9,h,0,Math.PI/4,0); for(const s of [-1,1]){ P.box(wall,.45,1.1,.45,s*(h+.05),H+.55,h); P.geo(new THREE.ConeGeometry(.34,.6,4),wall,s*(h+.05),H+1.4,h,0,Math.PI/4,0); }
  // lomené oblúky: slepý portál vpredu, úzke okná po bokoch
  const arch=(w,y,m,d)=>{ const S=new THREE.Shape(); S.moveTo(-w/2,0); S.lineTo(w/2,0); S.lineTo(w/2,y); S.quadraticCurveTo(w/2,y+w*.6,0,y+w*.95); S.quadraticCurveTo(-w/2,y+w*.6,-w/2,y); return new THREE.ExtrudeGeometry(S,{ depth:d, bevelEnabled:false }); };
  P.geo(arch(2.6,2.9,0,.1),grey,0,.5,h); P.geo(arch(2.2,2.8,0,.13),wall,0,.5,h); P.geo(arch(1.3,2,0,.17),grey,0,.5,h); for(const s of [-1,1]){ P.geo(arch(1.1,2.2,0,.08),grey,s*h,1.9,0,0,s*Math.PI/2,0); P.geo(arch(.75,2.1,0,.12),gl,s*h,2.05,0,0,s*Math.PI/2,0); }
  vmPut(P,b.cx,g+.5,b.cz,Math.atan2(b.pts[1].x-b.pts[2].x,b.pts[1].z-b.pts[2].z)+Math.PI); b.yT=g+H+2; b.yG=g+2;
}
/* ---------------- Koháryho kaplnka pri Veľkých Kozmálovciach ---------------- Fotka Commons Koháryho kaplnka.jpg, pôdorys OSM. Odhad: výška, strana s dverami. */
function rwBuildKohary(){
  const b=RW.B[RW_KOH]; if(!b) return; const P=farmParts(), L=5.4, D=4.4, H=3.9, rh=1.9, g=rgGround(b)[1], wall=vmMat('rwKoW',0xd9d5ca), base=vmMat('rwKoB',0xa8a294), tin=vmMat('rwKoT',0x8a5540), tin2=vmMat('rwKoU',0xa9a6a0), gl=vmMat('rgGl',0x2c3640), hd=D/2;
  P.box(wall,L,H+1,D,0,(H-1)/2,0); P.box(base,L+.12,1.5,D+.12,0,-.2,0); P.box(wall,L+.3,.22,D+.3,0,H,0); const S=new THREE.Shape([new THREE.Vector2(-hd,0),new THREE.Vector2(hd,0),new THREE.Vector2(0,rh)]); P.geo(new THREE.ExtrudeGeometry(S,{ depth:L, bevelEnabled:false }).translate(0,0,-L/2).rotateY(Math.PI/2),wall,0,H+.1,0);
  const l=Math.hypot(hd+.35,rh*(hd+.35)/hd), an=Math.atan2(rh,hd); for(const s of [-1,1]) for(let k=0;k<6;k++) P.box((k*7+(s>0? 1 : 3))%4===0? tin2 : tin,(L+.5)/6-.02,.07,l,-(L+.5)/2+(k+.5)*(L+.5)/6,H+rh/2,s*(hd+.35)/2,s*an,0,0);      // zhrdzavený plech s novšími tabuľami
  for(const s of [-1,1]){ P.box(base,1.05,1.1,.06,0,1.9,s*(hd+.01)); P.cyl(base,.52,.52,.06,16,0,2.45,s*(hd+.01),Math.PI/2,0,0); P.box(gl,.75,.95,.1,0,1.9,s*(hd+.01)); P.cyl(gl,.375,.375,.1,16,0,2.4,s*(hd+.01),Math.PI/2,0,0); } P.box(vmMat('rgBrD',0x6b4126),.08,2.2,1.1,L/2+.02,1.1,0);
  vmPut(P,b.cx,g,b.cz,Math.atan2(-(b.pts[1].z-b.pts[0].z),b.pts[1].x-b.pts[0].x)); b.yT=g+H+1; b.yG=g+2;
}
function rwBuild(){ for(const f of [rwBuildChimneys,rwBuildSolar,rwBuildSewage,rwBuildDam,rwBuildWeir,rwBuildAmfTlmace,rwBuildMuseum,rwBuildTomb,rwBuildKohary]){ try{ f(); }catch(e){ console.warn('Okolie (stavby): '+f.name+' – '+e.message); } } }
