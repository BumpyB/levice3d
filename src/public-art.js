'use strict';
// ================================================================
//  Umenie vo verejnom priestore – Levice
//  Sochy, plastiky a nástenné mozaiky v meste. Diela sa modelujú len podľa
//  podkladov (fotky, OSM, kronika mesta); čo je odhad, je označené v komentári.
//  Zdroj podkladov je uvedený pri každom diele.
// ================================================================

/* ---------------- pomôcky ---------------- */

// deterministický generátor náhodných čísel – patina vyzerá pri každom spustení rovnako
function artRnd(seed){ let s=seed||1; return ()=>{ s=(s*16807)%2147483647; return s/2147483647; }; }

// bronz so sochársky hrubým povrchom – fľaky patiny a stopy po počasi
function artBronzeTex(){
  if(artBronzeTex.t) return artBronzeTex.t;
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(7);
    g.fillStyle='#7a6446'; g.fillRect(0,0,W,H);
    for(let i=0;i<380;i++){ g.globalAlpha=.08+r()*.16;                       // fľaky svetlejšej aj tmavšej bronzy
      g.fillStyle=['#8d7657','#5e4a32','#9c8664','#4e3d2b','#6a7358'][(r()*5)|0];
      g.beginPath(); g.ellipse(r()*W,r()*H,4+r()*20,3+r()*13,r()*3,0,Math.PI*2); g.fill(); }
    for(let i=0;i<50;i++){ g.globalAlpha=.06+r()*.08;                        // stopy stekajúcej vody
      g.fillStyle= r()<.7? '#4a3d2f' : '#a4906c'; const x=r()*W;
      g.fillRect(x,r()*H*.5,2+r()*3,H*.2+r()*H*.5); }
    g.globalAlpha=1; });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return artBronzeTex.t=t;
}
function artBronze(){
  if(artBronze.m) return artBronze.m;
  const m=new THREE.MeshPhongMaterial({ map:artBronzeTex(), specular:0x1a1610, shininess:26, flatShading:true });
  m.userData.shared=true; return artBronze.m=m;                              // textúra je zdieľaná – pri odľahčení sa nesmie zničiť
}
// tmavší bronz bez kresby (dosky, remeň, vrecká, medaily)
function artBronzeDark(){
  if(artBronzeDark.m) return artBronzeDark.m;
  const m=new THREE.MeshPhongMaterial({ color:0x5b4a33, specular:0x181410, shininess:18, flatShading:true });
  m.userData.shared=true; return artBronzeDark.m=m;
}
// svetlá žula na podstavci (jemné zrno)
function artGranite(){
  if(artGranite.m) return artGranite.m;
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(23);
    g.fillStyle='#c7c4bd'; g.fillRect(0,0,W,H);
    for(let i=0;i<2600;i++){ g.fillStyle=['#b3afa6','#ddd9d1','#9a968e','#c2bcae','#a8a29a'][(r()*5)|0];
      g.globalAlpha=.25+r()*.45; const s=1+r()*2.4; g.fillRect(r()*W,r()*H,s,s); }
    g.globalAlpha=1; });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.MeshLambertMaterial({ map:t }); m.userData.shared=true;
  return artGranite.m=m;
}
// žulová dlažba z malých kockiek (plocha okolo podstavca)
function artSettTex(){
  if(artSettTex.t) return artSettTex.t;
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(41), n=16, s=W/n;
    g.fillStyle='#8b8880'; g.fillRect(0,0,W,H);
    for(let a=0;a<n;a++) for(let k=0;k<n;k++){ const v=(r()*26-13)|0;
      g.fillStyle='rgb('+(196+v)+','+(193+v)+','+(186+v)+')'; g.fillRect(k*s+1.5,a*s+1.5,s-3,s-3);
      if(r()<.10){ g.fillStyle='rgba(70,90,60,.35)'; g.fillRect(k*s+1.5,a*s+s-3.5,s-3,2); } } });   // mech v škárach
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return artSettTex.t=t;
}

/* ================================================================
   SOCHA M. R. ŠTEFÁNIKA – park M. R. Štefánika (Levice)
   Podklady: levice.sk (Historické pamiatky) a Levická informačná agentúra
   (lialevice.sk, článok Socha generála M. R. Štefánika). Bronzová socha
   vysoká 2,4 m je dielom Mareka Mikloša, odhalená bola 4. 5. 2007 v mestskom
   parku, ktorý nesie Štefánikovo meno; je dominantou parku. Pôvodnú sochu
   z roku 1932 (Miroslav Matoška) roku 1938 odstránili a po vojne zničili.
   Poloha: OSM node 1266777949 (historic=memorial, memorial=statue,
   material=bronze, artist_name=Marek Mikloš, start_date=2007-05-04) v parku
   leisure=park (way 295552480), západne od Kauflandu.
   Podľa fotiek: postava v uniforme čs. légtu – dôstojnícka čiapka s krátkym
   šiltom, stojací golier, krížny remeň cez pravé rameno, pás s prackou, dve
   náprsné a dve spodné vrecká, stuhy medail na ľavej strane hrude, rukavice,
   nohavice zastrčené vo vysokých topánkach; povrch je hrubo modelovaný.
   Postoj mierne rozkročený, ruky visia pozdĺž tela, hlava je mierne otočená
   doprava a zdvihnutá.
   Podstavec: svetlý bodkovaný žulový kváder (~1,0 m) s bronzovou doskou
   zapílenou šikmo do prednej steny; na hlavici leží drsná tmavá doska, na
   ktorej stoja nohy, a okolo nej vence a kytice od návštevníkov. Celé stojí
   na štvorcovej dlažbe z kockiek, okolie tvorí lúka so vzrastlými ihličnanmi.
   Odhady (podklad ich neuvádza): orientácia sochy – pozerá na lúku k aleji;
   rozmery podstavca; text na doske – na fotkách je nečitateľný, preto
   nechávame dosku bez nápisu.
   ================================================================ */
const ART_STEF={ lat:48.2156834, lon:18.6054222, h:-Math.PI/4,   // {lat,lon} z OSM, h = smer pohľadu (odhad)
                 clear:6.5 };                                    // m – čistina okolo podstavca (stromy z DMP)

// postava generála – 2,4 m, predok +z, začína na nule (na tmavej doske)
function artStefanikFigure(){
  const g=new THREE.Group(), br=artBronze(), dk=artBronzeDark();
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z);
    if(rx) o.rotation.x=rx; if(ry) o.rotation.y=ry; if(rz) o.rotation.z=rz;
    o.castShadow=true; g.add(o); return o; };
  // nohy: topánky (vysoké tmavé holeňáky), nohavice, stehná – nohy mierne od seba
  for(const s of [-1,1]){
    add(new THREE.BoxGeometry(.17,.12,.36),dk,s*.140,.06,.055);                                   // chodidlo
    add(new THREE.CylinderGeometry(.108,.124,.56,9),dk,s*.140,.38,0);                             // holeňák
    add(new THREE.CylinderGeometry(.136,.118,.10,9),dk,s*.140,.68,0);                             // horný okraj holeňáka
    add(new THREE.CylinderGeometry(.142,.120,.40,9),br,s*.146,.92,0);                             // nohavica nad holeňák
    add(new THREE.CylinderGeometry(.166,.142,.38,9),br,s*.158,1.20,0);                            // stehno
  }
  // trup: nohavice/panva, rock blůzy, pás, hrudník – krabicové diely, ako pri liatí
  add(new THREE.BoxGeometry(.42,.24,.30),br,0,1.34,0);
  add(new THREE.BoxGeometry(.52,.28,.33),br,0,1.53,0);                                            // rock blůzy cez boky
  add(new THREE.BoxGeometry(.60,.42,.33),br,0,1.78,0);
  add(new THREE.BoxGeometry(.48,.085,.33),dk,0,1.47,0);                                           // pás
  add(new THREE.BoxGeometry(.10,.09,.03),dk,0,1.47,.170);                                         // pracka
  add(new THREE.BoxGeometry(.11,.70,.035),dk,-.02,1.71,.155,0,0,.58);                             // krížny remeň (cez pravé rameno)
  for(const s of [-1,1]){
    add(new THREE.BoxGeometry(.15,.14,.035),dk,s*.135,1.82,.154);                                 // náprsné vrecká
    add(new THREE.BoxGeometry(.17,.19,.04),dk,s*.130,1.36,.166);                                  // spodné vrecká
  }
  add(new THREE.BoxGeometry(.18,.055,.02),dk,.17,1.93,.154);                                      // stuhy medail
  add(new THREE.BoxGeometry(.055,.055,.02),dk,.17,1.88,.154);                                     // medaila pod nimi
  // plecia (náramky) a ruky visia pozdĺž tela, mierne od neho; rukavice
  for(const s of [-1,1]){
    add(new THREE.BoxGeometry(.15,.06,.18),dk,s*.265,1.985,0);                                    // náramok
    add(new THREE.SphereGeometry(.118,8,6),br,s*.268,1.92,0);
    add(new THREE.CylinderGeometry(.100,.090,.44,9),br,s*.305,1.71,.03,0,0,s*.08);
    add(new THREE.CylinderGeometry(.086,.078,.34,9),br,s*.343,1.36,.06,-.10,0,s*.05);
    add(new THREE.BoxGeometry(.125,.17,.13),dk,s*.358,1.13,.075,-.10,0,s*.05);                    // rukavica
  }
  add(new THREE.BoxGeometry(.27,.11,.26),dk,0,2.03,0);                                            // stojací golier
  // hlava otočená doprava a mierne zdvihnutá – os groupy je v polohe krku
  const H=new THREE.Group(); H.position.set(0,2.05,0); H.rotation.set(-.11,-.24,0); g.add(H);
  const hadd=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z);
    if(rx) o.rotation.x=rx; if(ry) o.rotation.y=ry; if(rz) o.rotation.z=rz; o.castShadow=true; H.add(o); return o; };
  hadd(new THREE.CylinderGeometry(.082,.088,.12,8),dk,0,.03,0);                                   // krk
  hadd(new THREE.BoxGeometry(.245,.29,.25),br,0,.20,.005);                                        // hlava
  hadd(new THREE.BoxGeometry(.05,.08,.06),br,0,.18,.132);                                         // nos
  hadd(new THREE.BoxGeometry(.04,.075,.055),br,-.118,.195,0); hadd(new THREE.BoxGeometry(.04,.075,.055),br,.118,.195,0);
  hadd(new THREE.CylinderGeometry(.158,.156,.075,12),dk,0,.345,.005);                             // výložok čiapky
  hadd(new THREE.CylinderGeometry(.178,.160,.115,12),br,0,.44,.005);                              // korunka dôstojníckej čiapky
  hadd(new THREE.CylinderGeometry(.178,.168,.026,12),br,0,.505,.005);                             // vrch čiapky
  hadd(new THREE.BoxGeometry(.215,.026,.13),dk,0,.325,.118,-.17);                                 // šilt
  return g;
}

function artBuildStefanik(){
  const S=ART_STEF, c=project(S.lat,S.lon);
  let gy=1e9; for(const [ox,oz] of [[-2,-2],[2,-2],[-2,2],[2,2],[0,0]]) gy=Math.min(gy,groundH(c.x+ox,c.z+oz));
  const fx=Math.cos(S.h), fz=Math.sin(S.h);
  const G=new THREE.Group(); G.position.set(c.x,gy,c.z); G.rotation.y=Math.PI/2-S.h; scene.add(G);   // predok modelu (+z) = smer h
  const gran=artGranite();
  // podstavec stojí na dlažbe z kockiek (žulové kocky ~10 cm), okolo je trávnik.
  // doska je hrubá a mierne prevýši lúku, aby ju terén neprekryl (park miernie stúpa)
  const pt=artSettTex(); pt.repeat.set(3.8/1.6,2.8/1.6);
  const paveM=new THREE.MeshLambertMaterial({ map:pt }); paveM.userData.shared=true;
  const pave=new THREE.Mesh(new THREE.BoxGeometry(3.8,.86,2.8),paveM);
  pave.position.y=-.35; pave.receiveShadow=true; G.add(pave);
  // podstavec: svetlý žulový kváder s bronzovou doskou šikmo vpredu (foto 2 – nápis
  // na doske nie je čitateľný, preto ju nechávame bez textu), na nej drsná tmavá
  // doska, na ktorej stoja nohy; na vrchu kvádra ležia vence a kytice
  const P0=new THREE.Group(); P0.position.y=.06; G.add(P0);              // vrch dlažby
  const block=new THREE.Mesh(new THREE.BoxGeometry(1.62,.95,1.16),gran); block.position.y=.475; block.castShadow=true; P0.add(block);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(1.72,.08,1.26),gran); lip.position.y=.99; lip.castShadow=true; P0.add(lip);
  const pl=new THREE.Mesh(new THREE.BoxGeometry(.64,.42,.05),artBronzeDark()); pl.position.set(0,.84,.545); pl.rotation.x=-.80; P0.add(pl);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(1.10,.15,.76),artBronzeDark()); slab.position.set(0,1.10,-.02); slab.rotation.y=.03; slab.castShadow=true; P0.add(slab);
  // postava 2,4 m (výška podľa podkladu – mierne sa škáluje)
  const F=artStefanikFigure(); F.position.y=1.17; F.scale.setScalar(.94); P0.add(F);   // 2,4 m podľa podkladu
  // vence a kytice – na fotkách ležia na vrchu podstavca okolo bronzovej dosky
  const leaf=new THREE.MeshLambertMaterial({ color:0x3f5c38 });
  const flG=new THREE.SphereGeometry(.06,6,4); flG.userData.shared=true;
  const flC=[0xc8322c,0xe8e4dc,0xd8a534,0x2a4d94];
  const W=new THREE.Group(); W.position.set(-.52,1.09,.30); W.rotation.set(-1.35,.25,0); P0.add(W);
  const wr=new THREE.Mesh(new THREE.TorusGeometry(.28,.07,7,16),leaf); wr.castShadow=true; W.add(wr);
  for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;
    const f=new THREE.Mesh(flG,new THREE.MeshLambertMaterial({ color:flC[i&3] }));
    f.position.set(Math.cos(a)*.28, Math.sin(a)*.28, .06); W.add(f); }
  const rb=[new THREE.MeshLambertMaterial({ color:0xe8e4dc }),new THREE.MeshLambertMaterial({ color:0x2a4d94 }),new THREE.MeshLambertMaterial({ color:0xc22a24 })];
  for(let i=0;i<3;i++){ const t=new THREE.Mesh(new THREE.BoxGeometry(.06,.30,.02),rb[i]);
    t.position.set((i-1)*.06,-.44,.02); W.add(t); }
  for(const [bx,bz,rot] of [[.50,.36,.5],[-.30,.48,-.7],[.30,.52,1.1]]){
    const k=new THREE.Group(); k.position.set(bx,1.08,bz); k.rotation.y=rot; P0.add(k);
    const st=new THREE.Mesh(new THREE.BoxGeometry(.30,.07,.19),leaf); st.castShadow=true; k.add(st);
    for(let i=0;i<4;i++){ const f=new THREE.Mesh(flG,new THREE.MeshLambertMaterial({ color:flC[i] }));
      f.position.set(-.10+(i%2)*.20,.06,-.05+((i/2)|0)*.11); k.add(f); } }
  // kolízia – cez podstavec sa nedá prejsť autom ani pešo
  const P=(s,w)=>({ x:c.x+fx*s-fz*w, z:c.z+fz*s+fx*w });
  const b={ pts:[P(-.64,-.88),P(.64,-.88),P(.64,.88),P(-.64,.88)], cx:c.x, cz:c.z, area:2.3, levels:0,
    type:'barrier', noRender:true, id:'stefanik', rad:1.6, yT:gy+3.7 };
  if(polyArea(b.pts)<0) b.pts.reverse(); WORLD.buildings.push(b); WORLD.bldGrid.add(c.x,c.z,b);
  console.log('Socha M. R. Štefánika (Marek Mikloš, 2007): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   FASÁDNE MOZAIKY
   Dve nástenné mozaiky z 70. rokov, zachované na panelových a priemyselných
   stavbách. Polohu dal používateľ, vzhľad je kreslený podľa jeho fotiek
   (2026) – ide o zjednodušenú, ale vernú kompozíciu: rozloženie útvarov,
   farebnosť a mierka sediac, detail každej kameňovej inkrustácie nemôže
   byť 1:1. Rozmery odhadnuté z fotiek a z výšky stavby.
     A) rohová budova Štefánikova × Tekovská (x=−231 z=−129): vodorovná
        mozaika ľudového ornamentu – ružový podklad, biela vlnovka a kruhový
        medailón s červeným kvetom, zasadená v travertínovom ráme.
     B) hala v areáli ESt Levice (x=71 z=−1802): zvislá geometrická mozaika
        so šípkami a dráhou rakety na tmavom podklade, podpísaná „PG 1976“.
   ================================================================ */
const ART_MOS=[
  { id:'juh',   x:-231, z:-129,  az:152, w:11.6, h:3.1, y0:1.0, frame:.44, tex:'kvet' },
  { id:'sever', x:71,   z:-1802, az:-115, w:5.6, h:4.9, y0:.6,  frame:0,   tex:'strela' }
];

// nájde hranu budovy pri bode (x,z) s normálou najbližšie k azimute az (stupne, 0=východ, 90=j)
function artWallAt(x,z,azDeg){
  const q=[]; WORLD.bldGrid.query(x,z,q);
  let bd=null, bdQ=[]; bdQ.push(...new Set(q));
  for(const b of bdQ) if(pointInPoly(x,z,b.pts)){ bd=b; break; }
  if(!bd) for(const b of bdQ) if(!bd && b.type==='house'){ bd=b; break; }
  if(!bd) return null;
  const A=azDeg*Math.PI/180, ax=Math.cos(A), az2=Math.sin(A);   // požadovaná normála (0=východ, 90=j)
  let best=null;
  for(let i=0;i<bd.pts.length;i++){
    const p=bd.pts[i], r=bd.pts[(i+1)%bd.pts.length], dx=r.x-p.x, dz=r.z-p.z, L=Math.hypot(dx,dz);
    if(L<3) continue;
    let nx=dz/L, nz=-dx/L;
    const mx=(p.x+r.x)/2, mz=(p.z+r.z)/2;
    if(nx*(mx-bd.cx)+nz*(mz-bd.cz) < 0){ nx=-nx; nz=-nz; }        // normála musí smerovať od stredu budovy (von)
    const sc=(nx*ax+nz*az2) - Math.max(0,(8-L))/8*2;            // kratšie steny a nesprávny smer nevýhodné
    if(!best || sc>best.sc) best={ sc, mx, mz, nx, nz, L, lv:(bd.levels||2) };
  }
  return best;
}

// kresbu prevrstvi mriežkou kameňov – inkruštovaná mozaika je z blízka viditeľná
function artTessellate(cv,step,jit,seed){
  const g=cv.getContext('2d'), W=cv.width, H=cv.height, r=artRnd(seed);
  const src=g.getImageData(0,0,W,H).data, px=(x,y)=>{ const i=(((y|0))*W+(x|0))*4; return [src[i],src[i+1],src[i+2]]; };
  for(let y=0;y<H;y+=step) for(let x=0;x<W;x+=step){
    const c=px(x+step*.5,y+step*.5), j=1-jit+r()*jit*2;
    g.fillStyle='rgb('+Math.min(255,c[0]*j|0)+','+Math.min(255,c[1]*j|0)+','+Math.min(255,c[2]*j|0)+')';
    g.fillRect(x,y,step-1,step-1);                              // 1 px fuga medzi kamene
  }
}

// mozaika ľudového ornamentu (rohová budova) – ružové pozadie, vlnovka, medailón s kvetom
function artMosKvet(){
  if(artMosKvet.t) return artMosKvet.t;
  const cv=texCanvas(1024,274,(g,W,H)=>{
    const r=artRnd(57);
    g.fillStyle='#d5ada2'; g.fillRect(0,0,W,H);
    for(let i=0;i<7000;i++){ g.fillStyle=['#e6c6b9','#c99b8e','#f0dbcf','#b57f76','#d8aa9b'][(r()*5)|0];
      g.globalAlpha=.3+r()*.5; g.fillRect(r()*W,r()*H,4,4); }    // ružový podklad z drobných kameňov
    g.globalAlpha=1;
    // voľná vlnovka – čierna, okrová, biela a sivá čiara idú mierne posunuté
    const wave=(y0,amp,k,ph,col,w)=>{ g.strokeStyle=col; g.lineWidth=w; g.lineCap='round'; g.beginPath();
      for(let x=-30;x<=W+30;x+=10){ const y=y0+Math.sin(x*k+ph)*amp+Math.sin(x*k*2.3+ph)*amp*.34;
        if(x===-30) g.moveTo(x,y); else g.lineTo(x,y); } g.stroke(); };
    const K=.0075;
    wave(H*.70,H*.20,K,2.6,'#241f1b',30);
    wave(H*.64,H*.20,K,2.6,'#8f7c4f',24);
    wave(H*.55,H*.21,K,2.5,'#f4eee2',44);
    wave(H*.50,H*.22,K,2.5,'#b8b4aa',15);
    wave(H*.30,H*.15,K,.4,'#f0e9dc',26);
    // zákruty a ulista po ľavej strane
    const scroll=(x,y,R,a0,a1,col,w)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.arc(x,y,R,a0,a1); g.stroke(); };
    scroll(W*.075,H*.28,34,Math.PI*.2,Math.PI*2.1,'#f2ece0',20);
    scroll(W*.075,H*.28,18,Math.PI*.2,Math.PI*1.9,'#241f1b',9);
    scroll(W*.145,H*.62,44,Math.PI*1.1,Math.PI*2.6,'#b8b4aa',16);
    scroll(W*.205,H*.22,26,Math.PI*.9,Math.PI*2.4,'#8f7c4f',12);
    g.fillStyle='#241f1b';                                        // čierny list vpravo dole
    g.beginPath(); g.moveTo(W*.30,H*.86); g.quadraticCurveTo(W*.36,H*.66,W*.43,H*.74);
    g.quadraticCurveTo(W*.37,H*.95,W*.30,H*.86); g.fill();
    // kruhový medailón s červeným ľudovým kvetom
    const cx=W*.575, cy=H*.50, R=H*.40;
    g.fillStyle='#f5f0e4'; g.beginPath(); g.arc(cx,cy,R,0,7); g.fill();
    g.strokeStyle='#241f1b'; g.lineWidth=8; g.setLineDash([18,12]);
    g.beginPath(); g.arc(cx,cy,R*.97,0,7); g.stroke(); g.setLineDash([]);
    for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;                // okvetné lístky
      g.save(); g.translate(cx,cy); g.rotate(a); g.fillStyle=i%2? '#b93528':'#8e2a20';
      g.beginPath(); g.ellipse(R*.44,0,R*.40,R*.17,0,0,7); g.fill(); g.restore(); }
    g.fillStyle='#221d1a'; g.beginPath();                          // nerovnomerný stred
    for(let i=0;i<12;i++){ const a=i/12*Math.PI*2, rr=R*(.20+.07*((i*7)%3));
      const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr; if(!i) g.moveTo(x,y); else g.lineTo(x,y); } g.fill();
    for(let i=0;i<9;i++){ const a=(i+.5)/9*Math.PI*2;             // červené lupienky okolo kruhu
      g.save(); g.translate(cx+Math.cos(a)*R*1.16,cy+Math.sin(a)*R*1.16); g.rotate(a);
      g.fillStyle='#b93528'; g.beginPath(); g.ellipse(0,0,R*.13,R*.055,0,0,7); g.fill(); g.restore(); }
    // ružičky a plást vpravo
    for(const [fx,fy,fr,pc,cc] of [[W*.895,H*.30,30,'#f0e7d8','#b9a05e'],[W*.945,H*.55,20,'#e9dcc8','#8f7c4f']]){
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; g.fillStyle=pc;
        g.beginPath(); g.ellipse(fx+Math.cos(a)*fr*.66,fy+Math.sin(a)*fr*.66,fr*.42,fr*.24,a,0,7); g.fill(); }
      g.fillStyle=cc; g.beginPath(); g.arc(fx,fy,fr*.34,0,7); g.fill(); }
    g.fillStyle='#a8904f';                                        // plástová včelia plást
    for(let a=0;a<5;a++) for(let k=0;k<3;k++){ const hx=W*.70+a*22, hy=H*.58+k*19+(a%2)*9;
      g.beginPath(); for(let s=0;s<6;s++){ const an=Math.PI/3*s+Math.PI/6, x=hx+Math.cos(an)*11, y=hy+Math.sin(an)*11;
        if(!s) g.moveTo(x,y); else g.lineTo(x,y); } g.fill(); }
  });
  artTessellate(cv,6,.13,5);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artMosKvet.t=t;
}

// geometrická mozaika so šípkami a raketou (ESt Levice) – tmavý podklad, farebná geometria
function artMosStrela(){
  if(artMosStrela.t) return artMosStrela.t;
  const cv=texCanvas(512,1000,(g,W,H)=>{
    const r=artRnd(64);
    g.fillStyle='#5b646f'; g.fillRect(0,0,W,H);
    for(let i=0;i<9000;i++){ g.fillStyle=['#6a737e','#4c545d','#78828c','#40474f','#8b949c'][(r()*5)|0];
      g.globalAlpha=.25+r()*.45; g.fillRect(r()*W,r()*H,4,4); }   // bridlicový podklad
    g.globalAlpha=1;
    const rect=(x,y,w,h,c)=>{ g.fillStyle=c; g.fillRect(x,y,w,h); };
    // zvislé farebné pásy zdola
    rect(W*.20,H*.42,W*.085,H*.58,'#c9502c');
    rect(W*.30,H*.50,W*.075,H*.50,'#dfb733');
    rect(W*.52,H*.66,W*.085,H*.34,'#c9502c');
    rect(W*.44,H*.74,W*.05,H*.26,'#7c8791');
    // veľké šípy smerom hore
    const arrow=(x,yBase,h,w,c)=>{ g.fillStyle=c; g.beginPath();
      g.moveTo(x,yBase-h); g.lineTo(x+w*.5,yBase-h+w*.62); g.lineTo(x+w*.19,yBase-h+w*.62);
      g.lineTo(x+w*.19,yBase); g.lineTo(x-w*.19,yBase); g.lineTo(x-w*.19,yBase-h+w*.62);
      g.lineTo(x-w*.5,yBase-h+w*.62); g.closePath(); g.fill(); };
    arrow(W*.245,H*.98,H*.62,W*.30,'#c9502c');
    arrow(W*.335,H*.98,H*.52,W*.19,'#dfb733');
    arrow(W*.625,H*.98,H*.36,W*.26,'#c9502c');
    // raketa v strede – biele telo, modré „pásy“, plutvy
    const rx=W*.50, rw=W*.115, top=H*.10, bot=H*.86;
    g.fillStyle='#eef1f2'; g.beginPath();
    g.moveTo(rx,top); g.quadraticCurveTo(rx+rw,top+H*.07,rx+rw,bot); g.lineTo(rx-rw,bot);
    g.quadraticCurveTo(rx-rw,top+H*.07,rx,top); g.fill();
    for(let y=H*.22;y<bot-20;y+=34){ rect(rx-rw*.62,y,rw*1.24,13,'#7f95bd'); }   // rebrík trupu
    g.fillStyle='#cfd4d7'; g.beginPath();                                          // plutvy
    g.moveTo(rx-rw,bot); g.lineTo(rx-rw*1.9,bot+H*.045); g.lineTo(rx-rw,bot+H*.045); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(rx+rw,bot); g.lineTo(rx+rw*1.9,bot+H*.045); g.lineTo(rx+rw,bot+H*.045); g.closePath(); g.fill();
    // pruhovaná guľa (vľavo dole) a terče
    g.save(); g.beginPath(); g.arc(W*.30,H*.635,W*.155,0,7); g.clip();
    g.fillStyle='#e7e9e6'; g.fillRect(W*.14,H*.48,W*.33,H*.31);
    for(let x=W*.17;x<W*.47;x+=W*.042){ rect(x,H*.48,W*.016,H*.31,'#2f3338'); } g.restore();
    g.fillStyle='#dfb733'; g.beginPath(); g.arc(W*.72,H*.30,W*.075,0,7); g.fill();
    g.fillStyle='#c9502c'; g.beginPath(); g.arc(W*.72,H*.30,W*.042,0,7); g.fill();
    g.fillStyle='#dfb733'; g.beginPath(); g.arc(W*.22,H*.21,W*.055,0,7); g.fill();
    g.fillStyle='#8f9aa3'; g.beginPath(); g.arc(W*.22,H*.21,W*.03,0,7); g.fill();
    // hore tehličkové bloky a hviezda
    rect(W*.34,H*.045,W*.16,H*.05,'#c9502c'); rect(W*.34,H*.095,W*.16,H*.02,'#e7e9e6');
    rect(W*.40,H*.115,W*.13,H*.045,'#c9502c');
    const star=(x,y,R,c)=>{ g.fillStyle=c; g.beginPath();
      for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, rr=i%2? R*.44:R;
        const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr; if(!i) g.moveTo(px,py); else g.lineTo(px,py); } g.fill(); };
    star(W*.40,H*.245,W*.055,'#eef1f2');
    g.strokeStyle='#eef1f2'; g.lineWidth=3;                                        // tenké čiary
    for(const [x0,y0,x1,y1] of [[W*.06,H*.60,W*.06,H*.70],[W*.02,H*.65,W*.12,H*.65],[W*.86,H*.20,W*.86,H*.36],[W*.80,H*.28,W*.94,H*.28]]){
      g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke(); }
    g.fillStyle='#9aa3ac'; g.font='bold 26px monospace'; g.textAlign='right';       // podpis autora
    g.fillText('PG 1976',W*.94,H*.965);
  });
  artTessellate(cv,5,.12,9);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artMosStrela.t=t;
}

function artBuildMozaiky(){
  for(const cfg of ART_MOS){
    const w=artWallAt(cfg.x,cfg.z,cfg.az);
    if(!w){ console.log('Mozaika '+cfg.id+': nenájdená stena'); continue; }
    const gy=groundH(w.mx+w.nx*2,w.mz+w.nz*2);
    const ry=Math.atan2(w.nx,w.nz);                                   // lokálne +kolmo na stenu
    const G=new THREE.Group(); G.position.set(w.mx,gy,w.mz); G.rotation.y=ry; scene.add(G);
    const pw=Math.min(cfg.w,w.L-1.2), ph=Math.min(cfg.h,(w.lv||2)*3.1-cfg.y0-.6);
    const tex=cfg.tex==='kvet'? artMosKvet() : artMosStrela();
    const mat=new THREE.MeshLambertMaterial({ map:tex }); mat.userData.shared=true;
    const pan=new THREE.Mesh(new THREE.BoxGeometry(pw,ph,.14),mat);
    pan.position.set(0,cfg.y0+ph*.5,.12); pan.receiveShadow=true; G.add(pan);       // 12 cm pred stenou
    if(cfg.frame){                                                  // travertínový rám (foto A)
      const st=new THREE.MeshLambertMaterial({ color:0xd9bd8e }); st.userData.shared=true;
      const F=cfg.frame, D=.34;
      const bar=(x,y,w2,h2)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w2,h2,D),st);
        m.position.set(x,y,.18); m.castShadow=true; m.receiveShadow=true; G.add(m); };
      bar(0,cfg.y0-F*.5,pw+F*2,F); bar(0,cfg.y0+ph+F*.5,pw+F*2,F);
      bar(-(pw*.5+F*.5),cfg.y0+ph*.5,F,ph); bar(pw*.5+F*.5,cfg.y0+ph*.5,F,ph);
    }
    console.log('Mozaika '+cfg.id+': '+Math.round(w.mx)+','+Math.round(w.mz)+' ('+Math.round(pw)+'×'+Math.round(ph)+' m)');
  }
}

// čistina okolo umeleckého diela – stromy z DMP by inokedy stáli priamo v podstavci
function artClear(x,z,r){
  FOREST_CLEAR.push({ x:x, z:z, r:r });
  if(WORLD.treeGrid) for(const a of WORLD.treeGrid.m.values()) for(let i=a.length-1;i>=0;i--) if(Math.hypot(a[i].x-x,a[i].z-z)<=r) a.splice(i,1);
  if(typeof TILES!=='undefined' && TILES.list) tilesInRect(x-r,x+r,z-r,z+r,T=>{ if(T.trees) T.trees=T.trees.filter(t=>Math.hypot(t.x-x,t.z-z)>r); });
}

// čistina okolo sochy – park má stromy z DMP a podstavec nesmie stáť v kmeni
function artStefanikClearTrees(){ const c=project(ART_STEF.lat,ART_STEF.lon); artClear(c.x,c.z,ART_STEF.clear); }

// nájde voľný bod mimo pôdorysov budov – odhadnutú polohu pred stavbou posunie pred murivo
function artFreeOutside(x,z,dirX,dirZ,extra){
  const inBld=(px,pz)=>{ const q=[]; WORLD.bldGrid.query(px,pz,q);
    for(const b of new Set(q)) if(b.pts&&b.pts.length>2&&pointInPoly(px,pz,b.pts)) return true; return false; };
  const onRoad=(px,pz)=>{ const nr=nearestRoad(px,pz); return !!nr && nr.d<nr.seg.hw+1.5; };
  if(!inBld(x,z)) return { x:x, z:z };                                                         // bod z OSM je už vonku – neposúvať (inak skončí na ceste)
  for(let d=.5;d<=64;d+=.5) if(!inBld(x+dirX*d,z+dirZ*d)){                                  // prvý bod vonku
    for(let dd=d+(extra||0);dd>=d;dd-=.25)                                                      // odstup od muriva, ale nie na vozovku
      if(!onRoad(x+dirX*dd,z+dirZ*dd)) return { x:x+dirX*dd, z:z+dirZ*dd };
    return { x:x+dirX*d, z:z+dirZ*d }; }
  return { x:x, z:z };
}

// smer od najbližšej budovy – socha pred budovou pozerá od jej muriva k divákovi
function artFaceAway(x,z){
  const q=[]; WORLD.bldGrid.query(x,z,q); let bd=null,bd2=1e9;
  for(const b of new Set(q)){ if(b.noRender||!b.pts||b.pts.length<3) continue;
    const d=Math.hypot(b.cx-x,b.cz-z); if(d<bd2){ bd2=d; bd=b; } }
  if(!bd) return { x:0, z:1 };
  const dx=x-bd.cx, dz=z-bd.cz, L=Math.hypot(dx,dz)||1;
  return { x:dx/L, z:dz/L };
}

const ART_POS={};
// poloha diela s trvalými súradnicami: raz vypočíta, prípadne posunie pred murivo budovy
function artSpot(k,A,push,extra){
  if(ART_POS[k]) return ART_POS[k];
  const c=project(A.lat,A.lon), f=artFaceAway(c.x,c.z);
  const p=push? artFreeOutside(c.x,c.z,f.x,f.z,extra||0) : { x:c.x, z:c.z };
  return ART_POS[k]={ x:p.x, z:p.z, fx:f.x, fz:f.z };
}

// diela, ktoré potrebujú čistinu (stromy z DMP inokedy stoja priamo v podstavci)
const ART_POINTS=[
  [ 'trojny', ()=>ART_TROJ ], [ 'panna', ()=>ART_PANNA ], [ 'kitten', ()=>ART_KITTEN ],
  [ 'stur', ()=>ART_STUR ], [ 'tlmac', ()=>ART_TLMAC ],
  [ 'filko', ()=>ART_FILKO, true, 4.5 ], [ 'rudavsky', ()=>ART_RUD, true, 1.2 ],
  [ 'prumyseln', ()=>ART_PRUM, true, 1.5 ]
];

// poloha diela hľadaného v meste (bez súradníc v OSM) – ukladá sa do tej istej cache
function artWhere(k,seed){
  if(ART_POS[k]) return ART_POS[k];
  const p=seed(), f=artFaceAway(p.x,p.z);
  return ART_POS[k]={ x:p.x, z:p.z, fx:f.x, fz:f.z };
}

// voľné miesto v okolí semena (OSM bod býva v murive alebo v kmeni)
function artNearLL(lat,lon,r){
  const c=project(lat,lon);
  if(isFree(c.x,c.z,1.2)) return { x:c.x, z:c.z };
  const rr=artRnd(Math.round(Math.abs(lat*1e5)+Math.abs(lon*1e5)));
  for(let d=1;d<=r;d+=1) for(let i=0;i<24;i++){
    const a=i/24*Math.PI*2+d*.21+rr()*.2, px=c.x+Math.cos(a)*d, pz=c.z+Math.sin(a)*d;
    if(isFree(px,pz,1.2)) return { x:px, z:pz };
  }
  return { x:c.x, z:c.z };
}

// voľné trávnaté miesto pri ulici (socha stojí pri bloku, nie v vozovke);
// ak je zadané semeno `near` [lat,lon], hľadá sa najprv v jeho okolí
function artByStreet(name,off,maxBld,near){
  const c=near? project(near[0],near[1]) : null;
  const segs=[];
  for(const rd of WORLD.roads){
    if(rd.name!==name || !rd.pts) continue;
    for(let i=0;i<rd.pts.length-1;i++){
      const a=rd.pts[i], b=rd.pts[i+1];
      if(!c || Math.hypot((a.x+b.x)/2-c.x,(a.z+b.z)/2-c.z)<500) segs.push([a,b]);
    }
  }
  if(c) segs.sort((A,B)=> Math.hypot((A[0].x+A[1].x)/2-c.x,(A[0].z+A[1].z)/2-c.z)
                       - Math.hypot((B[0].x+B[1].x)/2-c.x,(B[0].z+B[1].z)/2-c.z));
  let fallback=null;
  for(const [a,b] of segs){
    const L=Math.hypot(b.x-a.x,b.z-a.z)||1, nx=-(b.z-a.z)/L, nz=(b.x-a.x)/L;
    for(const sd of [1,-1]) for(let k=0;k<=10;k++){
      const t=k/10, x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
      for(const d of [off,off*1.5,off*.66]){
        const px=x+nx*d*sd, pz=z+nz*d*sd;
        if(!isFree(px,pz,.8)) continue;
        let blizko=false;                                                 // nesmie stáť pri inom diele
        for(const kk in ART_POS) if(Math.hypot(ART_POS[kk].x-px,ART_POS[kk].z-pz)<14) blizko=true;
        if(blizko) continue;
        const q=[]; WORLD.bldGrid.query(px,pz,q); let bd=1e9;
        for(const o of new Set(q)){ if(o.noRender) continue; const dd=Math.hypot(o.cx-px,o.cz-pz)-o.rad; if(dd<bd) bd=dd; }
        if(!fallback) fallback={ x:px, z:pz };
        if(bd<(maxBld||15)) return { x:px, z:pz };                         // blok na dosah – ako na fotografii
      }
    }
  }
  return fallback || { x:0, z:0 };
}


// dielá z galérie MY SME – nemajú súradnice v OSM, polohu hľadáme podľa
// popisku z fotky (ulica, park). Položky: [ kľúč, polomer čistiny, semená ]
const ART_POINTS2=[
  [ 'husle',     5.5, ()=>artByStreet('K. Marxa',13,18,[48.21470,18.60720]) ],   // vnútroblok domov K. Marxa (odhad rešerše)
  [ 'gitara',    4.5, ()=>artByStreet('Z. Nejedlého',8,12,[48.20860,18.60180]) ],// pred internátom na Z. Nejedlého (odhad rešerše)
  [ 'matka',     4.5, ()=>artNearLL(48.2127357,18.5955705,10) ],   // OSM 13256103534 – kamenné dielo na Dopravnej
  [ 'dievcata',  3.2, ()=>artNearLL(48.2155090,18.6039760,14) ],   // súsošie troch dievčat – Mestský park (rešerša)
  [ 'ryba',      4.0, ()=>artNearLL(48.2153910,18.6044150,12) ],   // ryba na pieskovisku – ihrisko Čarovná rybka (rešerša)
  [ 'rybnicky',  4.0, ()=>artNearLL(48.2060500,18.6125000,16) ],   // Rybníky III. vedľa obchodu (zastávka Koruna)
  [ 'mozaika',   4.0, ()=>({ x:project(...ART_MOS_HRAD.c).x, z:project(...ART_MOS_HRAD.c).z }) ],   // OSM way 1490770461 – pri buste Kittenbergera; fotka od používateľa (body 13664175105/6 ~170 m západne nesedia)
  [ 'hodiny',    2.4, ()=>artByStreet('M. R. Štefánika',13,20,[48.21600,18.59950]) ],// tzv. slnečné hodiny (odhad)
  [ 'bmwstlp',   5.0, ()=>{ const B=artBmwSpot(); return { x:B.x, z:B.z }; } ],// vrak BMW na stĺpe pri nadjazde (súradnice od používateľa)
  [ 'dinojur',   5.0, ()=>artNearLL(ART_DINO.lat,ART_DINO.lon,8) ],   // OSM node 6376348374 (tourism=artwork, statue) – Jurský park, Jur nad Hronom
  [ 'bmwvyhlad', 4.5, ()=>{ const B=artBmwSpot(); return { x:(B.x+B.bx)/2, z:(B.z+B.bz)/2 }; } ]// priehľad z nadjazdu na auto (na fotke je vidno medzi stromami)
];

function artClearAll(){
  for(const [k,get,push,extra] of ART_POINTS){
    const A=get(); if(!A) continue;
    const p=artSpot(k,A,!!push,extra);
    artClear(p.x,p.z,A.clear);
  }
  for(const q of ART_POINTS2){ const p=artWhere(q[0],q[2]); artClear(p.x,p.z,q[1]); }
}

// obdĺžniková kolízia (nedá sa prejsť autom ani pešo); rotácia okolo zvislej osi
function artBarrier(x,z,w,d,rot,id,yT){
  const c=Math.cos(rot||0), s=Math.sin(rot||0);
  const P=(a,b)=>({ x:x+a*c-b*s, z:z+a*s+b*c });
  const b={ pts:[P(-w/2,-d/2),P(w/2,-d/2),P(w/2,d/2),P(-w/2,d/2)], cx:x, cz:z, area:w*d, levels:0,
    type:'barrier', noRender:true, id:id, rad:Math.max(w,d)*.62, yT:yT };
  if(polyArea(b.pts)<0) b.pts.reverse();
  WORLD.buildings.push(b); WORLD.bldGrid.add(x,z,b); return b;
}

/* ---------------- materiály pre kamenné a betónové diela ---------------- */

// bodkovaný kameň (pieskovec, žula, betón) – deterministické zrno + starnúce škvrny
function artRockTex(seed,base,tint,rough){
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(seed);
    g.fillStyle=base; g.fillRect(0,0,W,H);
    for(let i=0;i<3200;i++){ g.fillStyle=tint[(r()*tint.length)|0]; g.globalAlpha=.18+r()*.5;
      const s=1+r()*(rough||2.6); g.fillRect(r()*W,r()*H,s,s); }
    for(let i=0;i<90;i++){ g.globalAlpha=.05+r()*.10; g.fillStyle=r()<.65?'#3a352c':'#efece4';   // staré fľaky
      g.beginPath(); g.ellipse(r()*W,r()*H,6+r()*26,4+r()*16,r()*3,0,7); g.fill(); }
    g.globalAlpha=1; });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// sivý zvetraný kameň – barokové súsošia (Trojičný stĺp, mariánsky stĺp)
function artStone(){
  if(artStone.m) return artStone.m;
  const t=artRockTex(11,'#9a978f',['#8b887f','#b3b0a6','#77746c','#a8a49a','#6f6c64']); t.repeat.set(2,2);
  const m=new THREE.MeshLambertMaterial({ map:t }); m.userData.shared=true; return artStone.m=m;
}
// tmavý sokel / leštená černa (podstavce bust)
function artStoneDark(){
  if(artStoneDark.m) return artStoneDark.m;
  const t=artRockTex(13,'#3b3a3a',['#4a4949','#2e2d2d','#575656','#242323'],1.2); t.repeat.set(2,2);
  const m=new THREE.MeshPhongMaterial({ map:t, specular:0x191919, shininess:34, flatShading:true });
  m.userData.shared=true; return artStoneDark.m=m;
}
// červená (ružová) leštená žula – podstavec busty v Tlmačoch
function artRedGranite(){
  if(artRedGranite.m) return artRedGranite.m;
  const t=artRockTex(17,'#8e4a45',['#a55950','#75372f','#c08079','#5f2c26','#96564e'],1.4); t.repeat.set(2,3);
  const m=new THREE.MeshPhongMaterial({ map:t, specular:0x2a1a18, shininess:40, flatShading:true });
  m.userData.shared=true; return artRedGranite.m=m;
}
// hladký svetlosivý betón – Filkovo dielo, bloky pamätníka Štúra
function artConcreteTex(seed){
  const t=artRockTex(seed||29,'#c3c1ba',['#b0aea6','#d5d3cc','#9c9a93','#cac8c0','#8d8b85'],1.6);
  t.repeat.set(1,2); return t;
}
function artConcrete(){
  if(artConcrete.m) return artConcrete.m;
  const m=new THREE.MeshLambertMaterial({ map:artConcreteTex(29) }); m.userData.shared=true; return artConcrete.m=m;
}
// pozlátené detaily (šípy sv. Šebastiána, slnečná žiara, hviezdy svätožiar)
function artGold(){
  if(artGold.m) return artGold.m;
  const m=new THREE.MeshPhongMaterial({ color:0xc8a13a, specular:0x3a3010, shininess:70, flatShading:true });
  m.userData.shared=true; return artGold.m=m;
}
// čierne kované železo – ohrada okolo Trojičného stĺpa
function artIron(){
  if(artIron.m) return artIron.m;
  const m=new THREE.MeshPhongMaterial({ color:0x24231f, specular:0x111111, shininess:20, flatShading:true });
  m.userData.shared=true; return artIron.m=m;
}

// bronzová doska s nápisom – kreslí sa len text, ktorý je overený podkladom
function artPlate(w,h,lines,o){
  o=o||{};
  const cv=texCanvas(256,Math.max(48,Math.round(256*h/w)),(g,W,H)=>{ const r=artRnd(o.seed||3);
    g.fillStyle=o.bg||'#5e4c34'; g.fillRect(0,0,W,H);
    for(let i=0;i<260;i++){ g.globalAlpha=.06+r()*.14; g.fillStyle=r()<.5?'#6f5c40':'#4a3a27';
      g.fillRect(r()*W,r()*H,3+r()*7,2+r()*4); }
    g.globalAlpha=1; g.fillStyle=o.fg||'#d8c294'; g.textAlign='center'; g.textBaseline='middle';
    const n=lines.length;
    lines.forEach((L,i)=>{ const fs=(L.s||1)*H/(n*1.75); g.font='bold '+fs.toFixed(0)+'px serif';
      g.fillText(L.t, W/2, H*(i+.5)/n); });
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.MeshPhongMaterial({ map:t, specular:0x1a1610, shininess:22 });
  const p=new THREE.Mesh(new THREE.BoxGeometry(w,h,.03),m); p.castShadow=false; return p;
}

// busta (hlava + plecia), výška ~0,62 m, predok +z; voľba: čiapka, účes, fúzy, sako
function artBust(o){
  o=o||{}; const g=new THREE.Group(), br=artBronze(), dk=artBronzeDark();
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; g.add(q); return q; };
  // plecia: orezaný valec (predné diely saka), mierne sa skláňajúce dozadu
  const sh=add(new THREE.CylinderGeometry(.245,.315,.30,12),br,0,.15,-.01,.06);
  sh.scale.z=.60;
  add(new THREE.CylinderGeometry(.075,.085,.10,8),dk,0,.33,.005);                              // krk
  if(o.coat!==false){                                                                          // vý klopy a gombíky
    add(new THREE.BoxGeometry(.10,.26,.03),dk,-.085,.22,.132,-.10,0,.16);
    add(new THREE.BoxGeometry(.10,.26,.03),dk,.085,.22,.132,-.10,0,-.16);
    for(let i=0;i<3;i++) add(new THREE.CylinderGeometry(.017,.017,.02,6),dk,0,.30-.075*i,.146,Math.PI/2); }
  // hlava mierne otočená (3/4 profil), os groupy je v základni krku
  const H=new THREE.Group(); H.position.set(0,.36,.01); H.rotation.set(-.04,o.turn===undefined?-.30:o.turn,0); g.add(H);
  const hadd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; H.add(q); return q; };
  hadd(new THREE.BoxGeometry(.205,.245,.215),br,0,.13,0);                                      // lebka
  hadd(new THREE.BoxGeometry(.165,.095,.175),br,0,.035,.015);                                  // čeľusť
  hadd(new THREE.BoxGeometry(.040,.070,.050),br,0,.135,.112);                                  // nos
  hadd(new THREE.BoxGeometry(.032,.062,.048),br,-.104,.135,0); hadd(new THREE.BoxGeometry(.032,.062,.048),br,.104,.135,0);
  hadd(new THREE.BoxGeometry(.055,.022,.020),dk,-.048,.178,.104); hadd(new THREE.BoxGeometry(.055,.022,.020),dk,.048,.178,.104);
  if(o.hair!==false && !o.bald) hadd(new THREE.BoxGeometry(.215,.055,.225),dk,0,.252,-.008);    // vlasy
  if(o.bald) hadd(new THREE.BoxGeometry(.215,.040,.11),dk,0,.245,-.055);                        // lysovaté temeno
  if(o.mustache) hadd(new THREE.BoxGeometry(.105,.028,.030),dk,0,.083,.104);
  if(o.beard){ hadd(new THREE.BoxGeometry(.145,.135,.070),dk,0,-.005,.075);                    // fúzy + brada
    hadd(new THREE.BoxGeometry(.185,.075,.205),dk,0,.020,-.020); }
  if(o.cap){                                                                                   // generálska čiapka (Tlmače)
    hadd(new THREE.CylinderGeometry(.150,.152,.135,12),br,0,.315,0);
    hadd(new THREE.CylinderGeometry(.158,.152,.030,12),br,0,.395,0);
    hadd(new THREE.CylinderGeometry(.176,.172,.022,14),dk,0,.245,.008);
    hadd(new THREE.BoxGeometry(.205,.022,.115),dk,0,.238,.102,-.16);
    for(const a of [-.09,0,.09]) hadd(new THREE.BoxGeometry(.020,.105,.016),dk,a,.320,.140); }
  return g;
}

/* ================================================================
   POMOCNÍK PRE UMIESTNENIE
   Všetky diela stoja na teréne: pätu počítame ako najnižší bod okolia
   (terén miernie klesá), groupa má predok +z podľa smeru pohľadu.
   ================================================================ */
function artPlace(c,dir){
  let gy=1e9; for(const [ox,oz] of [[-2.5,-2.5],[2.5,-2.5],[-2.5,2.5],[2.5,2.5],[0,0]]) gy=Math.min(gy,groundH(c.x+ox,c.z+oz));
  const G=new THREE.Group(); G.position.set(c.x,gy,c.z);
  const d=dir||{ x:0, z:1 }; G.rotation.y=Math.atan2(d.x,d.z);            // lokálne +z = smer pohľadu
  scene.add(G); return { gy:gy, G:G, d:d };
}

// dlažba/doska pod dielom – aby podstavec nestal priamo v tráve
function artPad(G,w,d,mat,y){
  const p=new THREE.Mesh(new THREE.BoxGeometry(w,.30,d),mat);
  p.position.set(0,(y===undefined?-.12:y),0); p.receiveShadow=true; G.add(p); return p;
}

/* ================================================================
   TROJIČNÝ STĹP – Námestie sv. Michala (Levice), 1777
   Podklady: OSM node 11046713568 (material=stone, start_date=1777),
   levice.sk a MY SME (jediné umelecké dielo vo vlastníctve mesta),
  _obnova 2013 – 2014 (OZ Patrimonium servandi, reštaurátori A. a D.
   Tariškoví; od augusta 2014 nová kovaná ohrada, požehnanie 15. 9. 2014).
   Dal ho postaviť Ján Huszár, klasicistický, upravovaný 1790.
   Podľa fotiek: dvoustupňový pieskovcový podstavec na kamennom
   schodisku, balustráda so štyrmi samostatnými podstavcami pre sochy
   (sv. Rómus, sv. Ján Krstiteľ, sv. Šebastián s pozlátenými šípmi,
   sv. Ján Nepomucký), uprostred íonský stĺp a na ňom súsošie
   Najsvätejšej Trojice s korunovaním Panny Márie na pozadí zlatej žiary.
   Okolo je čierna kovaná ohrada s ihlancami a bránkou.
   Odhady (podklad neuvádza): celková výška 6 – 8 m (podľa postáv na
   fotkách ~7 m), rozmery torza a poloha bránky.
   ================================================================ */
const ART_TROJ={ lat:48.2205839, lon:18.6023830, clear:4.5 };

// postava svätca na balustráde – ~1,05 m, atribúty podľa fotiek
function artSaint(kind){
  const g=new THREE.Group(), st=artStone(), gd=artGold();
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; g.add(q); return q; };
  add(new THREE.CylinderGeometry(.185,.275,.58,8),st,0,.29,0);                                  // rúcho (zvonovitý kužeľ)
  add(new THREE.BoxGeometry(.30,.33,.20),st,0,.77,0);                                           // trup
  add(new THREE.BoxGeometry(.34,.10,.22),st,0,.90,0);                                           // plášť cez plecia
  add(new THREE.SphereGeometry(.082,8,6),st,0,1.02,.012);                                       // hlava
  add(new THREE.BoxGeometry(.085,.30,.085),st,-.185,.79,.015,0,0,.16);
  add(new THREE.BoxGeometry(.085,.30,.085),st,.185,.79,.015,0,0,-.16);
  if(kind==='sebastian'){                                                                        // sv. Šebastián: pozlat. šípy
    for(const [y,rz,ry] of [[.90,-.75,.2],[.80,.55,-.15],[.68,-.35,.1]])
      { add(new THREE.CylinderGeometry(.013,.013,.40,5),gd,0,y,.10,Math.PI/2,ry,rz);
        add(new THREE.ConeGeometry(.035,.10,5),gd,Math.sin(ry)*.22,y+.10*Math.cos(rz),.10+.20*Math.cos(ry)); }
  } else if(kind==='nepomucky'){                                                                 // kríž v rukách
    add(new THREE.CylinderGeometry(.020,.020,.62,6),gd,0,.90,.13,0,0,.0);
    add(new THREE.CylinderGeometry(.018,.018,.26,6),gd,0,1.06,.13,0,0,Math.PI/2);
  } else if(kind==='krstitel'){                                                                   // dlhý kríž s baránkom
    add(new THREE.CylinderGeometry(.020,.020,.95,6),st,.16,.72,.02,0,0,-.12);
    add(new THREE.BoxGeometry(.22,.05,.05),gd,.10,1.10,.02);
  } else{                                                                                         // sv. Rómus: palica + pes
    add(new THREE.CylinderGeometry(.022,.022,.98,6),st,-.20,.50,.03,0,0,.10);
    add(new THREE.BoxGeometry(.16,.13,.10),st,-.24,.10,.16);                                     // dlaň
  }
  return g;
}

function artBuildTrojnyStlp(){
  const A=ART_TROJ, sp=artSpot('trojny',A), c={ x:sp.x, z:sp.z };
  const st=artStone(), ir=artIron(), gd=artGold();
  const P=artPlace(c,{ x:sp.fx, z:sp.fz }), G=P.G;
  const pt=artSettTex().clone(); pt.needsUpdate=true; pt.wrapS=pt.wrapT=THREE.RepeatWrapping; pt.repeat.set(2.4,2.4);
  const paveM=new THREE.MeshLambertMaterial({ map:pt }); paveM.userData.shared=true;
  artPad(G,6.6,6.6,paveM);
  // kamenné schodisko (dva stupne) a podstavec
  for(const [w,h,d,y] of [[5.4,.26,5.4,.13],[4.5,.26,4.5,.39]]){
    const s=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),st); s.position.y=y; s.castShadow=true; s.receiveShadow=true; G.add(s); }
  const ped=[[2.30,.62,2.30,.83],[1.72,.42,1.72,1.35],[1.28,.66,1.28,1.89]];
  for(const [w,h,d,y] of ped){ const s=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),st);
    s.position.y=y; s.castShadow=true; s.receiveShadow=true; G.add(s); }
  const corn=new THREE.Mesh(new THREE.BoxGeometry(2.06,.14,2.06),st); corn.position.y=2.29; corn.castShadow=true; G.add(corn);
  // štyri sochy na nárožiach balustrády (pokrúžne od seba, tvárami von)
  const kinds=['sebastian','nepomucky','roemus','krstitel'];
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2, r=.62;
    const px=Math.sin(a)*r, pz=Math.cos(a)*r;
    const pl=new THREE.Mesh(new THREE.BoxGeometry(.56,.44,.56),st); pl.position.set(px,2.58,pz); pl.castShadow=true; G.add(pl);
    const S=artSaint(kinds[i]); S.position.set(px,2.80,pz); S.rotation.y=a; G.add(S);
    const bn=new THREE.Mesh(new THREE.BoxGeometry(.50,.10,.50),st); bn.position.set(px,3.87,pz); bn.castShadow=true; G.add(bn);
  }
  // stredový íonský stĺp (ihlanovitý základ, vytláčaný driek, hlavec)
  const nb=new THREE.Mesh(new THREE.CylinderGeometry(.46,.62,.42,8),st); nb.position.y=2.57; nb.castShadow=true; G.add(nb);
  const col=new THREE.Mesh(new THREE.CylinderGeometry(.21,.30,2.30,12),st); col.position.y=3.93; col.castShadow=true; G.add(col);
  const col2=new THREE.Mesh(new THREE.CylinderGeometry(.185,.21,.55,12),st); col2.position.y=5.35; col2.castShadow=true; G.add(col2);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.30,.24,.20,12),st); cap.position.y=5.72; cap.castShadow=true; G.add(cap);
  for(const s of [-1,1]){ const vol=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.10,10),st);   // íonské víchrice
    vol.position.set(s*.26,5.83,0); vol.rotation.z=Math.PI/2; vol.castShadow=true; G.add(vol); }
  const abak=new THREE.Mesh(new THREE.BoxGeometry(.98,.16,.98),st); abak.position.y=5.95; abak.castShadow=true; G.add(abak);
  const top=new THREE.Mesh(new THREE.BoxGeometry(.78,.30,.78),st); top.position.y=6.18; top.castShadow=true; G.add(top);
  // súsošie Najsvätejšej Trojice s korunovaním Panny Márie na pozadí zlatej žiary
  const TR=new THREE.Group(); TR.position.y=6.33; G.add(TR);
  const fig=(x,z,ry,sc)=>{ const q=new THREE.Group(); q.position.set(x,0,z); q.rotation.y=ry; q.scale.setScalar(sc);
    const b1=new THREE.Mesh(new THREE.CylinderGeometry(.17,.24,.52,8),st); b1.position.y=.26; b1.castShadow=true; q.add(b1);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(.27,.26,.19),st); b2.position.y=.62; b2.castShadow=true; q.add(b2);
    const hd=new THREE.Mesh(new THREE.SphereGeometry(.072,8,6),st); hd.position.y=.80; hd.castShadow=true; q.add(hd);
    TR.add(q); return q; };
  fig(0,.22,0,1.0); fig(-.30,-.06,.9,.92); fig(.30,-.06,-.9,.92);
  for(let i=0;i<11;i++){ const a=Math.PI*(.08+i*.84/10);                                        // zlatá žiara (lúče)
    const ray=new THREE.Mesh(new THREE.BoxGeometry(.045,.52,.03),gd);
    ray.position.set(-Math.cos(a)*.30,1.02+Math.sin(a)*.10,.30); ray.rotation.z=a-Math.PI/2; ray.castShadow=true; TR.add(ray); }
  const cr=new THREE.Mesh(new THREE.BoxGeometry(.05,.30,.04),gd); cr.position.set(0,1.28,.30); TR.add(cr);
  const cr2=new THREE.Mesh(new THREE.BoxGeometry(.17,.05,.04),gd); cr2.position.set(0,1.33,.30); TR.add(cr2);
  // kovaná ohrada (2014) – ihlancové plôtiky s bránkou na strane od kostola
  const F=3.05, post=(x,z)=>{ const p=new THREE.Mesh(new THREE.BoxGeometry(.07,1.20,.07),ir);
    p.position.set(x,.86,z); p.castShadow=true; G.add(p);
    const sp=new THREE.Mesh(new THREE.ConeGeometry(.045,.16,5),ir); sp.position.set(x,1.54,z); G.add(sp); };
  const rail=(x1,z1,x2,z2)=>{ const L=Math.hypot(x2-x1,z2-z1);
    for(const y of [1.16,.42]){ const r=new THREE.Mesh(new THREE.BoxGeometry(L,.05,.05),ir);
      r.position.set((x1+x2)/2,y,(z1+z2)/2); r.rotation.y=-Math.atan2(z2-z1,x2-x1); G.add(r); } };
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2, ux=Math.sin(a), uz=Math.cos(a), nx=Math.cos(a), nz=-Math.sin(a);
    const gap=side===2? .78:0;                                                                  // bránka na juh
    const seg=gap? [[-F,-gap],[gap,F]] : [[-F,F]];
    for(const [t0,t1] of seg){
      const n=Math.max(2,Math.round((t1-t0)/.62));
      for(let i=0;i<=n;i++){ const t=t0+(t1-t0)*i/n; post(ux*t+nx*F,uz*t+nz*F); }
      rail(ux*t0+nx*F,uz*t0+nz*F,ux*t1+nx*F,uz*t1+nz*F);
      for(let i=0;i<=n;i++){ const t=t0+(t1-t0)*i/n;                                            // tenké ihlane medzi stĺpikmi
        const b=new THREE.Mesh(new THREE.BoxGeometry(.022,1.02,.022),ir);
        b.position.set(ux*t+nx*F,.77,uz*t+nz*F); G.add(b); } }
  }
  // kvety a vence pri podstavci (na fotkách ich tam návštevníci nechávajú)
  const flG=new THREE.SphereGeometry(.055,6,4); flG.userData.shared=true;
  const flC=[0xc8322c,0xe8e4dc,0xd8a534,0xf0f0ea];
  for(const [bx,bz] of [[1.05,.55],[-.55,1.10],[.50,-1.05]]) for(let i=0;i<7;i++){
    const f=new THREE.Mesh(flG,new THREE.MeshLambertMaterial({ color:flC[i&3] }));
    f.position.set(bx+(i%3)*.10-.10,.68,bz+((i/3)|0)*.10-.10); G.add(f); }
  artBarrier(c.x,c.z,6.5,6.5,0,'trojnicny-stlp',P.gy+7.6);
  console.log('Trojičný stĺp (1777): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   SOCHA PANNY MÁRIE NA STĹPE – Kalvínsky dvor (Levice), 1786
   Podklady: OSM node 11046683087 (memorial=statue, statue=virgin),
   levice.sk a pamiatky na Slovensku: barokovo-klasicistický stĺp
   z roku 1786 s plastikou Nepoškvrnenej Panny Márie, sochár nezistený.
   Podľa fotky: postava stojí na kamennej guli, ruky zovreté pri hrudi,
   hlava mierne zdvihnutá, nad hlavou kovaná svätožiara z dvanástich
   hviezd; pod guľou bohatá baroková hlava stĺpa (volúty, akant)
   a hladký ihlanovitý driek. Odhad (podklad neuvádza): výška ~4,8 m,
   rozmery podstavca, orientácia.
   ================================================================ */
const ART_PANNA={ lat:48.2192438, lon:18.6048052, clear:5.5 };

function artBuildPannaMaria(){
  const A=ART_PANNA, sp=artSpot('panna',A), c={ x:sp.x, z:sp.z }, st=artStone(), gd=artGold();
  const P=artPlace(c,{ x:sp.fx, z:sp.fz }), G=P.G;
  const s1=new THREE.Mesh(new THREE.BoxGeometry(1.55,.34,1.55),st); s1.position.y=.17; s1.castShadow=true; s1.receiveShadow=true; G.add(s1);
  const s2=new THREE.Mesh(new THREE.BoxGeometry(1.18,.30,1.18),st); s2.position.y=.49; s2.castShadow=true; G.add(s2);
  const pied=new THREE.Mesh(new THREE.BoxGeometry(.94,.66,.94),st); pied.position.y=.97; pied.castShadow=true; G.add(pied);
  const mold=new THREE.Mesh(new THREE.BoxGeometry(1.06,.12,1.06),st); mold.position.y=1.36; mold.castShadow=true; G.add(mold);
  const col=new THREE.Mesh(new THREE.CylinderGeometry(.235,.33,2.05,14),st); col.position.y=2.44; col.castShadow=true; G.add(col);
  // baroková hlavica: abakus, volúty, akantový pás
  const ab=new THREE.Mesh(new THREE.BoxGeometry(.86,.13,.86),st); ab.position.y=3.55; ab.castShadow=true; G.add(ab);
  const bell=new THREE.Mesh(new THREE.CylinderGeometry(.34,.24,.30,12),st); bell.position.y=3.34; bell.castShadow=true; G.add(bell);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4;
    const v=new THREE.Mesh(new THREE.CylinderGeometry(.10,.10,.08,8),st);
    v.position.set(Math.sin(a)*.30,3.46,Math.cos(a)*.30); v.rotation.z=Math.PI/2; v.rotation.y=-a; v.castShadow=true; G.add(v); }
  const ac=new THREE.Mesh(new THREE.BoxGeometry(.62,.14,.62),st); ac.position.y=3.71; ac.castShadow=true; G.add(ac);
  // guľa a postava Panny Márie
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.30,14,10),st); orb.position.y=4.02; orb.castShadow=true; G.add(orb);
  for(let i=0;i<5;i++){ const a=i/5*Math.PI*2;                                                   // hlavičky anjelov pod guľou
    const ch=new THREE.Mesh(new THREE.SphereGeometry(.085,7,5),st);
    ch.position.set(Math.sin(a)*.235,3.80,Math.cos(a)*.235); ch.castShadow=true; G.add(ch); }
  const M=new THREE.Group(); M.position.y=4.26; M.rotation.y=-.18; G.add(M);
  const ma=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; M.add(q); return q; };
  ma(new THREE.CylinderGeometry(.185,.285,.86,10),st,0,.43,0);                                   // rúcho s hlbokými záhybmi
  for(const s of [-1,1]) ma(new THREE.CylinderGeometry(.055,.075,.44,7),st,s*.115,.66,.10,-.30,0,s*.10);
  ma(new THREE.BoxGeometry(.235,.10,.20),st,0,.92,0);                                            // plášť cez plecia
  ma(new THREE.BoxGeometry(.175,.215,.185),st,0,.79,.008);
  ma(new THREE.SphereGeometry(.088,9,7),st,0,1.055,.012,-.14);                                   // hlava zdvihnutá
  ma(new THREE.CylinderGeometry(.062,.085,.16,8),st,0,.66,.125,-.55);                             // zovreté ruky pri hrudi
  const halo=new THREE.Group(); halo.position.set(0,1.32,-.01); halo.rotation.x=.22; M.add(halo); // svätožiara 12 hviezd
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2;
    const h=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.014,5),gd);
    h.position.set(Math.cos(a)*.26,Math.sin(a)*.26,.0); h.rotation.x=Math.PI/2; halo.add(h); }
  artBarrier(c.x,c.z,1.7,1.7,0,'panna-maria',P.gy+5.6);
  console.log('Socha Panny Márie (1786, Kalvínsky dvor): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   BUSTA KÁLMÁNA KITTENBERGERA – oproti synagóge (Levice), 2021
   Podklady: OSM node 13663102281 (memorial=bust, material=bronze,
   start_date=2021-10-10), lialevice.sk a los-levice.sk (bustu venoval
   Levickému okrášľovacímu spolku, odhalená 10. 10. 2021). Kálmán
   Kittenberger (10. 10. 1881 Levice – 4. 1. 1958 Nagymaros), zoológ,
   africký výskumník, spisovateľ, učiteľ a poľovník. Autor busty sa
   podarilo zistiť len ako „neznámy".
   Podľa fotky: leštená bronzová busta (lysovatá hlava do 3/4, sako
   s vestou a gombíkmi) na hladkom tmavom žulovom hranole s bronzovým
   písmom v hornej polovici; v spodnej časti prednej steny je vsadený
   svetlý drsný reliéf s nepravidelným horným okrajom.
   Odhady: rozmery (podstavec ~1,15 m, busta ~0,62 m), autor, a to,
   že reliéf naznačuje mapu Afriky – na fotke je len naznačený.
   ================================================================ */
const ART_KITTEN={ lat:48.2214315, lon:18.6033200, clear:6.0 };

// svetlý drsný reliéf „mapa" (spodok prednej steny podstavca)
function artAfricaTex(){
  if(artAfricaTex.t) return artAfricaTex.t;
  const cv=texCanvas(256,232,(g,W,H)=>{ const r=artRnd(71);
    g.fillStyle='#00000000'; g.clearRect(0,0,W,H);
    g.fillStyle='#cfc7b4'; g.beginPath();                                                    // silueta Afriky (odhad)
    g.moveTo(W*.30,H*.10); g.quadraticCurveTo(W*.62,H*.06,W*.72,H*.24);
    g.quadraticCurveTo(W*.86,H*.42,W*.66,H*.66); g.quadraticCurveTo(W*.56,H*.88,W*.44,H*.86);
    g.quadraticCurveTo(W*.30,H*.80,W*.26,H*.56); g.quadraticCurveTo(W*.16,H*.30,W*.30,H*.10);
    g.fill();
    g.globalCompositeOperation='source-atop';
    for(let i=0;i<5200;i++){ g.fillStyle=['#b8b09c','#e2dccd','#a49c88','#c8c0ac'][(r()*4)|0];
      g.globalAlpha=.25+r()*.55; const s=1+r()*3; g.fillRect(r()*W,r()*H,s,s); }
    for(let i=0;i<40;i++){ g.globalAlpha=.10+r()*.14; g.strokeStyle='#8d8571'; g.lineWidth=1+r()*2;
      g.beginPath(); g.moveTo(r()*W,r()*H); g.lineTo(r()*W,r()*H); g.stroke(); }
    g.globalAlpha=1; g.globalCompositeOperation='source-over';
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artAfricaTex.t=t;
}

function artBuildKittenberger(){
  const A=ART_KITTEN, c=project(A.lat,A.lon);
  const P=artPlace(c,{ x:.585, z:-.811 }), G=P.G;                                              // pozerá sa k synagóge
  const dk=artStoneDark();
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.05,.12,.72),dk); base.position.y=.06; base.receiveShadow=true; G.add(base);
  const ped=new THREE.Mesh(new THREE.BoxGeometry(.86,1.05,.56),dk); ped.position.y=.645; ped.castShadow=true; G.add(ped);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(.94,.07,.62),dk); lip.position.y=1.205; lip.castShadow=true; G.add(lip);
  const pl=artPlate(.62,.34,[ {t:'KITTENBERGER KÁLMÁN',s:1.05}, {t:'10. 10. 1881 Levice',s:.82},
    {t:'4. 1. 1958 Nagymaros',s:.82}, {t:'ZOOLOG · AFRICKÝ VÝSKUMNÍK',s:.72},
    {t:'SPISOVATEĽ · UČITEĽ · POĽOVNÍK',s:.62} ],{ seed:77 });
  pl.position.set(0,.86,.285); G.add(pl);
  // svetlý drsný reliéf v spodnej časti (odhad: naznačená mapa Afriky)
  const am=new THREE.MeshLambertMaterial({ map:artAfricaTex(), transparent:true }); am.userData.shared=true;
  const rel=new THREE.Mesh(new THREE.BoxGeometry(.66,.50,.05),[am,am,am,am,am,am]); rel.position.set(0,.34,.29); G.add(rel);
  const B=artBust({ bald:true, turn:-.34, coat:true }); B.position.set(0,1.24,-.01); B.scale.setScalar(1.0); G.add(B);
  artBarrier(c.x,c.z,.95,.95,0,'kittenberger',P.gy+2.0);
  console.log('Busta K. Kittenbergera (2021): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   POMNÍK ĽUDOVIDA ŠTÚRA – ul. Ľ. Štúra (Levice), 2007
   Podklady: OSM node 2079064044 (start_date=2007-10-26), autorská
   galéria sochára Petra Mészároša (stur.sk/obrazky/sochy/levice.htm),
   vets.cz 50413. Pamätník tvoria dva bloky z umelého kameňa (každý
   ~12 t); v ľavom je osadená bronzová busta Ľ. Štúra (do bronzu ju
   odlial umelecký zlievač Zsolt Bartusz), v pravom je zväčšený
   Štúrov vlastnoručný podpis. Na podstavci pred bustou je doska
   s nápisom „1815 1856 … My dali sme sa na cestu ducha…".
   Odhady: výška blokov (12 ton kameňa, podľa postavy na fotke ~2,3 m),
   presné znenie textu na doske je z OSM neúplné – doska má len roky
   a úvod citátu.
   ================================================================ */
const ART_STUR={ lat:48.2127421, lon:18.5977003, clear:4.0 };

// podpis Ľudovíta Štúra (bronzový reliéf na pravom bloku)
function artSignTex(){
  if(artSignTex.t) return artSignTex.t;
  const cv=texCanvas(512,196,(g,W,H)=>{
    g.clearRect(0,0,W,H);
    g.strokeStyle='#6d5a3c'; g.lineWidth=11; g.lineCap='round'; g.lineJoin='round';
    const pts=[[.05,.66],[.13,.30],[.19,.20],[.24,.34],[.27,.62],[.31,.72],[.36,.52],[.42,.24],[.47,.20],[.50,.42],[.53,.70],[.58,.62],[.63,.30],[.69,.22],[.74,.40],[.78,.66],[.86,.58],[.94,.34],[.97,.46]];
    g.beginPath(); let first=true;
    for(const p of pts){ const x=p[0]*W, y=p[1]*H; if(first){ g.moveTo(x,y); first=false; } else g.lineTo(x,y); }
    g.stroke();
    g.lineWidth=7; g.beginPath(); g.moveTo(W*.02,H*.80); g.quadraticCurveTo(W*.42,H*.94,W*.90,H*.74); g.stroke();
    for(const [x,y] of [[.30,.86],[.60,.86],[.82,.80]]){ g.lineWidth=5; g.beginPath();
      g.moveTo(W*x,H*y); g.lineTo(W*(x+.05),H*(y-.10)); g.stroke(); }
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artSignTex.t=t;
}

function artBuildStur(){
  const A=ART_STUR, c=project(A.lat,A.lon);
  const P=artPlace(c,{ x:-.30, z:.955 }), G=P.G;                                               // čelom od chodníka
  const cs=artConcreteTex(31); cs.repeat.set(1,3);
  const stone=new THREE.MeshLambertMaterial({ map:cs }); stone.userData.shared=true;
  const pt=artSettTex().clone(); pt.needsUpdate=true; pt.wrapS=pt.wrapT=THREE.RepeatWrapping; pt.repeat.set(3,2);
  const paveM=new THREE.MeshLambertMaterial({ map:pt }); paveM.userData.shared=true;
  artPad(G,5.6,3.6,paveM);
  // dva bloky z umelého kameňa (pravý je o niečo nižší), mierne otočené k sebe
  const blk=(w,h,d,x,ry)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),stone);
    b.position.set(x,h*.5+.02,0); b.rotation.y=ry; b.castShadow=true; b.receiveShadow=true; G.add(b); return b; };
  blk(2.55,2.35,.42,-1.42,.10);
  blk(2.65,2.15,.42, 1.46,-.10);
  // bronzové roky a podpis
  const yr=(t,x,y)=>{ const q=artPlate(.80,.34,[{t:t,s:1.3}],{ seed:83, bg:'#5a4a33', fg:'#c9b184' });
    q.position.set(x,y,.225); q.rotation.y=x<0?.10:-.10; G.add(q); };
  yr('1815',-2.32,2.02); yr('1856', 2.34,1.80);
  const sg=new THREE.MeshLambertMaterial({ map:artSignTex(), transparent:true }); sg.userData.shared=true;
  const sign=new THREE.Mesh(new THREE.BoxGeometry(1.95,.72,.04),[sg,sg,sg,sg,sg,sg]);
  sign.position.set(1.42,1.35,.235); sign.rotation.y=-.10; G.add(sign);
  // podstavec s bustou a doskou pred ľavým blokom
  const ped=new THREE.Mesh(new THREE.BoxGeometry(.78,1.18,.62),stone); ped.position.set(-.62,.61,.62); ped.castShadow=true; G.add(ped);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(.92,.09,.74),stone); lip.position.set(-.62,1.24,.62); lip.castShadow=true; G.add(lip);
  const pl=artPlate(.60,.34,[ {t:'ĽUDOVÍT ŠTÚR',s:1.15}, {t:'1815 – 1856',s:.85},
    {t:'My dali sme sa na cestu',s:.62}, {t:'ducha…',s:.62} ],{ seed:89 });
  pl.position.set(-.62,.78,.935); G.add(pl);
  const B=artBust({ beard:true, mustache:true, turn:-.12, coat:false, hair:true });
  B.position.set(-.62,1.285,.62); B.scale.setScalar(.95); G.add(B);
  artBarrier(c.x,c.z,5.4,1.3,0,'stur-pomnik',P.gy+2.6);
  console.log('Pomník Ľ. Štúra (Peter Mészároš, 2007): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   BUSTA M. R. ŠTEFÁNIKA – Tlmače, pred Domom kultúry (Továrenská)
   Podklady: OSM node 1661407272 (historic=memorial, memorial=bust,
   subject:wikidata=Q319962), vets.cz 14534 (záznam L. Barabáš, 2013).
   Autorom je Norbert Kelecsényi (busta je signovaná). Ide o bustu,
   nie celopostavovú sochu.
   Podľa fotiek: bronza – hlava v vysokej generálskej čiapke s šiltom,
   tvár hrubo modelovaná, otočená do 3/4, vysoký vyklopený golier
   uniformy; podstavec je vysoký hranol z červenej (ružovej) leštenej
   žuly zasadený do dvoustupňového sokla, s bronzovým nápisom
   „M. R. ŠTEFÁNIK 1880 – 1919" v hornej tretine prednej steny.
   Odhady: rok vzniku (nedoložený, OSM bod je od 2012 → 2000 – 2012),
   rozmery (celková výška ~2,3 m), orientácia – pozerá na Továrenskú.
   ================================================================ */
const ART_TLMAC={ lat:48.2894706, lon:18.5317711, clear:5.0 };

function artBuildStefanikTlmace(){
  const A=ART_TLMAC, sp=artSpot('tlmac',A), c={ x:sp.x, z:sp.z }, rg=artRedGranite();
  const P=artPlace(c,{ x:sp.fx, z:sp.fz }), G=P.G;                                             // čelom od DK
  const pt=artSettTex().clone(); pt.needsUpdate=true; pt.wrapS=pt.wrapT=THREE.RepeatWrapping; pt.repeat.set(2,2);
  const paveM=new THREE.MeshLambertMaterial({ map:pt }); paveM.userData.shared=true;
  artPad(G,3.4,3.4,paveM);
  const step=(w,h,d,y)=>{ const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),rg);
    q.position.y=y; q.castShadow=true; q.receiveShadow=true; G.add(q); return q; };
  step(1.70,.22,1.70,.11); step(1.30,.22,1.30,.33);
  const ped=new THREE.Mesh(new THREE.BoxGeometry(.52,1.48,.52),rg); ped.position.y=1.18; ped.castShadow=true; G.add(ped);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(.62,.08,.62),rg); lip.position.y=1.96; lip.castShadow=true; G.add(lip);
  const pl=artPlate(.44,.44,[ {t:'M. R.',s:1.1}, {t:'ŠTEFÁNIK',s:1.1}, {t:'1880 – 1919',s:.85} ],{ seed:97 });
  pl.position.set(0,1.62,.265); G.add(pl);
  const B=artBust({ cap:true, turn:-.30, coat:false, hair:false });
  B.position.set(0,2.00,-.01); B.scale.setScalar(.95); G.add(B);
  artBarrier(c.x,c.z,1.4,1.4,0,'stefanik-tlmace',P.gy+2.6);
  console.log('Busta M. R. Štefánika v Tlmačoch (Norbert Kelecsényi): '+Math.round(c.x)+','+Math.round(c.z));
}


/* ================================================================
   SVEDECTVO – Andrej Rudavský, 1966/67 (bronz), Levice – hrad
   Podklady: OSM node 13664118599 (artist_name=Andrej Rudavský,
   material=bronze, start_date=1966), Pleva P. 2018, Acta Musei
   Tekovensis 11, s. 187 – 193. Dielo je 245 × 120 cm, schválené
   komisiou 5. 12. 1968; neodlievalo sa, zváralo sa z kúskov bronzu.
   Inštalované 1971 pred hotelom Rozkvet (robotníci ho nazývali
   „vybuchnutý kotol"), do konca 1974 odstránené, v depozite Tekovského
   múzea, od 25. 4. 2017 vrátené verejnosti – slávnostne odhalené
   12. 5. 2017 pred Kapitánskou budovou (Galéria J. Nécseyho).
   Podľa fotky a publikovaného popisu: tmavá kompozícia vejárovitého
   objemu – dole rozšírená „sukňa" z plechových lalokov, nad ňom telso
   s kapucňou a veľká šikmá kosoštvorcová doska s otvormi, z ktorej
   vyčnievajú rúrky, piesty a kliny; na samostatnom nízkom tmavom
   podstavci pred bielou omietnutou stenou.
   Odhady: podstavec a úchyty nie sú presne rozmerovo doložené.
   ================================================================ */
const ART_RUD={ lat:48.2215488, lon:18.6005981, clear:4.5 };

function artBuildRudavsky(){
  const A=ART_RUD, sp=artSpot('rudavsky',A,true,1.2);                                            // posun od muriva Kapitánskej budovy
  const c={ x:sp.x, z:sp.z }, f={ x:sp.fx, z:sp.fz };
  const P=artPlace(c,f), G=P.G, br=artBronze(), dk=artBronzeDark();
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(1.45,.16,1.45),artStoneDark());
  plinth.position.y=.08; plinth.receiveShadow=true; plinth.castShadow=true; G.add(plinth);
  const pl2=new THREE.Mesh(new THREE.BoxGeometry(1.05,.12,1.05),artStoneDark()); pl2.position.y=.22; pl2.castShadow=true; G.add(pl2);
  // sukňa: laloky z plechu (kužeľ s vlnitým okrajom)
  const skirt=new THREE.Mesh(new THREE.CylinderGeometry(.30,.66,.86,11,1,true),br);
  skirt.position.y=.71; skirt.castShadow=true; G.add(skirt);
  for(let i=0;i<7;i++){ const a=i/7*Math.PI*2;                                                            // volané laloky
    const p=new THREE.Mesh(new THREE.BoxGeometry(.22,.52,.05),br);
    p.position.set(Math.sin(a)*.56,.56,Math.cos(a)*.56); p.rotation.set(.16,-a,.10*Math.sin(i)); p.castShadow=true; G.add(p); }
  // telso s „kapucňou"
  const body=new THREE.Mesh(new THREE.BoxGeometry(.46,.52,.40),br); body.position.y=1.36; body.rotation.set(.06,.2,.05); body.castShadow=true; G.add(body);
  const hood=new THREE.Mesh(new THREE.SphereGeometry(.27,10,8,0,7,0,Math.PI*.62),br); hood.position.set(.02,1.66,.06); hood.rotation.set(-.35,0,.1); hood.castShadow=true; G.add(hood);
  const bowl=new THREE.Mesh(new THREE.SphereGeometry(.22,9,7,0,7,Math.PI*.42,Math.PI*.6),dk); bowl.position.set(.26,1.52,.18); bowl.rotation.set(.5,-.5,0); bowl.castShadow=true; G.add(bowl);
  // veľká šikmá kosoštvorcová doska s otvormi a vyčnievajúcimi trúbkami
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.92,.92,.06),br);
  plate.position.set(-.02,2.14,-.02); plate.rotation.set(-.14,.12,Math.PI*.25); plate.castShadow=true; G.add(plate);
  const cut=new THREE.Mesh(new THREE.BoxGeometry(.34,.30,.09),dk);
  cut.position.set(-.12,2.30,.05); cut.rotation.set(-.14,.12,Math.PI*.25); G.add(cut);
  for(const [x,y,z,rx,rz,l] of [[-.10,2.42,.10,.4,.2,.34],[.16,2.28,.16,.5,-.3,.28],[-.24,1.98,.16,.2,.5,.24]]){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,l,8),dk);
    p.position.set(x,y,z); p.rotation.set(rx,0,rz); p.castShadow=true; G.add(p);
    const fl=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.03,8),br);
    fl.position.set(x+Math.sin(rz)*l*.5,y+Math.cos(rz)*l*.5,z+Math.sin(rx)*l*.5); fl.rotation.set(rx,0,rz); G.add(fl); }
  for(let i=0;i<5;i++){ const a=i/5*Math.PI*2;                                                            // kliny
    const w=new THREE.Mesh(new THREE.ConeGeometry(.05,.20,5),br);
    w.position.set(Math.cos(a)*.24,1.86,Math.sin(a)*.24); w.rotation.set(Math.cos(a)*1.3,0,Math.sin(a)*1.3); w.castShadow=true; G.add(w); }
  artBarrier(c.x,c.z,1.5,1.5,0,'svedectvo',P.gy+2.9);
  console.log('Svedectvo (Andrej Rudavský, 1966/67): '+Math.round(c.x)+','+Math.round(c.z));
}


/* ================================================================
   POMOCNÍK PRE SOCHY NA SÍDLISKÁCH
   Dielá z galérie MY SME ((Ne)známe sochy v Leviciach, 2026): polohy
   nie sú v OSM – používame popis z fotky (ulica) a hľadáme voľné
   trávnaté miesto pri bloku. Všetky polohy sú odhad.
   ================================================================ */

// svetlý betón/brieštanový vápenec so zvetraním a machom (súsošia na sídliskách)
function artWhiteStone(){
  if(artWhiteStone.m) return artWhiteStone.m;
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(151);
    g.fillStyle='#cfccc2'; g.fillRect(0,0,W,H);
    for(let i=0;i<4200;i++){ g.fillStyle=['#e2dfd6','#bcb8ad','#d7d3c8','#a9a599'][(r()*4)|0];
      g.globalAlpha=.16+r()*.4; const s=1+r()*2.6; g.fillRect(r()*W,r()*H,s,s); }
    for(let i=0;i<26;i++){ g.globalAlpha=.10+r()*.22; g.fillStyle=r()<.55?'#6c7a52':'#8c8a7d';      // mach a riasy
      g.beginPath(); g.ellipse(r()*W,H*(.55+r()*.45),7+r()*22,5+r()*12,r()*3,0,7); g.fill(); }
    for(let i=0;i<16;i++){ g.globalAlpha=.06+r()*.10; g.fillStyle='#4b4740';                        // tmavé tečenia
      g.fillRect(r()*W,r()*H,2+r()*4,10+r()*40); }
    g.globalAlpha=1; });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1.6,1.6);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.MeshLambertMaterial({ map:t }); m.userData.shared=true; return artWhiteStone.m=m;
}
// sivý pieskovec so zvetraním (socha ženy s husľami)
function artMossStone(){
  if(artMossStone.m) return artMossStone.m;
  const t=artRockTex(163,'#8f8b81',['#a09c92','#7a766d','#b4b0a5','#6b675f','#9a968c'],2.4);
  t.repeat.set(1.5,1.5);
  const m=new THREE.MeshLambertMaterial({ map:t }); m.userData.shared=true; return artMossStone.m=m;
}

/* ---------------------------------------------------------------
   SÍDLISKOVÁ POSTAVA – stojaca žena (sukňa, naboso, vlasy do drdolu)
   Sochy na panelákových sídliskách sú z brieštanového vápenca a
   betónu, ~1,6 – 1,8 m. Predok postavy je +z.
   --------------------------------------------------------------- */
function artWoman(o){
  o=o||{}; const g=new THREE.Group(), st=o.mat||artWhiteStone();
  const H=(o.vyska||1.72)/1.72;
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x*H,y*H,z*H);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz;
    q.scale.setScalar(H); q.castShadow=true; g.add(q); return q; };
  // dlhá sukňa (zvonovitý kužeľ) s ľahkým krokom
  add(new THREE.CylinderGeometry(.185,.315,.86,10),st,0,.43,.01);
  add(new THREE.BoxGeometry(.20,.62,.13),st,-.07,.44,.19,.05);
  add(new THREE.BoxGeometry(.20,.66,.13),st,.09,.45,.16,-.04);
  // trup, prsia, plecia
  add(new THREE.BoxGeometry(.325,.44,.215),st,0,1.085,-.005);
  for(const s of [-1,1]) add(new THREE.SphereGeometry(.075,8,6),st,s*.078,1.17,.105);
  add(new THREE.BoxGeometry(.375,.10,.20),st,0,1.325,0);
  // hlava (mierne zohnaná) s drdolom alebo copom
  const hd=add(new THREE.BoxGeometry(.155,.20,.165),st,0,1.475,.012,o.sklonH||.06);
  add(new THREE.BoxGeometry(.165,.075,.175),st,0,1.565,.006);
  if(o.bun) add(new THREE.SphereGeometry(.062,7,5),st,0,1.545,-.10);
  if(o.ponytail) add(new THREE.BoxGeometry(.075,.30,.055),st,.045,1.42,-.10,.18,0,-.10);
  // ruky: pravá voľná, ľavá drží nástroj (o.rukaL = uhol)
  add(new THREE.BoxGeometry(.078,.42,.078),st,-.198,1.10,.01,0,0,.13);
  if(o.rukaL===undefined) add(new THREE.BoxGeometry(.078,.42,.078),st,.198,1.10,.01,0,0,-.13);
  else add(new THREE.BoxGeometry(.078,.40,.078),st,.185,1.11,.075,o.rukaL,0,-.42);
  add(new THREE.BoxGeometry(.075,.09,.13),st,-.215,.90,.03);                                // dlane
  add(new THREE.BoxGeometry(.13,.085,.08),st,0,.14,.0);                                     // nohy / topánky
  return g;
}

// nástroj – lyra / husle (drevený rám so strunami), drží sa pri boku
function artLyre(){
  const g=new THREE.Group(), wood=new THREE.MeshLambertMaterial({ color:0x6e4b2c });
  wood.userData.shared=true;
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; g.add(q); return q; };
  add(new THREE.CylinderGeometry(.17,.17,.045,14,1,false,0,Math.PI),wood,0,0,0,0,0,Math.PI/2);      // spodný oblúk
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.035,.42,.035),wood,s*.17,.19,0,0,0,s*.07);      // ramená
  add(new THREE.BoxGeometry(.40,.05,.05),wood,0,.40,0);                                             // priečka
  for(let i=0;i<4;i++) add(new THREE.CylinderGeometry(.006,.006,.40,4),artGold(),-.06+i*.04,.19,.026);
  return g;
}

// poloha diela podľa registrácie (ART_POINTS2) – volané aj pri čistině, aj pri stavbe
function artSeed(k){ const q=ART_POINTS2.find(a=>a[0]===k); return artWhere(k,q[2]); }

/* ================================================================
   SOCHA ŽENY S HUSĽAMI – vnútroblok na Marxovej ulici (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach" – popisy
   „Žena s husľami" a „Žena s husľami vo vnútrobloku na Marxovej
   ulici" (Jana Némethová). Autor, rok vzniku ani rozmery nie sú
   v článku uvedené – nezistené.
   Podľa fotky: sivá zvetraná socha stojacej ženy (~1,7 m) s holým
   trupom a dlhou suknou, vlasy do copa, pri ľavom boku drží malú
   lyru; stojí na svetlom kamennom podstavci (hranol s lištou)
   v trávnatom vnútrobloku medzi topoľmi a chodníkmi.
   Odhady: poloha (podľa názvu ulice – voľné miesto pri bloku),
   výška podstavca, tvar nástroja.
   ================================================================ */
function artBuildHusle(){
  const sp=artSeed('husle'), st=artMossStone();
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const b1=new THREE.Mesh(new THREE.BoxGeometry(.92,.20,.92),st); b1.position.y=.10; b1.receiveShadow=true; b1.castShadow=true; G.add(b1);
  const b2=new THREE.Mesh(new THREE.BoxGeometry(.64,.66,.64),st); b2.position.y=.53; b2.castShadow=true; G.add(b2);
  const cp=new THREE.Mesh(new THREE.BoxGeometry(.80,.10,.80),st); cp.position.y=.91; cp.castShadow=true; G.add(cp);
  const W=artWoman({ mat:st, vyska:1.66, ponytail:true, rukaL:-.95, sklonH:.10 });
  W.position.y=.96; G.add(W);
  const L=artLyre(); L.position.set(.24,1.28,.26); L.rotation.set(.18,-.40,-.28); G.add(L);
  artBarrier(sp.x,sp.z,1.25,1.25,0,'zena-s-huslam',P.gy+2.8);
  console.log('Socha ženy s husľami (Marxova): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   SOCHA ŽENY S GITROU – Ul. Z. Nejedlého, pred internátom (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach" – dve fotky
   s popisom „Žena s gitarou na Ul. Z. Nejedlého pred internátom"
   (Tibor Fülöp). Autor, rok a rozmery nie sú uvedené – nezistené.
   Podľa fotiek: pololežiaca postava (~1,9 m dlhá) z betóna, opretá
   o lakeť, nohy predpažené, cez kolená preloženú gitaru; gitara je
   bielo maľovaná, telo šedé a popraskané. Postava leží na dvojstu-
   pňovom betónovom podstavci v vyvýšenej záhone s nízkym betónovým
   obrubníkom a plotkom z pletiva, pred bielou omietnutou stenou
   so žltými pásmi obkladu; okolo sú kopy suti.
   Odhady: poloha (podľa názvu ulice), rozmery, náklon postavy.
   ================================================================ */
function artBuildGitara(){
  const sp=artSeed('gitara'), st=artWhiteStone();
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  // vyvýšený záhon s obrubníkom (na fotke betónová opora ~0,4 m a pletivo)
  const curb=new THREE.MeshLambertMaterial({ color:0xbdb8ad }); curb.userData.shared=true;
  for(const [w,d,x,z] of [[3.6,.16,0,-1.5],[3.6,.16,0,1.5],[.16,3.0,-1.8,0],[.16,3.0,1.8,0]]){
    const q=new THREE.Mesh(new THREE.BoxGeometry(w,.34,d),curb); q.position.set(x,.17,z); q.castShadow=true; q.receiveShadow=true; G.add(q); }
  const bed=new THREE.MeshLambertMaterial({ color:0xb4ada1 }); bed.userData.shared=true;             // betónová dlažba záhonu
  const soil=new THREE.Mesh(new THREE.BoxGeometry(3.55,.28,2.95),bed);
  soil.position.y=.14; soil.receiveShadow=true; G.add(soil);
  // dvojskupinový podstavec
  const p1=new THREE.Mesh(new THREE.BoxGeometry(1.90,.30,1.05),st); p1.position.set(0,.42,.02); p1.castShadow=true; G.add(p1);
  const p2=new THREE.Mesh(new THREE.BoxGeometry(1.52,.26,.86),st); p2.position.set(.04,.70,.02); p2.castShadow=true; G.add(p2);
  // telo: panva + trup zohnaný dozadu, nohy predpažené doľava (-x)
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; G.add(q); return q; };
  add(new THREE.BoxGeometry(.44,.30,.44),st,.06,.98,.02,0,0,-.22);                            // panva
  const t=add(new THREE.BoxGeometry(.30,.62,.26),st,.44,1.20,.02,0,0,-.62);                     // trup
  add(new THREE.BoxGeometry(.34,.11,.26),st,.62,1.44,.02,0,0,-.62);                             // plecia
  add(new THREE.BoxGeometry(.17,.20,.18),st,.74,1.56,.03,-.12,0,-.34);                          // hlava
  add(new THREE.BoxGeometry(.19,.07,.20),st,.76,1.65,.02,0,0,-.34);                             // ofina
  add(new THREE.BoxGeometry(.09,.34,.07),st,.70,1.44,-.13,.30,0,-.55);                          // cop
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.16,.06,.06),st,.80,1.55,.03+s*.06,-.1,0,-.34);  // nos, brada
  // nohy (stehná → lýtá → chodidlá)
  for(const [zz,rz] of [[-.12,.04],[.14,-.03]]){
    add(new THREE.BoxGeometry(.86,.21,.21),st,-.42,.94,zz,0,0,rz);
    add(new THREE.BoxGeometry(.78,.18,.18),st,-1.16,.88,zz*1.5,0,0,.06);
    add(new THREE.BoxGeometry(.26,.10,.16),st,-1.60,.82,zz*1.7,0,0,.10);
    add(new THREE.SphereGeometry(.13,8,6),st,-.02,.98,zz);                                      // kolená
  }
  // ruky: ľavá sa opiera o podstavce, pravá leží na strunách
  add(new THREE.BoxGeometry(.10,.52,.10),st,.74,1.14,.30,-.34,0,.66);
  add(new THREE.BoxGeometry(.10,.44,.10),st,.86,.86,.36,.16,0,.10);
  add(new THREE.BoxGeometry(.13,.08,.10),st,.90,.66,.36);
  add(new THREE.BoxGeometry(.11,.46,.11),st,.28,1.20,.22,-.30,0,-.50);
  add(new THREE.BoxGeometry(.11,.40,.10),st,.10,.98,.30,.34,0,.14);
  add(new THREE.BoxGeometry(.17,.13,.08),st,-.02,.88,.34,.20,0,.20);
  // gitara – biele telo leží priemo na stehnách, hrdlo klesá k nohám (-x)
  const wtx=new THREE.MeshLambertMaterial({ color:0xece9e0 }); wtx.userData.shared=true;
  const dkw=new THREE.MeshLambertMaterial({ color:0x4a453d }); dkw.userData.shared=true;
  const Gt=new THREE.Group(); Gt.position.set(-.42,1.02,.12); Gt.rotation.set(.05,.10,.13); G.add(Gt);
  const gadd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; Gt.add(q); return q; };
  const low=gadd(new THREE.SphereGeometry(.17,12,9),wtx,.24,0,0);  low.scale.set(1.05,.36,.98);      // spodný úplet
  const up=gadd(new THREE.SphereGeometry(.14,12,9),wtx,.05,0,0);   up.scale.set(1.05,.34,.86);        // horný úplet
  gadd(new THREE.CylinderGeometry(.055,.055,.03,12),dkw,.22,.05,0);                                  // ozvnový otvor
  gadd(new THREE.BoxGeometry(.50,.035,.062),wtx,-.26,.005,0);                                        // hmatník
  gadd(new THREE.BoxGeometry(.15,.035,.085),wtx,-.58,-.005,0,0,0,.05);                               // hlava gitary
  gadd(new THREE.BoxGeometry(.10,.045,.05),dkw,.33,.02,0);                                           // kobylka
  for(let i=0;i<6;i++) gadd(new THREE.BoxGeometry(.78,.006,.006),dkw,-.10,.045,-.022+i*.009);        // struny
  for(let i=0;i<3;i++) gadd(new THREE.CylinderGeometry(.012,.012,.10,5),dkw,-.58,.02,-.03+i*.03,0,0,Math.PI/2);  // ladiace kolíky
  // suť okolo podstavca (na fotke rozbitý betón a kamene)
  const rk=new THREE.IcosahedronGeometry(.19,0); rk.userData.shared=true;
  const rr=artRnd(191);
  for(let i=0;i<16;i++){
    const q=new THREE.Mesh(rk,st); const a=rr()*Math.PI*2, d=1.0+rr()*.7;
    q.position.set(Math.cos(a)*d*1.45,.30+rr()*.06,Math.sin(a)*d*.9);
    q.scale.set(.6+rr()*1.1,.45+rr()*.6,.6+rr()*1.0); q.rotation.set(rr()*3,rr()*3,rr()*3); q.castShadow=true; G.add(q);
  }
  artBarrier(sp.x,sp.z,2.4,1.4,0,'zena-s-gitarou',P.gy+1.9);
  console.log('Socha ženy s gitarou (Z. Nejedlého): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   MATERSTVO – žena s dieťaťom, Dopravná ulica (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach“ (tri fotky
   s popisom „Žena s dieťaťom na Dopravnej ulici“, J. Némethová) a
   fotografia s popisom na Wikimedia Commons. V OSM je v mieste bod
   13256103534 (tourism=artwork, material=stone). Autor: Ján Hučko
   (podľa popisku na Commons – poloverené), rok vzniku nezistený.
   Podľa fotiek: svetlá brúsená liatina (~1,4 m) – žena sedí na
   zvetranom skalnom podstavci, predpažené nohy, v náručí drží
   vzpriamené dieťa; obaja sú v profile a pozerajú sa do tváre,
   na povrchu sú machové fľaky.
   Odhady: výška a rozmery podstavca, detail rúk a tvári.
   ================================================================ */
function artBuildMatka(){
  const sp=artSeed('matka'), st=artWhiteStone();
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; q.receiveShadow=true; G.add(q); return q; };
  add(new THREE.BoxGeometry(1.00,.20,1.00),st,0,.10,0);
  add(new THREE.BoxGeometry(.82,.16,.82),st,0,.28,0);
  // sede: panva, prednožené nohy s pokrčenými lýtkami
  add(new THREE.BoxGeometry(.42,.34,.36),st,0,.53,-.02);
  add(new THREE.BoxGeometry(.44,.22,.56),st,0,.50,.30,-.10);
  for(const s of [-1,1]){
    const k=add(new THREE.SphereGeometry(.115,9,7),st,s*.135,.47,.54); k.scale.set(1,.86,1.05);
    add(new THREE.BoxGeometry(.19,.42,.20),st,s*.135,.30,.60,.28);
    add(new THREE.BoxGeometry(.24,.11,.15),st,s*.14,.10,.68,0,0,-.10);
    for(let i=0;i<4;i++) add(new THREE.BoxGeometry(.42,.012,.012),st,0,.44+i*.05,.50);          // ryhované brázdy na stehnách
  }
  // trup, prsia, hlava s vlasmi do bobu – matka je naklonená k dieťaťu
  add(new THREE.BoxGeometry(.36,.46,.26),st,0,.90,-.02,-.06);
  for(const s of [-1,1]) add(new THREE.SphereGeometry(.075,8,6),st,s*.085,.98,.115);
  add(new THREE.BoxGeometry(.40,.10,.24),st,0,1.16,-.02);
  add(new THREE.BoxGeometry(.165,.21,.175),st,0,1.31,.02,-.10,0,-.06);
  add(new THREE.BoxGeometry(.185,.09,.20),st,0,1.40,.005);
  add(new THREE.BoxGeometry(.06,.08,.05),st,.086,1.30,.10);                                     // nos
  // ruky obopínajú dieťa – držia ho pod zadosťou aj za chrbát
  for(const s of [-1,1]){
    add(new THREE.BoxGeometry(.095,.34,.095),st,s*.205,.96,.10,-.62,0,s*.20);                // rameno
    add(new THREE.BoxGeometry(.09,.30,.09),st,s*.175,.98,.36,.95,0,s*.12);                   // predpaží
    add(new THREE.BoxGeometry(.11,.09,.09),st,s*.14,1.08,.46,-.3);                           // dlaň
  }
  // dieťa – vzpriamené, tvárou k matke (pozerajú sa do očí)
  const B=new THREE.Group(); B.position.set(0,.86,.30); B.rotation.set(-.20,0,.03); G.add(B);
  const badd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; B.add(q); return q; };
  badd(new THREE.BoxGeometry(.21,.30,.18),st,0,.17,0);                                       // telo dieťaťa
  for(const s of [-1,1]) badd(new THREE.BoxGeometry(.055,.24,.055),st,s*.135,.18,.03,.35,0,s*.18);   // ruky hore
  for(const s of [-1,1]) badd(new THREE.BoxGeometry(.075,.22,.08),st,s*.06,.02,.06,-.35);    // nohy
  const hd=badd(new THREE.SphereGeometry(.125,10,8),st,0,.40,.03); hd.scale.set(.92,1.10,.98);
  badd(new THREE.BoxGeometry(.13,.11,.055),st,0,.45,-.06);                                   // vlasy vzadu
  badd(new THREE.BoxGeometry(.045,.05,.03),st,0,.39,.135);                                   // nos
  artBarrier(sp.x,sp.z,1.35,1.35,0,'zena-s-dieta',P.gy+2.0);
  console.log('Socha ženy s dieťaťom (Dopravná): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   SÚSOŠIE TROCH DIEVČAT – mestský park (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach" – tri fotky
   s popisom „Súsošie troch dievčat v parku" / „v mestskom parku"
   (Jana Némethová). Autor, rok a rozmery nie sú uvedené – nezistené.
   Podľa fotky: biele betónové súsošie (~1,6 m) – tri dievčatá stúpené
   pri sebe, tváre maľované (oči, pery), vlasy do veľkých zaoblených
   tvarov okolo hlavy, prostredné má ryhovaný pás a zástera. Stoja
   priamo v záhone s trávou a drevinami, bez podstavca.
   Odhady: poloha (v parku v okolí sochy M. R. Štefánika, podľa
   popisu „v mestskom parku"), výška, usporiadanie postavičiek.
   ================================================================ */
function artGirl(h,turn,seed){
  const g=new THREE.Group(), st=artWhiteStone(), r=artRnd(seed);
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; g.add(q); return q; };
  const dk=new THREE.MeshLambertMaterial({ color:0x3b3630 }); dk.userData.shared=true;
  const rd=new THREE.MeshLambertMaterial({ color:0x9c4a3c }); rd.userData.shared=true;
  add(new THREE.CylinderGeometry(.21,.36,h*.58,11),st,0,h*.29,0);                             // zvonité šaty
  for(let i=0;i<5;i++) add(new THREE.BoxGeometry(.02,h*.50,.02),st,Math.cos(i/5*6.28)*.30,h*.30,Math.sin(i/5*6.28)*.30);  // záhyby
  add(new THREE.BoxGeometry(.29,h*.30,.21),st,0,h*.68,0);                                     // trup
  add(new THREE.BoxGeometry(.31,.05,.22),st,0,h*.61,.005);                                    // opasok
  for(const s of [-1,1]) add(new THREE.SphereGeometry(.055,7,5),st,s*.075,h*.735,.115);        // zviazané vlasy na prsiach
  add(new THREE.BoxGeometry(.155,.19,.16),st,0,h*.865,.015,0,turn*.5);                        // hlava
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.026,.032,.016),dk,s*.038,h*.878,.093);     // oči (maľované)
  add(new THREE.BoxGeometry(.040,.018,.016),rd,0,h*.828,.093);                                // pery
  add(new THREE.BoxGeometry(.030,.024,.018),dk,0,h*.862,.096);                                // nos
  // veľký zaoblený masív vlasov okolo hlavy (na fotke splýva do jedného tvaru)
  const air=add(new THREE.SphereGeometry(.245,12,9),st,0,h*.880,-.050); air.scale.set(1.02,1.02,.80);
  for(const s of [-1,1]){ const l=add(new THREE.SphereGeometry(.155,10,8),st,s*.165,h*.855,-.02);
    l.scale.set(.70,1.28,.78); l.rotation.z=s*.16; }
  add(new THREE.SphereGeometry(.145,10,8),st,0,h*.945,-.015);                                  // vrch účesu
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.075,.24,.07),st,s*.175,h*.645,.015,0,0,s*.14);      // ruky dole
  return g;
}
function artBuildDievcata(){
  const sp=artSeed('dievcata');
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  // prostredná pozerá k divákovi, bočné stočené do strán – z fotiek splývajú v jeden masív
  for(const [x,z,h,turn,seed] of [[-.36,-.04,1.44,-1.25,211],[0,.10,1.62,0,223],[.38,-.05,1.40,1.30,233]]){
    const q=artGirl(h,turn,seed); q.position.set(x,0,z); G.add(q);
  }
  const rk=new THREE.IcosahedronGeometry(.16,0); rk.userData.shared=true;                      // kamene v zázname
  const rr=artRnd(241);
  for(let i=0;i<7;i++){ const q=new THREE.Mesh(rk,artWhiteStone()); const a=rr()*6.283;
    q.position.set(Math.cos(a)*(.9+rr()*.5),.07,Math.sin(a)*(.8+rr()*.4));
    q.scale.set(.6+rr()*.8,.4+rr()*.4,.6+rr()*.7); q.rotation.set(rr()*3,rr()*3,rr()*3); q.castShadow=true; G.add(q); }
  artBarrier(sp.x,sp.z,1.5,1.2,0,'susosie-dievcat',P.gy+1.9);
  console.log('Súsošie troch dievčat (mestský park): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ---------------------------------------------------------------
   mozaiková plaketa – náhodné kamene (ryba, nástenné mozaiky)
   --------------------------------------------------------------- */
function artMosaicTex(seed,cols,n,rep){
  const cv=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(seed);
    g.fillStyle='#6b6255'; g.fillRect(0,0,W,H);
    const N=n||300, s0=W/Math.sqrt(N);
    for(let i=0;i<N;i++){
      const x=r()*W, y=r()*H, s=s0*(.65+r()*.95);
      g.beginPath();
      for(let k=0;k<4;k++){ const a=(k/4)*Math.PI*2+r()*.9, rr=s*(.45+r()*.6);
        const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr; k?g.lineTo(px,py):g.moveTo(px,py); }
      g.closePath(); g.fillStyle=cols[(r()*cols.length)|0]; g.fill();
      g.strokeStyle='rgba(58,52,44,.7)'; g.lineWidth=1.7; g.stroke();
    } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(rep) t.repeat.set(rep[0],rep[1]);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}

/* ================================================================
   MOZAIKOVÁ RYBA NA PIESKOVISKU – mestský park, ihrisko Čarovná rybka
   (Levice). Podklad: galéria MY SME „(Ne)známe sochy v Leviciach“
   („Umeleckým dielom je aj ryba na pieskovisku v parku“, J. Némethová)
   a fotografia klenby z rešerše. Autor, rok a rozmery nie sú uvedené –
   nezistené.
   Podľa fotiek: veľká hracia plastika (~5 m) – mozaiková klenba z
   nepravidelných trojuholníkových kamienkov (béžová, modrá, okrová,
   tehlová) s dvoma kruhovými tunelmi (modrý rám, biena obruba), cez
   ne deti preliezajú do vnútra s pieskom; na chrbte oranžová kovová
   koruna s hrotmi a tenkými modrými drôtmi so špirálkami, za ňou
   červené kovové rebrá a mozaiková chvostová plutva.
   Odhady: rozmery, farebnosť mozaiky, poloha (súradnica z rešerše).
   ================================================================ */
function artBuildRyba(){
  const sp=artSeed('ryba');
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const sandM=new THREE.MeshLambertMaterial({ color:0xd6c193 }); sandM.userData.shared=true;
  const sand=new THREE.Mesh(new THREE.CylinderGeometry(3.6,3.6,.10,22),sandM); sand.position.y=.05; sand.receiveShadow=true; G.add(sand);
  const cols=['#e6e0d2','#cfc6b2','#b9c7d6','#7c9bc4','#3f5d92','#c98d63','#a85a44','#d8b95a','#8fa89a','#efe9dd','#9c8fa0'];
  const bodyM=new THREE.MeshLambertMaterial({ map:artMosaicTex(241,cols,520,[2,2]) }); bodyM.userData.shared=true;
  // tel – mozaiková klenba (deti preliezajú kruhovými tunelmi)
  const dome=new THREE.Mesh(new THREE.SphereGeometry(2.05,20,12,0,Math.PI*2,0,Math.PI*.62),bodyM);
  dome.position.set(.15,.10,0); dome.scale.set(1.15,.92,1.0); dome.castShadow=true; dome.receiveShadow=true; G.add(dome);
  const blueM=new THREE.MeshLambertMaterial({ map:artMosaicTex(251,['#3f5d92','#5d7fb0','#2b4472','#8fa6c8','#c9d3e0'],320,[1,1]) });
  blueM.userData.shared=true;
  const darkM=new THREE.MeshLambertMaterial({ color:0x2b2823, side:THREE.DoubleSide }); darkM.userData.shared=true;
  for(const s of [-1,1]){                                                        // kruhové otvory s modrým rámom
    const t=new THREE.Mesh(new THREE.TorusGeometry(.78,.15,8,18),blueM);
    t.position.set(.15+s*.35,.72,.98); t.rotation.x=.16; t.castShadow=true; G.add(t);
    const h=new THREE.Mesh(new THREE.CylinderGeometry(.74,.74,.9,16,1,true),darkM);
    h.position.set(.15+s*.35,.72,.55); h.rotation.x=Math.PI/2; G.add(h);
  }
  // mozaiková chvostová plutva vzadu
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.16,1.45,1.05),bodyM);
  tail.position.set(-2.05,1.10,0); tail.rotation.set(0,0,.30); tail.castShadow=true; G.add(tail);
  // oranžová kovová koruna na chrbte
  const org=new THREE.MeshPhongMaterial({ color:0xdc6a1c, specular:0x1a1208, shininess:20, flatShading:true }); org.userData.shared=true;
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.92,1.02,.34,14),org); band.position.set(.15,2.30,0); band.castShadow=true; G.add(band);
  for(let i=0;i<5;i++){ const a=i/5*Math.PI*2;
    const c=new THREE.Mesh(new THREE.ConeGeometry(.28,.72,4),org);
    c.position.set(.15+Math.cos(a)*.78,2.75,Math.sin(a)*.78); c.rotation.set(Math.sin(a)*.22,0,-Math.cos(a)*.22); c.castShadow=true; G.add(c);
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.5,5),new THREE.MeshLambertMaterial({ color:0x3f74b5 }));
    rod.material.userData.shared=true; rod.position.set(.15+Math.cos(a)*.78,3.28,Math.sin(a)*.78); G.add(rod);
    const sp2=new THREE.Mesh(new THREE.TorusGeometry(.10,.022,6,10),rod.material);      // modrá špirála na drôte
    sp2.position.set(.15+Math.cos(a)*.78,3.52,Math.sin(a)*.78); sp2.rotation.x=Math.PI/2; G.add(sp2);
  }
  // červené rebrá (kovový oblúk za rybou)
  const red=new THREE.MeshPhongMaterial({ color:0xa7261f, specular:0x180b09, shininess:22, flatShading:true }); red.userData.shared=true;
  for(let i=0;i<4;i++){ const rr=2.5-i*.30;
    const a=new THREE.Mesh(new THREE.TorusGeometry(rr,.075,7,20,Math.PI*.92),red);
    a.position.set(-1.30-i*.46,.10,0); a.rotation.set(0,Math.PI/2,-.12); a.castShadow=true; G.add(a); }
  const fin=new THREE.Mesh(new THREE.BoxGeometry(.07,1.20,.62),red); fin.position.set(-.70,2.05,0); fin.rotation.z=.24; fin.castShadow=true; G.add(fin);
  const eyeM=new THREE.MeshLambertMaterial({ color:0x2c2a26 }); eyeM.userData.shared=true;
  for(const s of [-1,1]){ const e=new THREE.Mesh(new THREE.SphereGeometry(.11,8,6),eyeM); e.position.set(1.95,1.15,s*.66); G.add(e); }
  artBarrier(sp.x,sp.z,4.4,4.4,0,'ryba-park',P.gy+3.6);
  console.log('Mozaiková ryba na pieskovisku (mestský park): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   SÚSOŠIE PRI OBCHODE – Rybníky III. (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach" – dve fotky
   s popisom „Súsošie na Rybníkoch 3 vedľa obchodu (potraviny COOP,
   mäsiar a piváreň)" (Tibor Fülöp). Autor, rok a rozmery nie sú
   uvedené – nezistené.
   Podľa fotiek: tmavá bronzoá zváraná z plechov (~2,2 m) – vpravo
   žena so zohnanou hlavou (kapucňa) a dutým telom, vľavo chlapec
   s drsnou hlavicou; oboch spája široký oblúkový pás, ktorý klesá
   medzi nich (otvorený kruh). Na spodku je malá plastika zvieraťa.
   Stojí na dlažbe pred obchodom, za ňou zelený panelák.
   Odhady: poloha (v okolí potravín pri zastávke Rybníky III., Koruna),
   výška, detaily.
   ================================================================ */
function artBuildRybnicky(){
  const sp=artSeed('rybnicky'), br=artBronze(), dk=artBronzeDark();
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const padM=new THREE.MeshLambertMaterial({ map:artSettTex() }); padM.userData.shared=true;
  const pad=new THREE.Mesh(new THREE.BoxGeometry(3.2,.12,2.4),padM); pad.position.y=.06; pad.receiveShadow=true; G.add(pad);
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; G.add(q); return q; };
  // Súsošie je zvárané z plechov – telá sú rolované plechy (otvorené valce),
  // preto materiál obojstranný, aby sa do vnútra nedalo pozerať
  const brd=br.clone(); brd.side=THREE.DoubleSide; brd.userData.shared=true;
  const plate=(r0,r1,h,seg,th0,th1)=>new THREE.CylinderGeometry(r0,r1,h,seg,1,true,th0,th1);
  // žena vpravo – so zohnanou hlavou v kapucni, telo duté
  const zen=new THREE.Group(); zen.position.set(.62,.12,-.10); zen.rotation.y=-.25; G.add(zen);
  const zadd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; zen.add(q); return q; };
  const bedro=zadd(plate(.36,.30,.58,10,.35,Math.PI*1.6),brd,0,.60,-.10,0,0,.12); bedro.scale.set(1,1,.82);
  zadd(new THREE.CylinderGeometry(.13,.16,.54,8),br,-.06,.26,.02,.10);
  zadd(new THREE.CylinderGeometry(.13,.16,.54,8),br,.14,.26,.08,-.08,0,.12);
  const trup=zadd(plate(.40,.30,.78,10,1.1,Math.PI*1.45),brd,.04,1.20,.04,0,0,.42); trup.scale.set(1,1,.78);
  zadd(new THREE.BoxGeometry(.10,.62,.44),br,-.22,1.16,-.02,0,0,.42);                                        // plochý plech chrbta
  const kap=zadd(new THREE.SphereGeometry(.30,11,8,0,7,0,Math.PI*.62),brd,.26,1.50,.10,-.24); kap.scale.set(1.05,.98,.88);
  zadd(new THREE.BoxGeometry(.30,.09,.34),br,.32,1.68,.10,-.22,0,.12);                                       // vrch kapucne
  zadd(new THREE.SphereGeometry(.16,9,7),dk,.36,1.40,.16,-.3);                                               // tvár v kapucni
  // chlapec vľavo – kľačí, hlavu má drsnú (zvárané pláty)
  const cho=new THREE.Group(); cho.position.set(-.72,.12,.05); cho.rotation.y=.35; G.add(cho);
  const cadd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; cho.add(q); return q; };
  const ct=cadd(plate(.34,.26,.62,9,.5,Math.PI*1.55),brd,.04,.74,0,0,0,-.42); ct.scale.set(1,1,.80);
  cadd(new THREE.BoxGeometry(.10,.56,.40),br,.26,.76,-.02,0,0,-.42);
  cadd(new THREE.CylinderGeometry(.14,.18,.52,8),br,-.10,.26,.02,-.14);
  const hl=cadd(new THREE.IcosahedronGeometry(.26,0),dk,.24,1.10,.04); hl.scale.set(1,.95,.9);               // drsná hlava
  cadd(new THREE.BoxGeometry(.22,.14,.06),dk,.36,1.04,.10,-.2,0,-.3);
  // široký oblúkový pás, ktorý ich spája (otvorený kruh)
  const band=new THREE.Mesh(new THREE.TorusGeometry(.78,.16,8,22,Math.PI*1.25),br);
  band.position.set(-.06,.86,-.02); band.rotation.set(.10,Math.PI/2,-.55); band.scale.set(1,1,.55); band.castShadow=true; G.add(band);
  const band2=new THREE.Mesh(new THREE.TorusGeometry(.52,.12,7,18,Math.PI*1.1),br);
  band2.position.set(.10,1.28,.06); band2.rotation.set(.2,Math.PI/2,2.2); band2.scale.set(1,1,.5); band2.castShadow=true; G.add(band2);
  // zvieratka dolu medzi nimi
  const zvir=new THREE.Group(); zvir.position.set(-.05,.12,.42); zvir.rotation.y=-.4; G.add(zvir);
  const qadd=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz; q.castShadow=true; zvir.add(q); return q; };
  qadd(new THREE.BoxGeometry(.44,.22,.18),br,0,.28,0);
  qadd(new THREE.BoxGeometry(.16,.16,.14),br,.28,.38,.0,-.1);
  for(const s of [-1,1]) for(const dx of [-.14,.14]) qadd(new THREE.BoxGeometry(.07,.24,.07),br,dx,.10,s*.06);
  artBarrier(sp.x,sp.z,2.2,1.8,0,'susosie-rybniky',P.gy+2.5);
  console.log('Súsošie pri obchode (Rybníky III.): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   MOZAIKA PRI LEVICKOM HRADE (Levice)
   Podklad: galéria MY SME „(Ne)známe sochy v Leviciach" – dve fotky
   s popisom „Mozaika pri Levickom hrade" (Jana Némethová) a fotka od
   používateľa (súvislá nízka stena na tráve, za ňou parkovisko a hradný
   múr, vedľa busta Kittenbergera). Poloha a os: OSM way 1490770461
   (artwork_type=mosaic). Autor, rok a rozmery nie sú uvedené –
   nezistené.
   Podľa fotky: voľne stojaca stena z troch panelov (~6,5 × 2,2 m,
   škáry medzi panelmi sú šikmé, prostredný panel je užší a vyšší,
   ako kľúč/ihlan). Povrch pokrýva mozaika z kamenných kameňov v teplých
   tónoch (tehlová, okrová, hnedá) s tyrkysovými doplnkami – vľavo je
   naznačená postava, v strede ružica so slnečnými lúčmi, vpravo
   oblúky, kolesá a pásy. Pod stenou je nízky betónový sokel, naokolo
   trávnik a stromy.
   Odhady: rozmery panelov (výška ~2 m z pomeru na fotke), kresba.
   ================================================================ */
function artMosHrad(i){
  artMosHrad.t=artMosHrad.t||[];
  if(artMosHrad.t[i]) return artMosHrad.t[i];
  const cv=texCanvas(i===1?256:512, i===1?512:448, (g,W,H)=>{
    const r=artRnd(301+i*11);
    g.fillStyle='#8d4433'; g.fillRect(0,0,W,H);
    for(let k=0;k<2200;k++){ g.fillStyle=['#a4543c','#7a3a2c','#b9674a','#63302a','#c8836a','#8f6b4d'][(r()*6)|0];
      g.globalAlpha=.30+r()*.55; g.fillRect(r()*W,r()*H,5,5); }
    g.globalAlpha=1;
    const curve=(col,lw,pts)=>{ g.strokeStyle=col; g.lineWidth=lw; g.lineCap='round'; g.lineJoin='round';
      g.beginPath(); pts.forEach((p,k)=>k?g.lineTo(p[0]*W,p[1]*H):g.moveTo(p[0]*W,p[1]*H)); g.stroke(); };
    const disc=(col,lw,x,y,R)=>{ g.strokeStyle=col; g.lineWidth=lw; g.beginPath(); g.arc(x*W,y*H,R,0,7); g.stroke(); };
    const fill=(col,fn)=>{ g.fillStyle=col; g.beginPath(); fn(); g.fill(); };
    if(i===0){                                                              // vľavo – naznačená postava
      fill('rgba(238,224,200,.85)',()=>{ g.moveTo(W*.18,H*.22); g.quadraticCurveTo(W*.44,H*.14,W*.46,H*.52);
        g.quadraticCurveTo(W*.44,H*.90,W*.20,H*.86); g.quadraticCurveTo(W*.10,H*.55,W*.18,H*.22); });
      curve('#221c18',W*.020,[[.20,.16],[.42,.13],[.50,.40],[.46,.74],[.30,.90],[.16,.74],[.18,.38],[.30,.20],[.44,.26]]);
      fill('rgba(196,86,44,.9)',()=>{ g.arc(W*.32,H*.36,W*.075,0,7); });
      fill('rgba(60,52,46,.85)',()=>{ g.arc(W*.30,H*.52,W*.045,0,7); });
      curve('#4e7d4a',W*.022,[[.46,.86],[.52,.66],[.44,.48],[.52,.30],[.62,.24]]);
      curve('#e8e2d4',W*.014,[[.10,.30],[.10,.70]]);
      for(let k=0;k<6;k++) curve('#efe7d6',W*.010,[[.06,.20+k*.03],[.14,.20+k*.03]]);
    } else if(i===1){                                                       // v strede – ihlan s ružicou
      fill('rgba(212,96,44,.92)',()=>{ g.moveTo(W*.50,H*.04); g.quadraticCurveTo(W*.94,H*.34,W*.72,H*.72);
        g.quadraticCurveTo(W*.50,H*.98,W*.28,H*.72); g.quadraticCurveTo(W*.06,H*.34,W*.50,H*.04); });
      curve('#2b2018',W*.028,[[.50,.05],[.86,.36],[.70,.74],[.50,.95],[.30,.74],[.14,.36],[.50,.05]]);
      fill('rgba(242,236,224,.95)',()=>{ g.arc(W*.50,H*.46,W*.14,0,7); });
      disc('#2b2018',W*.030,.50,.46,W*.20);
      for(let k=0;k<10;k++){ const a=k/10*Math.PI*2;
        curve('#b9602f',W*.020,[[.50+Math.cos(a)*.21,.46+Math.sin(a)*.14],[.50+Math.cos(a)*.34,.46+Math.sin(a)*.30]]); }
      curve('#efe7d6',W*.016,[[.50,.68],[.50,.92]]);
    } else {                                                                // vpravo – oblúky, kolesá, pásy
      curve('#e8c079',W*.026,[[.06,.80],[.16,.44],[.34,.28],[.52,.40],[.54,.66],[.40,.82],[.26,.74]]);
      curve('#221c18',W*.018,[[.10,.90],[.22,.52],[.40,.34],[.58,.48],[.58,.72]]);
      disc('#221c18',W*.016,.70,.44,W*.11); disc('#e8c079',W*.012,.70,.44,W*.075);
      fill('rgba(90,175,168,.9)',()=>{ g.rect(W*.58,H*.62,W*.24,H*.045); });
      fill('rgba(90,175,168,.8)',()=>{ g.rect(W*.58,H*.70,W*.20,H*.040); });
      fill('rgba(238,224,200,.85)',()=>{ g.arc(W*.86,H*.30,W*.085,0,7); });
      fill('rgba(64,120,150,.85)',()=>{ g.arc(W*.84,H*.28,W*.040,0,7); });
      curve('#8d4433',W*.030,[[.30,.16],[.44,.10],[.60,.16],[.72,.12]]);
      for(let k=0;k<7;k++) curve('#221c18',W*.012,[[.06+k*.05,.16],[.09+k*.05,.26]]);
    }
  });
  artTessellate(cv,i===1?4:5,.22,311+i*5);                    // az po vykreslení – vnútri kresby by `cv` ešte nebolo
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artMosHrad.t[i]=t;
}
// OSM way 1490770461 (artwork_type=mosaic): stred a konce osi steny – 20 m od busty Kittenbergera, hradný múr za parkoviskom
const ART_MOS_HRAD={ c:[48.221605,18.603399], a:[48.221587,18.603434], b:[48.221623,18.603365] };
function artBuildMozaikaHrad(){
  const sp=artSeed('mozaika'), cz=artConcrete();
  const A=project(...ART_MOS_HRAD.a), B=project(...ART_MOS_HRAD.b), L=Math.hypot(B.x-A.x,B.z-A.z)||1;
  const nrm={ x:-(B.z-A.z)/L, z:(B.x-A.x)/L };                                                 // líce kolmo na os z OSM (stena leží pozdĺž lokálnej x)
  sp.fx=nrm.x; sp.fz=nrm.z;
  const P=artPlace({ x:sp.x, z:sp.z },nrm), G=P.G;
  const sok=new THREE.Mesh(new THREE.BoxGeometry(6.6,.14,.60),cz); sok.position.set(0,.07,0); sok.receiveShadow=true; sok.castShadow=true; G.add(sok);
  // súvislá stena (fotka od používateľa: pomer ~3:1, panely na seba nadväzujú, pravý koniec mierne nižší)
  const PAN=[[2.50,2.00,-1.925,0],[1.15,2.05,-.10,0],[2.70,1.90,1.725,0]];                       // šírka, výška, posun, pootočenie
  for(let i=0;i<3;i++){
    const [w,h,ox,ry]=PAN[i], t=artMosHrad(i);
    const side=new THREE.MeshLambertMaterial({ map:artConcreteTex(317+i) }); side.userData.shared=true;
    const face=new THREE.MeshLambertMaterial({ map:t }); face.userData.shared=true;
    const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,.34),[side,side,side,side,face,face]);
    q.position.set(ox,.14+h*.5,0); q.rotation.y=ry; q.castShadow=true; q.receiveShadow=true; G.add(q);
  }
  artBarrier(sp.x,sp.z,6.6,.8,Math.atan2(B.z-A.z,B.x-A.x),'mozaika-hrad',P.gy+2.2);   // šírka pozdĺž osi steny
  console.log('Mozaika pri Levickom hrade: '+Math.round(sp.x)+','+Math.round(sp.z)+' (6,4×2,0 m)');
}

// stĺp s ihlanovitými doskami a rytými reliéfmi (Filko, „priemyselný" stĺp)
function artBlade(w0,w1,h,th){
  const s=new THREE.Shape();
  s.moveTo(-w0/2,0); s.lineTo(w0/2,0); s.lineTo(w1/2,h*.985); s.lineTo(-w1/2,h); s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{ depth:th, bevelEnabled:false });
  g.translate(0,0,-th/2); g.userData.shared=true; return g;
}
/* ---------------------------------------------------------------
   RYTÝ RELIÉF NA BETÓNE (stĺpy Stanislava Filku)
   Kresba sa robí do priehľadného podkladu vždy dvakrát – svetlou
   čiarou posunutou nahor a tmavou nadol, čím vznikne dojem rytia.
   --------------------------------------------------------------- */
function artIncise(g){
  const D='rgba(48,42,34,.86)', L='rgba(255,255,255,.44)';
  const path=(fn)=>{ g.beginPath(); fn(); g.stroke(); };
  return {
    line(x0,y0,x1,y1,w){ g.lineWidth=w; g.strokeStyle=L; path(()=>{ g.moveTo(x0,y0-2); g.lineTo(x1,y1-2); });
                        g.strokeStyle=D; path(()=>{ g.moveTo(x0,y0+2); g.lineTo(x1,y1+2); }); },
    arc(x,y,R,a0,a1,w){ g.lineWidth=w; g.strokeStyle=L; path(()=>{ g.arc(x,y-2,R,a0,a1); });
                        g.strokeStyle=D; path(()=>{ g.arc(x,y+2,R,a0,a1); }); },
    poly(pts,w,close){ g.lineWidth=w; g.strokeStyle=L;
      path(()=>{ pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]-2):g.moveTo(p[0],p[1]-2)); if(close)g.closePath(); });
      g.strokeStyle=D;
      path(()=>{ pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]+2):g.moveTo(p[0],p[1]+2)); if(close)g.closePath(); }); },
    box(x,y,w2,h2,lw){ this.line(x,y,x+w2,y,lw); this.line(x,y+h2,x+w2,y+h2,lw);
                       this.line(x,y,x,y+h2,lw); this.line(x+w2,y,x+w2,y+h2,lw); },
    txt(s,x,y,fs,align){ g.font='bold '+fs.toFixed(0)+'px sans-serif'; g.textAlign=align||'center'; g.textBaseline='middle';
      g.fillStyle=L; g.fillText(s,x,y-2); g.fillStyle=D; g.fillText(s,x,y+2); },
    dot(x,y,R){ g.lineWidth=4; g.strokeStyle=D; path(()=>{ g.arc(x,y,R,0,7); }); }
  };
}
// podklad – betón s pigmentom a pórmi (reliéf sa kreslí naň, aby nebola priehľadná plocha čierna)
function artConcBase(g,W,H,seed,tint){
  const r=artRnd(seed);
  g.fillStyle=tint||'#a9a59c'; g.fillRect(0,0,W,H);
  for(let i=0;i<5200;i++){ g.fillStyle=['#bab6ad','#98948b','#c6c2b9','#8b877e'][(r()*4)|0];
    g.globalAlpha=.10+r()*.30; const s=1+r()*3.4; g.fillRect(r()*W,r()*H,s,s); }
  for(let i=0;i<20;i++){ g.globalAlpha=.05+r()*.10; g.fillStyle='#5f5a52';
    g.fillRect(r()*W,r()*H,1+r()*3,14+r()*70); }
  g.globalAlpha=1;
}
// stĺp s planétami a dráhami (Pocta kozmu) alebo s číslicami (druhá strana / Priemyselný stĺp)
function artCosmoTex(seed,mode){
  const cv=texCanvas(512,1024,(g,W,H)=>{
    artConcBase(g,W,H,seed);
    const inc=artIncise(g), r=artRnd(seed+3);
    if(mode==='raketa'){
      for(let i=0;i<4;i++) inc.line(W*(.02+i*.10),H*.02,W*(.34+i*.10),H*.30,W*.012);      // šikmé lúče nad raketou
      inc.poly([[W*.50,H*.20],[W*.72,H*.36],[W*.72,H*.90],[W*.28,H*.90],[W*.28,H*.36]],W*.016,true);  // trup rakety
      inc.poly([[W*.50,H*.25],[W*.63,H*.40],[W*.37,H*.40]],W*.014,true);                   // trojuholník pod hrotom
      inc.dot(W*.42,H*.47,W*.026);
      for(const [x,y,w2,h2] of [[.40,.55,.13,.06],[.53,.60,.11,.05],[.38,.66,.10,.05]])    // blokové reliéfy
        inc.box(W*x,H*y,W*w2,H*h2,W*.012);
      inc.arc(W*.50,H*.845,W*.055,0,7,W*.014);                                             // kruh pripäť
      inc.line(W*.30,H*.90,W*.40,H*.82,W*.014); inc.line(W*.70,H*.90,W*.60,H*.82,W*.014);  // stabilizátory
      inc.arc(W*.50,H*.14,W*.20,Math.PI*1.10,Math.PI*1.90,W*.012);                         // dráha družice
      inc.dot(W*.68,H*.115,W*.030);
    } else if(mode==='planety'){
      const men=['PLUTO','NEPTÚN','URÁN','SATURN','JUPITER','MARS','ZEM','VENUŠA'];
      const y0=H*.045, rh=(H*.90)/men.length;
      for(let i=0;i<men.length;i++){
        const y=y0+i*rh;
        inc.box(W*.09,y,W*.82,rh*.86,W*.012);                              // plytký výklenok
        inc.txt(men[i],W*.14,y+rh*.20,W*.052,'left');
        inc.arc(W*.50,y+rh*1.30,W*.30,Math.PI*1.12,Math.PI*1.88,W*.012);   // oblúk dráhy
        inc.dot(W*(.28+r()*.44),y+rh*.52,W*.022);                          // planéta
        if(i%2===0) inc.line(W*.14,y+rh*.62,W*.40,y+rh*.62,W*.010);
      }
      inc.arc(W*.50,H*.965,W*.34,Math.PI*1.05,Math.PI*1.95,W*.016);
    } else {
      const cy=(H*.86)/4;
      for(let i=0;i<4;i++) for(let k=0;k<2;k++){
        const x=W*(.10+k*.44), y=H*.06+i*cy;
        inc.box(x,y,W*.36,cy*.84,W*.012);
        inc.txt(String((r()*10)|0),x+W*.18,y+cy*.40,cy*.62);
        if(r()<.5) inc.arc(x+W*.18,y+cy*1.02,W*.15,Math.PI*1.08,Math.PI*1.92,W*.012);
      }
      for(let i=0;i<5;i++) inc.line(W*.06,H*(.14+i*.17),W*.94,H*(.11+i*.17),W*.010);
      inc.txt(['K','S','E','R','M'][(r()*5)|0],W*.50,H*.955,W*.075);
    }
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// reliéf zvýraznený ako vyvýšená práca (svetelný okraj vľavo hore, tieň vpravo dole)
function artRaise(g){
  const D='rgba(52,46,38,.55)', L='rgba(255,255,255,.72)';
  const dbl=(fn,w,colL)=>{ g.save(); g.translate(3,3); g.lineWidth=w; g.strokeStyle=D; g.beginPath(); fn(); g.stroke(); g.restore();
                           if(colL){ g.lineWidth=w*.8; g.strokeStyle=L; g.beginPath(); fn(); g.stroke(); } };
  return {
    line(x0,y0,x1,y1,w){ dbl(()=>{ g.moveTo(x0,y0); g.lineTo(x1,y1); },w,true); },
    arc(x,y,R,a0,a1,w){ dbl(()=>{ g.arc(x,y,R,a0,a1); },w,true); },
    poly(pts,w,fill){ dbl(()=>{ pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.closePath(); },w,!!fill);
                      if(fill){ g.fillStyle=fill; g.beginPath(); pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.closePath(); g.fill(); } },
    rect(x,y,w2,h2,fill){ dbl(()=>{ g.rect(x,y,w2,h2); },6,!!fill); if(fill) g.fillRect(x,y,w2,h2); },
    dot(x,y,R,fill){ const pts=Array.from({length:12},(_,i)=>{ const a=i/12*Math.PI*2; return [x+Math.cos(a)*R,y+Math.sin(a)*R]; });
                     this.poly(pts,4,fill||'rgba(246,243,235,.92)'); }
  };
}
// reliéf na Obelisku – svetlé vyvýšené panely na tmavom betóne: slnečné
// rozety, továreň so zubovou strechou a hviezdou, oblúky a šachovnicový pás
function artIndustryTex(seed){
  const cv=texCanvas(384,1200,(g,W,H)=>{        // pomer strán ako ihlan (1,02 × 3,35 m) – symboly sa nenaťahujú
    artConcBase(g,W,H,seed,'#8f8b83');
    const rl=artRaise(g), r=artRnd(seed+5), pan='rgba(238,234,224,.94)';
    const pn=4, ph=(H*.97)/pn;
    for(let i=0;i<pn;i++){
      const y=H*.015+i*ph, h2=ph*.90, x0=W*.06, w2=W*.88;
      rl.rect(x0,y,w2,h2,pan);                                              // svetlý panel
      const cx=W*.50, cy=y+h2*.50, R=Math.min(w2,h2)*.40;
      rl.arc(cx,cy,R,R*.055);                                               // kruhový medailón
      for(const q of [[.115,.10],[.885,.10],[.115,.90],[.885,.90]])          // kútové krúžky
        rl.dot(W*q[0],y+h2*q[1],W*.032);
      if(i===1){                                                            // továreň so zubovou strechou
        const fw=w2*.46, fh=h2*.20, fx=cx-fw/2, fy=cy-fh*.15, pl=[];
        for(let k=0;k<3;k++){ pl.push([fx+fw*k/3,fy]); pl.push([fx+fw*(k+.5)/3,fy-fh*.42]); }
        pl.push([fx+fw,fy]); pl.push([fx+fw,fy+fh]); pl.push([fx,fy+fh]);
        rl.poly(pl,6,pan);
        for(let k=1;k<5;k++) rl.line(fx+fw*k/5,fy,fx+fw*k/5,fy+fh,4);
        const sr=R*.22, sty=cy-R*.52, sp=[];                                 // päťcípa hviezda
        for(let k=0;k<5;k++){ const a2=-Math.PI/2+k*Math.PI*2/5; sp.push([cx+Math.cos(a2)*sr,sty+Math.sin(a2)*sr]); }
        rl.poly(sp,5,pan);
        for(let k=0;k<7;k++) rl.line(cx-R*.62+k*R*.20,cy+R*.62,cx-R*.42+k*R*.20,cy+R*.34,4);   // šikmé brázdy
        rl.line(cx-R*.70,cy+R*.76,cx+R*.70,cy+R*.76,6);
      } else if(i===3){                                                     // rozeta, oblúky, šachovnica
        for(let k=0;k<10;k++){ const a2=k/10*Math.PI*2;
          rl.line(cx+Math.cos(a2)*R*.34,cy+Math.sin(a2)*R*.34,cx+Math.cos(a2)*R*.92,cy+Math.sin(a2)*R*.92,6); }
        rl.dot(cx,cy,R*.20);
        for(let k=1;k<=3;k++) rl.arc(cx,cy+R*.10,R*(.30+k*.20),Math.PI*1.08,Math.PI*1.92,5);
        const cw=w2/8, ch=h2*.10;
        for(let k=0;k<4;k++) for(let m=0;m<2;m++) if((k+m)%2===0){
          g.fillStyle='rgba(70,63,54,.55)'; g.fillRect(W*.20+k*cw,y+h2*.70+m*ch,cw*.9,ch*.8); }
      } else {                                                              // slnečné lúče s planétkou
        for(let k=0;k<8;k++){ const a2=k/8*Math.PI*2+(i?Math.PI/8:0);
          rl.line(cx+Math.cos(a2)*R*.30,cy+Math.sin(a2)*R*.30,cx+Math.cos(a2)*R*.94,cy+Math.sin(a2)*R*.94,7); }
        rl.arc(cx,cy,R*.30,0,7,6); rl.dot(cx,cy+R*.34,R*.16);
        if(r()<.6) rl.dot(cx-R*.55,cy-R*.55,R*.10);
      }
    }
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}

/* ================================================================
   POCTA KOZMU – Stano Filko, 1973 (Levice, pred bývalou galériou /
   Mestským kultúrnym strediskom; v OSM node 8923600867 ako „Kozmický
   stĺp", v evidencii mesta pod názvom „Podlužianka", inv. č. 032/0007).
   Podklad: fotografia detailu reliéfu (galéria MY SME „(Ne)známe sochy
   v Leviciach", J. Némethová) + dokumentácia k dielu.
   Podľa fotky: hrubý hranolový betónový stĺp, na jehož čelnej stene je
   doska s trojuholníkovým výrezom; v panely rytá raketa s družicou na
   drahe. Pásy s planétami a desiatkovou sústavou sú na susedných stenách.
   Odhady: rozmery a šírka pásov, presné rozmiestnenie symbolov.
   Od 16. 10. 2026 stojí pred CK Junior nový odliatok; tu modelujeme
   dielo na jeho puvodnom mieste.
   ================================================================ */
const ART_FILKO={ lat:48.2180200, lon:18.5994586, clear:5.0 };

function artBuildFilko(){
  const A=ART_FILKO, sp=artSpot('filko',A,true,4.5);
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const cz=artConcrete();
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z);
    if(rx) q.rotation.x=rx; if(ry) q.rotation.y=ry; if(rz) q.rotation.z=rz;
    q.castShadow=true; q.receiveShadow=true; G.add(q); return q; };
  // pódium s dvoma stupami
  add(new THREE.BoxGeometry(3.10,.16,2.50),cz,0,.08,0);
  add(new THREE.BoxGeometry(2.60,.18,2.00),cz,0,.25,0);
  const nPod=G.children.length;                                                   // časti nad pódiom – na konci ich spustíme na jeho vrch
  // hranolový stlp – dve za sebou posunuté casti, aby hrana nebola rovinná
  add(new THREE.BoxGeometry(1.44,1.62,1.06),cz,0,1.62+.07+.18,0,0,.012);
  add(new THREE.BoxGeometry(1.26,1.16,.86),cz,0,1.62+1.62+.18+.07,-.10,0,-.02);
  // doska pred stenou – zhora trojuholnikovo orezaná (podla fotky)
  const pla=artCosmoTex(411,'raketa'); pla.wrapS=pla.wrapT=THREE.ClampToEdgeWrapping;
  pla.repeat.set(1/.92,1/2.78); pla.offset.set(.5,0);
  const plaM=new THREE.MeshLambertMaterial({ map:pla }); plaM.userData.shared=true;
  const cis=artCosmoTex(413,'cislice'); cis.wrapS=cis.wrapT=THREE.ClampToEdgeWrapping;
  cis.repeat.set(1/.92,1/2.78); cis.offset.set(.5,0);
  const cisM=new THREE.MeshLambertMaterial({ map:cis }); cisM.userData.shared=true;
  const p1=add(new THREE.BoxGeometry(.86,1.30,.18),[cz,cz,cz,cz,plaM,cz],-.42,1.62+.65+.07,.62,0,-.10);
  const p2=add(new THREE.BoxGeometry(.92,2.78,.20),[cz,cz,cz,cz,cisM,plaM],.16,1.62+1.39+.07,.44,0,.09);
  add(new THREE.BoxGeometry(1.28,.40,.30),cz,.10,1.62+2.55+.07+.16,.44,0,0,-.07);     // šikmý vrch – dosedá na dosku
  // tretia strana: pásy planét (druhá viditelna stena)
  const pl=artCosmoTex(412,'planety'); pl.wrapS=pl.wrapT=THREE.ClampToEdgeWrapping;
  pl.repeat.set(1/1.10,1/2.60); pl.offset.set(.5,0);
  const plM=new THREE.MeshLambertMaterial({ map:pl }); plM.userData.shared=true;
  add(new THREE.BoxGeometry(.16,2.60,1.10),[cz,cz,cz,cz,cz,plM],.78,1.62+1.30+.18,-.02,0,.02);
  // podstavec diela a doska na pamätný nápis (na fotke prázdna)
  add(new THREE.BoxGeometry(1.60,.34,1.30),cz,0,1.62/2+.18+.17,.10,0,.01);
  for(let i=nPod;i<G.children.length;i++) G.children[i].position.y-=.65;          // spodok podstavca (0,99 m) na vrch pódia (0,34 m) – inak stĺp visel vo vzduchu
  artBarrier(sp.x,sp.z,2.6,2.0,0,'pocta-kozmu',P.gy+3.85);
  console.log('Pocta kozmu (Stano Filko, 1973): '+Math.round(sp.x)+','+Math.round(sp.z));
}

/* ================================================================
   PRIEMYSELNÝ STĹP – betónový ihlan s rytým reliéfom, na Štefánikovej
   triede pri Podlužianke (Levice); v OSM node 8923600868.
   Podklad: fotografie z galérie MY SME „(Ne)známe sochy v Leviciach"
   („Obelisk na Štefánikovej triede pri Podlužianke", „Detail obelisku"
   – T. Fülöp; detail reliéfu – J. Némethová). Autor a rok vzniku
   nie sú v článku uvedené – nezistené. Jazykom reliéfu nadväzuje na
   susednú Filkovú Poctu kozmu (rovnaké ryté betónové pásy symbolov).
   Podľa fotiek: ihlan s úzkym prierezom (~3,4 m), na prednej stene
   rytý reliéf – továreň so zubovou strechou a päcíhro hviezdou nad ňou
   v kosoštvorci, pod ňou sústredné oblúky, šachovnicový pás a veľké
   písmená; na bočných stenách rytmické šikmé brázdy.
   Odhady: autor a rok, rozmery, podobnésymboly reliéfu.
   ================================================================ */
const ART_PRUM={ lat:48.2168421, lon:18.5985721, clear:3.6 };

function artBuildPrumyslny(){
  const A=ART_PRUM, sp=artSpot('prumyseln',A,true,1.5);
  const c={ x:sp.x, z:sp.z }, f={ x:sp.fx, z:sp.fz };
  const P=artPlace(c,f), G=P.G, cz=artConcrete();
  const rel=artIndustryTex(431);
  rel.wrapS=rel.wrapT=THREE.ClampToEdgeWrapping;
  rel.repeat.set(1/1.02,1/3.35); rel.offset.set(.5,0);                 // UV ihlanu sú v metroch (artBlade)
  const relM=new THREE.MeshLambertMaterial({ map:rel }); relM.userData.shared=true;
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.15,.30,1.15),cz);
  base.position.y=.15; base.castShadow=true; base.receiveShadow=true; G.add(base);
  const blade=new THREE.Mesh(artBlade(1.02,.12,3.35,.30),[relM,cz]);
  blade.position.y=.30; blade.castShadow=true; blade.receiveShadow=true; G.add(blade);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(.34,.18,.40),cz); cap.position.y=3.72; cap.castShadow=true; G.add(cap);
  artBarrier(c.x,c.z,1.5,1.5,0,'priemyselny-stlp',P.gy+4.1);
  console.log('Priemyselný stĺp (autor nezistený): '+Math.round(c.x)+','+Math.round(c.z));
}

/* ================================================================
   SLNEČNÉ HODINY S PLANÉTAMI – hrubý betónový stĺp na Ul. M. R.
   Štefánika (Levice). Podklad: fotografia z galérie MY SME s popisom
   „Tzv. slnečné hodiny na Ul. Štefánika." (J. Némethová, 2026) –
   ručne obtepaná nerovná doska na úklom stĺpiku, na tvári sekciou
   ryté oblúky a mená planét (PLUTO … ZEM), vpravo zubatá hrana a
   trojuholníkový hrot (gnomon). Meno diela ani autor nie sú doložené.
   Poloha: súradnice nie sú v OSM – odhad na panelákovom sídlisku pri
   Obelisku (ulica z popisku fotky).
   ================================================================ */

// tvár stĺpa – sekciou ryte oblúky a mená planét
function artPlanetarTex(seed){
  const cv=texCanvas(512,1024,(g,W,H)=>{
    artConcBase(g,W,H,seed,'#b8b4ab');
    const inc=artIncise(g);
    const men=['PLUTO','NEPTÚN','URÁN','SATURN','JUPITER','MARS','ZEM'];
    const n=men.length, y0=H*.085, dy=(H*.85)/n;
    for(let i=0;i<n;i++){
      const y=y0+i*dy;
      inc.poly([[-W*.02,y+H*.032],[W*.50,y],[W*1.02,y-H*.028]],W*.013);           // sekcny oblúk
      inc.poly([[-W*.02,y-H*.014],[W*.50,y-H*.046],[W*1.02,y-H*.072]],W*.008);    // vnútorná linka
      inc.txt(men[i],W*.40,y+dy*.44,W*.056);
    }
    inc.txt('H',W*.86,H*.048,W*.070);                                             // značka v rohu (z fotky)
    for(let i=0;i<5;i++) inc.line(W*(.06+i*.06),H*.012,W*(.11+i*.06),H*.055,W*.008);
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}

function artBuildHodiny(){
  const sp=artSeed('hodiny'), cz=artConcrete();
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const post=new THREE.Mesh(new THREE.BoxGeometry(.28,1.10,.28),cz);
  post.position.y=.55; post.castShadow=true; post.receiveShadow=true; G.add(post);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.46,.14,.46),cz);
  foot.position.y=.07; foot.castShadow=true; foot.receiveShadow=true; G.add(foot);

  // nerovná doska so zubatou pravou hranou (obrys podľa fotky)
  const sh=new THREE.Shape(), pts=[[-.31,-.81],[.30,-.79],[.33,-.52],[.14,-.33],[.34,-.16],
                                   [.33,.16],[.17,.33],[.33,.50],[.31,.81],[-.29,.79],[-.34,.20],[-.30,-.30]];
  sh.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++) sh.lineTo(pts[i][0],pts[i][1]);
  sh.closePath();
  const geo=new THREE.ExtrudeGeometry(sh,{ depth:.24, bevelEnabled:true, bevelThickness:.035,
                                           bevelSize:.035, bevelSegments:1, steps:1, curveSegments:1 });
  geo.center();
  const tex=artPlanetarTex(431); tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  tex.repeat.set(1/.74,1/1.68); tex.offset.set(.5,.5);                             // UV extruzie sú v metroch
  const fm=new THREE.MeshLambertMaterial({ map:tex }); fm.userData.shared=true;
  const slab=new THREE.Mesh(geo,[fm,cz]);
  slab.position.set(0,1.94,0); slab.rotation.y=.04;
  slab.castShadow=true; slab.receiveShadow=true; G.add(slab);
  // zadná strana z betónu – ryté mená nesmú presvitať dozadu
  const zad=new THREE.Mesh(new THREE.BoxGeometry(.66,1.60,.05),cz);
  zad.position.set(0,1.94,-.15); zad.castShadow=true; G.add(zad);

  // trojuholníkový hrot (gnomon) vpravo hore
  const tsh=new THREE.Shape(); tsh.moveTo(0,0); tsh.lineTo(.30,.06); tsh.lineTo(.04,.30); tsh.closePath();
  const tg=new THREE.ExtrudeGeometry(tsh,{ depth:.07, bevelEnabled:false }); tg.center();
  const hrot=new THREE.Mesh(tg,cz); hrot.position.set(.30,2.34,.14); hrot.rotation.z=-.2;
  hrot.castShadow=true; G.add(hrot);
  artBarrier(sp.x,sp.z,1.3,1.3,0,'slnečne-hodiny',P.gy+2.9);
  console.log('Tzv. slnečné hodiny s planétami (autor nezistený): '+Math.round(sp.x)+','+Math.round(sp.z));
}


/* ================================================================
   VRAK BMW NA STĹPE – pri nadjazde Kalnickej cesty (Levice)
   Podklad: fotka od používateľa (pohľad z nadjazdu, zábradlie modré)
   a súradnice 48°12'49,3" s. š., 18°35'23,0" v. d.
   Podľa fotky: sivý (strieborný) štvordverový sedan BMW radu 3
   (typ E30 – odhad podľa tvaru karosérie) s rozbitým predkom
   (pokrčená kapota, chýbajúce svetlo), na boku modrobiele polepy
   a nápis, ktorý sa z fotky nedá prečítať – kreslí sa len ako
   nečitateľné škvrny. Auto stojí na sivom betónovom stĺpe medzi
   stromami, dĺžkou rovnobežne s nadjazdom, predkom doľava pri pohľade
   z mosta. Odhady: výška stĺpa (auto ~ vo výške očí z mostovky),
   rozmery podľa E30 (4,32 × 1,65 × 1,38 m), sklon predkom mierne dolu.
   ================================================================ */
const ART_BMW={ lat:48.2136944, lon:18.5897222 };

// bok karosérie: sivý lak, špina, polepy a nečitateľný nápis (nevymýšľať text)
function artBmwSideTex(){
  if(artBmwSideTex.t) return artBmwSideTex.t;
  const cv=texCanvas(1024,160,(g,W,H)=>{ const r=artRnd(733);
    const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#b9bdc2'); gr.addColorStop(.45,'#9fa4aa'); gr.addColorStop(1,'#6f7378');
    g.fillStyle=gr; g.fillRect(0,0,W,H);
    const X=x=>(x+2.16)/4.32*W, Y=y=>H-(y-.22)/.70*H;                       // metre profilu → pixely
    g.strokeStyle='rgba(40,44,48,.75)'; g.lineWidth=2;                            // škáry dverí
    for(const x of [1.10,.06,-1.12]){ g.beginPath(); g.moveTo(X(x),Y(.88)); g.lineTo(X(x),Y(.32)); g.stroke(); }
    g.fillStyle='rgba(25,25,28,.8)'; g.fillRect(X(-2.16),Y(.42),W,4);          // ochranná lišta
    g.fillStyle='#2a2c30'; g.fillRect(X(.92),Y(.80),26,5); g.fillRect(X(-.20),Y(.80),26,5);   // kľučky
    // modrobiely polep na zadných dverách a prednom blatníku
    const blob=(cx,cy,rx,ry,c)=>{ g.fillStyle=c; g.beginPath();
      for(let i=0;i<=18;i++){ const a=i/18*Math.PI*2, k=.75+r()*.4; g.lineTo(cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k); } g.fill(); };
    blob(X(-.45),Y(.58),105,40,'rgba(52,86,150,.85)'); blob(X(-.40),Y(.60),55,22,'rgba(235,238,242,.85)');
    blob(X(1.55),Y(.60),70,30,'rgba(70,96,140,.7)');
    // nápis na zadnom blatníku – z fotky nečitateľný, len svetlé ťahy s červeným obrysom
    g.lineCap='round';
    for(let i=0;i<9;i++){ const x=X(-1.95)+i*24+r()*4, y=Y(.80);
      g.strokeStyle='#c23a32'; g.lineWidth=11; g.beginPath(); g.moveTo(x,y); g.lineTo(x+r()*8,y+22); g.stroke();
      g.strokeStyle='#eef0f2'; g.lineWidth=6; g.beginPath(); g.moveTo(x,y); g.lineTo(x+r()*8,y+22); g.stroke(); }
    g.fillStyle='rgba(230,232,235,.75)'; for(let i=0;i<14;i++) g.fillRect(X(-.98)+i*13,Y(.62),8,7);   // drobný text pod ním
    for(let i=0;i<500;i++){ g.fillStyle=r()<.5?'rgba(60,50,40,.12)':'rgba(255,255,255,.08)';      // špina a odreniny
      g.fillRect(r()*W,r()*H,1+r()*3,1+r()*3); }
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artBmwSideTex.t=t;
}
// bok kabíny: okná s čiernymi rámami, sivé stĺpiky
function artBmwCabTex(){
  if(artBmwCabTex.t) return artBmwCabTex.t;
  const cv=texCanvas(512,128,(g,W,H)=>{
    g.fillStyle='#a8adb2'; g.fillRect(0,0,W,H);
    const X=x=>(x+1.20)/2.38*W, Y=y=>H-(y-.88)/.48*H;
    const poly=(pts,c)=>{ g.fillStyle=c; g.beginPath(); for(const [x,y] of pts) g.lineTo(X(x),Y(y)); g.closePath(); g.fill(); };
    poly([[1.12,.90],[.50,1.34],[-.96,1.34],[-1.16,.90]],'#141618');          // čierne rámy okien
    poly([[1.02,.93],[.48,1.30],[.12,1.30],[.12,.93]],'#2a3540');               // predné okno
    poly([[-.02,.93],[-.02,1.30],[-.62,1.30],[-.62,.93]],'#2a3540');           // zadné dvere
    poly([[-.70,.93],[-.70,1.30],[-.90,1.30],[-1.06,.93]],'#2a3540');          // trojuholníkové okienko
    g.fillStyle='rgba(200,215,230,.18)'; g.fillRect(X(.15),Y(1.28),X(.45)-X(.15),8);   // odlesk
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return artBmwCabTex.t=t;
}
// predok: obličky masky, štyri okrúhle svetlá – ľavá dvojica rozbitá
function artBmwFrontTex(){
  if(artBmwFrontTex.t) return artBmwFrontTex.t;
  const cv=texCanvas(256,64,(g,W,H)=>{
    g.fillStyle='#1d1f22'; g.fillRect(0,0,W,H);
    g.fillStyle='#8d9196'; g.fillRect(112,6,14,50); g.fillRect(130,6,14,50);   // obličky
    g.fillStyle='#0c0d0e'; g.fillRect(115,10,8,42); g.fillRect(133,10,8,42);
    const lamp=(x,ok)=>{ g.fillStyle=ok?'#d8dde0':'#2b2724'; g.beginPath(); g.arc(x,30,17,0,Math.PI*2); g.fill();
      if(!ok){ g.strokeStyle='#6c6a66'; g.lineWidth=2; g.beginPath(); g.moveTo(x-12,20); g.lineTo(x+9,40); g.stroke(); } };
    lamp(28,false); lamp(68,false); lamp(188,true); lamp(228,true);
  });
  const t=new THREE.CanvasTexture(cv); return artBmwFrontTex.t=t;
}

// profil (dĺžka x, výška y) vytiahnutý do šírky; lokálne +z = predok
function artBmwExtrude(pts,w){
  const sh=new THREE.Shape(); sh.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++){ const p=pts[i];
    if(p[2]) sh.absarc(p[0],p[1],p[2],Math.PI,0,true); else sh.lineTo(p[0],p[1]); }
  sh.closePath();
  const geo=new THREE.ExtrudeGeometry(sh,{ depth:w, bevelEnabled:false, curveSegments:10 });
  geo.translate(0,0,-w/2); geo.rotateY(-Math.PI/2); return geo;                     // tvar x → lokálne z
}

// poloha auta, najbližší bod nadjazdu, výška mostovky a smer predku (raz vypočítané)
function artBmwSpot(){
  if(artBmwSpot.r) return artBmwSpot.r;
  const c=project(ART_BMW.lat,ART_BMW.lon), gy=groundH(c.x,c.z);
  let best=null;
  for(const rd of WORLD.roads){ if(!rd.bridge || !rd.pts) continue;
    for(let i=0;i<rd.pts.length-1;i++){ const a=rd.pts[i], b=rd.pts[i+1], dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1;
      const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/L2)), px=a.x+dx*t, pz=a.z+dz*t, d=Math.hypot(c.x-px,c.z-pz);
      if(!best || d<best.d) best={ d, px, pz }; } }
  const r={ x:c.x, z:c.z, bx:c.x, bz:c.z+10, deck:gy+5, fx:1, fz:0 };
  if(best && best.d<60){
    r.bx=best.px; r.bz=best.pz;
    // najvyššia mostovka do 25 m (najbližší bod býva na rampe, nie na moste)
    const q=[]; if(WORLD.bridgeGrid) for(const [ox,oz] of [[0,0],[20,0],[-20,0],[0,20],[0,-20]]) WORLD.bridgeGrid.query(best.px+ox,best.pz+oz,q);
    let hb=gy; for(const s of new Set(q)) for(const [x,z,h] of [[s.ax,s.az,s.ha],[s.bx,s.bz,s.hb]]) if(Math.hypot(x-best.px,z-best.pz)<25) hb=Math.max(hb,h);
    r.deck=Math.max(gy+2,hb);
    const vx=(c.x-best.px)/(best.d||1), vz=(c.z-best.pz)/(best.d||1);           // pohľad z mosta na auto
    r.fx=vz; r.fz=-vx;                                                             // predok doľava od pozorovateľa
  }
  return artBmwSpot.r=r;
}

function artBuildBmwStlp(){
  const B=artBmwSpot(), c={ x:B.x, z:B.z }, deck=B.deck, fx=B.fx, fz=B.fz;
  const P=artPlace(c,{ x:fx, z:fz }), G=P.G;
  const carY=Math.min(14,Math.max(3,deck+.6-P.gy));                               // spodok auta ~ vo výške očí z mostovky (odhad)

  // betónový stĺp s pätkou a doskou pod autom
  const cz=new THREE.MeshLambertMaterial({ color:0x9c9d9a }); cz.userData.shared=true;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,carY,12),cz);
  pole.position.y=carY/2; pole.castShadow=true; pole.receiveShadow=true; G.add(pole);
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.34,.38,.25,12),cz); foot.position.y=.1; G.add(foot);
  const iron=artIron();
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.6,.06,.9),iron); plate.position.y=carY-.03; G.add(plate);

  // auto – mierne dolu predkom a naklonené
  const A=new THREE.Group(); A.position.y=carY-.20; A.rotation.x=.05; A.rotation.z=-.02; G.add(A);
  const paint=new THREE.MeshPhongMaterial({ color:0xa3a8ae, shininess:30, specular:0x333333 }); paint.userData.shared=true;
  const sideT=artBmwSideTex(); sideT.repeat.set(1/4.32,1/.70); sideT.offset.set(.5,-.22/.70);
  const sideM=new THREE.MeshPhongMaterial({ map:sideT, shininess:30, specular:0x333333 }); sideM.userData.shared=true;
  const wF=1.36, wR=-1.21, wr=.30, ar=.36;
  // spodná karoséria s podbehmi kolies; predok pokrčený a skrátený
  const body=new THREE.Mesh(artBmwExtrude([[-2.16,.24],[wR-ar,.24],[wR,.24,ar],[wF-ar,.24],[wF,.24,ar],
      [2.02,.24],[2.06,.42],[2.00,.70],[1.92,.82],[1.40,.88],[-1.95,.89],[-2.14,.84],[-2.17,.58]],1.64),[sideM,paint]);
  body.castShadow=true; body.receiveShadow=true; A.add(body);
  // kabína: bočné okná v textúre, čelné a zadné sklo tmavé, strecha z laku
  const cabT=artBmwCabTex(); cabT.repeat.set(1/2.38,1/.48); cabT.offset.set(1.20/2.38,-.88/.48);
  const cabM=new THREE.MeshLambertMaterial({ map:cabT }); cabM.userData.shared=true;
  const glass=new THREE.MeshPhongMaterial({ color:0x1e262e, shininess:80, specular:0x666666 }); glass.userData.shared=true;
  const cab=new THREE.Mesh(artBmwExtrude([[-1.20,.88],[1.18,.88],[.50,1.36],[-.95,1.36]],1.42),[cabM,glass]);
  cab.castShadow=true; A.add(cab);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.40,.03,1.45),paint); roof.position.set(0,1.37,-.225); A.add(roof);
  // pokrčená kapota – zadná časť rovná, predná zvlnená do „striešky“ a vybočená
  const hood=new THREE.Mesh(new THREE.BoxGeometry(1.50,.04,.40),paint);
  hood.position.set(0,.90,1.38); hood.castShadow=true; A.add(hood);
  const crump=new THREE.Mesh(new THREE.BoxGeometry(1.46,.04,.36),paint);
  crump.position.set(.04,.94,1.73); crump.rotation.set(-.22,.07,.06); crump.castShadow=true; A.add(crump);
  const crump2=new THREE.Mesh(new THREE.BoxGeometry(1.42,.04,.24),paint);
  crump2.position.set(.07,.95,1.98); crump2.rotation.set(.35,.07,.04); crump2.castShadow=true; A.add(crump2);
  // predok s maskou a svetlami, nárazníky, zadné svetlá
  const frM=new THREE.MeshLambertMaterial({ map:artBmwFrontTex() }); frM.userData.shared=true;
  const fr=new THREE.Mesh(new THREE.PlaneGeometry(1.50,.36),frM); fr.position.set(0,.58,2.035); fr.rotation.x=-.12; A.add(fr);
  const dark=new THREE.MeshLambertMaterial({ color:0x1b1c1e }); dark.userData.shared=true;
  const bF=new THREE.Mesh(new THREE.BoxGeometry(1.62,.14,.12),dark); bF.position.set(-.04,.34,2.05); bF.rotation.y=.08; A.add(bF);   // nárazník posunutý nárazom
  const bR=new THREE.Mesh(new THREE.BoxGeometry(1.66,.14,.12),dark); bR.position.set(0,.40,-2.18); A.add(bR);
  const tail=new THREE.MeshLambertMaterial({ color:0x7a1612 }); tail.userData.shared=true;
  for(const sx of [-1,1]){ const tl=new THREE.Mesh(new THREE.BoxGeometry(.46,.16,.03),tail); tl.position.set(sx*.56,.70,-2.17); A.add(tl); }
  // kolesá: čierne pneumatiky, strieborné kryty
  const tyre=new THREE.MeshLambertMaterial({ color:0x18191a }); tyre.userData.shared=true;
  const hub=new THREE.MeshPhongMaterial({ color:0xc9cdd1, shininess:60 }); hub.userData.shared=true;
  for(const z of [wF,wR]) for(const sx of [-1,1]){
    const t=new THREE.Mesh(new THREE.CylinderGeometry(wr,wr,.19,16),tyre); t.rotation.z=Math.PI/2; t.position.set(sx*.70,wr,z); t.castShadow=true; A.add(t);
    const h=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,14),hub); h.rotation.z=Math.PI/2; h.position.set(sx*.80,wr,z); A.add(h); }
  artBarrier(c.x,c.z,.6,.6,0,'bmw-stlp',P.gy+carY+1.5);
  console.log('Vrak EBND na stĺpe (nadjazd Kalnická): '+Math.round(c.x)+','+Math.round(c.z)+' výška '+carY.toFixed(1)+' m');
}


/* ================================================================
   DINO – Jurský park, Jur nad Hronom
   Podklady: OSM node 6376348374 (tourism=artwork, artwork_type=statue),
   domalenka.sk a ajdnes.sk (betónová socha vysoká 5 m s menom Dino,
   autor levický umelec Kamenský – krstné meno sa v zdrojoch líši;
   park zrekonštruovaný 2005 z fondov EÚ), fotka od používateľa.
   Podľa fotky: hrdzavohnedý dlhý krk vyrastajúci zo zeme (rozšírená
   päta), na vrchu hlava s pretiahnutým ňufákom otočená nabok, povrch
   hrubo modelovaný; vedľa kopa bielych kameňov v tráve. Iné sochy
   dinosaurov v parku zdroje ani fotka nedokladajú.
   Odhady: smer hlavy, presné hrúbky krku a tvar hlavy.
   ================================================================ */
const ART_DINO={ lat:48.1231771, lon:18.6277914 };

// hrdzavohnedý betón so zvislými stekmi a škvrnami
function artDinoTex(){
  if(artDinoTex.t) return artDinoTex.t;
  const cv=texCanvas(256,512,(g,W,H)=>{ const r=artRnd(2005);
    g.fillStyle='#8c4a36'; g.fillRect(0,0,W,H);
    for(let i=0;i<900;i++){ const c=r()<.5?'rgba(60,25,15,.18)':'rgba(190,110,80,.14)';
      g.fillStyle=c; g.fillRect(r()*W,r()*H,2+r()*8,2+r()*6); }
    for(let i=0;i<40;i++){ g.fillStyle='rgba(50,22,14,.12)'; g.fillRect(r()*W,r()*H,2+r()*3,40+r()*140); }   // steky dažďa
    for(let i=0;i<60;i++){ g.strokeStyle='rgba(55,25,15,.25)'; g.lineWidth=1.5;                             // stopy modelovania
      const x=r()*W, y=r()*H; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+10,y+r()*10-5,x+20+r()*20,y+r()*8-4); g.stroke(); }
  });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return artDinoTex.t=t;
}

// krk z eliptických prstencov [výška, posun dopredu, polomer nabok, polomer dopredu]
function artDinoNeckGeo(rings,n){
  const pos=[], uv=[], idx=[];
  rings.forEach(([y,zc,rx,rz],j)=>{ for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, wob=1+.05*Math.sin(a*3+j*1.7);
    pos.push(Math.cos(a)*rx*wob, y, zc+Math.sin(a)*rz*wob); uv.push(i/n*2, y/2.5); } });
  for(let j=0;j<rings.length-1;j++) for(let i=0;i<n;i++){ const a=j*(n+1)+i, b=a+n+1;
    idx.push(a,b,a+1, a+1,b,b+1); }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function artBuildDinoJur(){
  const sp=artSeed('dinojur');
  const P=artPlace({ x:sp.x, z:sp.z },{ x:sp.fx, z:sp.fz }), G=P.G;
  const m=new THREE.MeshLambertMaterial({ map:artDinoTex(), side:THREE.DoubleSide }); m.userData.shared=true;
  const neck=new THREE.Mesh(artDinoNeckGeo([
    [-.30,0,.95,1.05],[0,0,.88,.98],[.35,-.04,.66,.76],[1.1,-.12,.50,.60],[2.1,-.15,.43,.51],
    [3.1,-.10,.39,.45],[3.8,.02,.37,.43],[4.25,.14,.38,.43],[4.55,.22,.34,.38],[4.75,.22,.22,.24],[4.84,.20,.04,.04]],22),m);
  neck.castShadow=true; neck.receiveShadow=true; G.add(neck);
  // hlava: lebka a pretiahnutý ňufák mierne skloneny dolu
  const H=new THREE.Group(); H.position.set(0,4.50,.20); H.rotation.x=.18; G.add(H);
  const sk=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),m); sk.scale.set(.36,.32,.62); sk.position.set(0,.06,.38); sk.castShadow=true; H.add(sk);
  const sn=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),m); sn.scale.set(.25,.21,.50); sn.position.set(0,-.04,.92); sn.castShadow=true; H.add(sn);
  const jaw=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),m); jaw.scale.set(.22,.12,.46); jaw.position.set(0,-.18,.78); H.add(jaw);
  const dark=new THREE.MeshLambertMaterial({ color:0x2a140e }); dark.userData.shared=true;
  for(const sx of [-1,1]){
    const brow=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),m); brow.scale.set(.10,.08,.16); brow.position.set(sx*.27,.20,.48); H.add(brow);   // nadočnicový val
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),dark); eye.position.set(sx*.31,.12,.52); H.add(eye);
    const nos=new THREE.Mesh(new THREE.SphereGeometry(.035,6,5),dark); nos.position.set(sx*.10,.08,1.36); H.add(nos); }
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.40,.025,.70),dark); mouth.position.set(0,-.10,.92); H.add(mouth);
  // kopa bielych kameňov vedľa sochy (z fotky)
  const st=new THREE.MeshLambertMaterial({ color:0xd8d6cf }); st.userData.shared=true;
  const rr=artRnd(77);
  for(let i=0;i<7;i++){ const k=new THREE.Mesh(new THREE.DodecahedronGeometry(.28+rr()*.22,0),st);
    k.scale.set(1,.55+rr()*.3,.8+rr()*.4); k.rotation.set(rr()*3,rr()*3,rr()*3);
    k.position.set(3.2+rr()*1.4,.10,1.2+rr()*1.4); k.castShadow=true; k.receiveShadow=true; G.add(k); }
  artBarrier(sp.x,sp.z,1.9,2.0,Math.atan2(sp.fx,sp.fz),'dino-jur',P.gy+5.2);
  console.log('Dino – Jurský park, Jur nad Hronom (Kamenský): '+Math.round(sp.x)+','+Math.round(sp.z));
}
