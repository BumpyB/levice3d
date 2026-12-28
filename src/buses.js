'use strict';
// Levice 3D – autobusy Arriva na linkách MHD
/* ---------------- 7b. autobusy Arriva (NPC) ----------------
   Model podľa medzimestského/mestského autobusu (12 m, 2 nápravy) v tyrkysovom laku dopravcu
   (farby a nápis, nie logo). Jazdia vpravo po skutočných trasách liniek MHD Levice (OSM relácie route=bus),
   zastavujú na zastávkach svojej linky, na konečnej postoja a brzdia pred autom, chodcami aj iným autobusom. */
const BUS_N=5, BUS_L=12.1, BUS_W=2.55, BUS_H=3.05, BUS_AXF=3.4, BUS_AXR=-2.72, BUS_WB=6.12;
const BUSES=[];
let busNet=null, busGeo=null;
const BUS_TEAL='#13a6c6', BUS_TEAL_D='#0e8fb0', BUS_GLASS='#16222b';
// farebné schémy: 'city' = mestské elektrobusy (svetlomodré, čierna predná maska, batérie na streche),
// 'region' = prímestské (krémové čelo, tyrkysové boky s oblúkom a žltou linkou) – model je rovnaký, mení sa len farba
const BUS_SCHEMES={
  city:  { body:'#2fa8de', roof:0x6cc3ea, unit:0xeef2f4, unitL:5.2, stripe:'#f2c230', mask:'#16191c', logo:'#ffffff', cream:null },
  region:{ body:'#127f8a', roof:0x1a8f9a, unit:0x1a8f9a, unitL:3.4, stripe:'#e6a817', mask:null, logo:'#2b3138', cream:'#ece6d3' } };
function busTextures(kind){
  const S=BUS_SCHEMES[kind];
  const mk=(w,h,f)=>{ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('2d');
    // okná (výplň BUS_GLASS) sa zapíšu aj do masky – v noci svietia (daynight.js)
    const mc=document.createElement('canvas'); mc.width=w; mc.height=h; const mg=mc.getContext('2d'); mg.fillStyle='#000'; mg.fillRect(0,0,w,h); mg.fillStyle='#fff';
    const fr=g.fillRect.bind(g); g.fillRect=(x,y,ww,hh)=>{ if(g.fillStyle===BUS_GLASS) mg.fillRect(x+2,y+2,ww-4,hh-4); fr(x,y,ww,hh); };
    f(g,w,h); delete g.fillRect;
    const t=new THREE.CanvasTexture(cv); t.dnMask=new THREE.CanvasTexture(mc); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; };
  const PXM=1024/BUS_L, PYM=256/BUS_H;                     // px na meter (bok)
  const X=m=>m*PXM, Y=m=>256-m*PYM;                         // m od zadku / od spodku
  const side=(g,right)=>{
    const fx=m=> right? X(m) : 1024-X(m);                   // pravý bok: predok vpravo; ľavý bok: predok vľavo
    g.fillStyle=S.body; g.fillRect(0,0,1024,256);
    g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(0,0,1024,Y(2.85));                      // svetlejšia strecha
    if(S.cream){   // prímestský: krémový predok boku s oblúkom (ako čelo), biely lem
      g.fillStyle='#ffffff'; g.beginPath(); g.moveTo(fx(BUS_L),Y(3.1)); g.lineTo(fx(BUS_L-2.6),Y(3.1)); g.bezierCurveTo(fx(BUS_L-1.4),Y(2.2),fx(BUS_L-1.9),Y(1.1),fx(BUS_L-.3),Y(.35)); g.lineTo(fx(BUS_L),Y(.35)); g.fill();
      g.fillStyle=S.cream; g.beginPath(); g.moveTo(fx(BUS_L),Y(3.1)); g.lineTo(fx(BUS_L-2.35),Y(3.1)); g.bezierCurveTo(fx(BUS_L-1.2),Y(2.2),fx(BUS_L-1.65),Y(1.1),fx(BUS_L-.15),Y(.35)); g.lineTo(fx(BUS_L),Y(.35)); g.fill(); }
    // pás okien
    g.fillStyle=BUS_GLASS; g.fillRect(Math.min(fx(.25),fx(BUS_L-.9)),Y(2.78),Math.abs(fx(BUS_L-.9)-fx(.25)),Y(1.05)-Y(2.78));
    g.fillStyle='rgba(120,170,200,.18)'; for(let k=0;k<7;k++){ const m=1+k*1.55; g.fillRect(Math.min(fx(m),fx(m+.7)),Y(2.7),Math.abs(fx(m+.7)-fx(m)),Y(1.2)-Y(2.7)); }
    g.fillStyle='rgba(0,0,0,.45)'; for(let k=1;k<7;k++){ const m=.25+k*1.55; g.fillRect(fx(m)-2,Y(2.78),4,Y(1.05)-Y(2.78)); }   // stĺpiky
    // žltá linka (elektrobus pod oknami, prímestský nižšie nad podbehmi)
    g.fillStyle=S.stripe; const ys=S.cream? .82 : 1.0, xe=S.cream? BUS_L-1.7 : BUS_L, xa=Math.min(fx(0),fx(xe)), xb=Math.max(fx(0),fx(xe));
    g.fillRect(xa,Y(ys)-3,xb-xa,5);
    // podbehy
    g.fillStyle='#1a2026'; for(const ax of [BUS_L/2+BUS_AXF, BUS_L/2+BUS_AXR]){ g.beginPath(); g.arc(fx(ax),Y(.45),X(.72),Math.PI,0); g.fill(); g.fillRect(fx(ax)-X(.72),Y(.45),X(1.44),Y(0)-Y(.45)); }
    // dvere (len pravý bok): predné pred prednou nápravou, stredné medzi nápravami
    if(right) for(const [a,b] of [[BUS_L-1.65,BUS_L-.45],[4.6,5.85]]){
      g.fillStyle='#0b1116'; g.fillRect(fx(a),Y(2.82),fx(b)-fx(a),Y(.32)-Y(2.82));
      g.fillStyle='rgba(120,170,200,.25)'; g.fillRect(fx(a)+4,Y(2.7),(fx(b)-fx(a))/2-6,Y(.5)-Y(2.7)); g.fillRect(fx((a+b)/2)+2,Y(2.7),(fx(b)-fx(a))/2-6,Y(.5)-Y(2.7)); }
    // nápis
    g.fillStyle=S.cream? '#ffffff' : S.logo; g.font='700 30px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(S.cream? 'ARRIVA' : 'arriva', fx(BUS_L-6.4), Y(S.cream? 1.45 : .68));
    // spodná hrana a svetlá
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(0,Y(.42),1024,3);
    g.fillStyle='#ff8c1a'; for(const m of [2,6,9.5]) g.fillRect(fx(m)-3,Y(.62),6,5);
  };
  const front=mk(256,320,(g,w,h)=>{ const PX=256/BUS_W, PY=320/BUS_H, Y2=m=>320-m*PY;
    g.fillStyle=S.cream||S.body; g.fillRect(0,0,w,h);
    if(S.mask){ g.fillStyle=S.mask; g.fillRect(0,Y2(3.0),w,Y2(1.0)-Y2(3.0)); g.fillRect(0,Y2(.62),w,h-Y2(.62)); }   // elektrobus: čierna maska okolo skla a dole
    else{ g.fillStyle=S.body; g.beginPath(); g.moveTo(0,Y2(.75)); g.quadraticCurveTo(w/2,Y2(.3),w,Y2(.75)); g.lineTo(w,h); g.lineTo(0,h); g.fill(); }   // prímestský: tyrkysový nárazník
    g.fillStyle=BUS_GLASS; g.fillRect(10,Y2(2.95),w-20,Y2(1.15)-Y2(2.95));
    g.fillStyle='#05080b'; g.fillRect(18,Y2(2.9),w-36,Y2(2.55)-Y2(2.9));                           // tabuľa s cieľom
    g.fillStyle='rgba(140,190,220,.18)'; g.beginPath(); g.moveTo(30,Y2(2.5)); g.lineTo(120,Y2(2.5)); g.lineTo(60,Y2(1.25)); g.lineTo(20,Y2(1.25)); g.fill();
    g.fillStyle=S.mask? '#ffffff' : S.logo; g.font='700 28px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(S.mask? 'arriva' : 'ARRIVA', w/2, Y2(S.mask? 1.08 : .98));
    if(S.mask){ g.fillStyle=S.body; g.fillRect(0,Y2(.95),w,Y2(.62)-Y2(.95)); g.fillStyle='#ffffff'; g.font='800 22px Arial'; g.fillText('IVECO',w/2,Y2(.78)); }
    else{ g.fillStyle='#a9adb0'; g.fillRect(70,Y2(.72),w-140,Y2(.55)-Y2(.72)); }                   // maska
    g.fillStyle='#e8eef2'; g.fillRect(16,Y2(.68),46,Y2(.45)-Y2(.68)); g.fillRect(w-62,Y2(.68),46,Y2(.45)-Y2(.68));   // svetlomety
    g.fillStyle='#1b2026'; g.fillRect(0,Y2(.34),w,h-Y2(.34)); });
  const rear=mk(256,320,(g,w,h)=>{ const PY=320/BUS_H, Y2=m=>320-m*PY;
    g.fillStyle=S.body; g.fillRect(0,0,w,h);
    g.fillStyle=BUS_GLASS; g.fillRect(24,Y2(2.85),w-48,Y2(1.7)-Y2(2.85));
    g.fillStyle='#2a3036'; g.fillRect(40,Y2(1.4),w-80,Y2(.75)-Y2(1.4)); g.fillStyle='rgba(0,0,0,.35)'; for(let y=Y2(1.35);y<Y2(.8);y+=8) g.fillRect(44,y,w-88,3);   // mriežka
    g.fillStyle='#d01f26'; g.fillRect(8,Y2(1.6),20,Y2(.6)-Y2(1.6)); g.fillRect(w-28,Y2(1.6),20,Y2(.6)-Y2(1.6));
    g.fillStyle='#1b2026'; g.fillRect(0,Y2(.34),w,h-Y2(.34)); });
  return { right:mk(1024,256,(g)=>side(g,true)), left:mk(1024,256,(g)=>side(g,false)), front, rear };
}
// materiály karosérie podľa schémy (poradie ako busGeo.parts: pravý, ľavý, predok, zadok, strecha + strešná jednotka)
// boky a strecha obojstranne – cez čelné sklo aj okno šoféra je vidno do kabíny a bez toho by sme sa na vnútornej strane karosérie pozerali cez autobus von
function busSchemeMats(kind){
  const T=busTextures(kind), S=BUS_SCHEMES[kind], mat=(t,side)=>new THREE.MeshLambertMaterial({ map:t, emissiveMap:t.dnMask, emissive:0x000000, side:side||THREE.FrontSide });
  const DS=THREE.DoubleSide;
  return { body:[mat(T.right,DS),mat(T.left,DS),mat(T.front),mat(T.rear),new THREE.MeshLambertMaterial({ color:S.roof, side:DS })], unit:new THREE.MeshLambertMaterial({ color:S.unit }), unitL:S.unitL };
}
/* --- šofér prímestských liniek -------------------------------------------------------------
   „Typický šofér“: veľký pupok, oranžové tričko, slnečné okuliare, ľavá ruka von oknom a pravá na volante.
   Sedí vľavo (na Slovensku sa jazdí vpravo). Autobus mal dosiaľ čelné sklo aj okná len namaľované na plátne,
   kabína za nimi teda nebola vidno – otvor (BUS_WS, BUS_WK) zodpovedá presne namaľovanému sklu (BUS_GLASS),
   okolo neho ostáva namaľovaný rám a v otvore je priehľadné sklo. Okno šoféra ostáva otvorené – trčí z neho ruka. */
const BUS_WS={ x:1.16, yA:1.38, yB:2.58 };                  // otvor čelného skla: x od stredu, spodok a vrch (v súradniciach karosérie)
const BUS_WK={ zA:5.10, zB:3.535, yA:1.27, yB:2.30 };       // otvor okna šoféra (ľavý bok): predný/zadný okraj, spodok/vrch – okno stiahnuté pod pás, nad ním ostáva namaľované sklo
function busCabMat(c,em){ const m=new THREE.MeshLambertMaterial({ color:c, emissive:em||0 }); m.userData.shared=true; return m; }
// zlučovač dielov: viac geometrií podľa materiálu → jedno kreslenie na materiál (šofér má desiatky drobných dielov)
function busParts(){
  const L=[], m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), one=new THREE.Vector3(1,1,1), p=new THREE.Vector3();
  const add=(geo,mat,x,y,z,rx,ry,rz)=>{ e.set(rx||0,ry||0,rz||0); q.setFromEuler(e); p.set(x||0,y||0,z||0); m4.compose(p,q,one);
    const g=geo.index? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m4); L.push([g,mat]); geo.dispose(); };
  return {
    box(mat,w,h,d,x,y,z,rx,ry,rz){ add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,rx,ry,rz); },
    cyl(mat,r,len,seg,x,y,z,rx,ry,rz){ add(new THREE.CylinderGeometry(r,r,len,seg||8),mat,x,y,z,rx,ry,rz); },
    sph(mat,r,sx,sy,sz,x,y,z){ const g=new THREE.SphereGeometry(r,10,7); g.scale(sx||1,sy||1,sz||1); add(g,mat,x,y,z); },
    geo(g,mat,x,y,z,rx,ry,rz){ add(g,mat,x,y,z,rx,ry,rz); },
    // tyč medzi dvoma bodmi (ruka, stĺpik volantu)
    rod(mat,r,a,b,seg){ const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], l=Math.hypot(dx,dy,dz)||1;
      const g=new THREE.CylinderGeometry(r,r,l,seg||7), qq=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dx/l,dy/l,dz/l));
      m4.compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2), qq, one); const G=g.toNonIndexed(); G.applyMatrix4(m4); g.dispose(); L.push([G,mat]); },
    build(){ const by=new Map(); for(const [g,m] of L){ if(!by.has(m)) by.set(m,[]); by.get(m).push(g); }
      const out=[];
      for(const [mat,gs] of by){ let n=0; for(const g of gs) n+=g.attributes.position.count;
        const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2); let o=0;
        for(const g of gs){ const c=g.attributes.position.count; P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3);
          if(g.attributes.uv) U.set(g.attributes.uv.array,o*2); o+=c; g.dispose(); }
        const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.BufferAttribute(P,3));
        G.setAttribute('normal',new THREE.BufferAttribute(N,3)); G.setAttribute('uv',new THREE.BufferAttribute(U,2));
        G.computeBoundingSphere(); G.userData.shared=true; out.push({ geo:G, mat }); }
      L.length=0; return out; } };
}
// materiály kabíny a šoféra (zdieľajú ich všetky autobusy)
function busCabMats(){
  return { trim:busCabMat(0x24282e),                        // palubovka, sedadlo, volant, podlaha
    panel:busCabMat(0x8e959c),                              // vnútorná stena za kabínou (cez okno šoféra nie je vidno až na druhú stranu)
    shirt:busCabMat(0xef7417,0x331000),                     // oranžové tričko – mierny žiarivý základ, aby bol šofér vidno aj v noci
    skin:busCabMat(0xe0b189,0x241a0e),
    dark:busCabMat(0x191c20) };                             // nohavice, topánky, vlasy, okuliare, fúziky
}
// kabína: podlaha, palubovka, sedadlo, volant – je v každom autobuse (cez sklo nie je vidno do podvozku)
function busCabParts(M){
  const P=busParts(), D=.62;   // D = súradnica x sedadla šoféra (vľavo, na Slovensku sa jazdí vpravo)
  P.box(M.trim, 2.36,.16,3.30, 0,.54,4.30);          // podlaha kabíny (až po čelnú stenu)
  P.box(M.trim, 2.36,.92,.60, 0,1.00,5.35);          // palubovka tesne za čelným sklom, hornou hranou vyčnieva spod okna
  P.box(M.panel, 2.50,2.54,.10, 0,1.77,2.95);        // stena za kabínou (cez okno nie je vidno cez celý autobus)
  P.box(M.trim, .16,.34,.16, D,.76,3.72);            // vzpera sedadla
  P.box(M.trim, .52,.18,.58, D,.96,3.82);            // sedák
  P.box(M.trim, .52,.80,.16, D,1.45,3.42, -.10,0,0); // operadlo
  P.box(M.trim, .30,.26,.14, D,1.92,3.34, -.10,0,0); // opierka hlavy
  P.rod(M.trim,.055,[D,1.34,5.10],[D,1.50,4.80],8);  // stĺpik volantu
  P.geo(new THREE.TorusGeometry(.21,.032,5,16), M.trim, D,1.58,4.84, 1.15,0,0);  // obeh volantu (nakloňený ako v autobuse)
  P.cyl(M.trim,.07,.07,10, D,1.58,4.86, 1.15+Math.PI/2,0,0);                     // stred volantu
  P.rod(M.dark,.02,[.15,2.99,5.62],[.15,2.56,5.66]); // záves vnútorného zrkadielka
  P.box(M.dark,.32,.12,.05, .15,2.48,5.66, -.15,0,0);
  return P.build();
}
// šofér: nohy pod volantom, oranžové tričko s pupkom, slnečné okuliare, fúziky, ľavá ruka von oknom
function busDriverParts(M){
  const P=busParts(), D=.62;
  P.box(M.dark,.46,.32,.42, D,1.18,3.88);            // kolená
  for(const sx of [-.15,.15]){
    P.box(M.dark,.20,.22,.56, D+sx,1.20,4.28);       // stehná
    P.box(M.dark,.18,.50,.20, D+sx,.93,4.60);        // holené
    P.box(M.dark,.19,.13,.34, D+sx,.70,4.72); }      // topánky
  P.box(M.shirt,.52,.54,.38, D,1.58,3.82, -.08,0,0); // trup
  for(const sx of [-.30,.30]) P.sph(M.shirt,.145, 1,1,1, D+sx,1.78,3.78);        // plecia
  P.sph(M.shirt,.30, 1.12,1.00,1.06, D,1.42,4.02);   // pupok – prehnutý cez volant, spodkom presahuje palubovku
  P.cyl(M.skin,.075,.18,8, D,1.90,3.80);             // krk
  P.sph(M.skin,.17, 1,1.05,1, D,2.06,3.84);          // hlava
  P.box(M.dark,.32,.12,.26, D,2.15,3.74);            // vlasy (cez čelo ako čiapka)
  P.box(M.dark,.30,.075,.07, D,2.09,4.01);           // slnečné okuliare
  for(const sx of [-.15,.15]) P.box(M.dark,.03,.04,.15, D+sx,2.08,3.90);         // strannice
  P.box(M.dark,.11,.035,.05, D,1.985,4.02);          // fúziky
  // pravá ruka na volante
  P.rod(M.shirt,.085,[D-.30,1.78,3.78],[D-.40,1.50,4.18]);
  P.rod(M.skin,.062,[D-.40,1.50,4.18],[D-.19,1.55,4.78]);
  P.sph(M.skin,.075, 1,1,1, D-.18,1.56,4.82);        // dlaň na obehu
  // ľavá ruka: loket na spodnom ráme okna, predlaktie aj dlaň trčia von z karosérie
  P.rod(M.shirt,.085,[D+.30,1.78,3.78],[1.16,1.34,4.02]);
  P.rod(M.skin,.06,[1.16,1.34,4.02],[1.42,1.18,4.50]);
  P.sph(M.skin,.07, 1,1,1, 1.43,1.16,4.55);
  return P.build();
}
function buildBusGeometry(){
  const dark=new THREE.MeshLambertMaterial({ color:0x1b1f24 });
  // telo: 4 boky + strecha, vlastné UV (pravý bok = −x, predok = +z); otvory skiel sú vyrezané, textúra sa vzorkuje po metroch
  const hw=BUS_W/2, hl=BUS_L/2, y0=.32, y1=BUS_H;
  const VV=y=>(y-y0)/(y1-y0);                                   // UV zvislo: spodok plecha (y0) je spodok textúry
  const quad=(p0,p1,p2,p3,uv)=>{ const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...p0,...p1,...p2, ...p0,...p2,...p3],3));
    const u=uv||[[0,0],[1,0],[1,1],[0,1]];
    g.setAttribute('uv',new THREE.Float32BufferAttribute([...u[0],...u[1],...u[2], ...u[0],...u[2],...u[3]],2));
    g.computeVertexNormals(); return g; };
  // viac štvoruholníkov jedného boku do jednej siete (jedno kreslenie za bok)
  const merge=list=>{ let n=0; for(const g of list) n+=g.attributes.position.count;
    const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2); let o=0;
    for(const g of list){ const c=g.attributes.position.count; P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3);
      U.set(g.attributes.uv.array,o*2); o+=c; g.dispose(); }
    const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.BufferAttribute(P,3));
    G.setAttribute('normal',new THREE.BufferAttribute(N,3)); G.setAttribute('uv',new THREE.BufferAttribute(U,2));
    G.userData.shared=true; return G; };
  const FU=x=>(x+hw)/BUS_W, LU=z=>(hl-z)/BUS_L;                 // UV predku (od ľavého po pravý okraj) a ľavého boku (od predku po zadok)
  const fq=(x0,x1,ya,yb)=>quad([x0,ya,hl],[x1,ya,hl],[x1,yb,hl],[x0,yb,hl],   // predok: pohľad spredu má +x vpravo
    [[FU(x0),VV(ya)],[FU(x1),VV(ya)],[FU(x1),VV(yb)],[FU(x0),VV(yb)]]);
  const lq=(zA,zB,ya,yb)=>quad([hw,ya,zA],[hw,ya,zB],[hw,yb,zB],[hw,yb,zA],   // ľavý bok: zA je prednejší bod (+z)
    [[LU(zA),VV(ya)],[LU(zB),VV(ya)],[LU(zB),VV(yb)],[LU(zA),VV(yb)]]);
  const geos=[
    quad([-hw,y0,-hl],[-hw,y0,hl],[-hw,y1,hl],[-hw,y1,-hl]),     // pravý bok (pohľad zvonku: predok vpravo)
    merge([ lq(hl,-hl,y0,BUS_WK.yA), lq(hl,-hl,BUS_WK.yB,y1),   // ľavý bok s oknom šoféra vyrezaným z pásu okien
            lq(hl,BUS_WK.zA,BUS_WK.yA,BUS_WK.yB), lq(BUS_WK.zB,-hl,BUS_WK.yA,BUS_WK.yB) ]),
    merge([ fq(-hw,hw,y0,BUS_WS.yA), fq(-hw,hw,BUS_WS.yB,y1),   // predok (+z): rám okolo čelného skla
            fq(-hw,-BUS_WS.x,BUS_WS.yA,BUS_WS.yB), fq(BUS_WS.x,hw,BUS_WS.yA,BUS_WS.yB) ]),
    quad([hw,y0,-hl],[-hw,y0,-hl],[-hw,y1,-hl],[hw,y1,-hl]),      // zadok (−z): pohľad zozadu má −x vpravo
    quad([-hw,y1,-hl],[-hw,y1,hl],[hw,y1,hl],[hw,y1,-hl]) ];      // strecha
  // čelné sklo: priehľadná doska v otvore (vlastnosti skla ako kabína traktora v farm.js)
  const wsGlass=new THREE.PlaneGeometry(BUS_WS.x*2-.02, BUS_WS.yB-BUS_WS.yA-.02);
  wsGlass.translate(0,(BUS_WS.yA+BUS_WS.yB)/2,hl-.05); wsGlass.userData.shared=true;
  const wsMat=new THREE.MeshPhongMaterial({ color:0x2c3d48, specular:0xa9bcc8, shininess:80, transparent:true, opacity:.38, depthWrite:false, side:THREE.DoubleSide });
  wsMat.userData.shared=true; wsMat.name='glass';
  const panes=busPanes();
  const roofUnit=new THREE.BoxGeometry(1.7,.32,1); roofUnit.translate(0,BUS_H+.16,0);
  const ears=new THREE.BoxGeometry(.08,.5,.16);
  const wheel=new THREE.CylinderGeometry(.5,.5,.32,14); wheel.rotateZ(Math.PI/2);
  const hub=new THREE.CylinderGeometry(.24,.24,.34,10); hub.rotateZ(Math.PI/2);
  const CM=busCabMats();
  return { geos, roofUnit, ears, wheel, hub, dark, hubMat:new THREE.MeshLambertMaterial({ color:0xb9bec4 }),
    wsGlass, wsMat, panes, cab:busCabParts(CM), drv:busDriverParts(CM),
    schemes:{ city:busSchemeMats('city'), region:busSchemeMats('region') } };
}
// skryté tabule pred namaľovanými oknami (busTextures: m od zadku) – ukážu sa až rozbité; dvere a otvor okna šoféra ostávajú
function busPanes(){
  const X=BUS_W/2+.012, B=BUS_L/2, y0=1.05, y1=2.78, R=[], L=[], cut=[[4.6,5.85],[BUS_L-1.65,BUS_L-.45]];
  for(let k=0;k<7;k++){ const a=.25+k*1.55+(k? .025 : 0), b=k<6? .25+(k+1)*1.55-.025 : BUS_L-.9, q=(S,x,a,b)=>{ if(b-a>.25) S.push([[x,y0,a-B],[x,y0,b-B],[x,y1,b-B],[x,y1,a-B]]); };
    if(k<6) q(L,X,a,b); let u=a; for(const [c,d] of cut){ if(d<=u || c>=b) continue; q(R,-X,u,c); u=d; } q(R,-X,u,b); }
  return [R,L,[[[-1.036,1.7,-B-.012],[1.036,1.7,-B-.012],[1.036,2.85,-B-.012],[-1.036,2.85,-B-.012]]]].map(dmgPaneGeo);
}
function makeBusMesh(){
  const G=busGeo, grp=new THREE.Group(), body=new THREE.Group(); grp.add(body);
  const C=G.schemes.city, parts=G.geos.map((g,i)=>{ const me=new THREE.Mesh(g,C.body[i]); me.castShadow=true; body.add(me); return me; });
  const ru=new THREE.Mesh(G.roofUnit,C.unit); ru.castShadow=true; body.add(ru);
  // kabína (sklo, palubovka, sedadlo) je v každom autobuse; šoféra sadia len na prímestské linky (busScheme)
  const cab=new THREE.Group(); cab.add(new THREE.Mesh(G.wsGlass,G.wsMat));
  for(const p of G.cab) cab.add(new THREE.Mesh(p.geo,p.mat));
  const drv=new THREE.Group(); for(const p of G.drv) drv.add(new THREE.Mesh(p.geo,p.mat));
  drv.visible=false; body.add(cab,drv);
  for(const sx of [-1,1]){   // „uši" – spätné zrkadlá pred čelným sklom
    const e=new THREE.Mesh(G.ears,G.dark); e.position.set(sx*(BUS_W/2+.12),2.55,BUS_L/2+.18); e.rotation.z=sx*.25; body.add(e);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.35),G.dark); arm.position.set(sx*(BUS_W/2+.06),2.85,BUS_L/2+.05); body.add(arm); }
  for(const z of [BUS_AXF,BUS_AXR]) for(const sx of [-1,1]){
    const w=new THREE.Mesh(G.wheel,G.dark); w.position.set(sx*(BUS_W/2-.2),.5,z); grp.add(w);
    const h=new THREE.Mesh(G.hub,G.hubMat); h.position.set(sx*(BUS_W/2-.19),.5,z); grp.add(h); }
  for(const p of G.panes) dmgPane(body,p,0x16222b);
  grp.userData={ parts, ru, drv }; dmgMark(grp,'b',false,[drv]); busScheme(grp,'city'); dnBusGlow(grp);
  scene.add(grp); return grp;
}
// prefarbenie autobusu podľa linky (mestská = elektrobus, prímestská = staršia Arriva); strešná jednotka: batérie / klimatizácia
function busScheme(mesh, kind){
  const U=mesh.userData; if(U.kind===kind) return; U.kind=kind;
  const S=busGeo.schemes[kind]; U.parts.forEach((m,i)=>m.material=S.body[i]);
  U.ru.material=S.unit; U.ru.scale.z=S.unitL; U.ru.position.z= kind==='city'? 0 : 2.2;
  if(U.drv) U.drv.visible= kind==='region';   // šofér s pupkom patrí na prímestské linky, mestské elektrobusy ostávajú bez neho
}

/* --- linky MHD: trasy zo skutočných OSM relácií (route=bus) → jazdný pruh vpravo od osi cesty --- */
// rovnobežka s premenlivým odsadením (kladné = vpravo v smere jazdy), s pokosom v zákrutách
function offsetVar(pts, off){
  const n=pts.length, out=[];
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ dx0=dx1; dz0=dz1; } if(i===n-1){ dx1=dx0; dz1=dz0; }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz); let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    out.push({ x:pts[i].x+mx*off[i]*sc, z:pts[i].z+mz*off[i]*sc });
  }
  return out;
}
function lineAt(L,s){
  s=Math.max(0,Math.min(L.len,s)); let lo=0, hi=L.cum.length-1;
  while(hi-lo>1){ const m=(lo+hi)>>1; if(L.cum[m]<=s) lo=m; else hi=m; }
  const a=L.pts[lo], b=L.pts[hi], l=L.cum[hi]-L.cum[lo]||1, t=(s-L.cum[lo])/l;
  return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, dx:(b.x-a.x)/l, dz:(b.z-a.z)/l, i:lo };
}
// priemet bodu na trasu → { s, d (vzdialenosť), lat (+ vpravo) }
function lineProject(L,x,z){
  let best=null;
  for(let i=0;i<L.pts.length-1;i++){
    const a=L.pts[i], b=L.pts[i+1], q=segClosest(x,z,a.x,a.z,b.x,b.z);
    if(!best || q.d<best.d){ const l=L.cum[i+1]-L.cum[i]||1, dx=(b.x-a.x)/l, dz=(b.z-a.z)/l;
      best={ d:q.d, s:L.cum[i]+Math.hypot(q.x-a.x,q.z-a.z), lat:(x-q.x)*-dz+(z-q.z)*dx }; }
  }
  return best;
}
// prímestské linky (OSM ich pri dedinách nemá): zastávky v poradí (lat, lon); trasa medzi nimi A* po cestách bez poľných
// a vidieckych obslužných ciest; na tabuli len konečná (bez čísla linky); spiatočný smer = opačné poradie
// v Leviciach na Tureckom rade: smer von z mesta pri vežiakoch, smer do mesta pri zastávke „Turecký rad“ (bližšie k AS)
// obe pri označníku „Turecký rad“ (z OSM), každý smer na svojom páse delenej cesty
const REGION_TR_OUT=[48.218036,18.598943], REGION_TR_IN=[48.218036,18.598943];
const REGION_BUS_MAX=2;
const REGION_BUS_ROUTES=[
  { from:'Levice', to:'Tlmače', stops:[   // cez dediny: Hronské Kľačany – Starý Tekov – Veľké Kozmálovce – Tlmače
    { x:-1288, z:-3427, dir:'back' },                                                               // Hr. Kľačany ŽST (pri čakárni) – smer Levice
    { ...project(48.2468357,18.5811563), dir:'to' },                                               // Hr. Kľačany ŽST (za koľajnicami) – smer do dediny
    [48.2426131,18.5762368],[48.2405406,18.5705761],[48.2431925,18.5635148],                       // Hr. Kľačany: ul. M. Kukučína, nám. (záliv), č. d. 530
    [48.2441901,18.5412226],[48.2451624,18.5356582],[48.2485039,18.5303007],                       // Starý Tekov: Nová ulica, námestie, horný most
    [48.2688656,18.5394933],[48.2722734,18.5383161],                                               // Veľké Kozmálovce: dolný a horný koniec
    [48.2849034,18.5306379],[48.2898205,18.5306156] ],                                             // Tlmače: Tekovská ul., MsKS
    // záliv zastávky nám. namiesto hlavnej cesty, jazda vpravo: do Tlmáč (na západ) severne od prístrešku, do Levíc južne
    force:[[-2155,-2685],[-2163,-2690],[-2172,-2695.4],[-2190,-2695.6],[-2208,-2695.4],[-2219,-2691],[-2227,-2688]],
    forceBack:[[-2227,-2688],[-2215,-2688.2],[-2190,-2688],[-2168,-2687.6],[-2161,-2686.5],[-2155,-2685]] },
  { from:'Levice', to:'Tlmače', stops:[   // po Tlmačskej ceste bez zachádzania do dedín
    { x:-1288, z:-3427, dir:'back' },                                                               // Hr. Kľačany ŽST (pri čakárni) – smer Levice
    { x:-1315, z:-3489, dir:'to' },                                                                // Hr. Kľačany ŽST – smer Tlmače za križovatkou
    [48.2783208,18.5519635],[48.2902914,18.5415872] ] },                  // V. Kozmálovce Lesný závod, Tlmače aut. st. Tatravagónka
  // ďalšie obce: zastávky z OSM (highway=bus_stop), tretí prvok = meno obce na čakárni (regionVillageShelters);
  // poradie overené A* – vynechané zastávky na bočných vetvách, kam by autobus musel odbočiť a vracať sa
  { from:'Levice', to:'Veľký Ďur', stops:[
    [48.1962444,18.5427671,'Horná Seč'],                                                           // Horná Seč, Jednota
    [48.2021362,18.521001,'Kalná nad Hronom'],[48.1995459,18.5161384,'Kalná nad Hronom'],          // Kalná n. Hr., Jednota a ZŠ
    [48.2094388,18.4654273,'Veľký Ďur'],[48.2148049,18.4436323,'Veľký Ďur'] ] },                  // V. Ďur, Rohožnica a Horný Ďur
  { from:'Levice', to:'Malé Kozmálovce', stops:[
    [48.1962444,18.5427671],[48.2021362,18.521001],                                                // Horná Seč, Kalná n. Hr. Jednota
    [48.2351434,18.520757,'Nový Tekov'],[48.2450257,18.5197592,'Nový Tekov'],[48.2495733,18.5150263,'Nový Tekov'],   // Marušová, kult. dom, OcÚ
    [48.2735166,18.5100362,'Malé Kozmálovce'] ] },                                                 // M. Kozmálovce, Jednota
  { from:'Levice', to:'Starý Hrádok', stops:[
    [48.1672202,18.6615029,'Mýtne Ludany'],[48.1643315,18.6650725,'Mýtne Ludany'],                // M. Ludany RD a pošta
    [48.1512669,18.6372075,'Starý Hrádok'] ] },
  { from:'Levice', to:'Čajkov', stops:[
    [48.2492241,18.6032034,'Podlužany'],                                                           // Podlužany, PD
    [48.2666019,18.5964789,'Hronské Kosihy'],[48.2686598,18.5903479,'Hronské Kosihy'],             // H. Kosihy, nám. a Horná ul.
    [48.286382,18.597997,'Čajkov'] ] },
  { from:'Levice', to:'Drženice', stops:[
    [48.2792083,18.6414809,'Nová Dedina'],[48.2828739,18.6481288,'Nová Dedina'],[48.2877255,18.6557132,'Nová Dedina'],   // Opatová, Gondovo Dolinka a Jednota
    [48.2841638,18.6909576,'Drženice'],[48.286519,18.6957595,'Drženice'] ] },                     // Drženice, rázc. a obec
  { from:'Levice', to:'Hronský Beňadik', stops:[
    [48.2902914,18.5415872],                                                                       // Tlmače aut. st. (po Tlmačskej ceste)
    [48.3182086,18.5200315,'Kozárovce'],[48.345439,18.5588271,'Hronský Beňadik'] ] } ];            // Kozárovce nám., Hr. Beňadik nám.
// jednosmerná cesta: podľa data/oneway.js (OSM oneway, kruhové objazdy); bez dát odhad delenej cesty – pás, ktorý má súbežný pás
// s rovnakým menom a triedou po ľavej strane, je jednosmerný v smere bodov (jazda vpravo)
function busOneway(r){
  if(r._ow!==undefined) return r._ow;
  if(window.LEVICE_ONEWAY && r.id>0) return r._ow=LEVICE_ONEWAY[r.id]||0;   // skutočné značky OSM (tools/oneway.py); odhad nižšie len bez dát
  let L=0, Rr=0;
  if(r.name && RANK[r.hw]<=5) for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], l=Math.hypot(b.x-a.x,b.z-a.z); if(l<4) continue;
    const ux=(b.x-a.x)/l, uz=(b.z-a.z)/l, mx=(a.x+b.x)/2, mz=(a.z+b.z)/2;
    for(const sg of WORLD.roadGrid.query(mx,mz,[])){ const o=sg.road; if(!o || o===r || o.name!==r.name || RANK[o.hw]!==RANK[r.hw]) continue;   // protismerný pás má rovnakú triedu (nie obslužná cesta s rovnakým menom)
      const ol=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1, par=((sg.bx-sg.ax)*ux+(sg.bz-sg.az)*uz)/ol; if(Math.abs(par)<.9) continue;
      const q=segClosest(mx,mz,sg.ax,sg.az,sg.bx,sg.bz); if(q.d<5 || q.d>30) continue;
      const side=(q.x-mx)*-uz+(q.z-mz)*ux; if(par<0 && side<0) L++; else if(par<0 && side>0) Rr++; } }   // súbežný pás v protismere vľavo / vpravo
  return r._ow= L>=2 && L>3*Rr? 1 : Rr>=2 && Rr>3*L? -1 : 0;
}
function regionBusLines(){
  const out=[], AS=WORLD.busStation; if(!AS) return out;
  const G=buildRoadGraph(r=>r.hw!=='track' && (!(r.rural && r.hw==='service') || r.id===39975210), busOneway);   // + záliv zastávky v Kľačanoch; delené pásy jednosmerne
  // trasa cez body (A* po grafe), smer tam aj späť zvlášť – na delenej ceste ide každý smer svojím pásom
  const route=wp=>{ let nodes=[];
    for(let i=1;i<wp.length;i++){ const a=nearestNode(wp[i-1].x,wp[i-1].z,G), b=nearestNode(wp[i].x,wp[i].z,G), path=a>=0&&b>=0? roadPath(a,b,G,400000) : null;
      if(!path){ console.log('Prímestská linka: úsek '+i+' sa nenašiel'); return null; }
      nodes=nodes.concat(nodes.length? path.slice(1) : path); }
    const P=[]; for(const i of nodes){ const p={ x:G.X[i], z:G.Z[i] }; const q=P[P.length-1]; if(!q || Math.hypot(q.x-p.x,q.z-p.z)>.5) P.push(p); }
    return P; };
  for(const R of REGION_BUS_ROUTES){
    const wp=[{ x:AS.x, z:AS.z }].concat(R.stops.map(q=>Array.isArray(q)? project(q[0],q[1]) : q));   // { x, z, via:true } = len prejazdový bod (nie zastávka)
    let pts=route(wp), backRaw=route(wp.slice().reverse());
    if(!pts) continue;
    if(!backRaw) console.log('Prímestská linka '+R.to+': trasa späť sa nenašla – len smer tam');   // otočená trasa tam by na delenej ceste išla v protismere
    // úsek trasy medzi koncami vynútenej čiary (v poradí jazdy) ňou nahradí (záliv)
    const force=(P,FF)=>{ if(!FF) return P; const F=FF.map(([x,z])=>({ x, z })), near=f=>{ let bi=-1, bd=20; P.forEach((p,i)=>{ const d=Math.hypot(p.x-f.x,p.z-f.z); if(d<bd){ bd=d; bi=i; } }); return bi; };
      const ia=near(F[0]), ib=near(F[F.length-1]); return ia>=0 && ib>ia? P.slice(0,ia).concat(F, P.slice(ib+1)) : P; };
    const back=backRaw? force(backRaw, R.forceBack) : null; pts=force(pts, R.force);
    const stops=wp.slice(1).filter(q=>!q.via), tOut=project(...REGION_TR_OUT), tIn=project(...REGION_TR_IN);
    const sTo=stops.filter(q=>q.dir!=='back'), sBack=stops.filter(q=>q.dir!=='to');   // zastávky len pre jeden smer (dir)
    // zastávka Turecký rad len pre linky, ktoré idú okolo nej (inak by sa premietla na najbližšie miesto trasy – napr. križovatku)
    const near=(P,t)=>{ for(let i=1;i<P.length;i++) if(segClosest(t.x,t.z,P[i-1].x,P[i-1].z,P[i].x,P[i].z).d<40) return true; return false; };   // protismerný pás je ~22 m od bodu
    const tO=near(pts,tOut)? [tOut] : [], tI=back && near(back,tIn)? [tIn] : [];
    out.push({ ref:'', to:R.to, pts, stops:sTo.concat(tO), region:true, shelter:tO });
    if(back) out.push({ ref:'', to:R.from, pts:back, stops:sBack.concat(tI), region:true, shelter:tI });
  }
  return out;
}
function buildBusLines(){
  const raw=(WORLD.busLines||[]).concat(regionBusLines()); if(!raw.length) return null;
  const lines=[];
  for(const bl of raw){
    // odsadenie pruhu podľa šírky ulice pod trasou (vyhladené, aby autobus neskákal)
    const c=bl.pts;
    let off=c.map(p=>{ const nr=nearestRoad(p.x,p.z); const real=nr && nr.d<9 && nr.seg.road? roadLane(nr.seg.road) : null; return real!==null? real : nr && nr.d<9? Math.min(2.2, nr.seg.hw*.5) : 1.8; });
    for(let k=0;k<2;k++) off=off.map((o,i)=>(off[Math.max(0,i-1)]+o*2+off[Math.min(off.length-1,i+1)])/4);
    const pts=offsetVar(c, off), cum=[0];
    for(let i=1;i<pts.length;i++) cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
    const L={ ref:bl.ref, to:bl.to, pts, cum, len:cum[cum.length-1], stops:[], next:[], region:!!bl.region };
    if(L.len<150) continue;
    // najvyššia rýchlosť pri každom vrchole: trieda cesty + ostrosť zákruty (zmena smeru na ±8 m)
    L.vmax=new Float32Array(pts.length); L.vcls=new Float32Array(pts.length);
    for(let i=0;i<pts.length;i++){
      const nr=nearestRoad(c[i].x,c[i].z), main=nr && nr.d<9 && nr.seg.rank<=4;
      const p0=lineAt(L,cum[i]-8), p1=lineAt(L,cum[i]), p2=lineAt(L,cum[i]+8);
      const th=Math.abs(angWrap(Math.atan2(p2.z-p1.z,p2.x-p1.x)-Math.atan2(p1.z-p0.z,p1.x-p0.x)));
      const rural=nr && nr.d<9 && nr.seg.road && nr.seg.road.rural;
      L.vcls[i]=main? (rural? 19 : 12.5) : (rural? 11 : 8.5);                       // mimo mesta rýchlejšie (~70 km/h po hlavnej)
      L.vmax[i]=Math.min(L.vcls[i], th<.1? 99 : Math.max(3.6, Math.sqrt(22/th)));
    }
    // zastávky linky (nástupištia z relácie): predné dvere pri tabuli
    for(const st of bl.stops){ const q=lineProject(L,st.x,st.z); if(q && q.d<(bl.region? 60 : 30) && q.s>12 && q.s<L.len-4) L.stops.push(q.s-1.2); }   // prímestské: bod zastávky môže byť pri ceste (napr. ŽST)
    L.shelter=bl.shelter||null;
    L.stops.sort((a,b)=>a-b);
    lines.push(L);
  }
  // nadväznosť: trasa, ktorá začína tam, kde iná končí (okružné linky, pokračovanie)
  for(const L of lines){ const e=L.pts[L.pts.length-1], ed=lineAt(L,L.len-.1);
    for(const M of lines){ const q=M.pts[0], md=lineAt(M,.1);
      if(Math.hypot(q.x-e.x,q.z-e.z)<12 && ed.dx*md.dx+ed.dz*md.dz>.3) L.next.push(M); } }
  return { lines, total:lines.reduce((a,L)=>a+L.len,0) };
}
// tabuľa s číslom linky a cieľom (predné okno)
const busSignCache=new Map();
function busSignMat(ref,to){
  const key=ref+'|'+to; let m=busSignCache.get(key); if(m) return m;
  const cv=document.createElement('canvas'); cv.width=512; cv.height=80; const g=cv.getContext('2d');
  g.fillStyle='#05080b'; g.fillRect(0,0,512,80);
  g.fillStyle='#ffb21a'; g.textBaseline='middle'; g.font='700 58px "Segoe UI", Arial, sans-serif'; g.textAlign='left';
  g.fillText(ref,14,42); const nw= ref? g.measureText(ref).width+34 : 12;   // prímestská linka: len konečná
  const dest=to.replace(/^Levice,\s*/,''); let fs=40; g.font='600 '+fs+'px "Segoe UI", Arial, sans-serif';
  while(fs>18 && g.measureText(dest).width>512-nw-12){ fs-=2; g.font='600 '+fs+'px "Segoe UI", Arial, sans-serif'; }
  g.textAlign='center'; g.fillText(dest, nw+(512-nw)/2, 42);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  m=new THREE.MeshBasicMaterial({ map:t }); m.userData.glow=true; busSignCache.set(key,m); return m;   // LED tabuľa svieti aj v noci
}
function busSetLine(B,L){
  B.L=L; B.ns=0; busScheme(B.mesh, L.region? 'region' : 'city');
  if(!B.sign){ B.sign=new THREE.Mesh(new THREE.PlaneGeometry(BUS_W-.36,.34)); B.sign.position.set(0,2.725,BUS_L/2+.015); B.mesh.children[0].add(B.sign); }
  B.sign.material=busSignMat(L.ref,L.to);
}
// v noci jazdí v Leviciach a okolí len máloktorý autobus: noc najviac 2 (z toho 1 prímestský), súmrak/svitanie 3, cez deň všetky (BUS_N = 5)
function busNightCap(){ const L=typeof DN!=='undefined'? DN.L : 1; return L<.35? { all:2, region:1 } : L<.6? { all:3, region:1 } : { all:BUS_N, region:REGION_BUS_MAX }; }
// postaví autobus na linku L do dĺžky s
function busPlace(B, L, s){
  const p=lineAt(L,s); busSetLine(B,L);
  const nr=nearestRoad(p.x,p.z), rd=nr && nr.d<9 && nr.seg.road;
  Object.assign(B,{ s, v:0, active:true, stopT:0, layT:0, trail:[], y:rd && rd.deckH? deckAtRoad(rd,p.x,p.z) : groundH(p.x,p.z) });
  while(B.ns<L.stops.length && L.stops[B.ns]<s+2) B.ns++;
  // vlečka (poloha zadnej nápravy) – body po trase za predkom
  for(let k2=14;k2>=0;k2--){ const q=lineAt(L,s-k2*.6); B.trail.push({ x:q.x, z:q.z }); }
  B.x=p.x; B.z=p.z; B.h=Math.atan2(p.dz,p.dx); dmgRepair(B.mesh);
}
function busSpawn(B, nearCar){
  mpnDrop(B); const LS=busNet.lines, cap=busNightCap();
  if(BUSES.filter(o=>o!==B && o.active && mpnNear(o.x,o.z)).length>=cap.all){ B.active=false; return false; }
  for(let t=0;t<60;t++){
    let k=Math.random()*busNet.total, L=LS[0]; for(const M of LS){ if((k-=M.len)<=0){ L=M; break; } }   // dlhšie trasy častejšie
    const s=Math.random()*Math.max(1,L.len-40), p=lineAt(L,s), d=Math.hypot(p.x-car.x,p.z-car.z);
    if(nearCar && (d<220 || d>650) || mpnSees(p.x,p.z)) continue;
    if(BUSES.some(o=>o!==B && o.active && Math.hypot(o.x-p.x,o.z-p.z)<45)) continue;
    // prímestské linky premávajú zriedka: na každom smere linky najviac 1 autobus, spolu najviac REGION_BUS_MAX
    if(L.region && (BUSES.some(o=>o!==B && o.active && o.L===L) || BUSES.filter(o=>o!==B && o.active && o.L && o.L.region).length>=cap.region)) continue;
    busPlace(B,L,s); return true;
  }
  B.active=false; return false;
}
function initBuses(){
  busNet=buildBusLines(); if(!busNet || !busNet.lines.length){ busNet=null; return; }
  for(const L of busNet.lines) busLineCrossings(L);   // vopred pri načítaní, nie pri prvej jazde linky
  if(!busGeo) busGeo=buildBusGeometry();   // mohol ho už postaviť hrateľný autobus (busCarKit)
  buildBusStops();
  regionStopShelters();
  regionVillageShelters();
  for(let k=0;k<BUS_N;k++){ const B={ id:k, mesh:makeBusMesh() }; BUSES.push(B); busSpawn(B, k<4); }
  console.log('Autobusy: '+BUSES.filter(b=>b.active).length+' na '+busNet.lines.length+' trasách liniek ('+[...new Set(busNet.lines.map(L=>L.ref))].join(', ')+'), '+
    Math.round(busNet.total/1000)+' km, zastávok '+(WORLD.busStops||[]).length);
}
// plechové búdy na zastávkach prímestských liniek v Leviciach (Turecký rad): vpravo od trasy v smere jazdy, čelom k ceste
function regionStopShelters(){
  const done=[];
  for(const L of busNet.lines){ if(!L.shelter) continue;
    for(const st of L.shelter){
      const q=lineProject(L,st.x,st.z); if(!q) continue;
      const p=lineAt(L,q.s), rx=-p.dz, rz=p.dx, nr=nearestRoad(p.x,p.z), hw=nr&&nr.d<9? nr.seg.hw : 3.5;
      const c=nr&&nr.d<9? { x:nr.x, z:nr.z } : p, off=hw+2.6;
      let x=c.x+rx*off, z=c.z+rz*off;
      if(done.some(d=>Math.hypot(d.x-x,d.z-z)<5)) continue;           // spoločná zastávka viacerých liniek – len raz
      // označník z OSM na tej istej strane do 25 m → búda hneď za ním (inak vlastný označník)
      const pole=(WORLD.busStops||[]).filter(s=>s.px!==undefined && (s.px-c.x)*rx+(s.pz-c.z)*rz>0 && Math.hypot(s.px-x,s.pz-z)<25)
        .sort((a,b)=>Math.hypot(a.px-x,a.pz-z)-Math.hypot(b.px-x,b.pz-z))[0];
      if(pole){ x=pole.px+rx*1.9-p.dx*2.2; z=pole.pz+rz*1.9-p.dz*2.2; }
      done.push({ x, z });
      plechBuda(x, z, Math.atan2(-rx,-rz), 3.6, 1.6, 2.3, { open:true });
      if(!pole) klcStopSign(c.x+rx*(hw+.8)+p.dx*2.6, c.z+rz*(hw+.8)+p.dz*2.6, Math.atan2(-rx,-rz)); } }
}
// čakárne na zastávkach prímestských liniek v ďalších obciach (zastávka s menom obce; spoločná pre viac liniek len raz)
function regionVillageShelters(){
  const done=[];
  for(const R of REGION_BUS_ROUTES) for(const q of R.stops){
    if(!Array.isArray(q) || !q[2]) continue;
    const p=project(q[0],q[1]); if(done.some(d=>Math.hypot(d.x-p.x,d.z-p.z)<30)) continue; done.push(p);
    villageStop(q[0],q[1],q[2],false);
  }
}
// značky zastávok: stĺp + modro-biela tabuľa so symbolom autobusu + tabuľka s názvom
function buildBusStops(){
  const stops=WORLD.busStops||[]; if(!stops.length) return;
  const cv=document.createElement('canvas'); cv.width=128; cv.height=160; const g=cv.getContext('2d');
  g.fillStyle='#ffffff'; g.fillRect(0,0,128,160); g.fillStyle='#1d4f9c'; g.fillRect(6,6,116,116);
  g.fillStyle='#ffffff'; g.fillRect(26,40,76,44); g.fillStyle='#1d4f9c'; g.fillRect(32,46,28,16); g.fillRect(66,46,30,16);
  g.fillStyle='#ffffff'; g.beginPath(); g.arc(42,90,8,0,7); g.arc(86,90,8,0,7); g.fill();
  g.fillStyle='#1d4f9c'; g.font='700 22px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.fillText('BUS',64,148);
  const tex=new THREE.CanvasTexture(cv), signM=new THREE.MeshBasicMaterial({ map:tex, side:THREE.DoubleSide });
  const poleG=new THREE.CylinderGeometry(.04,.04,2.9,6); poleG.translate(0,1.45,0);
  const poleM=new THREE.MeshLambertMaterial({ color:0x8d949b }), signG=new THREE.PlaneGeometry(.6,.75);
  const poles=new THREE.InstancedMesh(poleG,poleM,stops.length), signs=new THREE.InstancedMesh(signG,signM,stops.length);
  poles.frustumCulled=signs.frustumCulled=false;
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1);
  stops.forEach((st,i)=>{
    const nr=nearestRoad(st.x,st.z); let ang=0, px=st.x, pz=st.z;
    if(nr){ const sg=nr.seg; ang=Math.atan2(sg.bz-sg.az,sg.bx-sg.ax); const dx=st.x-nr.x, dz=st.z-nr.z, d=Math.hypot(dx,dz)||1;
      const off=sg.hw+.9; px=nr.x+dx/d*off; pz=nr.z+dz/d*off; st.road=sg.road; st.side=Math.sign(dx*-Math.sin(ang)+dz*Math.cos(ang))||1; }
    st.px=px; st.pz=pz; const gy=groundH(px,pz);
    m4.compose(new THREE.Vector3(px,gy,pz), q.identity(), one); poles.setMatrixAt(i,m4);
    q.setFromAxisAngle(up,-ang); m4.compose(new THREE.Vector3(px,gy+2.45,pz), q, one); signs.setMatrixAt(i,m4);
  });
  poles.instanceMatrix.needsUpdate=signs.instanceMatrix.needsUpdate=true; scene.add(poles); scene.add(signs);
}

// priecestia na trase linky (priesečníky s koľajami, zoradené podľa polohy na trase) – pre každé miesto zastavenia čelom pred závorou
function busLineCrossings(L){
  if(L.xings) return L.xings; if(!CROSSINGS.groups.length) return [];
  // len koľaje, ktorých obdĺžnik zasahuje do obdĺžnika linky, a potom úseku (inak každý úsek linky × všetky koľaje mapy = ~20 ms, sekanie)
  const hits=[], P=L.pts, lb=bboxOf(L,1), near=WORLD.rails.filter(r=>{ const b=bboxOf(r,0); return b[0]<=lb[1] && b[1]>=lb[0] && b[2]<=lb[3] && b[3]>=lb[2]; });
  for(let i=1;i<P.length;i++){ const A=P[i-1], B=P[i], sl=Math.hypot(B.x-A.x,B.z-A.z); if(sl<1e-6) continue;
    for(const r of near){ if(r.bridge || r.deckH) continue;
      const b=r._bb; if(b[0]>Math.max(A.x,B.x) || b[1]<Math.min(A.x,B.x) || b[2]>Math.max(A.z,B.z) || b[3]<Math.min(A.z,B.z)) continue;
      for(let j=1;j<r.pts.length;j++){ const C=r.pts[j-1], D=r.pts[j];
        if(Math.max(C.x,D.x)<Math.min(A.x,B.x) || Math.min(C.x,D.x)>Math.max(A.x,B.x) || Math.max(C.z,D.z)<Math.min(A.z,B.z) || Math.min(C.z,D.z)>Math.max(A.z,B.z)) continue;
        const d=(B.x-A.x)*(D.z-C.z)-(B.z-A.z)*(D.x-C.x); if(Math.abs(d)<1e-9) continue;
        const t=((C.x-A.x)*(D.z-C.z)-(C.z-A.z)*(D.x-C.x))/d, u=((C.x-A.x)*(B.z-A.z)-(C.z-A.z)*(B.x-A.x))/d;
        if(t<0||t>1||u<0||u>1) continue;
        const x=A.x+(B.x-A.x)*t, z=A.z+(B.z-A.z)*t, rl=Math.hypot(D.x-C.x,D.z-C.z)||1, sin=Math.abs(d)/(sl*rl);
        let G=null, gd=25; for(const g of CROSSINGS.groups){ const e=Math.hypot(g.x-x,g.z-z); if(e<gd){ gd=e; G=g; } }
        if(G) hits.push({ s:L.cum[i-1]+sl*t, G, dd:Math.min(9, 2.6+1.5/Math.max(.25,sin)) }); } } }
  hits.sort((a,b)=>a.s-b.s); const out=[];
  for(const h of hits){ const st=h.s-h.dd-1.5-BUS_AXF, o=out[out.length-1];
    if(o && h.s-o.last<30){ o.last=h.s; if(!o.Gs.includes(h.G)) o.Gs.push(h.G); continue; }   // ďalšia koľaj toho istého priecestia
    out.push({ stop:st, last:h.s, Gs:[h.G] }); }
  return L.xings=out;
}

/* --- jazda --- */
function updateBuses(dt, live){
  if(!busNet) return;
  const cfx=Math.cos(car.h), cfz=Math.sin(car.h);
  // nad limit pre dennú dobu (v noci) zmizne autobus ďaleko od hráča (> 250 m – nevidno ho miznúť)
  const cap=busNightCap(); let nAct=BUSES.filter(o=>o.active && mpnNear(o.x,o.z)).length;
  if(nAct>cap.all) for(const B of BUSES){ if(nAct<=cap.all) break; if(B.active && !B.mpg && Math.hypot(B.x-car.x,B.z-car.z)>250 && mpnPrune(B.x,B.z)){ B.active=false; B.mesh.visible=false; nAct--; } }
  for(const B of BUSES){
    if(!B.active || !B.mpg && Math.hypot(B.x-car.x,B.z-car.z)>900 && !mpnKeep(B.x,B.z,900)){ if(live && Math.random()<.02) busSpawn(B,true); if(!B.active){ B.mesh.visible=false; continue; } }
    B.mesh.visible=true;
    if(B.mpg) mpnBus(B,dt);      // počíta ho iný hráč (mp-npc.js)
    else if(live){
      const L=B.L, P0=lineAt(L,B.s);
      // rýchlosť: trieda cesty + zákruty v najbližších 45 m (plynulé brzdenie pred nimi)
      let vT=L.vcls[P0.i];
      for(let j=P0.i;j>=0 && L.cum[j]>B.s-8;j--) vT=Math.min(vT, L.vmax[j]);          // práve prechádza zákrutou
      for(let j=P0.i+1;j<L.pts.length && L.cum[j]-B.s<45;j++) vT=Math.min(vT, Math.sqrt(L.vmax[j]*L.vmax[j]+3.2*Math.max(0,L.cum[j]-B.s)));
      const fx=Math.cos(B.h), fz=Math.sin(B.h), rx=-fz, rz=fx;
      const ahead=(x,z,lat,from,to)=>{ const ax=x-B.x, az=z-B.z, al=ax*fx+az*fz, la=ax*rx+az*rz; return al>from && al<to && Math.abs(la)<lat ? al : null; };
      // prekážky: hráčovo auto, chodci, iné autobusy
      let blk=1e9, byCar=false;
      if(Math.abs(car.y-B.y)<2.5){ const a=ahead(car.x,car.z,Math.min(2.3,BUS_W/2+CAR_HW+.4),-1,20); if(a!==null){ blk=Math.min(blk,a-BUS_AXF-3.2); byCar=a<12; } }
      for(const o of mpBodies()){ if(Math.abs(o.x-B.x)>30 || Math.abs(o.z-B.z)>30 || Math.abs(o.y-B.y)>2.5) continue; const a=ahead(o.x,o.z,BUS_W/2+Math.min(1,o.hw)+.4,-1,20+o.hl); if(a!==null) blk=Math.min(blk,a-BUS_AXF-o.hl-1.2); }   // ostatní hráči online
      // keď mu hráč stojí v ceste, šofér zatrúbi
      B.honkT=byCar? (B.honkT||0)+dt : 0;
      if(B.honkT>3){ B.honkT=-2; if(Math.hypot(B.x-car.x,B.z-car.z)<40) busHonk(); }
      for(const p of PEDS){ if(!p.active || Math.abs(p.x-B.x)>22 || Math.abs(p.z-B.z)>22) continue; const a=ahead(p.x,p.z,1.55,0,16); if(a!==null) blk=Math.min(blk,a-BUS_AXF-2.2); }   // len chodci vo vozovke (nie na chodníku vedľa)
      for(const o of BUSES){ if(o===B || !o.active || Math.abs(o.x-B.x)>30 || Math.abs(o.z-B.z)>30) continue;
        if(Math.cos(o.h)*fx+Math.sin(o.h)*fz<.3) continue;              // protiidúci (zákruta, úzky záliv) – minú sa, nečakajú na seba
        const a=ahead(o.x,o.z,2.2,1,28); if(a!==null) blk=Math.min(blk,a-BUS_L-2); }
      // železničné priecestie na trase linky: stojí pred závorou od začiatku blikania, kým sa závory úplne nezdvihnú (+1 s)
      // (brzdí plynulo z diaľky, ~3 m/s² – nie ako pred inými prekážkami, kde by pri vyššej rýchlosti prešiel za závoru)
      for(const X of busLineCrossings(L)){ const sb=X.stop-B.s; if(sb>90) break;
        if(sb<-4 || X.Gs.every(G=>G.upT>1)) continue;                       // už je na priecestí (vošiel pred blikaním) – dôjde z neho
        vT=Math.min(vT, Math.sqrt(6*Math.max(0,sb-.3))); }
      if(POLICE.on) for(const U of POLICE.units){ if(Math.abs(U.x-B.x)>25 || Math.abs(U.z-B.z)>25) continue; const a=ahead(U.x,U.z,2.3,-1,20); if(a!==null) blk=Math.min(blk,a-BUS_AXF-3.2); }   // policajné autá
      if(TRAFFIC.ok) for(const C of TRAFFIC.cars){ if(!C.active || C.pkd && !C.mv || Math.abs(C.x-B.x)>30 || Math.abs(C.z-B.z)>30 || Math.cos(C.h)*fx+Math.sin(C.h)*fz<.2) continue; const a=ahead(C.x,C.z,2.2,-1,26); if(a!==null) blk=Math.min(blk,a-BUS_AXF-3.2); }   // NPC autá
      for(const c of CYCLISTS){ if(c.fall || !c.r || Math.abs(c.x-B.x)>22 || Math.abs(c.z-B.z)>22) continue; const a=ahead(c.x,c.z,1.6,0,16); if(a!==null) blk=Math.min(blk,a-BUS_AXF-2.5); }   // cyklisti
      // traktor s vlečkou: autobus ide za ním, nepredbieha
      if(typeof farmBodies==='function') for(const o of farmBodies()){ if(Math.abs(o.x-B.x)>45 || Math.abs(o.z-B.z)>45) continue; const a=ahead(o.x,o.z,2.4,-1,38); if(a!==null) blk=Math.min(blk,a-BUS_AXF-o.hl-2.5); }
      // kamión s návesom: autobus tiež spomali a ide za ním
      if(typeof truckBodies==='function') for(const o of truckBodies()){ if(Math.abs(o.x-B.x)>50 || Math.abs(o.z-B.z)>50) continue; const a=ahead(o.x,o.z,2.4,-1,44); if(a!==null) blk=Math.min(blk,a-BUS_AXF-o.hl-3); }
      if(B.cx!==undefined){ const g=npcProbe(B,'bus'+B.id,B.cx,B.cz,B.h,BUS_L/2,BUS_W/2,Math.max(3,Math.min(13,B.v*1.1+2.5))); if(g<1e8) blk=Math.min(blk,g-1.2); }   // obrysy vozidiel (traffic.js); g je od nárazníka, blk (od nápravy mínus rezerva) vychádza podobne
      if(blk<1e8) vT=Math.min(vT, Math.max(0,blk*.8));
      { const sl=sigLimit(B.cx??B.x,B.cz??B.z,B.h,BUS_L/2,B.v); if(sl<vT) vT=sl<.6? 0 : sl; }   // červená (signals.js)
      // zastávky linky: zabrzdí k tabuli a postojí 5–9 s
      if(B.stopT>0){ B.stopT-=dt; vT=0; if(B.stopT<=0) B.ns++; }
      else if(B.ns<L.stops.length){ const ds=L.stops[B.ns]-B.s;
        if(ds<-3) B.ns++;
        else if(ds<30){ vT=Math.min(vT, Math.max(0,ds*.5)); if(ds<.8 && B.v<1.2) B.stopT=rnd(5,9); } }
      // konečná / okraj mapy
      const rem=L.len-B.s;
      if(!L.next.length) vT=Math.min(vT, Math.max(0,rem*.45));
      // zrýchlenie / brzdenie autobusu
      B.v+=Math.max(-4.5*dt, Math.min(1.1*dt, vT-B.v));
      B.s+=B.v*dt;
      if(B.s>=L.len-.3){
        if(L.next.length){ const M=pick(L.next); busSetLine(B,M); B.s=Math.max(0,B.s-L.len); }   // pokračuje po nadväzujúcej trase
        else{ B.s=L.len-.3; B.v=0; B.layT+=dt;
          // na konečnej postojí; keď ho hráč nevidí, odíde (zmizne) a objaví sa inde na linke
          const dx=B.x-car.x, dz=B.z-car.z, d=Math.hypot(dx,dz), behind=dx*cfx+dz*cfz< -30;
          if(B.layT>8 && (d>160 || behind) && !mpnKeep(B.x,B.z,250)){ busSpawn(B,true); continue; } }
      }
      // predná náprava ide po jazdnom pruhu, zadná po stope (prirodzené zatáčanie dlhého autobusu)
      const P=lineAt(B.L,B.s), last=B.trail[B.trail.length-1];
      const kx=1-Math.exp(-dt*5); B.x+=(P.x-B.x)*kx; B.z+=(P.z-B.z)*kx;
      if(Math.hypot(B.x-last.x,B.z-last.z)>.5){ B.trail.push({ x:B.x, z:B.z }); if(B.trail.length>40) B.trail.shift(); }
    }
    // zadná náprava: bod stopy vo vzdialenosti rázvoru, meraná od aktuálnej prednej nápravy
    // (nie od posledného uloženého bodu – inak zadok poskakuje po 0,5 m a autobus sa trhá)
    let rx=B.trail[0].x, rz=B.trail[0].z, acc=0, ax=B.x, az=B.z;
    for(let i=B.trail.length-1;i>=0;i--){ const b=B.trail[i], L=Math.hypot(ax-b.x,az-b.z);
      if(L>1e-6 && acc+L>=BUS_WB){ const t=(BUS_WB-acc)/L; rx=ax+(b.x-ax)*t; rz=az+(b.z-az)*t; break; }
      acc+=L; ax=b.x; az=b.z; }
    const fdx=B.x-rx, fdz=B.z-rz, fl=Math.hypot(fdx,fdz)||1; B.h=Math.atan2(fdz,fdx);
    const yF=surfaceH(B.x,B.z,B.y).h, yR=surfaceH(rx,rz,B.y).h, ky=live? 1-Math.exp(-dt*8) : 1;
    B.y+=((yF+yR)/2-B.y)*ky; B.pitch=(B.pitch??0)+(-Math.atan2(yF-yR,BUS_WB)-(B.pitch??0))*ky;   // výška a sklon jemne vyhladené
    const cx=rx+fdx/fl*(-BUS_AXR), cz=rz+fdz/fl*(-BUS_AXR);
    B.cx=cx; B.cz=cz;
    if(live) busHits(B);
    B.mesh.position.set(cx,B.y+ROAD_Y,cz);
    B.mesh.rotation.set(B.pitch, Math.PI/2-B.h, 0, 'YXZ');
  }
}
// zrážky autobusu (nerátajú sa do zrazených): chodec/cyklista pred ním odletí ako pri aute, policajné auto odstrčí a pribrzdí
function busHits(B){
  const fx=Math.cos(B.h), fz=Math.sin(B.h), hx=BUS_L/2, hy=BUS_W/2, loc=(x,z)=>{ const dx=x-B.cx, dz=z-B.cz; return [dx*fx+dz*fz, -dx*fz+dz*fx]; };
  if(B.v>1.5){
    for(const p of PEDS){ if(!p.active || p.st==='fly' || p.st==='down' || p.st==='getup' || p.y>1.2 || Math.abs(p.x-B.cx)>9 || Math.abs(p.z-B.cz)>9) continue;
      const [lx,ly]=loc(p.x,p.z); if(Math.abs(lx)>hx+.3 || Math.abs(ly)>hy+.3) continue;
      if(lx>hx-2) busKnockPed(p,B,ly);                                                        // predkom autobusu
      else { const s=Math.sign(ly)||1, out=hy+.35-Math.abs(ly); p.x+=-fz*s*out; p.z+=fx*s*out; } }   // bokom: len odsunie
    for(const c of CYCLISTS){ if(c.fall || !c.r || Math.abs(c.x-B.cx)>9 || Math.abs(c.z-B.cz)>9) continue;
      const [lx,ly]=loc(c.x,c.z); if(Math.abs(lx)<hx+.4 && Math.abs(ly)<hy+.4){ cycKnock(c, Math.max(3,B.v), { vx:fx*B.v, vz:fz*B.v, x:B.cx, z:B.cz }); if(Math.hypot(c.x-car.x,c.z-car.z)<60) thud(Math.min(1,B.v/16),'body'); } }
  }
  if(POLICE.on) for(const U of POLICE.units){ if(Math.abs(U.x-B.cx)>14 || Math.abs(U.z-B.cz)>14) continue;   // auto ako kruh 1,4 m proti obdĺžniku autobusu
    const [lx,ly]=loc(U.x,U.z), R=1.4, cxl=Math.max(-hx,Math.min(hx,lx)), cyl=Math.max(-hy,Math.min(hy,ly)); let nx=lx-cxl, ny=ly-cyl, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=hx-Math.abs(lx), py=hy-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx; U.x+=wx*push; U.z+=wz*push; U.v*=.6; U.stuckT=(U.stuckT||0)+.05; }
}
function busKnockPed(p, B, ly){
  const fx=Math.cos(B.h), fz=Math.sin(B.h), sp=Math.max(3,B.v), side=Math.sign(ly)||1;
  let vx=fx*sp*.8-fz*side*(2+sp*.3), vz=fz*sp*.8+fx*side*(2+sp*.3); const hv=Math.hypot(vx,vz); if(hv>14){ vx*=14/hv; vz*=14/hv; }
  Object.assign(p,{ st:'fly', vx, vz, vy:2.2+sp*.15, y:Math.max(p.y,.05), spin:rnd(-4,4)*Math.min(1,sp/14), h:Math.atan2(-fz,-fx) });
  if(Math.hypot(p.x-car.x,p.z-car.z)<60) thud(Math.min(1,sp/16),'body');
  say(p, pick(SAY[p.lang].hit));
}
// klaksón autobusu (hlbší dvojtón)
function busHonk(){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx, t=c.currentTime, g=c.createGain(), f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1200;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.07,t+.03); g.gain.setValueAtTime(.07,t+.55); g.gain.linearRampToValueAtTime(0,t+.7);
  for(const fr of [233,277]){ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=fr; o.connect(f); o.start(t); o.stop(t+.75); }
  f.connect(g); g.connect(audio.master);
}
// kolízia hráčovho auta s autobusmi (autobus je ťažký – odstrčí auto)
function busCollide(){
  for(const B of BUSES){
    if(!B.active || B.cx===undefined || Math.abs(car.y-B.y)>2.5) continue;
    const fx=Math.cos(B.h), fz=Math.sin(B.h), dx=car.x-B.cx, dz=car.z-B.cz;
    if(dx*dx+dz*dz>14*14) continue;
    const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, hx=BUS_L/2, hy=BUS_W/2, R=1.3;
    const cxl=Math.max(-hx,Math.min(hx,lx)), cyl=Math.max(-hy,Math.min(hy,ly));
    let nx=lx-cxl, ny=ly-cyl, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=hx-Math.abs(lx), py=hy-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx;           // normála do sveta
    car.x+=wx*push; car.z+=wz*push;
    const vn=car.vx*wx+car.vz*wz; if(vn<0){ const bk=physBounce(1.4); car.vx-=vn*bk*wx; car.vz-=vn*bk*wz; if(-vn>4) thud(Math.min(1,-vn/15)); dmgBody({ x:B.cx, z:B.cz, h:B.h },B.mesh,cxl,cyl,wx,wz,-vn*.5,B.y); }
  }
}
