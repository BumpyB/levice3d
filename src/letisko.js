'use strict';
// Levice 3D – letisko Tekovský Hrádok (LZTEKO): obrys letiska, dráha a rolovacie dráhy z OSM, betónové plochy, rozšírenie
// a značenie prahu na juhovýchodnom konci podľa ortofota (ZBGIS 2023), hangár podľa fotiek (4 sedlové polia, LITTEAM) na pôdoryse z OSM
// (way 32660015), dve zaparkované ľahké lietadlá, veterný rukáv. Plochy ležia na teréne ako cesty (scene.js: depthWrite false,
// polygonOffset, renderOrder) – tráva pod cestami, betón nad ňou, značenie navrchu.
const LZT={ built:false, planes:[] };
const LZT_HANGAR_ID=32660015;
// bod z ortofota hz (48.1690–48.1725 / 18.5420–18.5480, 1340 × 1170 px) → herné metre
function lztOrtho(px,py){ return { x:-4310.2+px*.33222, z:4878+py*.33301 }; }
function lztLL(a){ const o=[]; for(let i=0;i<a.length;i+=2) o.push(project(a[i],a[i+1])); return o; }
const LZT_AREA=[48.1720820,18.5430758,48.1709226,18.5451229,48.1708452,18.5452515,48.1707816,18.5453571,48.1706775,18.5453132,48.1703644,18.5455964,
  48.1699490,18.5458168,48.1692056,18.5446851,48.1728690,18.5384839,48.1732611,18.5389334,48.1713865,18.5422164];   // aeroway=aerodrome
const LZT_RWY=[48.1726189,18.5392996,48.1698484,18.5441229];                                        // aeroway=runway (SZ → JV)
const LZT_TWY=[[48.1707635,18.5435896,48.1701843,18.5445883],                                          // súbežná od plochy pred hangárom
  [48.1705581,18.5451220,48.1701843,18.5445883,48.1698484,18.5441229]];                                 // od plochy pri vjazde ku koncu dráhy

// plocha na teréne: triangulácia polygónu, každý trojuholník rozdelený na menšie (≤ step m), výška = terén + y; uv(x,z) → [u,v]
function lztDrape(B, poly, step, y, uv){
  if(polyArea(poly)<0) poly=poly.slice().reverse();
  const tris=THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p.x,p.z)),[]);
  for(const t of tris){ let a=poly[t[0]], b=poly[t[1]], c=poly[t[2]];
    if((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)>0){ const s=b; b=c; c=s; }      // hore = proti smeru hodín pri pohľade zhora (x východ, z juh)
    const n=Math.max(1,Math.ceil(Math.max(Math.hypot(b.x-a.x,b.z-a.z),Math.hypot(c.x-b.x,c.z-b.z),Math.hypot(a.x-c.x,a.z-c.z))/step));
    const P=(i,j)=>{ const x=a.x+(b.x-a.x)*i/n+(c.x-a.x)*j/n, z=a.z+(b.z-a.z)*i/n+(c.z-a.z)*j/n; return [x,groundH(x,z)+y,z]; };
    const push=(...V)=>{ for(const v of V){ B.pos.push(v[0],v[1],v[2]); B.nrm.push(0,1,0); const q=uv(v[0],v[2]); B.uv.push(q[0],q[1]); } };
    for(let i=0;i<n;i++) for(let j=0;j<n-i;j++){ push(P(i,j),P(i+1,j),P(i,j+1)); if(i+j<n-1) push(P(i+1,j),P(i+1,j+1),P(i,j+1)); }
  }
}
// pás okolo osi a→b (polovica šírky hw), predĺžený o ext na oboch koncoch
function lztStrip(a,b,hw,ext){ const L=Math.hypot(b.x-a.x,b.z-a.z)||1, ux=(b.x-a.x)/L, uz=(b.z-a.z)/L, nx=-uz, nz=ux, e=ext||0;
  return [{ x:a.x-ux*e+nx*hw, z:a.z-uz*e+nz*hw },{ x:b.x+ux*e+nx*hw, z:b.z+uz*e+nz*hw },{ x:b.x+ux*e-nx*hw, z:b.z+uz*e-nz*hw },{ x:a.x-ux*e-nx*hw, z:a.z-uz*e-nz*hw }]; }
function lztMesh(B, mat, order){
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(B.nrm,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2));
  const m=new THREE.Mesh(g,mat); m.renderOrder=order||0; m.receiveShadow=true; scene.add(m); return m;   // undefined by pokazilo poradie kreslenia celej scény (NaN v triedení)
}
function lztFlatMat(map, color, factor){
  return new THREE.MeshPhongMaterial({ map, color, specular:0x000000, shininess:1, depthWrite:false, polygonOffset:true, polygonOffsetFactor:factor, polygonOffsetUnits:factor*3 });
}

function buildLetisko(){
  const R=lztLL(LZT_RWY), A=R[0], E=R[1], L=Math.hypot(E.x-A.x,E.z-A.z), ux=(E.x-A.x)/L, uz=(E.z-A.z)/L, nx=-uz, nz=ux;
  LZT.rdir={ x:ux, z:uz };   // smer dráhy SZ → JV (poradie polí hangára)
  if(!WORLD || (WORLD.bounds && !pointInPoly(E.x,E.z,WORLD.bounds))) return;
  const along=(s,t)=>({ x:A.x+ux*s+nx*t, z:A.z+uz*s+nz*t });
  const ruv=(x,z,k)=>[((x-A.x)*ux+(z-A.z)*uz)/k, ((x-A.x)*nx+(z-A.z)*nz)/k];   // súradnice pozdĺž/naprieč dráhy
  // textúry: pokosená tráva (pásy pozdĺž dráhy), betónové platne 5 × 5 m
  const grassT=new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ g.fillStyle='#6f9a4a'; g.fillRect(0,0,w,h); g.fillStyle='#7ea956'; g.fillRect(0,0,w,h/2);
    for(let i=0;i<700;i++){ g.fillStyle='rgba('+(40+Math.random()*60|0)+','+(80+Math.random()*60|0)+',30,.25)'; g.fillRect(Math.random()*w,Math.random()*h,1,2); } }));
  const concT=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#bdbbb4'; g.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){ const v=150+Math.random()*70|0; g.fillStyle='rgba('+v+','+v+','+(v-6)+',.35)'; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    for(let i=0;i<5;i++){ g.fillStyle='rgba(60,55,50,.08)'; g.beginPath(); g.arc(Math.random()*w,Math.random()*h,6+Math.random()*16,0,7); g.fill(); }
    g.fillStyle='rgba(70,70,70,.45)'; g.fillRect(0,0,w,1.5); g.fillRect(0,0,1.5,h); }));
  for(const t of [grassT,concT]){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); }
  const buf=()=>({ pos:[], nrm:[], uv:[] });
  // tráva letiska (pod cestami: renderOrder 1 ako obrubníky)
  const G=buf(); lztDrape(G, lztLL(LZT_AREA), 8, .04, (x,z)=>{ const q=ruv(x,z,1); return [q[0]/40, q[1]/12]; });
  lztMesh(G, lztFlatMat(grassT,0xffffff,-1), 1);
  // spevnené plochy: dráha 12 m, rozšírenie 28 × 28 m na JV konci, rolovacie dráhy 7 m, plocha pred hangárom, plocha pri vjazde
  const C=buf(), cuv=(x,z)=>ruv(x,z,5), RW=buf();
  // spevnené plochy pre stíhačku (o kúsok širšie – kolesá smú prejsť cez okraj); mimo nich na zemi = havária (jet.js)
  LZT.paved=[lztStrip(A,E,7.5,6), [along(L-30,-15.5),along(L+3,-15.5),along(L+3,15.5),along(L-30,15.5)]];
  lztDrape(RW, lztStrip(A,E,6,0), 6, .07, cuv);
  lztDrape(RW, [along(L-28,-14),along(L+1,-14),along(L+1,14),along(L-28,14)], 6, .07, cuv);
  for(const tw of LZT_TWY){ const P=lztLL(tw); for(let i=0;i+1<P.length;i++){ lztDrape(C, lztStrip(P[i],P[i+1],3.5,3.5), 6, .07, cuv); LZT.paved.push(lztStrip(P[i],P[i+1],5,5)); } }
  const hb=WORLD.buildings.find(b=>b.id===LZT_HANGAR_ID);
  if(hb){ // plocha pred hangárom: od prednej steny 50 m k dráhe (ortofoto)
    const H=lztHangarFrame(hb, A, nx, nz); LZT.hangar=H;
    lztDrape(C, [H.p(-H.L/2-2,0),H.p(H.L/2+2,0),H.p(H.L/2+2,50),H.p(-H.L/2-2,50)], 6, .07, cuv); LZT.paved.push([H.p(-H.L/2-3,0),H.p(H.L/2+3,0),H.p(H.L/2+3,51),H.p(-H.L/2-3,51)]); }
  lztDrape(C, [lztOrtho(650,600),lztOrtho(728,548),lztOrtho(768,700),lztOrtho(705,725)], 6, .07, cuv); LZT.paved.push([lztOrtho(650,600),lztOrtho(728,548),lztOrtho(768,700),lztOrtho(705,725)]);
  // budova z OSM (way 73712358) už nestojí – na ortofote je na jej mieste len betónová plocha
  const gone=WORLD.buildings.find(b=>b.id===73712358); if(gone){ gone.ghost=true; lztDrape(C, gone.pts, 6, .07, cuv); }
  lztMesh(RW, lztFlatMat(concT,0xa9a8a3,-2), 2); lztMesh(C, lztFlatMat(concT,0xffffff,-2), 2);
  // značenie: pruhy prahu na JV konci, prerušovaná stredová čiara
  const M=buf(), wuv=()=>[0,0];
  for(let k=0;k<6;k++){ const t=-5+k*2; lztDrape(M, [along(L-27,t-.6),along(L-12,t-.6),along(L-12,t+.6),along(L-27,t+.6)], 20, .09, wuv); }
  for(let s=30; s+10<L-35; s+=22) lztDrape(M, [along(s,-.3),along(s+10,-.3),along(s+10,.3),along(s,.3)], 20, .09, wuv);
  lztMesh(M, lztFlatMat(null,0xeeeeea,-3), 3);
  // hangár, lietadlá, rukáv
  if(hb){ hb.custom='lzt-hangar'; buildLztHangar(LZT.hangar); }
  if(LZT.hangar){ const H=LZT.hangar, hh=Math.atan2(H.fz,H.fx);   // hra: dopredu = (cos h, sin h)
    // ľahké lietadlá presunuté na trávu vedľa hangára – betónovú plochu pred ním obsadili stíhačky.
    // lztPlane() berie rotáciu modelu (nos je +z), teda inú konvenciu ako hra: preto atan2(fx,fz)
    lztPlane(H.p(-(H.L/2+11),9), Math.atan2(H.fx,H.fz)+.45, 0xc8202a, 'OM-M999');
    lztPlane(H.p(H.L/2+11,6), Math.atan2(H.fx,H.fz)-.4, 0x1f4f9c);
    // stojany na ploche pred hangárom (tam, kde stáli ľahké lietadlá): v smere zápornej osi
    // hangára MiG-29, v smere kladnej L-39. Odstup podľa dĺžky hangára (75 m), aby krídla
    // (13,5 m) zostali na betóne a stroje stáli pred prostrednými poľami, nie nad sebou.
    const sg=Math.max(8, Math.min(22, H.L*.27));
    LZT.standMig=Object.assign(H.p(-sg,30), { h:hh });
    LZT.standL39=Object.assign(H.p(sg,30), { h:hh }); }
  lztWindsock(along(L*.42,-24));
  buildLztApproach(A, -ux, -uz, nx, nz, E);
  LZT.built=true;
  console.log('Letisko Tekovský Hrádok: dráha '+Math.round(L)+' m'+(hb? ', hangár':''));
}
// rámec hangára: os pozdĺž (u), smer dopredu (f) = k dráhe – plocha pred hangárom je medzi ním a dráhou
function lztHangarFrame(b, A, nx, nz){
  const o=footprintOBB(b.pts,b.area); let fx=-o.uz, fz=o.ux;
  const side=(o.cx-A.x)*nx+(o.cz-A.z)*nz; if((fx*nx+fz*nz)*side>0){ fx=-fx; fz=-fz; }
  const cx=o.cx+fx*o.b, cz=o.cz+fz*o.b;                                   // stred prednej steny
  return { cx:o.cx, cz:o.cz, ux:o.ux, uz:o.uz, fx, fz, L:2*o.a, W:2*o.b,
    p:(s,t)=>({ x:cx+o.ux*s+fx*t, z:cz+o.uz*s+fz*t }) };                  // s pozdĺž od stredu, t od prednej steny dopredu
}
// hangár podľa fotiek (Google Street View 2023): 4 polia so sedlovou strechou (hrebeň spredu dozadu), odkvap 5,9 m, hrebeň 8,9 m;
// spredu zľava (SZ koniec): biele pole s radom okienok, modré vráta, biele vráta, modré vráta; krajné štíty biele so siluetou
// lietadla, stredné modré; pás pod štítmi modrý / biely s nápisom LITTEAM cez dve stredné polia; boky biele s modrým pásom dole
const LZT_BLUE='#3557a8', LZT_NAVY='#1b2a63', LZT_WHITE='#f1f2f3';
function lztJetLogo(g, cx, cy, w){   // silueta stíhačky (spredu): krídla, trup, dva kýly
  const s=w/200; g.fillStyle=LZT_NAVY; g.beginPath();
  g.moveTo(cx-100*s,cy+6*s); g.lineTo(cx-30*s,cy-4*s); g.lineTo(cx-14*s,cy-22*s); g.lineTo(cx-8*s,cy-34*s); g.lineTo(cx,cy-38*s); g.lineTo(cx+8*s,cy-34*s);
  g.lineTo(cx+14*s,cy-22*s); g.lineTo(cx+30*s,cy-4*s); g.lineTo(cx+100*s,cy+6*s); g.lineTo(cx+28*s,cy+12*s); g.lineTo(cx+16*s,cy+24*s); g.lineTo(cx-16*s,cy+24*s); g.lineTo(cx-28*s,cy+12*s); g.closePath(); g.fill();
  for(const sx of [-1,1]){ g.beginPath(); g.moveTo(cx+sx*18*s,cy-8*s); g.lineTo(cx+sx*30*s,cy-40*s); g.lineTo(cx+sx*36*s,cy-40*s); g.lineTo(cx+sx*30*s,cy-6*s); g.closePath(); g.fill(); }
}
function buildLztHangar(H){
  let g0=1e9; for(const sg of [-1,1]) for(const t of [0,-H.W]){ const p=H.p(sg*H.L/2,t); g0=Math.min(g0,groundH(p.x,p.z)); }
  const grp=new THREE.Group(); grp.position.set(H.cx,g0,H.cz);
  // lokálne x = pozdĺž, lokálne z = dopredu (k dráhe)
  let th=Math.atan2(-H.uz,H.ux); if(Math.sin(th)*H.fx+Math.cos(th)*H.fz<0) th+=Math.PI;
  grp.rotation.y=th; scene.add(grp);
  const L=H.L, W=H.W, n=4, bw=L/n, hE=5.9, hR=8.9, hB=4.0;
  // poradie polí zľava (pri pohľade spredu je vľavo lokálne −x); vľavo musí byť SZ koniec (proti smeru dráhy SZ → JV)
  let bays=[{ low:'win', band:LZT_BLUE, gable:'logo' },{ low:'blue', band:LZT_WHITE, gable:'blue' },{ low:'white', band:LZT_WHITE, gable:'blue' },{ low:'blue', band:LZT_BLUE, gable:'logo' }];
  if(LZT.rdir && Math.cos(th)*LZT.rdir.x-Math.sin(th)*LZT.rdir.z<0) bays=bays.slice().reverse();
  // priečelie (0 … 5,9 m) na jednom plátne
  const PX=2048, PY=Math.round(PX*hE/L), mpx=PX/L;
  const front=new THREE.CanvasTexture(texCanvas(PX,PY,(g,w,h)=>{
    bays.forEach((B,i)=>{ const x0=i*PX/n, x1=(i+1)*PX/n, yB=h-hB*mpx;
      g.fillStyle=B.band; g.fillRect(x0,0,x1-x0,yB);
      g.fillStyle=B.low==='blue'? LZT_BLUE : LZT_WHITE; g.fillRect(x0,yB,x1-x0,h-yB);
      if(B.low==='win'){ g.fillStyle='#2a2f36'; for(let k=0;k<12;k++){ const wx=x0+(k+1)*(x1-x0)/13-.3*mpx; g.fillRect(wx,h-2.6*mpx,.6*mpx,.6*mpx); } }
      else { g.fillStyle='rgba(0,0,0,.18)'; const panels=B.low==='white'? 4 : 5; for(let k=1;k<panels;k++) g.fillRect(x0+k*(x1-x0)/panels-1,yB+4,2,h-yB-4); }
      g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x1-2,0,4,h); g.fillRect(x0,yB-1,x1-x0,2); });
    g.fillStyle=LZT_NAVY; g.font='bold '+Math.round(1.25*mpx)+'px sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('LITTEAM', PX/2, (h-hB*mpx)/2+2); }));
  const gableTex=kind=>new THREE.CanvasTexture(texCanvas(512,96,(g,w,h)=>{ g.fillStyle=kind==='blue'? LZT_BLUE : LZT_WHITE; g.fillRect(0,0,w,h);
    if(kind==='logo') lztJetLogo(g,w/2,h*.62,w*.52); }));
  const plate=mochPlateTex(); plate.repeat.set(1,1);
  const mFront=new THREE.MeshLambertMaterial({ map:front }), mWhite=new THREE.MeshLambertMaterial({ map:plate, color:0xf3f4f5 }),
    mRoof=new THREE.MeshLambertMaterial({ map:plate, color:0xdde2e6, side:THREE.DoubleSide }), mBlueBand=new THREE.MeshLambertMaterial({ color:0x3557a8 });
  const mGable={ logo:new THREE.MeshLambertMaterial({ map:gableTex('logo') }), blue:new THREE.MeshLambertMaterial({ map:gableTex('blue') }) };
  const add=(geo,m,o)=>{ const me=new THREE.Mesh(geo,m); if(o) o(me); me.castShadow=true; me.receiveShadow=true; grp.add(me); return me; };
  // priečelie, zadná stena, boky (biele, modrý pás dole)
  add(new THREE.PlaneGeometry(L,hE),mFront,m=>m.position.set(0,hE/2,0));
  add(new THREE.PlaneGeometry(L,hE),mWhite,m=>{ m.position.set(0,hE/2,-W); m.rotation.y=Math.PI; });
  for(const sx of [-1,1]){ add(new THREE.PlaneGeometry(W,hE-.9),mWhite,m=>{ m.position.set(sx*L/2,.9+(hE-.9)/2,-W/2); m.rotation.y=sx*Math.PI/2; });
    add(new THREE.PlaneGeometry(W,.9),mBlueBand,m=>{ m.position.set(sx*L/2,.45,-W/2); m.rotation.y=sx*Math.PI/2; }); }
  // štíty a sedlové strechy polí
  bays.forEach((B,i)=>{ const x0=-L/2+i*bw, xm=x0+bw/2, x1=x0+bw;
    for(const [z,back] of [[0,false],[-W,true]]){ const gg=new THREE.BufferGeometry(), P=back? [x1,hE,z, x0,hE,z, xm,hR,z] : [x0,hE,z, x1,hE,z, xm,hR,z];
      gg.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); gg.setAttribute('uv',new THREE.Float32BufferAttribute(back? [1,0,0,0,.5,1] : [0,0,1,0,.5,1],2)); gg.computeVertexNormals();
      add(gg, back? mWhite : mGable[B.gable]); }
    for(const [xa,xb] of [[x0-.3,xm],[x1+.3,xm]]){ const ya=hE-.2, gg=new THREE.BufferGeometry();
      gg.setAttribute('position',new THREE.Float32BufferAttribute([xa,ya,.4, xb,hR+.05,.4, xb,hR+.05,-W-.4, xa,ya,.4, xb,hR+.05,-W-.4, xa,ya,-W-.4],3));
      gg.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,W/4, 0,0, 1,W/4, 0,W/4],2)); gg.computeVertexNormals(); add(gg,mRoof); }
  });
  LZT.hangarGrp=grp;
}
// ľahké hornoplošné lietadlo (všeobecný 4-miestny typ): trup, kabína, krídlo so vzperami, chvost, vrtuľa, podvozok; predok = +z
// imatrikulácia: tmavý text na priehľadnom plátne (boky zadnej časti trupu, spodok ľavého krídla)
function lztRegMat(reg){
  const cv=document.createElement('canvas'); cv.width=512; cv.height=96; const c=cv.getContext('2d');
  c.fillStyle='#15181c'; c.font='700 82px Arial, Helvetica, sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(reg,256,52);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4;
  return new THREE.MeshLambertMaterial({ map:t, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
}
function lztPlaneModel(trim, reg){
  const g=new THREE.Group(), white=new THREE.MeshLambertMaterial({ color:0xf4f4f1 }), tr=new THREE.MeshLambertMaterial({ color:trim }),
    glass=new THREE.MeshLambertMaterial({ color:0x2b3a46 }), dark=new THREE.MeshLambertMaterial({ color:0x222324 }), grey=new THREE.MeshLambertMaterial({ color:0x9aa0a4 });
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); o.castShadow=true; g.add(o); return o; };
  // trup: zúžený valec (os z), kabína
  const fus=new THREE.CylinderGeometry(.55,.22,5.6,10); fus.rotateX(Math.PI/2); add(fus,white,0,1.25,-.6);
  const nose=new THREE.CylinderGeometry(.5,.62,1.6,10); nose.rotateX(Math.PI/2); add(nose,white,0,1.25,2.8);
  add(new THREE.BoxGeometry(1.15,.85,2.2),white,0,1.75,1.2);
  add(new THREE.BoxGeometry(1.17,.5,1.9),glass,0,1.92,1.25);
  add(new THREE.BoxGeometry(1.12,.12,5.2),tr,0,1.15,-.2);                     // pruh po boku
  // krídlo na kabíne, vzpery
  add(new THREE.BoxGeometry(10.9,.14,1.5),white,0,2.28,1.15);
  for(const sx of [-1,1]){ add(new THREE.BoxGeometry(.6,.15,1.52),tr,sx*5.1,2.29,1.15); add(new THREE.BoxGeometry(.06,1.5,.08),grey,sx*1.6,1.6,1.2,0,0,sx*.75); }
  // chvost
  add(new THREE.BoxGeometry(3.3,.1,.95),white,0,1.4,-3.15); add(new THREE.BoxGeometry(.1,1.4,1.1),white,0,2.0,-3.2,-.25,0,0);
  add(new THREE.BoxGeometry(.12,.45,.9),tr,0,2.55,-3.35,-.25,0,0);
  // vrtuľa, podvozok
  add(new THREE.ConeGeometry(.2,.4,8).rotateX(Math.PI/2),grey,0,1.25,3.75);
  add(new THREE.BoxGeometry(1.8,.16,.05),dark,0,1.25,3.62,0,0,.4);
  for(const [x,z,r] of [[-1.2,.9,.3],[1.2,.9,.3],[0,3.0,.25]]){ const w=new THREE.CylinderGeometry(r,r,.16,10); w.rotateZ(Math.PI/2); add(w,dark,x,r,z);
    add(new THREE.BoxGeometry(.06,1.0-r,.06),grey,x*.75,.5+r/2,z); }
  if(reg){ const rm=lztRegMat(reg), tilt=Math.atan(.33/5.6);   // trup sa dozadu zužuje (polomer .55 → .22 na 5,6 m)
    for(const sx of [-1,1]){ const m=add(new THREE.PlaneGeometry(1.2,.225),rm,sx*.345,1.33,-1.7,0,sx*(Math.PI/2+tilt),0); m.castShadow=false; }
    const u=add(new THREE.PlaneGeometry(3.6,.675),rm,3.0,2.2,1.15,Math.PI/2,0,Math.PI); u.castShadow=false; }   // pod ľavým krídlom, vrch písmen k nábežnej hrane
  return g;
}
function lztPlane(p, h, trim, reg){
  const m=lztPlaneModel(trim, reg); m.position.set(p.x,groundH(p.x,p.z)+.05,p.z); m.rotation.y=h; scene.add(m);
  // kolízia: trup (krídlo je nad autom)
  const fx=Math.sin(h), fz=Math.cos(h), sx=fz, sz=-fx, pts=[[-.6,-3.6],[.6,-3.6],[.6,3.8],[-.6,3.8]].map(([a,b])=>({ x:p.x+sx*a+fx*b, z:p.z+sz*a+fz*b }));
  if(polyArea(pts)<0) pts.reverse();
  const pb={ pts, cx:p.x, cz:p.z, area:9, levels:0, type:'barrier', noRender:true, id:'lztpl'+LZT.planes.length, rad:5 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(p.x,p.z,pb); LZT.planes.push(m);
}
// veterný rukáv: stĺp 6 m, oranžovo-biely kužeľ, ovisnutý po vetre (na východ ako para z Mochoviec)
function lztWindsock(p){
  const gy=groundH(p.x,p.z), g=new THREE.Group(); g.position.set(p.x,gy,p.z); scene.add(g);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,6.2,6),new THREE.MeshLambertMaterial({ color:0xd8d8d4 })); pole.position.y=3.1; g.add(pole);
  const tex=new THREE.CanvasTexture(texCanvas(16,64,(c,w,h)=>{ for(let i=0;i<5;i++){ c.fillStyle=i%2?'#f4f4f0':'#ff6a13'; c.fillRect(0,i*h/5,w,h/5); } }));   // pásy pozdĺž rukáva (v valca = dĺžka)
  const cone=new THREE.CylinderGeometry(.18,.42,3.2,12,1,true); cone.rotateZ(Math.PI/2); cone.translate(-1.6,0,0);   // širší koniec pri stĺpe
  const sock=new THREE.Mesh(cone,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide })); sock.position.y=6.0; sock.rotation.set(0,Math.PI,.3); g.add(sock);   // mierne ovisnutý
  const pb={ pts:[0,1,2,3].map(k=>({ x:p.x+Math.cos(k*Math.PI/2)*.2, z:p.z+Math.sin(k*Math.PI/2)*.2 })), cx:p.x, cz:p.z, area:.1, levels:0, type:'barrier', noRender:true, id:'lztsock', rad:1.5 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(p.x,p.z,pb);
}
// štart na prahu dráhy (JV koniec), auto smeruje po dráhe na severozápad
/* ---------- približovacie svetlá na severozápad od dráhy (smer príletu na dráhu SZ → JV): 570 m rad svetiel na stĺpoch
   v predĺženej osi dráhy každých 30 m od okraja letiska (LZT_AREA) von, priečky 120 a 270 m za okrajom, bežiace záblesky („zajačik“) k prahu, zelené svetlá prahu, biele
   okrajové svetlá dráhy. Sprity bez útlmu veľkosťou (stále rovnaká veľkosť na obrazovke) a mimo hmly – vidno ich zo 4 km.
   Svietia len pri stíhačke. ---------- */
function buildLztApproach(A, dx, dz, nx, nz, E){
  const pts=[], strobes=[], green=[], edge=[], poles=[];
  const P=(s,t)=>({ x:A.x+dx*s+nx*t, z:A.z+dz*s+nz*t });
  // rad začína až na okraji letiska (obrys LZT_AREA v predĺženej osi dráhy) – nie na tráve letiska pred prahom
  const area=lztLL(LZT_AREA); let s0=0; while(s0<1500 && pointInPoly(P(s0,0).x,P(s0,0).z,area)) s0+=1;
  LZT.apprStart=s0;
  for(let s=s0;s<=s0+570;s+=30){ for(const t of [-1.5,0,1.5]) pts.push(P(s,t)); strobes.push(P(s,0)); poles.push(P(s,0)); }
  for(const s of [s0+120,s0+270]) for(let t=-15;t<=15;t+=3) if(Math.abs(t)>2){ pts.push(P(s,t)); poles.push(P(s,t)); }
  for(let t=-7.5;t<=7.5;t+=2.5) green.push(P(3,t));
  const L=Math.hypot(E.x-A.x,E.z-A.z); for(let s=0;s<=L;s+=40) for(const t of [-7,7]) edge.push(P(-s,t));
  const tex=new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.4,'rgba(255,255,255,.7)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); }));
  const grp=new THREE.Group(); grp.visible=false; grp.userData.sat=true; scene.add(grp); LZT.lights={ grp, strobes:[], t:0 };
  const spr=(p,h,color,size)=>{ const m=new THREE.SpriteMaterial({ map:tex, color, transparent:true, depthWrite:false, fog:false, sizeAttenuation:false, blending:THREE.AdditiveBlending });
    m.userData.glow=true; const s=new THREE.Sprite(m); s.position.set(p.x,groundH(p.x,p.z)+h,p.z); s.scale.set(size,size,1); s.renderOrder=5; grp.add(s); return s; };
  for(const p of pts) spr(p,3.2,0xfff1c8,.016);
  for(const p of green) spr(p,.4,0x40ff70,.014);
  for(const p of edge) spr(p,.4,0xffffff,.01);
  for(const p of strobes.reverse()) LZT.lights.strobes.push(spr(p,3.6,0xffffff,.05));   // od najvzdialenejšieho k prahu
  // stĺpy svetiel (svetlo je 3,2 m nad terénom)
  const pg=new THREE.CylinderGeometry(.06,.08,3.2,6); pg.translate(0,1.6,0);
  const IM=new THREE.InstancedMesh(pg,new THREE.MeshLambertMaterial({ color:0xd8d8d0 }),poles.length), m4=new THREE.Matrix4();
  poles.forEach((p,i)=>{ m4.makeTranslation(p.x,groundH(p.x,p.z),p.z); IM.setMatrixAt(i,m4); }); grp.add(IM);
}
function letiskoLightsUpdate(dt){
  const Lg=LZT.lights; if(!Lg) return;
  Lg.grp.visible=typeof JET!=='undefined' && JET.on;
  if(!Lg.grp.visible) return;
  Lg.t=(Lg.t+dt)%1;                                   // zajačik: 2 záblesky za sekundu od konca radu k prahu
  const n=Lg.strobes.length, k=Math.floor(Lg.t*2*n)%n;
  Lg.strobes.forEach((s,i)=>s.visible= i===k);
}
// tráva letiska (obrys aeroway=aerodrome z OSM): tu stíhačka smie rolovať aj mimo betónu bez havárie
function letiskoOnGrass(x,z){ if(!LZT.areaPoly) LZT.areaPoly=lztLL(LZT_AREA); return pointInPoly(x,z,LZT.areaPoly); }
function letiskoOnPaved(x,z){ return (LZT.paved||[]).some(P=>pointInPoly(x,z,P)); }
function letiskoSpawn(){
  if(!LZT.built) return null;
  const R=lztLL(LZT_RWY), A=R[0], E=R[1], L=Math.hypot(E.x-A.x,E.z-A.z), ux=(A.x-E.x)/L, uz=(A.z-E.z)/L;
  return { x:E.x+ux*20, z:E.z+uz*20, h:Math.atan2(uz,ux) };
}
