'use strict';
// ================================================================
//  Biedronka Levice (B. S. Timravy / A. Sládkoviča) – predajňa v prízemnej časti bývalého komplexu, podľa dvoch fotiek:
//  hnedý vlnitý plech, vysoké presklenie s hnedými rámami, limetkový portál vchodu, svetelné logo s lienkou,
//  vľavo biela murovaná stena s bilbordom, prístrešok na vozíky a dláždená plocha k parkovisku.
//  Pôdorys a výška sú z LLS (lls3307), rozmery priečelia sú odčítané z fotiek (šírka steny 19,5 m = mierka).
//  Odhad: dvere a klimatizácie na strane k ulici Timravy, zadná rampa, strecha, tvar dlažby, počet vozíkov.
//  Označenie: biedMark() po shopsMark(), stavba: biedBuild() v staticBuild() v main.js.
// ================================================================

const BIED_ID='lls3307';
// zvyšok toho istého komplexu má podľa fotky svetlosivé murivo
const BIED_REST=['lls3306','lls3308','lls3309','lls3310','lls3312','lls3314','lls3316'], BIED_WALL=0xdad8d1;
// rohy: A pri ulici Timravy, B pri zásobovacej uličke, C a D vzadu pri vyšších krídlach
const BIED_A={ x:488.4, z:352.4 }, BIED_B={ x:476.9, z:368.1 }, BIED_C={ x:471.5, z:364.15 }, BIED_D={ x:458.7, z:330.65 };
const BIED_H=6.6, BIED_GL=5.0;                                   // výška atiky a presklenia nad podlahou
const BIED_PLAZA=[[-4.8,-.5],[-4.8,4],[-3.4,6.6],[-.5,8.2],[7,8.9],[14.5,8.7],[18.6,7.4],[21,4.8],[21.8,1.5],[21.8,-1.5],[19.4,-1.5],[19.4,-.3],[0,-.3]];   // [u, z] v rámci priečelia
const BIED={ b:null, F:0 };

// sústava steny: u zľava doprava pri pohľade zvonka, z od steny von
function biedFrame(l,r){ const L=Math.hypot(r.x-l.x,r.z-l.z), ux=(r.x-l.x)/L, uz=(r.z-l.z)/L; return { l, r, L, ux, uz, nx:-uz, nz:ux }; }
function biedPt(f,u,z){ return { x:f.l.x+f.ux*u+f.nx*z, z:f.l.z+f.uz*u+f.nz*z }; }

// skupina v osiach steny (x vpravo, y od podlahy F, z von) s pomôckami na telesá; používa ju aj vinohrady.js
function biedKit(f,F){
  const G=new THREE.Group(); G.position.set(f.l.x,F,f.l.z); G.rotation.y=Math.atan2(f.nx,f.nz); scene.add(G);
  const add=(geo,m,x,y,z,P)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.castShadow=o.receiveShadow=true; (P||G).add(o); return o; };
  const box=(m,x0,x1,y0,y1,z0,z1)=>add(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),m,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
  return { G, add, box }; }
// zarovná výškové uzly terénu, pre ktoré h(x,z) vráti číslo (mesto 8 m, okolie 25 m); volať pred roadTerrainShape()
function biedLevelGrid(D,nx,x0,x1,z0,z1,h){
  for(let j=Math.ceil((z0-D.z0)/D.step);D.z0+j*D.step<=z1;j++) for(let i=Math.ceil((x0-D.x0)/D.step);D.x0+i*D.step<=x1;i++){ const v=h(D.x0+i*D.step,D.z0+j*D.step); if(v!==null) D.H[j*nx+i]=v; } }
// plocha pred predajňou je v skutočnosti rovná, DMR (pred prestavbou) tu klesá o 1,5 m
function biedLevel(){
  if(!DEM.ok) return; const f=biedFrame(BIED_B,BIED_A);
  biedLevelGrid(DEM,DEM.n,440,520,320,400,(x,z)=>{ const dx=x-f.l.x, dz=z-f.l.z, u=dx*f.ux+dz*f.uz, w=dx*f.nx+dz*f.nz; return u>-9 && u<22.5 && w>-16 && w<10? 3.6 : null; }); }

function biedMark(){
  const b=WORLD.buildings.find(q=>q.id===BIED_ID);
  if(!b || b.custom || Math.hypot(b.cx-474,b.cz-350)>15){ console.warn('Biedronka: chýba budova',BIED_ID); return; }   // poradie LLS sa mohlo zmeniť
  const pts=[BIED_A,BIED_B,BIED_C,{ x:457.8, z:354.1 },{ x:462, z:348.4 },{ x:456.9, z:344.7 },{ x:460.3, z:340.1 },{ x:455.3, z:336.4 },BIED_D];
  b.custom='biedronka'; b.namSigns=true; b.pts=namCcw(pts); b.shopPts=b.pts; b.obb=footprintOBB(b.pts,Math.abs(polyArea(b.pts)));
  const f=biedFrame(BIED_B,BIED_A); let g=-1e9; for(let u=0;u<=f.L;u+=1){ const p=biedPt(f,u,.4); g=Math.max(g,groundH(p.x,p.z)); }
  BIED.F=g+.08; b.yT=BIED.F+BIED_H; BIED.b=b;                    // podlaha nad najvyšším terénom pred vchodom, aby dlažba nezakryla dvere
  for(const q of WORLD.buildings) if(BIED_REST.includes(q.id) && !q.custom && Math.hypot(q.cx-450,q.cz-350)<60) q.wallHex=BIED_WALL;
}
function biedClear(){
  if(!BIED.b) return; const f=biedFrame(BIED_B,BIED_A);
  for(let u=-4;u<=22;u+=4) for(let z=0;z<=9;z+=4){ const p=biedPt(f,u,z); artClear(p.x,p.z,3.2); }
}

// ---------------- plátna ----------------
// svetlé murivo s jemnými škárami
function biedBrick(g,W,H,sx,sy){
  facPlaster(g,W,H,'#dedcd5'); const r=artRnd(3307), bh=.2*sy, bw=.5*sx;
  for(let j=0,y=0;y<H;j++,y+=bh){ g.fillStyle='rgba(120,116,106,.28)'; g.fillRect(0,y,W,1);
    for(let x=(j%2)*bw/2;x<W;x+=bw){ g.fillRect(x,y,1,bh); if(r()<.3){ g.fillStyle=r()<.5?'rgba(255,255,255,.22)':'rgba(110,105,95,.08)'; g.fillRect(x+1,y+1,bw-1,bh-1); g.fillStyle='rgba(120,116,106,.28)'; } } } }
// hnedý vlnitý plech, 1 m = celé plátno
function biedCladMat(){
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#80593f'; g.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){ const x=i*32; g.fillStyle='#5b3c29'; g.fillRect(x,0,5,h); g.fillStyle='#6d4a34'; g.fillRect(x+5,0,8,h); g.fillStyle='#967056'; g.fillRect(x+15,0,4,h); }
    g.fillStyle='rgba(50,30,20,.35)'; g.fillRect(0,0,w,2); }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return new THREE.MeshLambertMaterial({ map:t }); }
function biedPaveMat(){
  const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ const r=artRnd(51); g.fillStyle='#8b8a86'; g.fillRect(0,0,w,h);
    for(let j=0;j<8;j++) for(let i=-1;i<4;i++){ const v=158+Math.floor(r()*26); g.fillStyle='rgb('+v+','+v+','+(v-4)+')'; g.fillRect(i*64+(j%2)*32+1,j*32+1,62,30); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return new THREE.MeshLambertMaterial({ map:t, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); }
function biedText(g,s,x0,x1,y,size,col,weight){                   // text roztiahnutý presne na šírku x0..x1
  g.save(); g.font=(weight||'800')+' '+size+'px "Century Gothic", Futura, "Segoe UI", Arial, sans-serif'; g.textAlign='left'; g.textBaseline='alphabetic';
  g.translate(x0,y); g.scale((x1-x0)/g.measureText(s).width,1); g.fillStyle=col; g.fillText(s,0,0); g.restore(); }

// Logo sa kreslí v pixeloch prvej fotky (výrez x 700–1620, y 25–445), aby sedeli proporcie.
const BIED_LOGO={ x0:700, y0:25, w:920, h:420, k:5.7/895 };
function biedLogo(g,W,H){
  const E=(x,y,a,b,rot,c)=>{ g.fillStyle=c; g.beginPath(); g.ellipse(x,y,a,b,rot,0,Math.PI*2); g.fill(); };
  const pill=(x0,x1,y0,y1,c)=>{ const r=(y1-y0)/2; g.fillStyle=c; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1-r,y0); g.arc(x1-r,y0+r,r,-Math.PI/2,Math.PI/2); g.lineTo(x0,y1); g.closePath(); g.fill(); };
  const K='#23262d', R='#dc2b2f';
  g.clearRect(0,0,W,H); g.save(); g.scale(W/BIED_LOGO.w,H/BIED_LOGO.h); g.translate(-BIED_LOGO.x0,-BIED_LOGO.y0);
  pill(860,1606,202,436,K); pill(860,1601,207,431,'#ee6a1f'); pill(860,1588,222,416,'#fbd90f');
  biedText(g,'Biedronka',1004,1546,329,112,'#d9262c','900');
  biedText(g,'Nízke ceny každý deň',1003,1548,382,46,'#23262d','800');
  g.lineCap='round';                                             // tykadlá
  for(const [c,w] of [[K,24],['#c9ccd2',13]]){ g.strokeStyle=c; g.lineWidth=w; g.beginPath(); g.moveTo(873,108); g.quadraticCurveTo(862,72,833,70); g.stroke(); g.beginPath(); g.moveTo(912,84); g.quadraticCurveTo(912,56,938,50); g.stroke(); }
  E(843,292,134,127,-.25,K); E(843,292,123,116,-.25,R);          // telo s krovkami
  g.save(); g.beginPath(); g.ellipse(843,292,123,116,-.25,0,Math.PI*2); g.clip();
  g.fillStyle='rgba(120,10,20,.35)'; g.beginPath(); g.ellipse(843,292,123,116,-.25,0,Math.PI*2); g.ellipse(826,274,120,116,-.25,0,Math.PI*2,true); g.fill();
  g.strokeStyle=K; g.lineWidth=11; g.beginPath(); g.moveTo(868,190); g.quadraticCurveTo(790,262,768,372); g.stroke();
  g.fillStyle=K; g.beginPath(); g.moveTo(774,350); g.lineTo(748,420); g.lineTo(788,420); g.closePath(); g.fill();
  for(const [x,y,a,b] of [[773,236,25,24],[729,296,10,23],[852,288,28,28],[930,250,14,21],[943,330,18,24],[860,367,29,21],[806,188,20,10]]) E(x,y,a,b,.1,K);
  g.strokeStyle='rgba(255,255,255,.85)'; g.lineWidth=8; g.beginPath(); g.moveTo(737,258); g.quadraticCurveTo(752,214,800,198); g.stroke();
  g.restore();
  E(921,150,86,82,0,K); E(921,150,76,72,0,'#e8eaee');            // hlava
  E(912,141,10,20,-.1,K); E(964,127,9,17,-.1,K); E(914,133,3.5,6,0,'#fff'); E(966,120,3,5,0,'#fff');
  g.fillStyle='#8c1218'; g.strokeStyle=K; g.lineWidth=5; g.beginPath(); g.moveTo(880,176); g.quadraticCurveTo(925,196,975,181); g.quadraticCurveTo(950,216,918,209); g.quadraticCurveTo(892,202,880,176); g.fill(); g.stroke();
  E(928,202,18,6,.05,'#e2383c'); E(961,170,9,7,0,'#dc2b2f');
  g.restore(); }

// bilbord a svetelné plagáty – texty sú čitateľné na fotke, drobný text a ceny vynechané
function biedPoster(g,x,y,w,h,kind){
  g.save(); g.translate(x,y); g.fillStyle=kind==='week'?'#c9222b':'#17509e'; g.fillRect(0,0,w,h); g.textAlign='center'; g.textBaseline='middle';
  const T=(s,cx,cy,mw,sz,c)=>{ shFit(g,s,mw,sz,'900'); g.fillStyle=c; g.fillText(s,cx,cy); };
  const choc=(cx,cy,cw,ch)=>{ g.fillStyle='#7a5bb0'; g.fillRect(cx-cw/2,cy-ch/2,cw,ch); g.fillStyle='#fff'; g.font='italic 900 '+Math.round(ch*.6)+'px Georgia, serif'; g.fillText('Milka',cx,cy,cw*.9); };
  if(kind==='bill'){
    g.fillStyle='#f7d90f'; g.save(); g.translate(w*.25,h*.56); g.rotate(-.05); g.fillRect(-w*.22,-h*.24,w*.44,h*.5); T('ODÍĎTE',0,-h*.13,w*.4,h*.17,'#1b2330'); T('S NAŠIMI',0,h*.03,w*.4,h*.17,'#1b2330'); T('CENAMI!',0,h*.18,w*.4,h*.17,'#1b2330'); g.restore();
    g.fillStyle='#c9222b'; g.fillRect(w*.52,h*.06,w*.45,h*.88); T('PRODUKT TÝŽDŇA',w*.745,h*.18,w*.41,h*.12,'#fff'); choc(w*.745,h*.5,w*.36,h*.32); g.fillStyle='#f7d90f'; g.fillRect(w*.8,h*.72,w*.15,h*.17);
  } else { g.fillStyle='#f7d90f'; g.fillRect(0,0,w,h*.2); T(kind==='week'?'TENTO TÝŽDEŇ':'SUPER CENA!',w/2,h*.105,w*.9,h*.16,'#1b2330');
    if(kind==='week'){ g.fillStyle='#e9e3d6'; for(const [a,c] of [[.08,.3],[.54,.3],[.08,.65],[.54,.65]]) g.fillRect(w*a,h*c,w*.38,h*.27); }
    else { g.fillStyle='#f7d90f'; g.fillRect(w*.06,h*.36,w*.42,h*.42); T('ODÍĎTE',w*.27,h*.46,w*.38,h*.1,'#1b2330'); T('S NAŠIMI',w*.27,h*.57,w*.38,h*.1,'#1b2330'); T('CENAMI!',w*.27,h*.68,w*.38,h*.1,'#1b2330'); choc(w*.74,h*.5,w*.4,h*.24); } }
  g.restore(); }

// logo: tmavé teleso s hĺbkou a svietiace líce; x,y = ľavý dolný roh, w = šírka v metroch, back = otočené o 180° (druhá strana pylónu)
let BIED_SIGN_M=null;
function biedSign(K,x,y,z,w,back){
  if(!BIED_SIGN_M){ const t=new THREE.CanvasTexture(texCanvas(1380,630,biedLogo)); t.anisotropy=8;
    const m=new THREE.MeshBasicMaterial({ map:t, alphaTest:.5 }); m.userData.glow=true; BIED_SIGN_M={ m, dark:new THREE.MeshLambertMaterial({ color:0x2a2c31 }) }; }
  const P=BIED_LOGO, k=w/895, X=px=>(px-710)*k-w/2, Y=py=>(436-py)*k, G=new THREE.Group(), dark=BIED_SIGN_M.dark; K.G.add(G);
  G.position.set(x+w/2,y,z); if(back) G.rotation.y=Math.PI;
  const pill=new THREE.Shape(), r=117*k, x1=X(1606)-r; pill.moveTo(X(860),0); pill.lineTo(x1,0); pill.absarc(x1,r,r,-Math.PI/2,Math.PI/2,false); pill.lineTo(X(860),2*r);
  K.add(new THREE.ExtrudeGeometry(pill,{ depth:.2, bevelEnabled:false, curveSegments:14 }),dark,0,0,0,G);
  for(const [cx,cy,a,c] of [[843,292,129,123],[921,150,83,79]]){ const o=K.add(new THREE.CylinderGeometry(1,1,.24,30),dark,X(cx),Y(cy),.1,G); o.rotation.x=Math.PI/2; o.scale.set(a*k,1,c*k); }
  K.add(new THREE.PlaneGeometry(P.w*k,P.h*k),BIED_SIGN_M.m,X(P.x0+P.w/2),Y(P.y0+P.h/2),.24,G).castShadow=false; }
// doska s bilbordom alebo plagátom na stene
function biedBoard(K,dark,kind,x0,x1,y0,y1,z){
  K.box(dark,x0-.07,x1+.07,y0-.07,y1+.07,z-.1,z); const w=x1-x0, h=y1-y0, D=kind==='bill'?130:200;
  const t=new THREE.CanvasTexture(texCanvas(Math.round(w*D),Math.round(h*D),(g,W,H)=>biedPoster(g,0,0,W,H,kind))); t.anisotropy=8;
  K.add(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({ map:t }),(x0+x1)/2,(y0+y1)/2,z+.012).castShadow=false; }

// ---------------- stavba ----------------
function biedBuild(){
  const b=BIED.b; if(!b) return;
  const F=BIED.F, f=biedFrame(BIED_B,BIED_A), YB=Math.min(b.cx?groundH(b.cx,b.cz):F, ...b.pts.map(p=>groundH(p.x,p.z)))-.5, YE=F+BIED_H, M=shopMats();
  const mat=c=>new THREE.MeshLambertMaterial({ color:c }), brown=mat(0x6b4630), lime=mat(0xc6d92e), dark=mat(0x2a2c31), clad=biedCladMat(), { G, add, box }=biedKit(f,F);
  const cladBox=(x0,x1,y0,y1)=>{ const o=box(clad,x0,x1,y0,y1,-.05,.24), uv=o.geometry.attributes.uv, n=o.geometry.attributes.normal;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(Math.abs(n.getX(i))>.5? .29 : x1-x0),uv.getY(i)*(y1-y0)); };

  // priečelie: murivo vľavo, za hnedým plechom presklenie
  const GX=[7,8.6,10.1,12,13.3,14.7,16.9,18.2], TR=3.45;         // zvislé rámy presklenia a priečnik
  facadeWall(f.r,f.l,YB,YE,44,(g,W,H,sx,R,sy)=>{ biedBrick(g,W,H,sx,sy); const at=shMeter(g,R,sx,sy);
    at(0,YB,5.7,F-YB+.25,'#a6a39b'); at(5.6,YB,f.L-5.6,YE-YB,'#4c3222');
    for(let i=0;i<GX.length-1;i++) for(const [ya,yb] of [[.08,TR],[TR,BIED_GL]]){
      const x=GX[i]*sx, w=(GX[i+1]-GX[i])*sx, y=R(F+yb), h=(yb-ya)*sy, gr=g.createLinearGradient(x,y,x+w*.4,y+h);
      if(ya<1){ gr.addColorStop(0,'#5d6c77'); gr.addColorStop(1,'#343a3f'); } else { gr.addColorStop(0,'#8c9dad'); gr.addColorStop(1,'#66757f'); }
      g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h,true);
      if(ya<1){ g.fillStyle='rgba(255,246,214,.5)'; g.fillRect(x+w*.1,y+h*.16,w*.8,2); g.fillRect(x+w*.2,y+h*.24,w*.6,2);   // žiarivky a regály vnútri
        g.fillStyle='rgba(196,60,44,.35)'; g.fillRect(x,y+h*.42,w,h*.05); g.fillStyle='rgba(222,205,170,.22)'; for(let k=0;k<3;k++) g.fillRect(x,y+h*(.52+k*.14),w,h*.07); } }
  });
  cladBox(5.6,f.L+.06,BIED_GL,BIED_H); cladBox(5.6,GX[0],-.1,BIED_GL); cladBox(GX[7],f.L+.06,-.1,BIED_GL);
  for(let i=0;i<GX.length;i++) if(i!==5 && i!==6) box(brown,GX[i]-.05,GX[i]+.05,0,BIED_GL,0,.13); else box(brown,GX[i]-.05,GX[i]+.05,TR,BIED_GL,0,.13);
  for(const y of [.05,TR,BIED_GL-.05]) box(brown,GX[0],GX[7],y-.05,y+.05,0,.14);
  box(brown,8.6,8.72,.05,2.45,0,.16); box(brown,9.98,10.1,.05,2.45,0,.16); box(brown,8.6,10.1,2.35,2.45,0,.16); box(M.metal,9.8,9.84,.8,1.5,.16,.22);   // únikové dvere
  // vchod: limetkový portál, posuvné dvere
  box(lime,13.3,13.62,0,3.4,0,.62); box(lime,17.28,17.6,0,3.4,0,.62); box(lime,13.62,17.28,3.05,3.4,0,.62);
  for(const x of [14.4,15.42,16.45]) box(brown,x-.05,x+.05,0,2.55,0,.2);
  box(brown,13.62,17.28,2.5,2.68,0,.24); box(M.metalDark,15.2,15.7,2.7,2.8,.05,.3);
  biedSign({ G, add },13.1,5.15,.26,5.7);
  // bilbord na murive a dva plagáty vedľa vchodu
  const poster=(...a)=>biedBoard({ add, box },dark,...a);
  poster('bill',.4,5.2,1.7,4.7,.14); poster('price',10.2,11.48,1.4,2.6,.5); poster('week',11.62,12.9,1.4,2.6,.5);
  for(const x of [10.25,11.55,12.85]) box(dark,x-.04,x+.04,-.1,1.4,.4,.48);

  // bočné steny: k ulici Timravy a do zásobovacej uličky
  const sideWall=(l,r,door)=>{ const s=biedFrame(l,r); facadeWall(s.r,s.l,YB,YE,26,(g,W,H,sx,R,sy)=>{ biedBrick(g,W,H,sx,sy); const at=shMeter(g,R,sx,sy);
    at(0,YB,s.L,F-YB+.25,'#a6a39b');
    if(door){ at(2.6,F,2.3,2.7,'#4a4f54'); at(3.72,F,.06,2.7,'#2f3337'); at(22,F,1.1,2.1,'#6b7074'); } }); return s; };
  const sT=sideWall(BIED_A,BIED_D,true); sideWall(BIED_C,BIED_B,false);
  const S=new THREE.Group(); S.position.set(BIED_A.x,F,BIED_A.z); S.rotation.y=Math.atan2(sT.nx,sT.nz); scene.add(S);
  add(new THREE.BoxGeometry(2.9,.12,1.1),M.metalDark,3.75,2.95,.55,S);
  for(const x of [2.6,3.9]){ add(new THREE.BoxGeometry(1,1.1,.4),M.white,x,4.6,.3,S); const v=add(new THREE.CylinderGeometry(.36,.36,.03,16),M.metalDark,x,4.6,.515,S); v.rotation.x=Math.PI/2; }

  // strecha s plechovým lemom atiky
  flatRoof(b.pts,YE-.35,0x5a5d60); shRoofGear(b,YE-.35,5);
  for(const s of [f,sT,biedFrame(BIED_C,BIED_B)]){ const p=biedPt(s,s.L/2,0), o=add(new THREE.BoxGeometry(s.L+.1,.08,.36),M.metal,p.x,YE+.02,p.z,scene); o.rotation.y=Math.atan2(s.nx,s.nz); }

  biedPave(f,BIED_PLAZA,9); biedCarts(f,G,box,add);
  console.log('Biedronka: priečelie '+f.L.toFixed(1)+' m, podlaha '+F.toFixed(2)+' m');
}

// dlažba kopíruje terén (jemná mriežka trojuholníkov), okolo nízky obrubník: prvých nk hrán obrysu; V = [u, z] v rámci f
function biedPave(f,poly,nk,mat,dy,depth){
  const pos=[], uv=[], H=(u,z)=>{ const p=biedPt(f,u,z); return [p.x,groundH(p.x,p.z)+(dy||.07),p.z]; };
  const put=q=>{ pos.push(...H(q.x,q.y)); uv.push(q.x/2.4,q.y/2.4); }, mid=(a,c)=>({ x:(a.x+c.x)/2, y:(a.y+c.y)/2 });
  const sub=(a,p,c,d)=>{ if(!d){ put(a); put(p); put(c); return; } const ab=mid(a,p), bc=mid(p,c), ca=mid(c,a); sub(a,ab,ca,d-1); sub(ab,p,bc,d-1); sub(ca,bc,c,d-1); sub(ab,bc,ca,d-1); };
  const V=poly.map(q=>new THREE.Vector2(q[0],q[1]));
  for(const t of THREE.ShapeUtils.triangulateShape(V,[])){ let a=V[t[0]], p=V[t[1]], c=V[t[2]]; if((p.x-a.x)*(c.y-a.y)-(p.y-a.y)*(c.x-a.x)>0){ const q=p; p=c; c=q; } sub(a,p,c,depth||4); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat||biedPaveMat()); m.receiveShadow=true; scene.add(m);
  const kerb=shopMats().concrete;
  for(let i=0;i<nk;i++){ const [u0,z0]=poly[i], [u1,z1]=poly[(i+1)%poly.length], n=Math.ceil(Math.hypot(u1-u0,z1-z0)/2);
    for(let j=0;j<n;j++){ const A=H(u0+(u1-u0)*j/n,z0+(z1-z0)*j/n), B=H(u0+(u1-u0)*(j+1)/n,z0+(z1-z0)*(j+1)/n), L=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
      const o=new THREE.Mesh(new THREE.BoxGeometry(.14,.16,L+.04),kerb); o.position.set((A[0]+B[0])/2,(A[1]+B[1])/2-.04,(A[2]+B[2])/2); o.lookAt(B[0],B[1]-.04,B[2]); o.receiveShadow=true; scene.add(o); } }
}

// prístrešok na vozíky vľavo od bielej steny
function biedCarts(f,G,box,add){
  const c=biedPt(f,-2.2,2.6), dy=groundH(c.x,c.z)+.07-BIED.F, M=shopMats(), yel=new THREE.MeshLambertMaterial({ color:0xe0b21c }), red=new THREE.MeshLambertMaterial({ color:0xc9222b });
  const B=(m,x0,x1,y0,y1,z0,z1)=>box(m,x0,x1,y0+dy,y1+dy,z0,z1);
  for(const x of [-4.2,-2.2,-.2]) for(const z of [1.4,3.8]) B(M.metal,x-.04,x+.04,-.2,2.2,z-.04,z+.04);
  for(const z of [1.4,3.8]) B(M.metal,-4.3,-.1,2.16,2.24,z-.05,z+.05);
  B(M.glassLight,-4.4,0,2.24,2.29,1.2,4);
  for(const z of [1.45,2.6,3.75]) B(yel,-4.2,-.2,.45,.53,z-.03,z+.03);
  for(const z of [2.02,3.18]) for(let i=0;i<8;i++){ const x=-3.9+i*.4;   // zasunuté vozíky: kôš z drôtených hrán, rukoväť, podvozok
    for(const s of [-.25,.25]){ B(M.metal,x,x+.75,.94,.97,z+s-.012,z+s+.012); B(M.metal,x+.06,x+.75,.6,.62,z+s-.012,z+s+.012); B(M.metalDark,x+.1,x+.7,.16,.2,z+s-.012,z+s+.012); }
    B(M.metal,x+.73,x+.75,.6,.97,z-.25,z+.25); B(red,x-.04,x,1,1.04,z-.27,z+.27); B(M.metal,x,x+.02,.16,1,z-.25,z-.22); B(M.metal,x,x+.02,.16,1,z+.22,z+.25); }
  artBarrier(c.x,c.z,4.2,2.5,Math.atan2(f.uz,f.ux),'bied-carts',BIED.F+dy+2.3);
}
