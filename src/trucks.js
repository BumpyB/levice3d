'use strict';
// Levice 3D – kamióny s návesom (ťahač TATRA 815 a podobné) ako NPC cestná premávka
/* ================================================================
   Kamión je ťahač (kabína, rám, dve nápravy) a kĺbový náves (plachta,
   chladniaci box alebo cisterna). Ide pomaly, v pravej polovici vozovky po
   väčších cestách (terciárna a vyššia – s 16,5 m súpravou sa do úzkych
   uličiek nedostane). Trasy sa stavajú z A* ciest na vlastnom grafe (len široké
   cesty) podľa potreby okolo hráča, vždy v oboch smeroch; na konci trasy kamión
   zaparkuje a zmizne až mimo dohľad (rovnako ako FARM a TRAFFIC).
   Náves je kĺbový: točeň ťahača ťahá predok návesu a nápravy vzadu si držia
   rozvor (rovnaký princíp ako farmTrailerStep pre traktorovú vlečku).
   Zvuk motora je ten istý ako u prímestského autobusu (slučka LEVICE_ENGINE_BUS) –
   kamión má vlastný kanál z toho istého dekódovaného bufferu, aby sa s autobusom
   navzájom neprepínali.
   ================================================================ */

const TRUCKS={ list:[], G:null, routes:[], want:4, routeT:0, spawnT:5, cap:2, ok:false, au:null };

/* ---------- rozmery (m) ----------
   ťahač: stred súradníc modelu je stred zadnej nápravy, točeň (kĺb) je TRC.KING za ňou.
   náves: stred súradníc modelu je stred korby, točeň je TRV.KING pred ňou, nápravy TRV.AXLE za ňou. */
const TRC={ KING:0.85, WB:3.7, WR:0.55, HL:3.4, HW:1.3 };
const TRV={ L:13.2, KING:4.5, AXLE:9.3, WR:0.52, HL:6.7, HW:1.32 };
const TRUCK_ART=0.6;                                            // najväčší povolený lom súpravy (rad) – predok návesu nesmie zasiahnuť kabínu
const TRUCK_VMAX=21;                                          // 75 km/h – strop naloženého kamióna
const TRUCK_STYLE=['nano','nano','nano','reefer','cisterna'];  // plachta prevláda
const TRUCK_PAINT=[0xdad7cf,0xb0181d,0x1d4f9c,0x1f6b3a,0xe6dcbd,0x2e4a63,0xc9761c,0x74777c,0xf0efea,0xe0b21e,0x14254f,0x5a1a24,0x1f7a78,0x2c2f34,0x3f8a4a,0x6f9cc4,0xd2491f,0x4b2f6b];
const TRUCK_CURTAIN=[0xdedbd4,0xb9bec4,0x2f5f96,0x9c2b28,0xe8e4da,0x5d7a55,0xd9a52a,0x1f3a63,0x2c2f34,0xc4642a,0x3f8f8c,0x7c2436];
const TRUCK_AXLES=[-4.0,-4.8,-5.6];                           // nápravy návesu (podvozok vzadu)
// náves s rampou: klin od zeme za návesom až nad strechu kabíny (3,9 m), na konci strmší odrazový mostík – auto hráča po ňom vyskočí.
// z = pozdĺž návesu (0 = stred korby), h = výška vrchu plechu nad zemou; hw = polovičná šírka plochy
const TRUCK_RAMP={ z0:-10.5, h0:.12, z1:4.4, h1:3.75, z2:6.6, h2:4.45, hw:1.3 };
function truckRampProfile(lz){ const R=TRUCK_RAMP; if(lz<R.z0 || lz>R.z2) return null;
  return lz<R.z1? R.h0+(R.h1-R.h0)*(lz-R.z0)/(R.z1-R.z0) : R.h1+(R.h2-R.h1)*(lz-R.z1)/(R.z2-R.z1); }

function truckMat(hex,o){ return new THREE.MeshLambertMaterial(Object.assign({ color:hex }, o||{})); }
// svetlejšia / tmavšia verzia farby (k>1 svetlé, k<1 tmavé). Vracia THREE.Color:
// Color.getHex() je v r128 cez XOR a bez orezania – pri preplnení kanála vráti číslo
// mimo 24 bitov a farba sa potom vykreslí ako doplnková (z bledého plátna bola modrá).
function truckShade(hex,k){ const c=new THREE.Color(hex);
  if(k>1) c.lerpColors(c,new THREE.Color(0xffffff),1-1/k); else c.multiplyScalar(k);
  return c; }
function truckJet(){ return typeof JET!=='undefined' && JET.on; }
// žiara svetiel (ten istý helper ako FARM, bez textúry sa nevytvorí)
function truckGlow(col,sz){ return typeof FARM!=='undefined' && FARM.glowTex? farmGlowSprite(col,sz) : null; }

/* ---------- model ---------- */
// farby kabíny a plachty – náhodné pri vytvorení aj pri každom vzniku kamióna (súprava má vlastné materiály)
function truckRecolor(M){
  const hex=TRUCK_PAINT[(Math.random()*TRUCK_PAINT.length)|0], curt=TRUCK_CURTAIN[(Math.random()*TRUCK_CURTAIN.length)|0];
  M.paint.color.setHex(hex); M.paintD.color.copy(truckShade(hex,.78));
  M.curtain.color.setHex(curt); M.curtainD.color.copy(truckShade(curt,.82));
  M.curtainL.color.copy(truckShade(curt,1.35)); M.frame.color.copy(truckShade(curt,.55));
  M.paintHex=hex;
}
function truckMats(){
  const M={
    paint:truckMat(0xffffff), paintD:truckMat(0xbdbdbd), dark:truckMat(0x26292d), black:truckMat(0x101216),
    steel:truckMat(0x9aa1a8), chrome:truckMat(0xc6cbd0), glass:truckMat(0x1b2429,{ name:'glass' }), tire:truckMat(0x141518),
    rim:truckMat(0x6e747b), plate:truckMat(0xeeece2), refl:truckMat(0xc4231f), orange:truckMat(0xe07a15), yellow:truckMat(0xf2c31b),
    curtain:truckMat(0xffffff), curtainD:truckMat(0xbdbdbd), curtainL:truckMat(0xffffff),
    frame:truckMat(0x7a7a7a),                                       // podvozok a rámy návesu (tmavý kov)
    boxW:truckMat(0xf1f0e7), boxS:truckMat(0xc9c7bc),                     // sendvičový (chladniaci) box a zvarové spoje
    head:truckMat(0xf6eed6,{ emissive:0xf6eed6 }), tail:truckMat(0xa01a1c,{ emissive:0xa01a1c }),
    brake:truckMat(0xd01f1f,{ emissive:0xd01f1f }), amber:truckMat(0xd8901f,{ emissive:0xd8901f }) };
  truckRecolor(M);
  M.head.emissiveIntensity=0; M.tail.emissiveIntensity=.2; M.brake.emissiveIntensity=0; M.amber.emissiveIntensity=.3;
  return M;
}
// koleso (pneumatika + disk); vráti skupinu kvôli natáčaniu prednej nápravy, w sa točí okolo osi x
function truckWheel(M,geo,hub,x,y,z){
  const kn=new THREE.Group(); kn.position.set(x,y,z);
  const w=new THREE.Mesh(geo,M.tire); w.add(new THREE.Mesh(hub,M.rim)); kn.add(w);
  return { kn, w };
}
/* ťahač – predok je +z, zem y=0, stred je stred zadnej nápravy */
function truckCabParts(P,M){
  const paint=M.paint, paintD=M.paintD, dk=M.dark, st=M.steel, chr=M.chrome, gl=M.glass;
  // rám, nádrže a zariadenia pod kabínou
  P.box(dk,.84,.28,6.3, 0,.92,1.55);
  P.cyl(st,.3,.3,1.6,12, 1.0,1.02,1.05, Math.PI/2,0,0);                 // palivová nádrž vpravo (nesmie presahovať náves)
  P.cyl(st,.26,.26,1.1,12, -1.0,1.0,1.25, Math.PI/2,0,0);               // AdBlue nádrž vľavo
  for(const s of [-1,1]) P.box(dk,.08,.12,1.7, s*1.02,1.34,1.05);       // popruchy nádrží
  P.box(dk,.5,.45,.6, -1.02,1.62,2.4);                                  // skrinka batérií
  P.cyl(st,.15,.15,.85,10, -.9,1.58,1.35, Math.PI/2,0,0);               // vzduchový filter
  // kabína (TATRA 815 – hranatá, takmer kolmá predná stena)
  P.box(paint,2.42,2.2,2.7, 0,2.35,3.1);
  P.box(paint,2.3,.42,2.4, 0,3.66,2.95);                                // strešný deflektor
  for(const s of [-1,1]) P.box(paint,.12,.5,2.2, s*1.19,3.6,2.9);        // bočné kryty deflektora
  P.box(gl,2.08,.95,.1, 0,2.9,4.47);                                    // čelné sklo
  P.box(paint,.09,.95,.08, 0,2.9,4.53);                                 // stredový stĺpik skla
  P.box(dk,2.46,.15,.45, 0,3.46,4.28);                                  // slnečná clona
  for(const s of [-1,1]){
    P.box(gl,.07,.8,1.45, s*1.21,2.95,3.35);                            // bočné okná
    P.box(paintD,.06,1.62,1.15, s*1.23,2.05,3.45);                      // dvere
    P.box(chr,.06,.06,.24, s*1.27,2.4,3.05); }                          // kľuka
  // maska, nárazník, svetlá, zrkadlá
  P.box(dk,2.12,.9,.14, 0,1.72,4.48);
  for(let k=0;k<3;k++) P.box(chr,1.9,.05,.07, 0,1.5+k*.2,4.56);
  P.box(chr,.55,.14,.06, 0,2.3,4.52);
  P.box(dk,2.5,.5,.44, 0,1.02,4.62); P.box(dk,2.5,.14,.34, 0,.72,4.55);
  for(const s of [-1,1]){
    P.box(M.head,.36,.24,.1, s*.92,1.2,4.84);                           // reflektory
    P.box(M.amber,.2,.16,.09, s*.5,.86,4.84);                           // hmlovky
    P.box(dk,.05,.06,.62, s*1.3,3.1,4.2);                               // rameno zrkadla
    P.box(dk,.1,.52,.28, s*1.42,2.95,4.15); P.box(gl,.05,.3,.2, s*1.45,2.5,4.15);
    P.box(paintD,.24,.14,1.2, s*1.15,1.2,3.72);                         // blatník prednej nápravy
    P.box(dk,.44,.07,.62, s*1.26,.82,4.02); P.box(dk,.08,.5,.5, s*1.24,1.06,4.02); }  // schodík
  P.box(M.plate,.62,.16,.07, 0,.9,4.86);                                // ŠPZ
  for(const x of [-.6,0,.6]) P.box(M.amber,.14,.09,.1, x,3.9,4.05);      // obrysové svetlá na strope
  // výfuk za kabínou (typické pre TATRA 815)
  P.cyl(st,.09,.09,1.7,10, .95,2.3,1.5); P.box(dk,.26,.1,.26, .95,3.18,1.5);
  P.cyl(dk,.06,.06,.9,8, .7,1.35,1.4, 0,0,Math.PI/2);
  // točeň (piate koleso) a podjazd pod náves
  P.box(dk,1.55,.14,1.75, 0,1.33,-.72); P.box(dk,.34,.2,.34, 0,1.44,-.85);
  P.cyl(dk,.17,.17,.12,10, 0,1.55,-.85); P.box(dk,1.1,.22,1.5, 0,1.12,-1.35);
  P.box(dk,1.9,1.0,.16, 0,1.9,1.7);                                     // zadná stena kabíny (tesnenie na náves)
  for(const s of [-1,1]){ P.box(M.tail,.3,.16,.08, s*.7,1.35,-2.12); P.box(M.amber,.16,.13,.08, s*.95,1.35,-2.12); }
}
/* náves – predok je +z, zem y=0, stred je stred korby */
function truckTrailerParts(P,M,style){
  const dk=M.dark, fr=M.frame, chr=M.chrome;
  // podvozok: nosník, husí krk, výsuvné nohy, nápravy
  P.box(dk,.8,.3,11.4, 0,1.45,-.8); P.box(dk,1.0,.36,3.0, 0,1.42,4.9);
  for(const s of [-1,1]) P.box(dk,.16,1.05,.16, s*.62,.68,4.75);
  P.box(dk,1.4,.12,.18, 0,1.14,4.75);
  for(const s of [-1,1]) P.box(dk,.3,.1,.3, s*.62,.16,4.75);
  for(const z of TRUCK_AXLES) P.box(dk,2.1,.16,.2, 0,.95,z);
  if(style==='rampa'){ truckRampParts(P,M); return; }
  P.box(dk,2.3,.1,2.6, 0,1.15,-4.8);                                    // blatník nad podvozkom
  P.box(dk,2.5,.22,13.1, 0,1.24,-.1);                                   // podlaha
  if(style==='cisterna'){
    P.geo(new THREE.CylinderGeometry(1.25,1.25,11.4,18), M.steel, 0,2.6,-.4, Math.PI/2,0,0);   // valec (os pozdĺž auta)
    for(const z of [3.4,1.2,-1.2,-3.6]) P.cyl(dk,1.29,1.29,.16,18, 0,2.6,z, Math.PI/2,0,0);    // výstužné pásy
    for(const z of [3.0,0,-3.0]) P.cyl(M.chrome,.28,.28,.18,10, 0,3.9,z);                       // plniace komíny
    P.box(M.steel,.5,.06,6.4, .6,3.9,-1.0);                                                     // lávka nad komínmi
    P.box(dk,.05,.05,6.4, .85,4.3,-1.0);                                                        // zábradlie (tyč)
    for(const z of [1.9,-1.0,-3.9]){ P.box(dk,.05,.4,.05, .85,4.1,z); P.box(dk,.5,.04,.05, .6,3.95,z); }
    P.box(dk,1.1,.6,1.2, 0,1.05,4.6);                                                          // skrinka hadíc a čerpadla
    for(const s of [-1,1]) P.box(M.orange,.06,.28,11.0, s*1.27,2.1,-.4);                        // oranžový pás ADR
    P.box(dk,2.4,2.3,.14, 0,2.5,-6.15);
  } else {
    const body=style==='reefer'? M.boxW : M.curtain;
    P.box(body,2.55,2.55,13.0, 0,2.6,-.1);                                                   // korba (plachta / sendvič)
    P.box(M.curtainL,2.48,.09,13.0, 0,3.9,-.1);                                              // strecha
    if(style==='reefer'){                                                                    // sendvič: hladký, len vodorovné spoje
      for(const s of [-1,1]) for(const y of [1.65,2.6,3.55]) P.box(M.boxS,.04,.06,12.9, s*1.28,y,-.1);
    } else for(const s of [-1,1]) for(let k=0;k<11;k++) P.box(M.curtainD,.05,2.45,.1, s*1.29,2.6,-6.1+k*1.22);   // oblúky plachty
    P.box(fr,2.56,2.5,.16, 0,2.6,6.42);                                                     // predná stena
    P.box(fr,2.56,2.52,.14, 0,2.6,-6.6);                                                    // zadné dvere
    P.box(dk,.07,2.42,.1, 0,2.6,-6.7);
    for(const s of [-1,1]){
      P.box(chr,.08,2.2,.09, s*.62,2.6,-6.7);                                                // zámky dverí
      for(let k=0;k<3;k++) P.box(dk,.07,.18,.12, s*1.2,1.8+k*.85,-6.7); }                    // pánty
    for(const s of [-1,1]){ if(style!=='reefer') P.box(M.curtainL,.05,.22,10.6, s*1.31,3.5,-.5);   // svetlý pruh popod strechu
      P.box(M.refl,.05,.16,12.4, s*1.3,1.5,-.3);                                             // reflexný pás
      for(let k=0;k<6;k++) P.box(M.plate,.05,.16,1.0, s*1.31,1.5,-5.3+k*2.0); }              // biele úseky
    if(style==='reefer'){
      P.box(dk,2.2,1.05,.45, 0,3.15,6.68); P.box(fr,2.2,.5,.4, 0,2.1,6.66);                   // chladniaca jednotka
      for(const s of [-1,1]) P.cyl(dk,.36,.36,.08,12, s*.55,3.15,6.92, Math.PI/2,0,0); }     // ventilátory
  }
  // nárazník, bočné ochrany a svetlá vzadu
  P.box(dk,2.45,.16,.34, 0,1.02,-6.78);
  for(const s of [-1,1]){
    P.box(dk,.12,.62,.12, s*1.1,.7,-6.7); P.box(dk,.1,.5,2.2, s*1.28,.95,-5.3);
    P.box(M.tail,.26,.2,.09, s*1.05,1.34,-6.74); P.box(M.brake,.2,.13,.09, s*1.05,1.55,-6.74);
    P.box(M.amber,.16,.13,.09, s*.55,1.34,-6.72); P.box(M.amber,.16,.11,.09, s*1.12,3.72,-6.7); }
  P.box(M.plate,.5,.14,.06, 0,1.08,-6.84);
}
// náves s rampou: plech na priehradovej konštrukcii, okraje so žlto-čiernymi pruhmi, vzadu kladky na ceste
function truckRampParts(P,M){
  const R=TRUCK_RAMP, dk=M.dark, T=.12;
  const plate=(za,ha,zb,hb,w,mat,dy)=>{ const L=Math.hypot(zb-za,hb-ha), a=Math.atan2(hb-ha,zb-za);
    P.box(mat,w,T,L, 0,(ha+hb)/2-T/2/Math.cos(a)+(dy||0),(za+zb)/2, -a,0,0); };
  plate(R.z0,R.h0,R.z1,R.h1,2.6,M.steel); plate(R.z1,R.h1,R.z2,R.h2,2.6,M.steel);
  // pruhy na okrajoch (po 1 m) a priečne rebrá proti šmyku
  for(const s of [-1,1]){ let k=0;
    for(let z=R.z0;z<R.z2-.01;z+=1,k++){ const zb=Math.min(R.z2,z+1), ha=truckRampProfile(z), hb=truckRampProfile(zb-1e-3), L=Math.hypot(zb-z,hb-ha), a=Math.atan2(hb-ha,zb-z);
      P.box(k%2? dk : M.yellow,.22,.03,L, s*1.18,(ha+hb)/2+.015,(z+zb)/2, -a,0,0); } }
  for(let z=R.z0+.6;z<R.z2-.3;z+=.8){ const h=truckRampProfile(z); P.box(M.frame,2.1,.03,.06, 0,h+.012,z); }
  P.box(M.yellow,2.6,.1,.1, 0,R.h2-.05,R.z2);                                          // hrana odrazového mostíka
  // nosná konštrukcia: stĺpiky a uhlopriečky z rámu návesu k plechu
  const posts=[-3.2,-.6,2.0,4.4,6.3];
  for(const s of [-1,1]){
    for(const z of posts){ const h=truckRampProfile(z)-T; if(h>1.6) P.box(dk,.14,h-1.5,.14, s*.95,1.5+(h-1.5)/2,z); }
    for(let i=0;i<posts.length-1;i++){ const za=posts[i], zb=posts[i+1], ha=truckRampProfile(za)-T, hb=truckRampProfile(zb)-T;
      if(ha>1.7) P.rod(dk,.05,[s*.95,1.55,za],[s*.95,hb-.05,zb],6); }
    P.box(dk,.12,.12,R.z2-(-3.2), s*.95,1.55,(R.z2-3.2)/2);                            // pozdĺžnik nad rámom
  }
  for(const z of posts) P.box(dk,2.0,.1,.1, 0,truckRampProfile(z)-T-.05,z);              // priečniky pod plechom
  // zadný koniec rampy leží na kladkách
  for(const s of [-1,1]) P.cyl(dk,.1,.1,.2,10, s*1.0,.1,R.z0+.35, 0,0,Math.PI/2);
  // svetlá a reflexné pásy na bokoch rampy pri konci návesu
  for(const s of [-1,1]){ const h=truckRampProfile(-6.6);
    P.box(M.tail,.09,.18,.26, s*1.31,h-.2,-6.6); P.box(M.brake,.09,.12,.2, s*1.31,h-.2,-6.25);
    P.box(M.refl,.05,.14,3.0, s*1.31,truckRampProfile(0)-.25,0, -Math.atan2(R.h1-R.h0,R.z1-R.z0),0,0); }
}
// postaví súpravu; vráti { g – ťahač, tg – náves, … }. Oba groupy sú pridane do scény a skryté.
function truckMakeModel(style0){
  const style=style0||TRUCK_STYLE[(Math.random()*TRUCK_STYLE.length)|0], M=truckMats();   // style0: pevný typ návesu (hrateľný kamión, cars.js)
  const wGeo=new THREE.CylinderGeometry(TRC.WR,TRC.WR,.34,16); wGeo.rotateZ(Math.PI/2);
  const tGeo=new THREE.CylinderGeometry(TRV.WR,TRV.WR,.32,16); tGeo.rotateZ(Math.PI/2);
  const hGeo=new THREE.CylinderGeometry(.32,.32,.4,12); hGeo.rotateZ(Math.PI/2);      // disk (svetlejší a užší ako plášť s r 0,55 – aby bol čitateľný)
  const P=farmParts(); truckCabParts(P,M);
  const g=new THREE.Group(); g.add(P.build()); scene.add(g);
  const wheels=[], steer=[], tWheels=[], hGlow=[], tGlow=[];
  for(const s of [-1,1]){ const A=truckWheel(M,wGeo,hGeo,s*1.08,TRC.WR,TRC.WB); g.add(A.kn); wheels.push(A.w); steer.push(A.kn); }
  for(const z of [.1,-1.3]) for(const s of [-1,1]){                                  // zadná dvojnáprava s dvojkolesami
    const A=truckWheel(M,wGeo,hGeo,s*1.08,TRC.WR,z), B=truckWheel(M,wGeo,hGeo,s*.66,TRC.WR,z);
    g.add(A.kn); g.add(B.kn); wheels.push(A.w,B.w); }
  const Q=farmParts(); truckTrailerParts(Q,M,style);
  const tg=new THREE.Group(); tg.add(Q.build()); scene.add(tg);
  for(const z of TRUCK_AXLES) for(const s of [-1,1]){ const A=truckWheel(M,tGeo,hGeo,s*1.05,TRV.WR,z); tg.add(A.kn); tWheels.push(A.w); }
  const addGlow=(grp,arr,col,sz,x,y,z)=>{ const gl=truckGlow(col,sz); if(!gl) return; grp.add(gl); gl.position.set(x,y,z); arr.push(gl); };
  for(const s of [-1,1]){
    addGlow(g,hGlow,0xfff2cf,1.5, s*.92,1.2,5.0);            // žiara svetiel
    addGlow(g,tGlow,0xff3320,1.0, s*.7,1.35,-2.2);           // zadné svetlá ťahača (cez kĺb)
    if(style==='rampa') addGlow(tg,tGlow,0xff3320,1.0, s*1.36,truckRampProfile(-6.6)-.2,-6.6);   // na boku rampy
    else addGlow(tg,tGlow,0xff3320,1.1, s*1.05,1.4,-6.9);    // zadné svetlá návesu
    addGlow(tg,hGlow,0xfff2cf,.9, s*.8,3.8,6.6); }           // obrysové svetlá na nose návesu
  dmgMark(g,'b',true,wheels); dmgMark(tg,'t',true,tWheels);
  g.visible=false; tg.visible=false;
  return { style, M, g, tg, wheels, steer, tWheels, hGlow, tGlow, hl:TRC.HL, hw:TRC.HW };
}

/* ---------- graf ciest a trasy ---------- */
/* buildRoadGraph neuchováva triedu hrany – rozmery a pruh zisťujeme z OSM
   až pri stavbe trasy (trafficEdgeInfo), preto stačí filter na triedu cesty. */
function truckInit(){
  if(TRUCKS.G || !WORLD || !WORLD.roads) return;
  const t0=performance.now();
  TRUCKS.G=buildRoadGraph(r=>(RANK[r.hw]??9)<=4 && (HW_CLASS[r.hw]||0)>=4,
                          typeof busOneway==='function'? busOneway : null);
  TRUCKS.ms=+(performance.now()-t0).toFixed(0);
  if(!TRUCKS.G.X.length) return;
  TRUCKS.cap=IS_TOUCH? 2 : 4;                             // naraz jazdiace kamióny (na mobile menej – výkon)
  for(let i=0;i<TRUCKS.cap+2;i++) TRUCKS.list.push({ free:true, active:false, M:null, x:0, z:0, y:0, h:0, hT:0, v:0, s:0, mx:0, mz:0 });
  TRUCKS.ok=true;
  for(const _ of truckEnsureRoutes(car.x,car.z));                          // prvé trate hneď pri štarte (nie až v snímku)
}
// trieda najširšej cesty v uzle
function truckNodeHW(n){
  const G=TRUCKS.G, x=G.X[n], z=G.Z[n], out=[]; let hw=0;
  WORLD.roadGrid.query(x,z,out);
  for(const sg of out) if(pointSegDist(x,z,sg.ax,sg.az,sg.bx,sg.bz)<3) hw=Math.max(hw,HW_CLASS[sg.road.hw]||0);
  return hw;
}
/* Trasy sa nestavajú raz pri štarte: kamión potrebuje trať, ktorá vedie okolo hráča,
   inak nikde nevznikne (jedna dlhá trať nemôže prechádzať každým smerom). Preto sa
   udržiava pár tratí okolo hráča a nepoužívané vzdialené sa zahodia. */
// generátor: každé yield = koniec kúska práce na jeden snímok (naraz to bolo ~19 ms na mobile = seknutie)
function* truckEnsureRoutes(x,z){
  const keep=[];
  for(const R of TRUCKS.routes){
    if(TRUCKS.list.some(t=>t.active && t.R===R) || truckRouteNear(R,x,z)) keep.push(R);
  }
  TRUCKS.routes.length=0; for(const R of keep) TRUCKS.routes.push(R);
  for(let i=0; i<2 && TRUCKS.routes.length<TRUCKS.want; i++){
    const p=yield* truckBuildRouteNear(x,z);
    if(!p) break;
    TRUCKS.routes.push(...p);                              // trať tam aj späť (každá po svojich pásoch)
  }
}
// vedie trať dohľadna od bodu (kontrola po každom 7. bode – stačí na ~100 m)
function truckRouteNear(R,x,z){
  for(let i=0;i<R.pts.length;i+=7){ const p=R.pts[i]; if(Math.hypot(p.x-x,p.z-z)<1600) return true; }
  return false;
}
/* Trať okolo hráča: uzol najbližšie k nemu a druhý 5–9 km ďaleko, medzi nimi A*.
   A* stojí desiatky ms, preto sa volá len zriedkavo (nie v každom snímku). */
function* truckBuildRouteNear(x,z){
  const G=TRUCKS.G; if(!G || !G.X.length) return null;
  let s=-1, bd=1e18;
  for(let n=0;n<G.X.length;n++){ const d=Math.hypot(G.X[n]-x,G.Z[n]-z); if(d<bd){ bd=d; s=n; } }
  if(s<0 || bd>3000) return null;
  const hops=new Int32Array(G.X.length).fill(-1); hops[s]=0;
  const q=[s]; let best=-1, bs=-1e9;
  for(let h=0;h<q.length;h++){
    const a=q[h];
    for(let i=0;i<G.adj[a].length;i+=2){
      const b=G.adj[a][i]; if(hops[b]>=0) continue;
      hops[b]=hops[a]+1; q.push(b);
      if(hops[b]<4) continue;
      const d=Math.hypot(G.X[b]-x,G.Z[b]-z);
      if(d<5000 || d>9000) continue;
      const sc=8000-d+1200*truckNodeHW(b)-40*hops[b]+Math.random()*1500;
      if(sc>bs){ bs=sc; best=b; }
    }
  }
  if(best<0) return null;
  yield; const p=roadPath(s,best,G,90000); yield; if(!p || p.length<6) return null;
  const pb=roadPath(best,s,G,90000); yield;                       // späť zvlášť: obrátená trasa by na delenej ceste išla v protismere
  const A=truckRoute(p); yield; const B=pb && pb.length>=6? truckRoute(pb) : null;
  const out=[A,B].filter(Boolean); return out.length? out : null;
}
/* Trasa: uzly grafu → husté body prilepené na os cesty → posun do pravého pruhu → zaoblené rohy.
   Dlhé úseky vidieckych ciest (aj 1,5 km) sa musia rozbiť a prilepiť na cestu, inak lomená
   čiara rezá zákruty. Rohy sa zaoblia Bézierovou krivkou – 16,5 m súprava neotočí priamo
   na vrchole a pri svojom pomalom otáčaní by inak „preskočila“ cez križovatku. */
function truckRoute(nodes){
  const G=TRUCKS.G, N=[];
  // prilepiť bod na os najbližšej dostatočne širokej cesty (do 14 m)
  const snap=(x,z)=>{
    const q=WORLD.roadGrid.query(x,z,[]); let best=null, bd=14;
    for(const sg of q){
      if((RANK[sg.road.hw]??9)>5) continue;
      const d=pointSegDist(x,z,sg.ax,sg.az,sg.bx,sg.bz); if(d>=bd) continue;
      const ux=sg.bx-sg.ax, uz=sg.bz-sg.az, uu=ux*ux+uz*uz;
      const u=uu? Math.max(0,Math.min(1,((x-sg.ax)*ux+(z-sg.az)*uz)/uu)) : 0;
      bd=d; best={ x:sg.ax+ux*u, z:sg.az+uz*u };
    }
    return best || { x, z };
  };
  for(let i=0;i<nodes.length-1;i++){
    const ax=G.X[nodes[i]], az=G.Z[nodes[i]], bx=G.X[nodes[i+1]], bz=G.Z[nodes[i+1]];
    const l=Math.hypot(bx-ax,bz-az);
    if(l<.4) continue;                                                    // duplicitný uzol grafu
    const E=trafficEdgeInfo(ax,az,bx,bz), v=Math.min(TRUCK_VMAX, E.v*.86);
    const steps=Math.max(1, Math.ceil(l/45));
    for(let k=0;k<steps;k++){
      const u=k/steps, p=snap(ax+(bx-ax)*u, az+(bz-az)*u);
      N.push({ x:p.x, z:p.z, lane:E.lane, v });
    }
  }
  { const e=nodes[nodes.length-1], p=snap(G.X[e],G.Z[e]);
    if(N.length) N.push({ x:p.x, z:p.z, lane:N[N.length-1].lane, v:N[N.length-1].v }); }
  if(N.length<8) return null;
  for(let pass=0;pass<6;pass++)                                           // vyhladiť skoky pri zmene triedy cesty
    for(let i=1;i<N.length-1;i++){
      N[i].lane=(N[i-1].lane+2*N[i].lane+N[i+1].lane)/4;
      N[i].v=(N[i-1].v+2*N[i].v+N[i+1].v)/4;
    }
  let P=[];                                                               // posun vpravo: vpravo = (-uz, ux)
  const push=(x,z,v)=>{ const l=P[P.length-1]; if(l && Math.hypot(x-l.x,z-l.z)<6) return; P.push({ x, z, v }); };   // zahodiť mikrolomy (šum OSM súradníc)
  for(let i=0;i<N.length;i++){
    const p=N[i], q=N[i+1]||p, r=N[i-1]||p;
    const ux=q.x-r.x, uz=q.z-r.z, l=Math.hypot(ux,uz)||1;
    push(p.x-uz/l*p.lane, p.z+ux/l*p.lane, p.v);
  }
  if(P.length<8) return null;
  const Q=[P[0]];
  for(let i=1;i<P.length-1;i++){
    const a=P[i-1], b=P[i], c=P[i+1];
    const ax=a.x-b.x, az=a.z-b.z, cx=c.x-b.x, cz=c.z-b.z, la=Math.hypot(ax,az)||1, lc=Math.hypot(cx,cz)||1;
    const tn=Math.PI-Math.acos(Math.max(-1,Math.min(1,(ax*cx+az*cz)/(la*lc))));   // o koľko sa stáča (0 = rovno)
    if(tn<.21 || Math.min(la,lc)<9){ if(Math.min(la,lc)>=9) Q.push(b); continue; }   // mikroroh vynechať (viedol by priamo)
    const f=Math.min(Math.min(la,lc)*.45, 30*Math.tan(tn*.5));              // ramená krivky ~ polomer zákruty
    const A={ x:b.x+ax/la*f, z:b.z+az/la*f, v:b.v }, C={ x:b.x+cx/lc*f, z:b.z+cz/lc*f, v:b.v };
    Q.push(A);
    for(const u of [.3,.55,.8]){                                            // kvadratická Bézierova krivka (riadiaci bod je roh)
      const w0=(1-u)*(1-u), w1=2*u*(1-u), w2=u*u;
      Q.push({ x:w0*A.x+w1*b.x+w2*C.x, z:w0*A.z+w1*b.z+w2*C.z, v:b.v });
    }
    Q.push(C);
  }
  Q.push(P[P.length-1]); P=Q;
  let cum=0;
  for(let i=0;i<P.length;i++){                                       // dráha + rýchlosť z polomeru oblúka
    const p=P[i]; if(i) cum+=Math.hypot(p.x-P[i-1].x,p.z-P[i-1].z); p.c=cum;
    const a=P[Math.max(0,i-1)], c=P[Math.min(P.length-1,i+1)];
    const abx=p.x-a.x, abz=p.z-a.z, cbx=c.x-p.x, cbz=c.z-p.z, cr=Math.abs(abx*cbz-abz*cbx);
    const d3=Math.hypot(c.x-a.x,c.z-a.z);
    p.vmax= cr<1e-2? TRUCK_VMAX : Math.max(3.8, Math.min(TRUCK_VMAX, Math.sqrt(2.2*(Math.hypot(abx,abz)*Math.hypot(cbx,cbz)*d3)/(2*cr))));
  }
  return { pts:P, len:cum };
}
// bod lomenej čiary v dráhe s (hint je predchádzajúci index – trasa má tisíce bodov)
function truckPointAt(P,s,hint){
  let k=hint>0? hint : 1;
  while(k>1 && P[k-1].c>s) k--;
  while(k<P.length-1 && P[k].c<s) k++;
  const a=P[k-1], b=P[k], u=Math.max(0,Math.min(1,(s-a.c)/((b.c-a.c)||1)));
  return { x:a.x+(b.x-a.x)*u, z:a.z+(b.z-a.z)*u, i:k };
}

/* ---------- vznik a zánik ---------- */
function truckSeen(x,z){
  const d=Math.hypot(x-car.x,z-car.z);
  if(d>320) return false;
  if(d<50) return true;
  if(((x-car.x)*Math.cos(car.h)+(z-car.z)*Math.sin(car.h))/d<.25) return false;   // za hráčom
  return !losBlocked(car.x,car.z,x,z);
}
/* voľné miesto pre vznik – kamión nesmie vyskočiť za stojaci autobus alebo do zápchy,
   inak by hneď zbrzdil na nulu a stál by uprostred cesty */
function truckBusy(x,z,r){
  for(const B of BUSES){ if(B.active && Math.hypot(B.x-x,B.z-z)<r) return true; }
  for(const o of TRAFFIC.cars){ if(o.active && Math.hypot(o.x-x,o.z-z)<r*.6) return true; }
  for(const o of farmBodies()){ if(Math.hypot(o.x-x,o.z-z)<r*.6) return true; }
  return false;
}
function truckSpawn(t){
  if(!TRUCKS.routes.length) return false;
  const far=scene.fog? scene.fog.far : 950, jet=truckJet(), ch=Math.cos(car.h), sh=Math.sin(car.h);
  // dva pokusy: najprv bod pred autom v pásme mimo dohľad, pri neúspechu aj kdekoľvek okolo
  for(let pass=0;pass<2;pass++){
    const lo=jet? far+150 : (pass? 260 : 350), hi=jet? 2200 : (pass? 1200 : 900);
    // body tratí v pásme okolo hráča (trasy sú aj 25 km dlhé, náhodný bod by netrafil)
    const cand=[];
    for(const R of TRUCKS.routes){ const P=R.pts;
      for(let i=0;i<P.length;i+=3){
        const p=P[i], dx=p.x-car.x, dz=p.z-car.z, d=Math.hypot(dx,dz);
        if(d<lo || d>hi) continue;                                  // mimo dohľad, ale nie na druhom konci mapy
        if(p.c<150 || R.len-p.c<1200) continue;                     // nechaj dostatok trate – nesmie zaparkovať pred hráčom
        if(!jet && !pass && (dx*ch+dz*sh)/d<.15) continue;           // radšej pred autom, aby sme ho dobehli
        if(!jet && d<far*.9 && truckSeen(p.x,p.z)) continue;         // nevzniknúť priamo pred očami
        cand.push([R,p.c]);
        if(cand.length>160) break;
      } }
    for(let k=0;k<14 && cand.length;k++){
      const c=cand[(Math.random()*cand.length)|0], Rr=c[0];
      // posun o kus ďalej po trase (max. 80 m), aby kamión nevznikol stále na tom istom bode
      const s=Math.max(60, Math.min(Rr.len-1000, c[1] + Math.random()*160 - 80));
      const p=truckPointAt(Rr.pts,s), d=Math.hypot(p.x-car.x,p.z-car.z);
      if(d<lo*.9 || d>hi*1.1) continue;
      let near=1e9; for(const o of TRUCKS.list) if(o.active) near=Math.min(near,Math.hypot(o.x-p.x,o.z-p.z));
      if(near<170 || truckBusy(p.x,p.z,45) || mpnSees(p.x,p.z)) continue;
      if(!t.M){ t.M=truckMakeModel(TRUCKS.list.indexOf(t)%2===0? 'rampa' : undefined); t.g=t.M.g; t.tg=t.M.tg; }   // každý druhý slot má náves s rampou (skoky autom) – asi polovica kamiónov
      truckRecolor(t.M.M);                                                 // iná farba pri každom vzniku – model (štýl návesu) sa necháva
      const q=truckPointAt(Rr.pts,s+6), h=Math.atan2(q.z-p.z,q.x-p.x), fx=Math.cos(h), fz=Math.sin(h);
      Object.assign(t,{ free:false, active:true, R:Rr, s, k:0, x:p.x, z:p.z, h, hT:h, v:11, steerA:0, stuckT:0, brake:false,
                         softT:0, avoidT:0, avoidA:0, near:1e9 });
      t.y=roadTopH(t.x,t.z);
      t.tx=t.x-fx*(TRC.KING+TRV.AXLE); t.tz=t.z-fz*(TRC.KING+TRV.AXLE);   // nápravy návesu za točňom
      t.mx=t.x-fx*(TRC.KING+TRV.KING); t.mz=t.z-fz*(TRC.KING+TRV.KING);
      t.my=t.y;
      dmgRepair(t.g); dmgRepair(t.tg); t.g.visible=true; t.tg.visible=true; truckPose(t,1/60);
      return true;
    }
  }
  return false;
}
function truckDespawn(t){ mpnDrop(t); t.active=false; t.free=true; if(t.g){ t.g.visible=false; t.tg.visible=false; } }

/* ---------- jazda ---------- */
// voľná dráha v pruhu pred kamiónom (brzdná vzdialenosť k prekážke)
function truckBlock(t,soft){
  const fx=Math.cos(t.h), fz=Math.sin(t.h), rx=-fz, rz=fx;
  const ahead=(x,z,lat,to)=>{ const ax=x-t.x, az=z-t.z, al=ax*fx+az*fz;
    return al>0 && al<to && Math.abs(ax*rx+az*rz)<lat? al : null; };
  let blk=1e9; t.near=1e9; t.beside=false;
  // soft = kamión už dlho stojí: stojace autá a pomalé stroje sa obídu, inak by sa zasekol natrvalo.
  // t.near je vzdialenosť najbližšieho stojaceho vozidla pred nami a t.beside, že niečo z nášho pruhu
  // je ešte len pri nás (podľa toho sa drží vybočenie doľava, kým súprava neprejde).
  const add=(x,z,lat,to,pad,always)=>{ const a=ahead(x,z,lat,to);
    if(a!==null && (always || !soft)) blk=Math.min(blk,a-pad);
    if(always) return;
    const b=ahead(x,z,lat+2.8,to); if(b!==null) t.near=Math.min(t.near,b);      // širší pás – vozidlo musíme sledovať aj počas obchádzania
    const dx=x-t.x, dz=z-t.z; if(dx*dx+dz*dz<400) t.beside=true; };
  for(const o of mpBodies()) if(Math.abs(o.y-t.y)<3) add(o.x,o.z,TRC.HW+Math.min(1,o.hw)+.4,36,4.9+o.hl,false);   // ostatní hráči online
  if(!truckJet() && Math.abs(car.y-t.y)<3) add(car.x,car.z,Math.min(2.2,TRC.HW+CAR_HW+.4),36,4.9+2.2,false);
  for(const o of TRAFFIC.cars){ if(!o.active || o.pkd && !o.mv || Math.abs(o.x-t.x)>40 || Math.abs(o.z-t.z)>40) continue;
    add(o.x,o.z,2.0,36,TRC.HL+o.hl+2,false); }
  for(const o of farmBodies()){ if(Math.abs(o.x-t.x)>40 || Math.abs(o.z-t.z)>40) continue;
    add(o.x,o.z,2.4,40,TRC.HL+o.hl+2.5,false); }                       // traktor s vlečkou, kombajn
  for(const B of BUSES){ if(!B.active || Math.abs(B.x-t.x)>45 || Math.abs(B.z-t.z)>45) continue;
    add(B.x,B.z,2.4,40,TRC.HL+BUS_L*.5+2, B.v>=.5); }                  // stojaci autobus na zastávke sa obíde
  for(const o of TRUCKS.list){ if(o===t || !o.active) continue;        // iný kamión sa obchádzať nedá – brzdí vždy
    for(const q of [[o.x,o.z,TRC.HL],[o.mx,o.mz,TRV.HL]]) add(q[0],q[1],2.2,70,TRC.HL+q[2]+3,true); }
  return blk;
}
function truckStep(t,dt){
  const P=t.R.pts, end=t.R.len-10;
  // cieľová rýchlosť: trieda cesty, polomer zákruty a brzdenie pred prekážkou
  const A=truckPointAt(P,t.s,t.k); t.k=A.i;
  let vT=P[A.i].v;
  for(let j=A.i;j<P.length && P[j].c-t.s<80;j++) vT=Math.min(vT, Math.sqrt(P[j].vmax*P[j].vmax+2.6*Math.max(0,P[j].c-t.s)));
  // režim obchádzania: po 6 s státia prestane čakať pred stojacim vozidlom; okno trvá 16 s, aby
  // prekážku stihol obísť (bez neho by opäť brzdil – kamión by pred ňou len „cvakal“ brzdami)
  if(t.stuckT>6) t.softT=16; else if(t.softT>0) t.softT-=dt;
  const soft=t.softT>0;
  // brzdenie podľa voľnej dráhy: odmocninový zákon (v² = 2·a·s) – pri lineárnom by kamión pri
  // vyššej rýchlosti nedokázal spomaliť a dotiahol by sa na prekážku príliš blízko
  let blk=truckBlock(t, soft);
  { const fx=Math.cos(t.h), fz=Math.sin(t.h), g=npcProbe(t,'trk'+TRUCKS.list.indexOf(t),t.x+fx*1.2,t.z+fz*1.2,t.h,TRC.HL,TRC.HW,Math.max(3,Math.min(13,t.v*1.1+2.5)));
    if(g<1e8) blk=Math.min(blk,g-1); }   // obrysy vozidiel aj počas obchádzania (traffic.js)
  if(blk<1e8) vT=Math.min(vT, Math.sqrt(Math.max(0,blk*6)));
  const sl=sigLimit(t.x+Math.cos(t.h)*1.2,t.z+Math.sin(t.h)*1.2,t.h,TRC.HL,t.v); if(sl<vT) vT=sl<.6? 0 : sl;   // červená (signals.js)
  const atEnd=t.s>=end;                                             // koniec trate: postaviť sa na kraj a čakať, kým zmizne z dohľadu
  if(atEnd) vT=0;
  const F=truckPointAt(P,t.s,t.k), k=1-Math.exp(-dt*7);
  // stojace vozidlo v pruhu: vybočenie doľava (cez protiľahlý pruh) riadené prejdenou dráhou,
  // sklon 1:2 – teda najviac ~26°, čo zodpovedá reálnemu zaradeniu. Vždy drží, kým sme okolo vozidla.
  // rozhodnutie obísť (soft) platí, kým súprava okolo vozidla neprejde – dovtedy držíme vybočenie
  if((soft || t.avoidT>0) && (t.near<70 || t.beside)) t.avoidT=6; else if(t.avoidT>0) t.avoidT-=dt;
  if(t.v>.5){ const dA=t.v*dt*.5;
    t.avoidA=t.avoidT>0? Math.min(2.4, (t.avoidA||0)+dA) : Math.max(0, (t.avoidA||0)-dA); }
  if(t.avoidA>.05){ F.x+=Math.sin(t.h)*t.avoidA; F.z-=Math.cos(t.h)*t.avoidA; }
  const Q=truckPointAt(P,t.s+6+t.v*.5,t.k), th=Math.atan2(Q.z-t.z,Q.x-t.x);
  const e=Math.atan2(Math.sin(th-t.h),Math.cos(th-t.h));
  if(Math.abs(e)>.3) vT=Math.min(vT, 2.5+6/Math.abs(e));               // nestáčať sa do rohu v plnej rýchlosti
  t.brake=vT<t.v-1.2 || blk<12;
  t.v+=Math.max(-5*dt, Math.min(1.1*dt, vT-t.v)); t.v=Math.max(0,t.v); t.s+=t.v*dt;
  if(t.s>end){ t.s=end; t.v=Math.min(t.v,vT); }
  if(t.v<.4){ if(sl>1e8) t.stuckT+=dt; } else t.stuckT=0;
  // pozícia a smer ťahača – náves obmedzuje rýchlosť otáčania (inak by sa priečne zošmykol)
  t.x+=(F.x-t.x)*k; t.z+=(F.z-t.z)*k;
  const wmax=Math.max(.18, Math.min(1.1, t.v*.09));
  t.h+=Math.max(-wmax*dt, Math.min(wmax*dt, e*2.6));
  t.steerA=Math.max(-.5,Math.min(.5,e*1.1));
  t.y+=(surfaceH(t.x,t.z,t.y).h-t.y)*Math.min(1,dt*9);
  // kĺbový náves: nápravy sa ťahajú za točňom, smer návesu je z náprav na točeň
  const fx=Math.cos(t.h), fz=Math.sin(t.h), kx=t.x-fx*TRC.KING, kz=t.z-fz*TRC.KING;
  const dx=kx-t.tx, dz=kz-t.tz;
  let hT=Math.atan2(dz,dx);
  // lom obmedzený na ~34° – väčší by dostal predok návesu do kabíny; zadok sa reálne vyšmykuje von
  const ja=Math.atan2(Math.sin(hT-t.h),Math.cos(hT-t.h));
  if(Math.abs(ja)>TRUCK_ART) hT=t.h+(ja>0? TRUCK_ART : -TRUCK_ART);
  t.tx=kx-Math.cos(hT)*TRV.AXLE; t.tz=kz-Math.sin(hT)*TRV.AXLE;
  t.hT=hT;
  t.mx=kx-Math.cos(t.hT)*TRV.KING; t.mz=kz-Math.sin(t.hT)*TRV.KING;
  truckPose(t,dt);
  if(atEnd && t.v<.3 && !truckSeen(t.x,t.z)) truckDespawn(t);        // na konci trate zmizne až mimo dohľad
}
// nasadenie oboch modelov do sveta (poloha, sklon podľa terénu, kolesá)
function truckPose(t,dt){
  const M=t.M;
  farmPose(t.g,t.x,t.y,t.z,t.h,5.6,2.4,t.y,true);
  const fx=Math.cos(t.hT), fz=Math.sin(t.hT);
  const yF=surfaceH(t.mx+fx*TRV.L*.45,t.mz+fz*TRV.L*.45,t.y).h, yR=surfaceH(t.mx-fx*TRV.L*.45,t.mz-fz*TRV.L*.45,t.y).h;
  t.my=t.my===undefined? (yF+yR)*.5 : t.my+((yF+yR)*.5-t.my)*Math.min(1,dt*9);
  t.tg.position.set(t.mx,t.my,t.mz);
  t.pt=Math.atan2(yF-yR,TRV.L*.9);                                    // sklon návesu (rampa – truckSurfH)
  t.tg.rotation.order='YXZ'; t.tg.rotation.set(-t.pt, Math.PI/2-t.hT, 0);
  const sp=t.v*dt;
  for(const w of M.wheels) w.rotation.x+=sp/TRC.WR;
  for(const w of M.tWheels) w.rotation.x+=sp/TRV.WR;
  for(const s of M.steer) s.rotation.y=-t.steerA;
}
// svetlá: v noci svietia, pri brzdení sa rozžiaria brzdové
function truckLights(t){
  const M=t.M.M, on=typeof DN!=='undefined'? Math.max(0,Math.min(1,(DN.N-.3)/.35)) : 0;
  M.head.emissiveIntensity=on*2.4; M.tail.emissiveIntensity=.15+on*1.1;
  M.brake.emissiveIntensity=t.brake? 2.6 : on*.25;
  for(const s of t.M.hGlow) s.material.opacity=on*.8;
  for(const s of t.M.tGlow) s.material.opacity=on*.5+(t.brake? .4 : 0);
}

/* ---------- hlavná slučka ---------- */
function updateTrucks(dt,live){
  if(!TRUCKS.ok){ if(WORLD && WORLD.roadGrid) truckInit(); if(!TRUCKS.ok) return; }
  const jet=truckJet(), far=scene.fog? scene.fog.far : 950;
  let nAct=0; for(const t of TRUCKS.list) if(t.active && (!MP.ok || Math.hypot(t.x-car.x,t.z-car.z)<1300)) nAct++;
  const show=live || (typeof DEV!=='undefined' && DEV.on && DEV.npcOn);   // v dev režime (tlačidlo NPC) sa kamióny objavia tiež
  if(show){
    TRUCKS.routeT-=dt;                                            // trate okolo hráča – stavia sa podľa potreby (A* je drahý)
    if(TRUCKS.routeT<=0){ TRUCKS.routeT=25; TRUCKS.job=truckEnsureRoutes(car.x,car.z); }
    else if(TRUCKS.job && TRUCKS.job.next().done) TRUCKS.job=null;
    TRUCKS.spawnT-=dt;
    if(nAct<TRUCKS.cap && TRUCKS.spawnT<=0){
      TRUCKS.spawnT=4+Math.random()*5;                                            // častejšie (viac kamiónov, rampy na skoky)
      const night=typeof DN!=='undefined' && DN.L<.14;
      if(Math.random()< (night? .4 : .85)){                       // náhodný voľný slot – aby sa dokola neopakoval stále ten istý model
        const pool=TRUCKS.list.filter(o=>o.free);
        if(pool.length){ const t=pool[(Math.random()*pool.length)|0]; if(truckSpawn(t)) nAct++; } } }
  }
  for(const t of TRUCKS.list){
    if(!t.active) continue;
    if(t.mpg){ mpnTruck(t,dt); truckLights(t); continue; }   // počíta ho iný hráč (mp-npc.js)
    const d=Math.hypot(t.x-car.x,t.z-car.z);
    if(d>(jet? far+700 : 1500) && !mpnKeep(t.x,t.z,800) || t.stuckT>150 || (d>250 && t.stuckT>12 && !truckSeen(t.x,t.z))){ truckDespawn(t); continue; }
    if(!show) continue;                                   // pauza: kamión stojí (ako TRAFFIC)
    truckStep(t,dt); truckLights(t);
  }
  truckAudio(live);
  truckBodies(true);                                    // kvádre pre TRAFFIC a BUSES v ďalšom snímku
}

/* ---------- zvuk (ten istý motor ako prímestský autobus) ---------- */
function truckAudio(live){
  const c=typeof audio!=='undefined'? audio.ctx : null; if(!c) return;
  const eng=audio.busEng;                                                        // dekódovaný buffer autobusu
  if(!eng) return;
  if(!TRUCKS.au){
    const src=c.createBufferSource(); src.buffer=eng.src.buffer; src.loop=true;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1600;
    const gn=c.createGain(); gn.gain.value=0; src.connect(lp); lp.connect(gn); gn.connect(audio.master); src.start();
    TRUCKS.au={ src, lp, gn };
  }
  let best=null, minD=95;
  if(live && state==='drive' && !audio.muted){
    for(const t of TRUCKS.list){ if(!t.active) continue; const d=Math.hypot(t.x-car.x,t.z-car.z); if(d<minD){ minD=d; best=t; } }
  }
  const tt=c.currentTime, g=best? .24*Math.pow(1-minD/95,2) : 0;
  TRUCKS.au.gn.gain.setTargetAtTime(g,tt,.1);
  if(best){ const sp=Math.min(1,best.v/19);
    TRUCKS.au.src.playbackRate.setTargetAtTime((.96+sp*.72)*pbyDop(best),tt,.08);
    TRUCKS.au.lp.frequency.setTargetAtTime(1100+sp*1600,tt,.12); }
}

/* ---------- kolízie a zásahy ---------- */
// kvádre súpravy (ťahač a náves) pre zrážky, minimapu aj zásahy raketou – volá ich aj TRAFFIC a BUSES,
// preto sa výsledok krátko ponechá (prepočíta sa naplno, ak o to modul explicitne požiada)
function truckBodies(now){
  if(!TRUCKS.ok) return [];
  if(!now && TRUCKS.bA && performance.now()-TRUCKS.bT<50) return TRUCKS.bA;
  TRUCKS.bT=performance.now(); TRUCKS.bA=TRUCKS.bA||[]; const out=TRUCKS.bA; out.length=0;
  for(const t of TRUCKS.list){ if(!t.active) continue;
    out.push({ x:t.x+Math.cos(t.h)*1.2, z:t.z+Math.sin(t.h)*1.2, h:t.h, hl:3.4, hw:TRC.HW, y:t.y, V:t, cab:true });
    if(t.M.style==='rampa'){ const e=(-TRUCK_RAMP.z0-TRV.HL)/2;              // rampa presahuje dozadu
      out.push({ x:t.mx-Math.cos(t.hT)*e, z:t.mz-Math.sin(t.hT)*e, h:t.hT, hl:TRV.HL+e, hw:TRV.HW, y:t.my||t.y, V:t, ramp:true }); }
    else out.push({ x:t.mx, z:t.mz, h:t.hT, hl:TRV.HL, hw:TRV.HW, y:t.my||t.y, V:t }); }
  return out;
}
function truckCollide(){
  if(!TRUCKS.ok) return;
  for(const b of truckBodies(true)){
    if(Math.abs(car.y-b.y)>3.2) continue;
    if(b.cab && (car.y>b.y+3.4 || (car.onTruck || car.air) && car.y>b.y+2.2)) continue;   // auto na rampe, streche kabíny alebo letí ponad ňu
    if(b.ramp){ const t=b.V, lz=(car.x-t.mx)*Math.cos(t.hT)+(car.z-t.mz)*Math.sin(t.hT);
      if(lz<TRUCK_RAMP.z0+3) continue;                                          // nízky koniec rampy sa dá prejsť (zozadu aj zboku)
      const r=truckRampAt(t,car.x,car.z,true); if(r!==null && car.y>r-.8) continue; }   // auto ide po rampe (zboku do vyššej časti narazí)
    const fx=Math.cos(b.h), fz=Math.sin(b.h), dx=car.x-b.x, dz=car.z-b.z;
    if(dx*dx+dz*dz>(b.hl+4)**2) continue;
    const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, R=1.3;
    const cx=Math.max(-b.hl,Math.min(b.hl,lx)), cy=Math.max(-b.hw,Math.min(b.hw,ly));
    let nx=lx-cx, ny=ly-cy, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=b.hl-Math.abs(lx), py=b.hw-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx;
    car.x+=wx*push; car.z+=wz*push;
    const vx=Math.cos(b.V.h)*b.V.v, vz=Math.sin(b.V.h)*b.V.v, vn=(car.vx-vx)*wx+(car.vz-vz)*wz;
    if(vn>=0) continue;
    const bk=physBounce(1.5); car.vx-=vn*bk*wx; car.vz-=vn*bk*wz;                // kamión je ťažký, auto sa odrazí (ťažké vozidlo hráča nie)
    if(-vn>3) thud(Math.min(1,-vn/16),'heavy'); dmgBody(b,b.cab? b.V.g : b.V.tg,cx,cy,wx,wz,-vn*.5,b.y);
    if(-vn>4) b.V.v*=.5;
  }
}
// výška plechu rampy v bode x,z (null mimo rampy); wide = s rezervou na šírku (zrážky)
function truckRampAt(t,x,z,wide){
  const c=Math.cos(t.hT), s=Math.sin(t.hT), dx=x-t.mx, dz=z-t.mz, lz=dx*c+dz*s, lx=-dx*s+dz*c;
  if(Math.abs(lx)>TRUCK_RAMP.hw+(wide? .5 : 0)) return null;
  const p=truckRampProfile(lz); return p===null? null : (t.my||t.y)+p+lz*Math.tan(t.pt||0);
}
// povrch kamiónov pre auto hráča: rampa návesu a strecha kabíny. Platí len zhora – na plochu vyššiu ako 0,7 m nad autom
// sa nevyjde (zboku do rampy auto narazí, truckCollide). Vráti výšku alebo -Infinity.
function truckSurfH(x,z,refY){
  let best=-Infinity; if(!TRUCKS.ok) return best;
  for(const t of TRUCKS.list){ if(!t.active || Math.abs(t.x-x)>30 || Math.abs(t.z-z)>30) continue;
    if(t.M.style==='rampa'){ const h=truckRampAt(t,x,z,false); if(h!==null && h-refY<.7 && h>best) best=h; }
    const c=Math.cos(t.h), s=Math.sin(t.h), dx=x-t.x, dz=z-t.z, lz=dx*c+dz*s, lx=-dx*s+dz*c;
    if(lz>1.75 && lz<4.5 && Math.abs(lx)<1.2){ const h=t.y+3.87; if(h-refY<.7 && h>best) best=h; } }
  return best;
}
// terén / mostovka alebo kamión – pre kolesá a sklon auta hráča (main.js, physics.js); car.onTruck = niektoré koleso je na kamióne
function carSurfH(x,z,refY,extra){
  let g=surfaceH(x,z,refY,extra).h; const k=truckSurfH(x,z,refY);
  if(CAR.phys && CAR.phys.amph){ const l=waterLevelAt(x,z); if(l!==null && l-1.05>g) g=l-1.05; }   // BVP pláva
  if(k>g){ carSurfH.hit=true; return k; } return g;
}
// bod zamerania rakety (predok ťahača)
function truckTargetPos(t,out){ return t.active? out.set(t.x+Math.cos(t.h)*1.2,t.y+2.2,t.z+Math.sin(t.h)*1.2) : null; }
// zásah raketou: kamión zmizne (výbuch kreslí raketa)
function truckWreck(t){ if(t && t.active) truckDespawn(t); }
