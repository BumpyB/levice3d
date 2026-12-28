'use strict';
// Levice 3D – poľnohospodárske stroje: kombajn CLAAS Medion 310 (žne len na poliach z OSM a len v lete, v noci so svetlami na streche kabíny)
// a traktor Zetor 7245 4×4 s vlečkou alebo bez – niekedy ide vedľa kombajnu a preberá zrno, inak jazdí po cestách mimo Levíc.
// Modely sú procedurálne podľa fotiek (predok +z, ľavý bok +x, zem y = 0); časti s rovnakým materiálom sa zlučujú (menej volaní kreslenia).
const FARM={ ok:false, fields:[], combine:null, combines:[], tractors:[], jetMode:false, initial:false, spot:null, spawnT:0, roadT:4, glowTex:null, dustTex:null, t:0 };
const FARM_W=3.8;              // šírka žatvy (lišta C 390 = 3,9 m, malé prekrytie)
const FARM_V_CUT=1.75, FARM_V_TURN=1.15;   // rýchlosť kombajnu pri žatve a na úvrati (m/s)
const FARM_AUGER_L=6.0, FARM_AUGER_P={ x:1.3, y:3.2, z:.2 };   // vyprázdňovací šnek: dĺžka a čap (vľavo za kabínou)

/* ---------- pomocné: zlučovanie dielov podľa materiálu ---------- */
function farmParts(){
  const L=[], m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), one=new THREE.Vector3(1,1,1), p=new THREE.Vector3();
  const add=(geo,mat,x,y,z,rx,ry,rz)=>{ e.set(rx||0,ry||0,rz||0); q.setFromEuler(e); p.set(x||0,y||0,z||0); m4.compose(p,q,one);
    const g=geo.index? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m4); L.push([g,mat]); geo.dispose(); };
  return {
    box(mat,w,h,d,x,y,z,rx,ry,rz){ add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,rx,ry,rz); },
    cyl(mat,r0,r1,len,seg,x,y,z,rx,ry,rz){ add(new THREE.CylinderGeometry(r0,r1,len,seg),mat,x,y,z,rx,ry,rz); },
    geo(g,mat,x,y,z,rx,ry,rz){ add(g,mat,x,y,z,rx,ry,rz); },
    // tyč medzi dvoma bodmi (valec)
    rod(mat,r,a,b,seg){ const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], l=Math.hypot(dx,dy,dz)||1, g=new THREE.CylinderGeometry(r,r,l,seg||6);
      const qq=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dx/l,dy/l,dz/l));
      m4.compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2), qq, one); const G=g.toNonIndexed(); G.applyMatrix4(m4); g.dispose(); L.push([G,mat]); },
    build(){
      const by=new Map(); for(const [g,m] of L){ if(!by.has(m)) by.set(m,[]); by.get(m).push(g); }
      const grp=new THREE.Group();
      for(const [m,gs] of by){ let n=0; for(const g of gs) n+=g.attributes.position.count;
        const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2); let o=0;
        for(const g of gs){ const c=g.attributes.position.count; P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3);
          if(g.attributes.uv) U.set(g.attributes.uv.array,o*2); o+=c; g.dispose(); }
        const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.BufferAttribute(P,3)); G.setAttribute('normal',new THREE.BufferAttribute(N,3)); G.setAttribute('uv',new THREE.BufferAttribute(U,2));
        G.computeBoundingSphere(); const M=new THREE.Mesh(G,m); if(m.transparent) M.renderOrder=2; grp.add(M); }
      L.length=0; return grp; } };
}
function farmMat(hex, o){ return new THREE.MeshLambertMaterial(Object.assign({ color:hex }, o||{})); }
// nápis na priehľadnom plátne (na bok stroja)
function farmTextTex(w,h,draw){ const t=new THREE.CanvasTexture(texCanvas(w,h,draw)); t.anisotropy=4; return t; }
function farmDecal(tex,w,h,x,y,z,side){
  const m=new THREE.MeshLambertMaterial({ map:tex, transparent:true, polygonOffset:true, polygonOffsetFactor:-2, depthWrite:false });
  const d=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m); d.position.set(x,y,z); d.rotation.y=side>0? Math.PI/2 : side<0? -Math.PI/2 : 0; d.renderOrder=3; return d;
}
function farmGlowSprite(col,sz){
  const m=new THREE.SpriteMaterial({ map:FARM.glowTex, color:col, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, opacity:0 });
  m.userData.glow=true; const s=new THREE.Sprite(m); s.scale.set(sz,sz,1); return s;
}
// koleso s dezénom (šípový vzor ako na poľnohospodárskych pneumatikách), os x; vráti skupinu (točí sa okolo x)
function farmWheel(r, w, rimHex, rimK, lugs, tireM){
  const P=farmParts(), rimM=farmMat(rimHex), hubM=farmMat(0x1d1d1d);
  P.cyl(tireM, r-.05, r-.05, w, 26, 0,0,0, 0,0,Math.PI/2);
  const n=lugs||20;
  for(let k=0;k<n;k++){ const a=k/n*Math.PI*2, a2=a+Math.PI/n;
    for(const sd of [-1,1]){ const aa=sd<0? a : a2;
      P.box(tireM, w*.48, .1, .14, sd*w*.25, Math.cos(aa)*(r-.03), Math.sin(aa)*(r-.03), aa, sd*.55, 0); } }
  P.cyl(rimM, r*rimK, r*rimK, w*1.02, 20, 0,0,0, 0,0,Math.PI/2);
  P.cyl(hubM, r*.22, r*.26, w*1.1, 12, 0,0,0, 0,0,Math.PI/2);
  for(let k=0;k<6;k++){ const a=k/6*Math.PI*2; P.cyl(hubM, .025,.025, w*1.14, 6, 0, Math.cos(a)*r*.32, Math.sin(a)*r*.32, 0,0,Math.PI/2); }
  const g=new THREE.Group(); g.add(P.build()); return g;
}
function farmTireMat(){ return farmMat(0x232323); }

/* ---------- kombajn CLAAS Medion 310 s lištou C 390 ---------- */
// počiatok = stred prednej (hnacej) nápravy na zemi; zadné kolesá riadia
function buildCombineModel(){
  const G=new THREE.Group(), P=farmParts();
  const green=farmMat(0xadcb2a), green2=farmMat(0x8fae1e), white=farmMat(0xe9ebe6), grey=farmMat(0x8a8f94), dark=farmMat(0x3a3d40), black=farmMat(0x161616),
        red=farmMat(0xd3261b), glass=new THREE.MeshPhongMaterial({ name:'glass', color:0x4f6b7c, specular:0x99aabb, shininess:60, transparent:true, opacity:.55, depthWrite:false }),
        yel=farmMat(0xd8c447), tire=farmTireMat();
  // spodná časť tela (zelená), sivý pás pri zemi
  P.box(green, 2.3, 1.5, 5.3, 0, 1.6, -1.55);
  P.box(dark, 2.2, .35, 4.6, 0, .78, -1.9);
  // bočné zelené panely nad kolesami (vystúpené)
  for(const sd of [-1,1]){ P.box(green, .12, 1.25, 3.4, sd*1.2, 1.95, -2.3); P.box(green2, .14, .08, 3.4, sd*1.21, 2.6, -2.3); }
  // zásobník zrna – biely, nad ním sivý kryt („stan“)
  P.box(white, 2.75, 1.15, 3.3, 0, 2.95, -.95);
  P.box(grey, 2.5, .12, 3.1, 0, 3.58, -.95);
  for(const sd of [-1,1]) P.box(grey, 1.38, .08, 3.1, sd*.62, 3.88, -.95, 0, 0, -sd*.4);
  // motorový priestor za zásobníkom (biely s mriežkami), zadný kryt sivý so sklonom
  P.box(white, 2.4, 1.0, 1.7, 0, 2.85, -3.45);
  P.box(grey, 2.3, .9, .9, 0, 2.15, -4.45, -.35, 0, 0);
  // drvič a rozhadzovač slamy vzadu
  P.box(dark, 1.9, .75, .8, 0, 1.25, -4.55);
  P.box(grey, 1.7, .12, .9, 0, .95, -5.0, .25, 0, 0);
  // podvozok zadnej nápravy
  P.box(black, 1.7, .25, .4, 0, .7, -3.6);
  // šikmý dopravník k lište (zelený)
  P.box(green, 1.25, .75, 2.2, 0, 1.05, 1.75, .3, 0, 0);
  // plošina pod kabínou s bielou lištou MEDION, rebrík vľavo
  P.box(dark, 2.0, .12, 2.1, 0, 2.08, 1.45);
  P.box(white, 1.95, .32, .3, 0, 1.92, 2.45);
  P.box(green, 2.0, .15, .5, 0, 2.18, .55);
  for(let k=0;k<6;k++) P.box(green2, .5, .05, .2, 1.32, .35+k*.3, .95);
  P.box(green, .05, 2.0, .06, 1.08, 1.25, .95, 0,0,-.06); P.box(green, .05, 2.0, .06, 1.56, 1.25, .95, 0,0,-.06);
  // zábradlie pri vstupe
  P.rod(grey, .025, [1.0,2.15,1.1],[1.0,3.0,1.1]); P.rod(grey, .025, [1.0,3.0,1.1],[1.0,3.0,.4]);
  // kabína: rám, sklo, biela strecha so svetlami
  const cz=1.45, cy=2.15;
  for(const [x,z] of [[-.92,2.33],[.92,2.33],[-.92,.6],[.92,.6]]) P.box(black, .07, 1.5, .07, x, cy+.75, z);
  P.box(glass, 1.82, 1.45, .04, 0, cy+.74, 2.36, -.08, 0, 0);
  for(const sd of [-1,1]) P.box(glass, .04, 1.4, 1.7, sd*.92, cy+.72, cz);
  P.box(dark, 1.8, 1.4, .05, 0, cy+.72, .58);
  P.box(white, 2.05, .25, 2.05, 0, cy+1.58, cz+.05);
  P.box(white, 2.0, .2, .3, 0, cy+1.5, cz+1.05, .5, 0, 0);
  P.box(dark, 1.7, .1, .12, 0, cy+1.42, cz+1.18);
  // sedadlo a volant
  P.box(dark, .5, .45, .5, -.15, cy+.45, 1.1); P.cyl(black, .17,.17,.03,12, -.15, cy+.95, 1.85, .9,0,0);
  // spätné zrkadlá na ramenách
  for(const sd of [-1,1]){ P.rod(black, .02, [sd*.95,cy+1.3,2.2],[sd*1.35,cy+1.2,2.3]); P.box(black, .05,.32,.2, sd*1.38, cy+1.08, 2.3); }
  // lišta C 390: zadná stena, dno, kosa, bočné štíty, delič, šnek
  const hz=2.95;
  P.box(green, 4.15, .9, .2, 0, .78, hz);
  P.box(green2, 4.1, .08, 1.35, 0, .26, hz+.68);
  P.box(dark, 4.1, .05, .12, 0, .24, hz+1.38);
  for(let k=0;k<41;k++) P.box(grey, .03, .03, .14, -2.0+k*.1, .24, hz+1.48);
  P.cyl(yel, .27, .27, 3.9, 14, 0, .58, hz+.3, 0,0,Math.PI/2);
  for(const sd of [-1,1]){
    P.box(white, .1, 1.1, 1.45, sd*2.08, .78, hz+.62);
    P.box(white, .1, .55, .95, sd*2.08, .55, hz+1.55, -.45, 0, 0);
    P.box(green, .08, .12, 1.4, sd*2.12, .28, hz+1.9, -.1, 0, 0);
    P.rod(green, .03, [sd*2.12,.3,hz+2.6],[sd*2.12,.75,hz+1.4]);
    // ramená prihrabovača
    P.box(green, .1, .1, 1.55, sd*2.02, 1.55, hz+.55, -.18, 0, 0);
    P.rod(green, .04, [sd*2.02,.6,hz+.1],[sd*2.02,1.4,hz+.1]); }
  // zadné nápravy a podvozok
  P.box(black, 2.4, .2, .3, 0, .8, 0);
  G.add(P.build());
  // nápisy CLAAS / MEDION 310 na zásobníku, MEDION na lište pod kabínou, CLAAS a C 390 na štítoch lišty
  const claas=farmTextTex(512,128,(g,w,h)=>{ g.fillStyle='#d9301e'; g.font='900 104px Arial Black, Arial'; g.textAlign='center'; g.textBaseline='middle';
    g.save(); g.scale(1.18,1); g.fillText('KLAS',w/2/1.18,h/2+6); g.restore(); });
  const medion=farmTextTex(512,96,(g,w,h)=>{ g.fillStyle='#3f4347'; g.font='bold 78px Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('MEDION 310',w/2,h/2+4); });
  const med2=farmTextTex(256,64,(g,w,h)=>{ g.fillStyle='#55595d'; g.font='bold 44px Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('MEDION',w/2,h/2+3); });
  const hdr=farmTextTex(256,128,(g,w,h)=>{ g.fillStyle='#d9301e'; g.font='900 50px Arial Black, Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('KLAS',w/2,40);
    g.fillStyle='#333'; g.font='bold 40px Arial'; g.fillText('C 390',w/2,96); });
  const vents=farmTextTex(128,128,(g,w,h)=>{ g.fillStyle='#2a2c2e'; for(let i=0;i<9;i++) g.fillRect(8,6+i*13,w-16,7); });
  for(const sd of [-1,1]){
    G.add(farmDecal(claas, 2.0, .5, sd*1.381, 3.22, -1.25, sd));
    G.add(farmDecal(medion, 1.55, .3, sd*1.381, 2.72, -1.25, sd));
    G.add(farmDecal(vents, .75, .8, sd*1.381, 2.95, .25, sd));
    G.add(farmDecal(vents, 1.2, .7, sd*1.201, 2.85, -3.45, sd));
    G.add(farmDecal(hdr, .9, .45, sd*2.135, .88, hz+.62, sd)); }
  { const d=farmDecal(med2, .7, .18, 0, 1.92, 2.605, 0); G.add(d); }
  // kolesá: predné veľké s červenými diskami, zadné menšie (riadené)
  const wheels=[], steer=[];
  for(const sd of [-1,1]){ const w=farmWheel(.82,.62,0xd2261c,.58,22,tire); w.position.set(sd*1.42,.82,0); G.add(w); wheels.push(w); }
  for(const sd of [-1,1]){ const s=new THREE.Group(); s.position.set(sd*1.1,.56,-3.6); const w=farmWheel(.56,.42,0xd2261c,.55,16,tire); s.add(w); G.add(s); wheels.push(w); steer.push(s); }
  // prihrabovač (červený, šesťuholníkové čelá, laty s prstami) – točí sa
  const reel=new THREE.Group(); reel.position.set(0,1.42,hz+1.05);
  { const R=farmParts(), rr=.62;
    R.cyl(red, .07,.07, 3.9, 8, 0,0,0, 0,0,Math.PI/2);
    for(const x of [-1.85,-.62,.62,1.85]) R.cyl(red, rr, rr, .05, 6, x,0,0, 0,0,Math.PI/2);
    for(let k=0;k<6;k++){ const a=k/6*Math.PI*2+Math.PI/6, y=Math.cos(a)*rr*.87, z=Math.sin(a)*rr*.87;
      R.box(red, 3.85, .05, .2, 0, y, z, a, 0, 0);
      for(let i=0;i<13;i++) R.box(grey, .015, .3, .015, -1.8+i*.3, y-Math.cos(a)*.15, z-Math.sin(a)*.15, a, 0, 0); }
    reel.add(R.build()); }
  G.add(reel);
  // vyprázdňovací šnek (zložený dozadu, pri vyprázdňovaní vykývne doľava)
  const auger=new THREE.Group(); auger.position.set(FARM_AUGER_P.x, FARM_AUGER_P.y, FARM_AUGER_P.z);
  { const A=farmParts();
    A.cyl(green, .38,.38,.7,14, 0,-.15,0);
    A.cyl(green, .17,.17, FARM_AUGER_L, 12, 0,.12,-FARM_AUGER_L/2, Math.PI/2-.04,0,0);
    A.box(dark, .32,.55,.32, 0,-.05,-FARM_AUGER_L-.05, .3,0,0);
    for(let k=1;k<4;k++) A.cyl(green2, .2,.2,.06,12, 0,.12+k*.035,-k*1.5, Math.PI/2,0,0);
    auger.add(A.build()); }
  G.add(auger);
  // prúd zrna zo šneka (natiahne sa po vlečku)
  const stream=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,1,8,1,true), new THREE.MeshLambertMaterial({ color:0xd6b24c, transparent:true, opacity:.85, side:THREE.DoubleSide }));
  stream.visible=false; G.add(stream);
  // oranžový maják a svetlá na streche kabíny (žiara; svetelný kužeľ a reflektor sa pridajú v farmInit)
  const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,.2,10), new THREE.MeshLambertMaterial({ color:0xe86a10, emissive:0x000000 }));
  beacon.position.set(.78, cy+1.8, cz+.5); G.add(beacon);
  const bGlow=farmGlowSprite(0xff8a1c, 1.6); bGlow.position.copy(beacon.position); G.add(bGlow);
  const lights=[];
  for(let k=0;k<6;k++){ const s=farmGlowSprite(0xfff3d8, 1.25); s.position.set(-.8+k*.32, cy+1.42, cz+1.27); G.add(s); lights.push(s); }
  for(const sd of [-1,1]){ const s=farmGlowSprite(0xfff3d8, 1.1); s.position.set(sd*.9, cy+1.62, cz-.95); G.add(s); lights.push(s); }
  // zadné červené svetlá
  for(const sd of [-1,1]){ const s=farmGlowSprite(0xff2a1c, .7); s.position.set(sd*1.0, 2.0, -4.95); G.add(s); lights.push(s); s.userData.tail=true; }
  dmgMark(G,'b',true,[...wheels,reel,auger,stream]);
  return { g:G, wheels, steer, reel, auger, stream, beacon, bGlow, lights };
}

/* ---------- traktor Zetor 7245 (4×4, kabína, krémové disky) ---------- */
// počiatok = stred zadnej nápravy na zemi
function buildZetorModel(){
  const G=new THREE.Group(), P=farmParts();
  const red=farmMat(0xd81f15), black=farmMat(0x141414), dark=farmMat(0x2c2c2c), grey=farmMat(0x6c6e70), chrome=farmMat(0xcfcfcf),
        redD=farmMat(0xd81f15,{ side:THREE.DoubleSide }), tire=farmTireMat(),
        glass=new THREE.MeshPhongMaterial({ name:'glass', color:0x5c7080, specular:0x99aabb, shininess:60, transparent:true, opacity:.4, depthWrite:false }),
        lamp=new THREE.MeshLambertMaterial({ color:0xf4f4ee, emissive:0x000000 });
  // rám a motor (čierne), kapota (červená), maska (čierna s mriežkou), predné závažie
  P.box(black, .72, .55, 2.5, 0, .78, 1.35);
  P.box(red, .9, .58, 1.72, 0, 1.3, 1.8);
  P.box(red, .82, .06, 1.72, 0, 1.6, 1.8);
  P.box(black, .91, .1, 1.72, 0, 1.45, 1.8);
  P.box(black, .86, .6, .06, 0, 1.28, 2.67);
  P.box(black, .92, .32, .34, 0, .8, 2.86);
  P.box(dark, .5, .4, .4, 0, .95, 2.55);
  // predná náprava, blatníky na konzolách
  P.box(black, 1.3, .14, .18, 0, .5, 2.2);
  for(const sd of [-1,1]){ P.box(red, .3, .035, .78, sd*.77, 1.1, 2.2, .12, 0, 0); P.box(red, .3, .035, .3, sd*.77, .98, 2.68, .9, 0, 0); P.box(black, .05,.5,.06, sd*.66, .85, 2.15); }
  // kabína: rám, sklá, červená strecha s čiernym lemom, pracovné svetlá
  const y0=1.08, y1=2.55;
  for(const [x,z] of [[-.74,.62],[.74,.62],[-.74,-.78],[.74,-.78],[-.74,-.05],[.74,-.05]]) P.box(black, .06, y1-y0, .06, x, (y0+y1)/2, z);
  P.box(glass, 1.46, y1-y0-.1, .03, 0, (y0+y1)/2+.03, .63);
  P.box(glass, 1.46, y1-y0-.5, .03, 0, (y0+y1)/2+.2, -.79);
  for(const sd of [-1,1]) P.box(glass, .03, y1-y0-.1, 1.38, sd*.745, (y0+y1)/2+.03, -.08);
  P.box(black, 1.58, .1, 1.62, 0, y1+.02, -.08);
  P.box(red, 1.55, .16, 1.55, 0, y1+.15, -.1);
  P.box(red, 1.4, .06, .12, 0, y1+.07, .7, .5, 0, 0);
  P.box(black, .9, .12, .12, 0, y1+.11, .7);
  // podlaha kabíny, sedadlo, volant
  P.box(black, 1.4, .1, 1.4, 0, 1.05, -.1);
  P.box(dark, .5, .5, .45, 0, 1.4, -.45); P.box(dark, .5, .55, .1, 0, 1.75, -.68);
  P.rod(black, .03, [0,1.15,.5],[0,1.75,.2]); P.cyl(black, .18,.18,.03,12, 0,1.78,.2, .9,0,0);
  // zadné blatníky (červené, polvalec nad kolesom) s bočnými stenami
  for(const sd of [-1,1]){
    P.geo(new THREE.CylinderGeometry(.84,.84,.52,18,1,true,-.25,Math.PI+.5), redD, sd*.84, .72, 0, 0,0,Math.PI/2);
    P.box(red, .04, .5, 1.5, sd*.57, 1.0, 0); }
  // výfuk vpravo pred kabínou (čierny), nadol k motoru
  P.cyl(black, .06,.06,1.65,10, -.42, 2.12, .85);
  P.cyl(black, .075,.075,.35,10, -.42, 1.55, .85);
  P.rod(black, .05, [-.42,1.3,.85],[-.25,1.15,1.0]);
  // stúpačky, spätné zrkadlá na ramenách
  for(const sd of [-1,1]){ P.box(black, .25,.04,.25, sd*.65, .62, .75); P.box(black, .25,.04,.25, sd*.65, .4, .8);
    P.rod(black, .018, [sd*.75,2.3,.6],[sd*1.18,2.25,.75]); P.box(black, .05,.34,.24, sd*1.2, 2.1, .78); }
  // zadný trojbodový záves a ťažné zariadenie
  P.box(black, .9, .35, .3, 0, .75, -.7);
  for(const sd of [-1,1]) P.rod(black, .035, [sd*.3,.6,-.75],[sd*.35,.45,-1.25]);
  P.box(grey, .1, .1, .5, 0, .52, -1.0);
  // oranžové obrysové svetlá na stĺpikoch
  for(const sd of [-1,1]) P.box(farmMat(0xe88a1a), .1,.07,.06, sd*.79, 1.62, .66);
  G.add(P.build());
  // svetlá v maske (okrúhle)
  const lampG=new THREE.Group();
  for(const x of [-.14,.14]){ const l=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.04,14), lamp); l.rotation.x=Math.PI/2; l.position.set(x,1.42,2.71); lampG.add(l);
    const r=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.03,14), chrome); r.rotation.x=Math.PI/2; r.position.set(x,1.42,2.70); lampG.add(r); }
  for(const sd of [-1,1]){ const l=new THREE.Mesh(new THREE.BoxGeometry(.14,.1,.06), lamp); l.position.set(sd*.38,y1+.11,.76); lampG.add(l); }
  G.add(lampG);
  // nápis ZETOR 7245 na čiernom páse kapoty, mriežka masky
  const zt=farmTextTex(512,64,(g,w,h)=>{ g.fillStyle='#f2f2f2'; g.font='bold 46px Arial'; g.textBaseline='middle'; g.fillText('TRAKTOR',40,h/2+3); g.fillText('7245',300,h/2+3); });
  const grille=farmTextTex(128,128,(g,w,h)=>{ g.fillStyle='#202020'; g.fillRect(0,0,w,h); g.fillStyle='#000'; for(let i=0;i<16;i++) g.fillRect(4,40+i*5.5,w-8,3); });
  for(const sd of [-1,1]) G.add(farmDecal(zt, 1.3, .14, sd*.457, 1.45, 1.85, sd));
  for(const sd of [-1,1]) G.add(farmDecal(grille, .38, .3, sd*.456, 1.18, 2.05, sd));
  { const d=farmDecal(grille, .7, .3, 0, 1.13, 2.705, 0); G.add(d); }
  // kolesá: zadné veľké, predné menšie (riadené); krémové disky
  const tireM=farmTireMat(), wheels=[], steer=[];
  for(const sd of [-1,1]){ const w=farmWheel(.74,.42,0xece2c4,.58,20,tireM); w.position.set(sd*.82,.74,0); G.add(w); wheels.push(w); }
  for(const sd of [-1,1]){ const s=new THREE.Group(); s.position.set(sd*.76,.5,2.2); const w=farmWheel(.5,.3,0xece2c4,.55,16,tireM); s.add(w); G.add(s); wheels.push(w); steer.push(s); }
  // oranžový maják na streche (na ceste), žiara svetiel
  const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,.16,10), new THREE.MeshLambertMaterial({ color:0xe86a10, emissive:0x000000 }));
  beacon.position.set(.5,y1+.31,-.5); G.add(beacon);
  const bGlow=farmGlowSprite(0xff8a1c, 1.3); bGlow.position.copy(beacon.position); G.add(bGlow);
  const lights=[];
  for(const x of [-.14,.14]){ const s=farmGlowSprite(0xfff1d6, 1.0); s.position.set(x,1.42,2.78); G.add(s); lights.push(s); }
  for(const sd of [-1,1]){ const s=farmGlowSprite(0xfff1d6, .9); s.position.set(sd*.38,y1+.11,.84); G.add(s); lights.push(s); }
  for(const sd of [-1,1]){ const s=farmGlowSprite(0xff2a1c, .55); s.position.set(sd*.82,1.25,-.62); s.userData.tail=true; G.add(s); lights.push(s); }
  dmgMark(G,'b',true,wheels);
  return { g:G, wheels, steer, beacon, bGlow, lights, lamp };
}

/* ---------- vlečka (dvojnápravová, zelené drevené bočnice s nádstavkami) ---------- */
// počiatok = stred prednej (otočnej) nápravy; predná časť s ojom sa natáča zvlášť
function buildTrailerModel(){
  const G=new THREE.Group(), P=farmParts();
  const black=farmMat(0x1b1b1b), steel=farmMat(0x4a5048), tire=farmTireMat();
  const plank=new THREE.CanvasTexture(texCanvas(256,128,(g,w,h)=>{ g.fillStyle='#4f8a55'; g.fillRect(0,0,w,h);
    for(let i=0;i<6;i++){ g.fillStyle=i%2? '#4a8350' : '#56915b'; g.fillRect(0,i*h/6,w,h/6); g.fillStyle='rgba(20,40,20,.55)'; g.fillRect(0,i*h/6,w,2); }
    g.fillStyle='rgba(30,50,30,.6)'; for(const x of [0,w/2]) g.fillRect(x,0,10,h);
    g.fillStyle='rgba(255,255,255,.08)'; for(let i=0;i<40;i++) g.fillRect(Math.random()*w,Math.random()*h,20,1); }));
  plank.wrapS=THREE.RepeatWrapping;
  const wood=new THREE.MeshLambertMaterial({ map:plank }), stake=farmMat(0x3f6e44);
  // rám a podlaha
  for(const sd of [-1,1]) P.box(black, .14, .2, 5.2, sd*.55, .92, -1.75);
  P.box(steel, 2.3, .12, 5.4, 0, 1.12, -1.75);
  P.cyl(black, .45,.45,.12,16, 0,1.0,0);
  // bočnice (spodná + nádstavka), čelo a zadné čelo
  const sideG=(len,h)=>{ const g=new THREE.BoxGeometry(.06,h,len); const uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setX(i, uv.getX(i)*len/2.2); return g; };
  for(const sd of [-1,1]){ P.geo(sideG(5.4,.8), wood, sd*1.15, 1.58, -1.75); P.geo(sideG(5.4,.5), wood, sd*1.15, 2.25, -1.75);
    for(const z of [.85,-.6,-2.1,-3.55,-4.4]) P.box(stake, .08, 1.35, .1, sd*1.19, 1.82, z); }
  const endG=h=>{ const g=new THREE.BoxGeometry(2.3,h,.06); return g; };
  P.geo(endG(.8), wood, 0, 1.58, .93); P.geo(endG(.5), wood, 0, 2.25, .93);
  P.geo(endG(.8), wood, 0, 1.58, -4.43); P.geo(endG(.5), wood, 0, 2.25, -4.43);
  // zadná náprava a blatníky
  P.box(black, 1.7, .12, .15, 0, .45, -3.3);
  for(const sd of [-1,1]) P.box(black, .3, .03, 1.1, sd*.92, 1.03, -3.3);
  G.add(P.build());
  // náklad (zrno) – výška podľa naplnenia
  const load=new THREE.Mesh(new THREE.BoxGeometry(2.22,1,5.3), farmMat(0xd2ae4e)); load.position.set(0,1.18,-1.75); load.scale.y=.01; load.visible=false; G.add(load);
  // predná časť: náprava, oje
  const front=new THREE.Group(), F=farmParts();
  F.box(black, 1.7, .12, .15, 0, .45, 0);
  F.rod(black, .045, [-.6,.5,.05],[0,.55,2.2]); F.rod(black, .045, [.6,.5,.05],[0,.55,2.2]);
  F.cyl(black, .08,.08,.06,10, 0,.55,2.25);
  front.add(F.build()); G.add(front);
  const wheels=[];
  for(const sd of [-1,1]){ const w=farmWheel(.45,.3,0x5a5f58,.55,14,tire); w.position.set(sd*.92,.45,0); front.add(w); wheels.push(w); }
  for(const sd of [-1,1]){ const w=farmWheel(.45,.3,0x5a5f58,.55,14,tire); w.position.set(sd*.92,.45,-3.3); G.add(w); wheels.push(w); }
  const lights=[]; for(const sd of [-1,1]){ const s=farmGlowSprite(0xff2a1c,.5); s.position.set(sd*1.0,.95,-4.5); s.userData.tail=true; G.add(s); lights.push(s); }
  dmgMark(G,'b',true,[front,load,...wheels]);
  return { g:G, front, wheels, load, lights };
}

/* ---------- inicializácia (volá boot – reflektor kombajnu musí byť v scéne od začiatku, počet svetiel sa nemení) ---------- */
function farmInit(){
  FARM.glowTex=new THREE.CanvasTexture(texCanvas(64,64,c=>{ const gr=c.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.25,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=gr; c.fillRect(0,0,64,64); }));
  FARM.dustTex=new THREE.CanvasTexture(texCanvas(64,64,c=>{ const gr=c.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(220,200,150,.75)'); gr.addColorStop(.6,'rgba(210,190,140,.3)'); gr.addColorStop(1,'rgba(200,180,130,0)'); c.fillStyle=gr; c.fillRect(0,0,64,64); }));
  // polia z OSM (orná pôda) mimo mesta, aspoň 2 ha; smer jazdy = smer pásov plodín na zemi (fieldStrips v scene.js)
  const B=WORLD.bounds;
  for(const p of WORLD.parks||[]){ if(p.kind!=='farmland' || !p.pts || p.pts.length<3) continue;
    let A=0, cx=0, cz=0; const P=p.pts;
    for(let i=0,j=P.length-1;i<P.length;j=i++){ const c=P[j].x*P[i].z-P[i].x*P[j].z; A+=c; cx+=(P[j].x+P[i].x)*c; cz+=(P[j].z+P[i].z)*c; }
    A/=2; if(Math.abs(A)<20000) continue; cx/=6*A; cz/=6*A;
    if(inCity(cx,cz,-200) || (B && B.length>2 && !pointInPoly(cx,cz,B))) continue;
    const id=hashStr(String(p.id||p.pts[0].x+'_'+p.pts[0].z)), th=fieldHash(id,1,2)*Math.PI;
    let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9; for(const q of P){ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); z0=Math.min(z0,q.z); z1=Math.max(z1,q.z); }
    FARM.fields.push({ p, cx, cz, x0, x1, z0, z1, area:Math.abs(A), ux:Math.cos(th), uz:Math.sin(th) }); }
  // kombajny: autom jazdí jeden, zo stíhačky viac naraz (počítač 5, mobil 3); skutočný reflektor je len jeden – dostane ho najbližší
  const L=new THREE.SpotLight(0xfff4e2, 0, 90, .78, .65, 1); L.castShadow=false; scene.add(L); scene.add(L.target); FARM.spot=L;
  for(let i=0;i<(IS_TOUCH? 3 : 5);i++) FARM.combines.push(farmMakeCombine(i));
  FARM.combine=FARM.combines[0];
  // traktory (počítač 2, mobil 1): prvý chodí aj ku kombajnu
  for(let i=0;i<(IS_TOUCH? 1 : 2);i++){
    const Z=buildZetorModel(); Z.g.visible=false; Z.g.userData.sat=true; scene.add(Z.g);
    const Tr=buildTrailerModel(); Tr.g.visible=false; Tr.g.userData.sat=true; scene.add(Tr.g);
    const beamM2=dnBeamMat(22), beams2=new THREE.Group(), bg2=dnBeamGeo(3.2,22);
    for(const x of [-.14,.14]){ const c=new THREE.Mesh(bg2,beamM2); c.position.set(x,1.42,2.75); c.rotation.x=.06; c.frustumCulled=false; c.renderOrder=5; beams2.add(c); }
    Z.g.add(beams2);
    FARM.tractors.push(Object.assign(Z, { id:i, tr:Tr, beams:beams2, beamM:beamM2, active:false, mode:null, fs:null, trailer:false, fill:0,
      x:0, z:0, y:0, h:0, v:0, s:0, pts:null, prevN:-1, lastN:-1, wt:0, steerA:0, stuckT:0, hl:2.0, hw:1.05, cz:.95,
      tF:{ x:0, z:0 }, tR:{ x:0, z:0 } })); }
  FARM.ok=true;
}
// jeden kombajn: model, kužele svetla zo strechy, svetelný kruh na poli (v noci viditeľný aj zo stíhačky), prach
function farmMakeCombine(i){
  const M=buildCombineModel(); M.g.visible=false; M.g.userData.sat=true; scene.add(M.g);
  const beamM=dnBeamMat(32); beamM.uniforms.uC.value.set(0xfff1d8);
  const beams=new THREE.Group(), bg=dnBeamGeo(7,32);
  for(const x of [-.6,0,.6]){ const c=new THREE.Mesh(bg,beamM); c.position.set(x,3.57,2.75); c.rotation.x=.42; c.frustumCulled=false; c.renderOrder=5; beams.add(c); }
  M.g.add(beams);
  const poolM=new THREE.MeshBasicMaterial({ map:FARM.glowTex, color:0xfff0d0, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending,
    polygonOffset:true, polygonOffsetFactor:-4 });
  poolM.userData.glow=true;
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(22,30), poolM); pool.rotation.x=-Math.PI/2; pool.position.set(0,.4,17); pool.renderOrder=4; pool.visible=false; M.g.add(pool);
  const dust=[]; for(let k=0;k<22;k++){ const m=new THREE.SpriteMaterial({ map:FARM.dustTex, transparent:true, depthWrite:false, opacity:0 });
    const sp=new THREE.Sprite(m); sp.visible=false; scene.add(sp); dust.push({ s:sp, t:9, life:1, vx:0, vy:0, vz:0 }); }
  return Object.assign(M, { id:i, isCombine:true, beams, beamM, pool, poolM, dust, dustT:0, active:false, x:0, z:0, y:0, h:0, v:0, s:0, pts:null, hl:4.9, hw:1.6, cz:-.4,
    augerA:0, augerOut:false, F:null, lane:0, done:false, steerA:0, idleT:0, tractor:null });
}

/* ---------- pomocné ---------- */
function farmJet(){ return typeof JET!=='undefined' && JET.on; }
function farmFogFar(){ return scene.fog? scene.fog.far : 950; }
// miesto mimo očí hráča: autom mimo výhľadu, zo stíhačky za koncom hmly (pri štarte letu kdekoľvek – hráč stojí na dráhe)
function farmHidden(x,z){ return farmJet()? FARM.initial || Math.hypot(x-car.x,z-car.z)>farmFogFar()+60 : !farmSeen(x,z,800); }
function farmSeen(x,z,far){
  const dx=x-car.x, dz=z-car.z, d=Math.hypot(dx,dz)||1;
  if(d<70) return true; if(d>(far||900)) return false;
  return (dx*Math.cos(car.h)+dz*Math.sin(car.h))/d>.15 && !losBlocked(car.x,car.z,x,z);
}
function farmPointAt(P, s){
  let k=1; while(k<P.length-1 && P[k].c<s) k++;
  const a=P[k-1], b=P[k], u=Math.max(0,Math.min(1,(s-a.c)/((b.c-a.c)||1)));
  return { x:a.x+(b.x-a.x)*u, z:a.z+(b.z-a.z)*u, i:k, a, b };
}
function farmPush(P, x, z, v, cut){ const p=P[P.length-1]; const d=p? Math.hypot(x-p.x,z-p.z) : 0; if(p && d<.2) return; P.push({ x, z, c:p? p.c+d : 0, v, cut }); }
// natočenie modelu podľa terénu (sklon dopredu a do boku)
function farmPose(g, x, y, z, h, len, wid, refY, road){
  const fx=Math.cos(h), fz=Math.sin(h), lx=Math.sin(h), lz=-Math.cos(h);
  const H=(px,pz)=> road? surfaceH(px,pz,refY).h : groundH(px,pz);
  const hF=H(x+fx*len*.5,z+fz*len*.5), hB=H(x-fx*len*.5,z-fz*len*.5), hL=H(x+lx*wid*.5,z+lz*wid*.5), hR=H(x-lx*wid*.5,z-lz*wid*.5);
  g.position.set(x,y,z); g.rotation.order='YXZ';
  g.rotation.set(-Math.atan2(hF-hB,len), Math.PI/2-h, Math.atan2(hL-hR,wid)*.8);
}

/* ---------- kombajn: výber poľa a jazda v pásoch (tam a späť, otočka na úvrati) ---------- */
// úsek pásu v = konšt. vnútri polygónu poľa (najdlhší), skrátený o úvrať
function farmLaneSeg(F, v){
  const P=F.p.pts, us=[];
  for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[j], b=P[i];
    const va=(a.x-F.cx)*F.vx+(a.z-F.cz)*F.vz, vb=(b.x-F.cx)*F.vx+(b.z-F.cz)*F.vz; if((va<=v)===(vb<=v)) continue;
    const ua=(a.x-F.cx)*F.ux+(a.z-F.cz)*F.uz, ub=(b.x-F.cx)*F.ux+(b.z-F.cz)*F.uz; us.push(ua+(v-va)/(vb-va)*(ub-ua)); }
  us.sort((a,b)=>a-b); let best=null;
  for(let k=0;k+1<us.length;k+=2){ const u0=Math.max(us[k]+8,-F.uh), u1=Math.min(us[k+1]-8,F.uh); if(u1-u0>25 && (!best || u1-u0>best[1]-best[0])) best=[u0,u1]; }
  return best;
}
function farmUV(F,u,v){ return { x:F.cx+F.ux*u+F.vx*v, z:F.cz+F.uz*u+F.vz*v }; }
// ďalší pás (s otočkou z konca predchádzajúceho); false = pole dožaté
function farmNextLane(C){
  const F=C.F; let seg=null;
  for(let t=0;t<6 && !seg;t++){ C.lane++; const v=F.v0+C.lane*FARM_W; if(v>F.v1) return false; seg=farmLaneSeg(F,v); }
  if(!seg) return false;
  const v=F.v0+C.lane*FARM_W; C.dir=-C.dir;
  const a=farmUV(F, C.dir>0? seg[0] : seg[1], v), b=farmUV(F, C.dir>0? seg[1] : seg[0], v), P=C.pts;
  if(P.length){ // otočka: Bézierova krivka von na úvrať a späť do nového pásu
    const e=P[P.length-1], q=P[P.length-2]||e, dl=Math.hypot(e.x-q.x,e.z-q.z)||1, dx=(e.x-q.x)/dl, dz=(e.z-q.z)/dl;
    const c1={ x:e.x+dx*10, z:e.z+dz*10 }, c2={ x:a.x+dx*10, z:a.z+dz*10 };
    for(let k=1;k<=14;k++){ const t=k/14, s=1-t;
      farmPush(P, s*s*s*e.x+3*s*s*t*c1.x+3*s*t*t*c2.x+t*t*t*a.x, s*s*s*e.z+3*s*s*t*c1.z+3*s*t*t*c2.z+t*t*t*a.z, FARM_V_TURN, false); } }
  else farmPush(P, a.x, a.z, FARM_V_CUT, true);
  const L=Math.hypot(b.x-a.x,b.z-a.z), n=Math.max(1,Math.ceil(L/12));
  for(let k=1;k<=n;k++) farmPush(P, a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, FARM_V_CUT, true);
  return true;
}
function farmCombineSpawn(C, ox, oz, rmin, rmax){
  // polia, ktorých obdĺžnik zasahuje do okruhu okolo bodu (ox, oz); veľké polia (OSM ich má aj niekoľko km²) – pracovné okno ~400 × 240 m
  const cand=FARM.fields.filter(F=>Math.max(F.x0-ox,ox-F.x1,0)**2+Math.max(F.z0-oz,oz-F.z1,0)**2<rmax*rmax);
  for(let t=0;t<10 && cand.length;t++){
    const Fd=cand[(Math.random()*cand.length)|0]; let W=null;
    for(let k=0;k<25 && !W;k++){ const a=Math.random()*Math.PI*2, r=rmin+Math.random()*(rmax-rmin), x=ox+Math.cos(a)*r, z=oz+Math.sin(a)*r;
      if(x>Fd.x0 && x<Fd.x1 && z>Fd.z0 && z<Fd.z1 && pointInPoly(x,z,Fd.p.pts) && !FARM.combines.some(o=>o!==C && o.active && Math.hypot(o.x-x,o.z-z)<300)) W={ x, z }; }
    if(!W) continue;
    const F={ p:Fd.p, cx:W.x, cz:W.z, ux:Fd.ux, uz:Fd.uz, vx:-Fd.uz, vz:Fd.ux, uh:200 };
    let v0=1e9, v1=-1e9; for(const p of F.p.pts){ const v=(p.x-F.cx)*F.vx+(p.z-F.cz)*F.vz; v0=Math.min(v0,v); v1=Math.max(v1,v); }
    F.v0=Math.max(v0+5,-120); F.v1=Math.min(v1-5,120); const nL=Math.floor((F.v1-F.v0)/FARM_W); if(nL<4) continue;
    C.F=F; C.pts=[]; C.lane=Math.floor(Math.random()*nL*.7)-1; C.dir=Math.random()<.5? 1 : -1;
    if(!farmNextLane(C)) continue;
    // začiatok niekde v pásе; miesto nesmie byť na očiach hráča
    const P=C.pts, s0=P[P.length-1].c*Math.random()*.6, A=farmPointAt(P,s0);
    if(!farmHidden(A.x,A.z)) continue;
    C.s=s0; C.x=A.x; C.z=A.z; C.h=Math.atan2(A.b.z-A.a.z,A.b.x-A.a.x); C.v=0; C.y=groundH(C.x,C.z);
    C.done=false; C.idleT=0; C.augerA=0; C.augerOut=false; C.active=true; C.g.visible=true; dmgRepair(C.g);
    C.wantTractor=farmJet() || Math.random()<.6;   // traktor s vlečkou chodí ku kombajnu len niekedy (zo stíhačky pri každom, kde je voľný traktor)
    return true; }
  return false;
}
function farmCombineDespawn(C){ C.active=false; C.g.visible=false; C.pts=null; for(const D of C.dust){ D.s.visible=false; D.t=9; } }
function farmCombineUpdate(C, dt){
  // pred hráčom (pred lištou) zastaví
  const fx=Math.cos(C.h), fz=Math.sin(C.h), dx=car.x-C.x, dz=car.z-C.z, al=dx*fx+dz*fz, la=Math.abs(-dx*fz+dz*fx);
  let vT=0;
  if(!C.done){ const A=farmPointAt(C.pts, C.s); vT=A.b.v;
    // spomalenie pred otočkou
    for(let j=A.i;j<C.pts.length && C.pts[j].c-C.s<15;j++) if(!C.pts[j].cut) vT=Math.min(vT, Math.max(FARM_V_TURN, Math.sqrt(FARM_V_TURN**2+.3*(C.pts[j].c-C.s)))); }
  if(!farmJet() && al>-1 && al<12 && la<3.2) vT=0;
  if(C.waitT>0){ C.waitT-=dt; vT=0; }
  C.v+=Math.max(-1.5*dt, Math.min(.6*dt, vT-C.v));
  C.s+=C.v*dt;
  if(!C.done && C.pts[C.pts.length-1].c-C.s<30 && !farmNextLane(C)) C.done=true;
  if(C.done && C.s>=C.pts[C.pts.length-1].c-.5){ C.s=C.pts[C.pts.length-1].c; C.v=0; }
  while(C.pts.length>4 && C.pts[2].c<C.s-20) C.pts.shift();
  const A=farmPointAt(C.pts, C.s); C.x=A.x; C.z=A.z;
  const T=farmPointAt(C.pts, C.s+4), th=Math.atan2(T.z-C.z,T.x-C.x);
  if(Math.hypot(T.x-C.x,T.z-C.z)>.5){ const d=Math.atan2(Math.sin(th-C.h),Math.cos(th-C.h)); C.steerA=Math.max(-.5,Math.min(.5,d*1.6)); C.h+=d*Math.min(1,dt*2.5); }
  C.cutting=A.b.cut && C.v>.5;
  C.y+=(groundH(C.x,C.z)-C.y)*Math.min(1,dt*6);
  // pás pred koncom: kombajn hlási „zostáva“ pre traktor
  let rem=0; for(let j=A.i;j<C.pts.length && C.pts[j].cut;j++) rem=C.pts[j].c-C.s; C.laneRem=A.b.cut? rem : 0;
}

/* ---------- traktor: na ceste (graf ciest NPC áut, mimo mesta) ---------- */
function farmTractorExtend(T){
  const G=TRAFFIC.G, a=T.lastN, A=G.adj[a], opts=[];
  const dx0=G.X[a]-(T.prevN>=0? G.X[T.prevN] : G.X[a]-Math.cos(T.h)), dz0=G.Z[a]-(T.prevN>=0? G.Z[T.prevN] : G.Z[a]-Math.sin(T.h)), l0=Math.hypot(dx0,dz0)||1;
  for(let k=0;k<A.length;k+=2){ const b=A[k]; if(b===T.prevN || b===a) continue;
    if(inCity(G.X[b],G.Z[b],80)) continue;                         // do Levíc nejde
    const dx=G.X[b]-G.X[a], dz=G.Z[b]-G.Z[a], l=Math.hypot(dx,dz)||1, c=(dx*dx0+dz*dz0)/(l*l0);
    if(c<-.5) continue; opts.push([b, .25+Math.max(0,c)*1.5+Math.random()]); }
  if(!opts.length) for(let k=0;k<A.length;k+=2) if(A[k]!==a) opts.push([A[k],Math.random()]);   // slepá cesta alebo hranica mesta – otočí sa
  if(!opts.length) return false;
  opts.sort((p,q)=>q[1]-p[1]); const b=opts[0][0];
  const ax=G.X[a], az=G.Z[a], bx=G.X[b], bz=G.Z[b], l=Math.hypot(bx-ax,bz-az)||1, ux=(bx-ax)/l, uz=(bz-az)/l;
  const E=trafficEdgeInfo(ax,az,bx,bz), lane=Math.max(1.35,E.lane), ox=-uz*lane, oz=ux*lane;
  const vmax=T.trailer? 7.2 : 8.3, P=T.pts, last=P[P.length-1];
  if(P.length>1){ const q=P[P.length-2], px=last.x-q.x, pz=last.z-q.z, pl=Math.hypot(px,pz)||1;
    const ang=Math.acos(Math.max(-1,Math.min(1,(px*ux+pz*uz)/pl)));
    last.vmax=Math.min(last.vmax, ang<.12? 99 : Math.max(2.5,7*(1-ang/1.8))); }
  const add=(x,z)=>{ const p=P[P.length-1], d=Math.hypot(x-p.x,z-p.z); if(d<.3) return; P.push({ x, z, c:p.c+d, v:Math.min(vmax,E.v), vmax:99 }); };
  if(l>2) add(ax+ox+ux*Math.min(2.5,l*.3), az+oz+uz*Math.min(2.5,l*.3));
  add(bx+ox-ux*Math.min(2.5,l*.3), bz+oz-uz*Math.min(2.5,l*.3));
  if(l<=2) add(bx+ox, bz+oz);
  T.prevN=a; T.lastN=b; return true;
}
function farmStartRoad(T, n, prev){
  const G=TRAFFIC.G; T.mode='road'; T.prevN=prev; T.lastN=n; T.s=0; T.stuckT=0;
  T.pts=[{ x:T.x, z:T.z, c:0, v:6, vmax:99 }];
  for(let k=0;k<4;k++) if(!farmTractorExtend(T)) break;
  return T.pts.length>1;
}
function farmTractorRoadSpawn(T){
  const G=TRAFFIC.G, fx=Math.cos(car.h), fz=Math.sin(car.h), near=[];
  for(let n=0;n<G.X.length;n++){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z; if(dx*dx+dz*dz<140*140 || dx*dx+dz*dz>520*520 || G.adj[n].length<2) continue; near.push(n); }
  for(let t=0;t<40 && near.length;t++){ const n=near[(Math.random()*near.length)|0];
    const x=G.X[n], z=G.Z[n]; if(inCity(x,z,150)) continue;
    const dx=x-car.x, dz=z-car.z, d=Math.hypot(dx,dz);
    const hidden=(dx*fx+dz*fz)/d<-.2 || losBlocked(car.x,car.z,x,z); if(!hidden && d<380) continue;
    let nb0=1e9; for(const o of TRAFFIC.cars) if(o.active) nb0=Math.min(nb0,Math.hypot(o.x-x,o.z-z)); if(nb0<50) continue;
    const A=G.adj[n], nb=A[((Math.random()*A.length/2)|0)*2];
    T.gone=false; T.trailer=Math.random()<.55; T.fill=T.trailer && Math.random()<.5? .6+Math.random()*.4 : 0;
    T.x=x; T.z=z; T.h=Math.atan2(z-G.Z[nb],x-G.X[nb]);
    if(!farmStartRoad(T, n, nb)) continue;
    const P=T.pts; T.pts.shift(); P[0].c=0; for(let k=1;k<P.length;k++) P[k].c=P[k-1].c+Math.hypot(P[k].x-P[k-1].x,P[k].z-P[k-1].z);
    if(P.length<2) continue;
    T.x=P[0].x; T.z=P[0].z; T.h=Math.atan2(P[1].z-P[0].z,P[1].x-P[0].x); T.v=4; T.y=surfaceH(T.x,T.z,groundH(T.x,T.z)).h;
    farmActivate(T); return true; }
  return false;
}
function farmActivate(T){
  dmgRepair(T.g); dmgRepair(T.tr.g); T.active=true; T.g.visible=true; T.tr.g.visible=T.trailer; T.steerA=0; T.stuckT=0;
  // vlečka rovno za traktorom
  const fx=Math.cos(T.h), fz=Math.sin(T.h);
  T.tF.x=T.x-fx*3.25; T.tF.z=T.z-fz*3.25; T.tR.x=T.tF.x-fx*3.3; T.tR.z=T.tF.z-fz*3.3; T.trY=T.y;
}
function farmDespawnTractor(T){ T.active=false; T.g.visible=false; T.tr.g.visible=false; T.pts=null; T.mode=null; if(T.C && T.C.tractor===T){ T.C.tractor=null; T.C.augerOut=false; } T.C=null; }
// prekážky pred traktorom na ceste (hráč, autá, autobusy) → vzdialenosť k zastaveniu
function farmRoadBlock(T){
  const fx=Math.cos(T.h), fz=Math.sin(T.h), rx=-fz, rz=fx;
  const ahead=(x,z,lat,from,to)=>{ const ax=x-T.x, az=z-T.z, al=ax*fx+az*fz, la=ax*rx+az*rz; return al>from && al<to && Math.abs(la)<lat ? al : null; };
  let blk=1e9;
  if(Math.abs(car.y-T.y)<2.5){ const a=ahead(car.x,car.z,2,-1,22); if(a!==null) blk=Math.min(blk,a-T.hl-T.cz-3); }
  for(const o of TRAFFIC.cars){ if(!o.active || o.pkd && !o.mv || Math.abs(o.x-T.x)>30 || Math.abs(o.z-T.z)>30) continue;
    if(Math.cos(o.h)*fx+Math.sin(o.h)*fz<.2) continue; const a=ahead(o.x,o.z,1.8,0,25); if(a!==null) blk=Math.min(blk,a-T.hl-o.hl-2); }
  for(const B of BUSES){ if(!B.active || Math.abs(B.x-T.x)>35 || Math.abs(B.z-T.z)>35) continue; const a=ahead(B.x,B.z,2.2,-2,30); if(a!==null) blk=Math.min(blk,a-T.hl-(typeof BUS_L!=='undefined'? BUS_L/2 : 6)-2); }
  for(const o of FARM.tractors){ if(o===T || !o.active || o.mode!=='road' || Math.abs(o.x-T.x)>30 || Math.abs(o.z-T.z)>30) continue;
    if(Math.cos(o.h)*fx+Math.sin(o.h)*fz<.2) continue; const a=ahead(o.x,o.z,1.8,0,25); if(a!==null) blk=Math.min(blk,a-T.hl-o.hl-2); }
  if(typeof truckBodies==='function') for(const o of truckBodies()){ if(Math.abs(o.x-T.x)>45 || Math.abs(o.z-T.z)>45) continue;   // kamión s návesom
    if(Math.cos(o.h)*fx+Math.sin(o.h)*fz<.2) continue; const a=ahead(o.x,o.z,2.2,0,32); if(a!==null) blk=Math.min(blk,a-T.hl-o.hl-2.5); }
  return blk;
}
function farmTractorRoad(T, dt){
  const P0=farmPointAt(T.pts, T.s); let vT=T.pts[P0.i].v;
  for(let j=P0.i;j<T.pts.length && T.pts[j].c-T.s<30;j++) vT=Math.min(vT, Math.sqrt(T.pts[j].vmax**2+3*Math.max(0,T.pts[j].c-T.s)));
  const blk=farmRoadBlock(T); if(blk<1e8) vT=Math.min(vT, Math.max(0,blk*.8));
  { const sl=sigLimit(T.x,T.z,T.h,T.hl+T.cz,T.v); if(sl<vT) vT=sl<.6? 0 : sl; }   // červená (signals.js)
  T.v+=Math.max(-4*dt, Math.min(1.2*dt, vT-T.v)); T.s+=T.v*dt;
  if(T.v<.3) T.stuckT+=dt; else T.stuckT=0;
  while(T.pts[T.pts.length-1].c-T.s<50) if(!farmTractorExtend(T)) break;
  const rem=T.pts[T.pts.length-1].c-T.s; if(rem<1) T.v=0;
  while(T.pts.length>3 && T.pts[1].c<T.s-15) T.pts.shift();
  const F=farmPointAt(T.pts, T.s), k=1-Math.exp(-dt*6); T.x+=(F.x-T.x)*k; T.z+=(F.z-T.z)*k;
  const Q=farmPointAt(T.pts, T.s+3), th=Math.atan2(Q.z-T.z,Q.x-T.x), d=Math.atan2(Math.sin(th-T.h),Math.cos(th-T.h));
  T.steerA=Math.max(-.6,Math.min(.6,d*1.5)); T.h+=d*Math.min(1,dt*4);
  T.y+=(surfaceH(T.x,T.z,T.y).h-T.y)*Math.min(1,dt*10);
}

/* ---------- traktor na poli: čaká bokom, príde vedľa kombajnu, preberá zrno, plný odíde na cestu ---------- */
// jazda k cieľu (bod, rýchlosť) ako bicykel s polomerom otáčania ~5 m
function farmSeek(T, tx, tz, vmax, dt){
  const dx=tx-T.x, dz=tz-T.z, d=Math.hypot(dx,dz);
  const th=Math.atan2(dz,dx), e=Math.atan2(Math.sin(th-T.h),Math.cos(th-T.h));
  const vT=Math.min(vmax, Math.sqrt(2.2*Math.max(0,d-.3)))*(Math.abs(e)>1.2? .45 : 1);
  T.v+=Math.max(-3*dt, Math.min(1.5*dt, vT-T.v));
  const wmax=Math.max(.15,T.v/5); T.h+=Math.max(-wmax*dt, Math.min(wmax*dt, e*2));
  T.steerA=Math.max(-.6,Math.min(.6,e*1.2));
  T.x+=Math.cos(T.h)*T.v*dt; T.z+=Math.sin(T.h)*T.v*dt;
  return d;
}
// miesto čakania: bokom od pásu kombajnu na už dožatej strane (−v)
function farmWaitSpot(C, T){
  const F=C.F, off=18+Math.random()*8;
  const x=T? T.x : C.x, z=T? T.z : C.z;
  return { x:x-F.vx*off*(T? .5 : 1), z:z-F.vz*off*(T? .5 : 1), h:C.h };
}
function farmTractorFieldSpawn(T, C){
  const w=farmWaitSpot(C); if(!farmHidden(w.x,w.z)) return false;
  T.trailer=true; T.fill=0; T.mode='field'; T.fs='wait'; T.wt=6+Math.random()*10; T.x=w.x; T.z=w.z; T.h=C.h; T.v=0; T.y=groundH(T.x,T.z);
  T.wx=w.x; T.wz=w.z; T.via=true; T.gone=false; C.tractor=T; T.C=C; farmActivate(T); return true;
}
function farmTractorField(T, C, dt){
  const fx=Math.cos(C.h), fz=Math.sin(C.h), lx=Math.sin(C.h), lz=-Math.cos(C.h);
  // ústie šneka vľavo od kombajnu; vlečka pod ním → zadná náprava traktora 5,2 m pred ústím
  const tipX=C.x+lx*(FARM_AUGER_P.x+FARM_AUGER_L)+fx*FARM_AUGER_P.z, tipZ=C.z+lz*(FARM_AUGER_P.x+FARM_AUGER_L)+fz*FARM_AUGER_P.z;
  const sx=tipX+fx*5.25, sz=tipZ+fz*5.25;
  if((!C.active || C.done) && T.fs!=='toRoad' && !T.gone) farmTractorLeave(T, C);
  if(T.fs==='wait'){ T.wt-=dt; farmSeek(T, T.wx, T.wz, 3, dt);
    if(T.wt<=0 && C.cutting && C.laneRem>110) T.fs='join'; }
  else if(T.fs==='join'){
    // najprv za miesto vedľa kombajnu, potom vedľa (nekrižuje kombajn)
    const ax=sx-fx*14, az=sz-fz*14, dA=Math.hypot(ax-T.x,az-T.z), dS=Math.hypot(sx-T.x,sz-T.z);
    if(T.via!==false && dA>5 && dS>8) farmSeek(T, ax, az, 4.5, dt); else { T.via=false; farmSeek(T, sx+fx*3, sz+fz*3, Math.max(2,C.v+1.5), dt); }
    if(Math.hypot(sx-T.x,sz-T.z)<1.8){ T.fs='unload'; T.ut=0; }
    if(C.laneRem<30){ T.fs='wait'; T.via=true; const w=farmWaitSpot(C,T); T.wx=w.x; T.wz=w.z; T.wt=3+Math.random()*4; } }
  else if(T.fs==='unload'){
    // drží miesto: rýchlosť kombajnu + doťahovanie pozdĺžnej chyby
    const ex=(sx-T.x)*fx+(sz-T.z)*fz;
    farmSeek(T, sx+fx*4, sz+fz*4, Math.max(0,C.v+ex*.6), dt);
    C.augerOut=true; T.ut+=dt;
    if(C.augerA>.97) T.fill=Math.min(1,T.fill+dt/45);
    if(T.fill>=1 || C.laneRem<28 || Math.hypot(sx-T.x,sz-T.z)>6){
      C.augerOut=false; T.via=true;
      if(T.fill>.9) farmTractorLeave(T, C);
      else { T.fs='wait'; const w=farmWaitSpot(C,T); T.wx=w.x; T.wz=w.z; T.wt=3+Math.random()*5; } } }
  else if(T.fs==='toRoad'){
    const G=TRAFFIC.G, d=farmSeek(T, G.X[T.rn], G.Z[T.rn], 4.5, dt);
    if(d<4){ const A=G.adj[T.rn]; let prev=-1, bc=-2;
      for(let k=0;k<A.length;k+=2){ const b=A[k], dx=G.X[T.rn]-G.X[b], dz=G.Z[T.rn]-G.Z[b], l=Math.hypot(dx,dz)||1, c=(dx*Math.cos(T.h)+dz*Math.sin(T.h))/l; if(c>bc){ bc=c; prev=b; } }
      if(C.tractor===T) C.tractor=null;
      if(!farmStartRoad(T, T.rn, prev)) farmDespawnTractor(T); } }
  T.y+=(groundH(T.x,T.z)-T.y)*Math.min(1,dt*6);
}
function farmTractorLeave(T, C){
  C.augerOut=false;
  const G=TRAFFIC.G, n=TRAFFIC.ok? nearestNode(T.x,T.z,G) : -1;
  if(n<0 || inCity(G.X[n],G.Z[n],80) || Math.hypot(G.X[n]-T.x,G.Z[n]-T.z)>400){ T.fs='wait'; T.wt=1e9; T.gone=true; return; }   // ostane stáť, zmizne mimo dohľadu
  T.fs='toRoad'; T.rn=n;
}

/* ---------- vlečka: oje sleduje ťažné zariadenie, telo prednú nápravu ---------- */
function farmTrailerStep(T, dt){
  const fx=Math.cos(T.h), fz=Math.sin(T.h), hx=T.x-fx*1.02, hz=T.z-fz*1.02;
  let dx=hx-T.tF.x, dz=hz-T.tF.z, l=Math.hypot(dx,dz)||1; T.tF.x=hx-dx/l*2.23; T.tF.z=hz-dz/l*2.23;
  const hF=Math.atan2(dz,dx);
  dx=T.tF.x-T.tR.x; dz=T.tF.z-T.tR.z; l=Math.hypot(dx,dz)||1; T.tR.x=T.tF.x-dx/l*3.3; T.tR.z=T.tF.z-dz/l*3.3;
  const hB=Math.atan2(dz,dx), Tr=T.tr, road=T.mode==='road';
  const yF=road? surfaceH(T.tF.x,T.tF.z,T.y).h : groundH(T.tF.x,T.tF.z), yR=road? surfaceH(T.tR.x,T.tR.z,T.y).h : groundH(T.tR.x,T.tR.z);
  Tr.g.position.set(T.tF.x, yF, T.tF.z); Tr.g.rotation.order='YXZ'; Tr.g.rotation.set(-Math.atan2(yF-yR,3.3), Math.PI/2-hB, 0);
  Tr.front.rotation.y=-Math.atan2(Math.sin(hF-hB),Math.cos(hF-hB));
  const spin=T.v/.45*dt; for(const w of Tr.wheels) w.rotation.x+=spin;
  Tr.load.visible=T.fill>.01; Tr.load.scale.y=Math.max(.01,T.fill*1.05); Tr.load.position.y=1.18+T.fill*1.05/2;
  T.hB=hB;
}

/* ---------- hlavná slučka ---------- */
function updateFarm(dt, live){
  if(!FARM.ok) return;
  const jet=farmJet();
  // prepnutie auto ↔ stíhačka: stroje sa rozmiestnia znova (zo stíhačky viac kombajnov okolo letiska)
  if(jet!==FARM.jetMode){ FARM.jetMode=jet; for(const C of FARM.combines) if(C.active) farmCombineDespawn(C); for(const T of FARM.tractors) if(T.active) farmDespawnTractor(T);
    FARM.spawnT=0; FARM.initial=jet; }
  // v zime sa nežne: žiadne kombajny ani traktory s vlečkou pri nich, traktory na cestách ostávajú
  if(ZIM.on){ FARM.initial=false; for(const C of FARM.combines) if(C.active) farmCombineDespawn(C); for(const T of FARM.tractors) if(T.active && T.mode!=='road') farmDespawnTractor(T); }
  FARM.t+=dt;
  const on=typeof DN!=='undefined'? Math.max(0,Math.min(1,(DN.N-.25)/.4)) : 0;
  const nC=jet? FARM.combines.length : IS_TOUCH? 2 : 3, fog=farmFogFar(), far=jet? fog+900 : 1500;   // zo stíhačky zánik až ďaleko za miestom vzniku (fog+100…+600)
  if(live){
    // kombajny: vznik na poli mimo dohľadu, zánik ďaleko
    FARM.spawnT-=dt;
    if(FARM.initial){ for(const C of FARM.combines) if(!C.active) farmCombineSpawn(C, car.x, car.z, 300, 3500); FARM.initial=false; FARM.spawnT=1; }
    else if(!ZIM.on && FARM.spawnT<=0 && FARM.fields.length){ FARM.spawnT=jet? .5 : 3;
      const C=FARM.combines.slice(0,nC).find(C=>!C.active);
      if(C){ if(!jet){ // autom: radšej pred autom tesne za hranicou výhľadu (800 m), aby sa k nemu dalo dôjsť – predtým len mimo dohľadu,
          // teda väčšinou za autom, a hráč od neho odišiel; inak kdekoľvek 150–900 m mimo očí
          const hd=car.h+(Math.random()-.5)*1.8;
          if(!(Math.random()<.75 && farmCombineSpawn(C, car.x+Math.cos(hd)*900, car.z+Math.sin(hd)*900, 0, 220))) farmCombineSpawn(C, car.x, car.z, 150, 900); }
        else { // pred stíhačkou, kúsok za koncom hmly
          // (predtým stred fog+500 s polomerom 1 200 m – väčšina miest ležala za hranicou zániku fog+300 a kombajn hneď zmizol)
          const v=(FARM._nose||(FARM._nose=new THREE.Vector3())).set(0,0,1).applyQuaternion(JET.q), hd=Math.atan2(v.z,v.x)+(Math.random()-.5)*1.6, r=fog+350;
          farmCombineSpawn(C, car.x+Math.cos(hd)*r, car.z+Math.sin(hd)*r, 0, 250); } } }
    for(const C of FARM.combines){ if(!C.active) continue;
      const d=Math.hypot(C.x-car.x,C.z-car.z), hid= jet? d>fog+60 : !farmSeen(C.x,C.z);
      if(C.id>=nC || ((d>far || (C.done && d>300)) && hid)){ farmCombineDespawn(C); if(!jet) FARM.spawnT=8; continue; }
      farmCombineUpdate(C, dt);
      // vyprázdňovací šnek
      C.augerA+=Math.max(-dt/4, Math.min(dt/4, (C.augerOut? 1 : 0)-C.augerA)); }
    // traktory: pri kombajne (autom len prvý, zo stíhačky každý pri svojom kombajne), autom aj na ceste
    FARM.roadT-=dt;
    for(const T of FARM.tractors){
      if(!T.active){
        const C=FARM.combines[jet? T.id : 0];
        if(C && (jet || T.id===0) && C.active && C.wantTractor && !C.tractor && !C.done && (jet || Math.hypot(C.x-car.x,C.z-car.z)<900) && TRAFFIC.ok){ if(farmTractorFieldSpawn(T, C)) continue; }
        if(!jet && FARM.roadT<=0 && TRAFFIC.ok && FARM.tractors.filter(o=>o.active && o.mode==='road').length<1){ FARM.roadT=7; if(Math.random()<.45) farmTractorRoadSpawn(T); }
        continue; }
      const d=Math.hypot(T.x-car.x,T.z-car.z), hid= jet? d>fog+60 : !farmSeen(T.x,T.z,700);
      if(T.mode==='road'){
        if(d>(jet? fog+900 : 650) || (hid && (T.stuckT>15 || (inCity(T.x,T.z) && d>200)))){ farmDespawnTractor(T); continue; }
        farmTractorRoad(T, dt); }
      else {
        if(!T.C || ((d>far || (T.gone && d>200)) && hid)){ farmDespawnTractor(T); continue; }
        farmTractorField(T, T.C, dt); }
      if(T.trailer) farmTrailerStep(T, dt); }
  }
  // --- modely a svetlá ---
  // skutočný reflektor: najbližší kombajn do 400 m
  let nearC=null, nd=400; for(const C of FARM.combines){ if(!C.active) continue; const d=Math.hypot(C.x-car.x,C.z-car.z); if(d<nd){ nd=d; nearC=C; } }
  if(FARM.spot && !nearC) FARM.spot.intensity=0;
  for(const C of FARM.combines){ if(!C.active) continue;
    farmPose(C.g, C.x, C.y, C.z, C.h, 4.6, 3.0, C.y, false);
    if(live){ const sp=C.v*dt; for(let i=0;i<4;i++) C.wheels[i].rotation.x+=sp/(i<2? .82 : .56); if(C.cutting) C.reel.rotation.x+=dt*2.6; }
    for(const s of C.steer) s.rotation.y=-C.steerA*.8;
    C.auger.rotation.y=-Math.PI/2*(1-Math.cos(Math.PI*C.augerA))/2;
    // prúd zrna z ústia šneka do vlečky
    const T=C.tractor, flow=C.augerA>.97 && T && T.fs==='unload';
    C.stream.visible=flow;
    if(flow){ const tipY=FARM_AUGER_P.y-.35, bed=1.25+T.fill*1.05, len=Math.max(.3,tipY-bed);
      C.stream.position.set(FARM_AUGER_P.x+FARM_AUGER_L+.05, tipY-len/2, FARM_AUGER_P.z); C.stream.scale.set(1,len,1); }
    // maják: otáčajúci sa záblesk
    const fl=Math.pow(Math.max(0,Math.sin(FARM.t*7.5+C.id*1.3)),6);
    C.beacon.material.emissive.setRGB(fl*.9,fl*.4,0); C.bGlow.material.opacity=fl*(.35+.65*on);
    for(const s of C.lights) s.material.opacity=on*(s.userData.tail? .8 : 1);
    C.beamM.uniforms.uI.value=on*.16; C.beams.visible=on>.01;
    // svetelný kruh na poli (slabší, keď svieti aj skutočný reflektor)
    C.pool.visible=on>.01; C.poolM.opacity=on*(C===nearC? .25 : .55);
    // reflektor zo strechy kabíny – osvetlí pole pred lištou
    const fx=Math.cos(C.h), fz=Math.sin(C.h);
    if(C===nearC){ const L=FARM.spot;
      L.intensity=on*3.2; L.position.set(C.x+fx*2.7, C.y+3.9, C.z+fz*2.7); L.target.position.set(C.x+fx*20, C.y, C.z+fz*20); L.target.updateMatrixWorld(); }
    // prach a pleva zo zadku kombajnu (pri žatve), oblak pri lište
    if(live){ C.dustT-=dt;
      if(C.cutting && C.dustT<=0){ C.dustT=.18; const D=C.dust.find(D=>D.t>=D.life);
        if(D){ const back=Math.random()<.7, lx=Math.sin(C.h), lz=-Math.cos(C.h), o=back? -5.2 : 4.3, side=(Math.random()-.5)*(back? 1.6 : 3.8);
          D.x=C.x+fx*o+lx*side; D.z=C.z+fz*o+lz*side; D.y=C.y+(back? 1.3 : .6); D.t=0; D.life=back? 3.2 : 2;
          D.vx=fx*(back? -1.2 : .3)+(Math.random()-.5)*.6; D.vz=fz*(back? -1.2 : .3)+(Math.random()-.5)*.6; D.vy=.35+Math.random()*.3; D.s.visible=true; } }
      for(const D of C.dust){ if(D.t>=D.life){ D.s.visible=false; continue; } D.t+=dt; const u=D.t/D.life;
        D.x+=D.vx*dt; D.y+=D.vy*dt; D.z+=D.vz*dt; D.s.position.set(D.x,D.y,D.z); const sz=1.6+u*4.5; D.s.scale.set(sz,sz,1);
        D.s.material.opacity=.5*Math.sin(Math.PI*u)*(1-.6*on); } } }
  for(const T of FARM.tractors){ if(!T.active) continue;
    farmPose(T.g, T.x, T.y, T.z, T.h, 2.4, 1.7, T.y, T.mode==='road');
    if(live){ const sp=T.v*dt; for(let i=0;i<4;i++) T.wheels[i].rotation.x+=sp/(i<2? .74 : .5); }
    for(const s of T.steer) s.rotation.y=-T.steerA;
    const road=T.mode==='road' || T.fs==='toRoad', fl=road? Math.pow(Math.max(0,Math.sin(FARM.t*6.8+T.id)),6) : 0;
    T.beacon.material.emissive.setRGB(fl*.9,fl*.4,0); T.bGlow.material.opacity=fl*(.35+.65*on);
    T.lamp.emissive.setRGB(on,on*.95,on*.85);
    for(const s of T.lights) s.material.opacity=on*(s.userData.tail? .8 : 1);
    if(T.trailer) for(const s of T.tr.lights) s.material.opacity=on*.8;
    T.beamM.uniforms.uI.value=on*.22; T.beams.visible=on>.01; }
}

/* ---------- prekážky: kvádre strojov vo svetových súradniciach ---------- */
function farmBodies(){
  const out=[]; if(!FARM.ok) return out;
  const add=(x,z,h,cz,hl,hw,y,V)=>{ out.push({ x:x+Math.cos(h)*cz, z:z+Math.sin(h)*cz, h, hl, hw, y, V }); };
  for(const C of FARM.combines) if(C.active){ add(C.x,C.z,C.h,-.6,4.6,1.55,C.y,C); add(C.x,C.z,C.h,3.6,1.05,2.15,C.y,C); }
  for(const T of FARM.tractors){ if(!T.active) continue;
    add(T.x,T.z,T.h,T.cz,T.hl,T.hw,T.y,T);
    if(T.trailer && T.hB!==undefined) { add(T.tF.x,T.tF.z,T.hB,-1.75,2.75,1.2,T.y,T); out[out.length-1].tr=true; } }
  return out;
}
// zrážka hráča so strojmi: stroje sú ťažké a stoja pevne, auto sa odrazí
function farmCollide(){
  if(!FARM.ok) return;
  for(const b of farmBodies()){
    if(Math.abs(car.y-b.y)>3) continue;
    const fx=Math.cos(b.h), fz=Math.sin(b.h), dx=car.x-b.x, dz=car.z-b.z;
    if(dx*dx+dz*dz>(b.hl+3)**2) continue;
    const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, R=1.25;
    const cx=Math.max(-b.hl,Math.min(b.hl,lx)), cy=Math.max(-b.hw,Math.min(b.hw,ly));
    let nx=lx-cx, ny=ly-cy, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=b.hl-Math.abs(lx), py=b.hw-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx;
    car.x+=wx*push; car.z+=wz*push;
    const V=b.V, vx=Math.cos(V.h)*V.v, vz=Math.sin(V.h)*V.v, vn=(car.vx-vx)*wx+(car.vz-vz)*wz;
    if(vn>=0) continue;
    const bk=physBounce(1.4); car.vx-=vn*bk*wx; car.vz-=vn*bk*wz;   // ťažké vozidlo hráča sa neodrazí
    if(-vn>3) thud(Math.min(1,-vn/14)); dmgBody(b,b.tr? V.tr.g : V.g,cx,cy,wx,wz,-vn*.5,b.y);
    if(-vn>2 && V.v!==undefined){ V.v*=.3; if(V.isCombine) V.waitT=2; }
  }
}

/* ---------- stíhačka: náraz do stroja a zásah raketou ---------- */
function farmObstacleAt(x,y,z){
  if(!FARM.ok) return null;
  for(const b of farmBodies()){ if(y>b.y+(b.V.isCombine? 4.2 : 3)) continue;
    const dx=x-b.x, dz=z-b.z, fx=Math.cos(b.h), fz=Math.sin(b.h);
    if(Math.abs(dx*fx+dz*fz)<b.hl+.5 && Math.abs(-dx*fz+dz*fx)<b.hw+.5) return { kind:'farm', V:b.V }; }
  return null;
}
// raketa vybuchla pri stroji (do 6 m) – stroj zmizne vo výbuchu (vráti true, ak niečo zasiahla)
function farmWreckNear(x,z){
  if(!FARM.ok) return false; let hit=false;
  for(const b of farmBodies()){ const dx=x-b.x, dz=z-b.z, fx=Math.cos(b.h), fz=Math.sin(b.h);
    if(Math.abs(dx*fx+dz*fz)>b.hl+6 || Math.abs(-dx*fz+dz*fx)>b.hw+6) continue;
    const V=b.V; if(!V.active) continue; hit=true;
    if(V.isCombine){ if(V.tractor) V.tractor.gone=true; V.tractor=null; farmCombineDespawn(V); } else farmDespawnTractor(V); }
  return hit;
}
