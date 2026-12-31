// ================================================================
//  Benzínky – čerpacie stanice v Leviciach a okolí
//  Rozloženie (prístrešok, spojka k predajni, spevnená plocha) je odmerané z ortofotomapy ZBGIS (© GKÚ, NLC),
//  zoznam a názvy sú z OSM, výšky predajní z LLS. Značky: len farby a nápis, nie logá.
//  Odhad: počet a typ stojanov, poloha cenového pylónu tam, kde ho na ortofote nevidno, fasády predajní, ilustračné ceny.
// ================================================================
'use strict';

// x,z = herná poloha stredu výrezu; can/link/pad/pylon sú v metroch od nej; shop = id predajne, hide = stavby z dát, ktoré nahrádza tento model
const FUEL=[
  { name:'Slovbenz', where:'Levice, Kalnická cesta', x:-1270, z:430, shop:58388690, hide:[295288218], pylon:[20.5,18.9],
    can:[[5.8,-8.8],[18.2,-10],[20.4,15.6],[7.1,16.2]], link:[[6,-3.2],[0.1,4.5],[6.8,9]],
    pad:[[-27.4,5.8],[-18,-4.9],[-6.8,-12.4],[5.8,-15.5],[18.2,-14.2],[27,-8.6],[37,3.2],[37.8,23.2],[24.5,23.2],[24.5,15.8],[7,17],[-9.2,22],[-26.8,27.6],[-25.5,14.5]] },
  { name:'Slovbenz', where:'Levice, Bátovská cesta', x:1281, z:-813, shop:122945641, hide:[], pylon:[6,25.1],
    can:[[11.4,5.5],[29.5,7.2],[27.9,24.5],[9.5,22.8]], link:null,
    pad:[[-17.4,-6.8],[-9.2,-11.1],[12,-15.5],[29.5,-14.2],[32,-5.5],[32,14.5],[24.5,29.5],[3.2,28.2],[-13,22],[-19.2,9.5]] },
  { name:'OMV', where:'Levice, Kalnická cesta', x:-1440, z:565, shop:'lls615', hide:[], pylon:[-23.4,-2.6], solar:true, arch:true,
    can:[[-1.9,-12.1],[11.9,7],[3.5,13.2],[-9.9,-6.8]], link:[[0.6,-13],[8.8,-18],[18.1,-5.5],[9.6,0.5]],
    pad:[[-30.5,8.2],[-9.2,-14.2],[3.2,-30.5],[14.5,-33],[32,-15.5],[37,-0.5],[27,3.2],[14.5,22],[5.8,22],[-13,17],[-25.5,12]] },
  { name:'Tesco', where:'Levice, Turecký rad', x:-127, z:-700, shop:58382324, hide:[295552503], pylon:[-22.4,-20.2],
    can:[[-11.5,-6.2],[2.8,-6.2],[2.8,-2.4],[10.5,-2.4],[10.5,9.8],[-11.5,9.8]], link:null,
    pad:[[-29.2,-15.5],[-23.6,-12.4],[-13,-11.1],[3.2,-15.5],[10.1,-15.5],[11.4,-4.2],[17,-1.8],[17,10.1],[-11.5,10.1],[-24.2,-6.8],[-29.2,-6.8]] },
  { name:'Slovbenz', where:'Levice, Ku Bratke', x:192, z:1055, shop:58389140, hide:[268763974], pylon:[1.6,-13.4],
    can:[[-10.5,-5.5],[-0.9,-9.6],[6.4,7.2],[-3.4,11.9]], link:null,
    pad:[[-21.8,-13],[-5.5,-19.2],[20.8,-25.5],[23.2,-21.8],[22,3.2],[17,14.5],[3.2,32],[-8,29.5],[-16.8,17],[-16.8,3.2],[-24.2,-1.8]] },
  { name:'Shell', where:'Levice, Turecký rad', x:-35, z:-881, shop:134108887, hide:[1267630747], pylon:[-18.5,27.2], solarShop:true,
    can:[[-5.6,8.9],[19.5,10.8],[19.2,19.8],[-5.8,17.9]], link:[[-4.2,2.2],[4.1,2.2],[4.1,9.5],[-4.2,9]],
    pad:[[-19.2,-34.2],[-13,-30.5],[12,-28],[22,-21.8],[23.2,14.5],[12,29.5],[-9.2,32],[-19.2,27],[-8,17],[-5.2,4.5],[-5.2,-15.5],[-10.5,-20.5],[-19.2,-21.8]] },
  { name:'J.I.D GAS', where:'Levice, Hronská', x:-1210, z:718, shop:292615643, hide:[292615640], pylon:[-5.2,-11.1], small:true, roof:0x3f9a72, lpg:true, tank:[-11.1,8.9,-1.05],
    can:[[1.1,-2.8],[4.5,-4.2],[6.1,-1],[2.8,0.8]], link:null,
    pad:[[-9.2,-15.5],[-3.6,-16.8],[3.2,-4.2],[9.5,3.2],[7,7],[0.8,5.8],[-3,-1.8],[-6.8,-9.2]] },
  { name:'Orlen express', where:'Levice, Kalnická cesta', x:-1457, z:507, shop:null, hide:[], pylon:[2.9,13.1], small:true,
    can:[[-0.4,2.2],[3.5,-1.6],[-1.5,-6.6],[-5.4,-2.8]], link:null,
    pad:[[3.2,-30.5],[12,-33],[11.4,-19.2],[5.1,-13],[9.5,-5.5],[3.2,7],[-6.8,15.8],[-16.8,12],[-19.2,8.2],[-9.2,-5.5]] },
  { name:'Jurki', where:'Levice, Mochovská', x:1092, z:1349, shop:'lls4178', hide:['lls4177'], pylon:[11,9],
    can:[[-5,-1.9],[1.5,-7.9],[9,1.2],[0.9,7.8]], link:null,
    pad:[[-15.5,-16.8],[3.2,-23],[14.5,-9.2],[14.5,14.5],[-0.5,20.8],[-19.2,14.5],[-21.8,3.2]] },
  { name:'Gulf', where:'Pukanec', x:9142, z:-14348, shop:351247635, hide:[351247634], pylon:[5.8,-14.9], roof:0x3f7fd0, hip:0x3f7fd0,
    can:[[-24.5,-4.2],[-4.2,-5.2],[-3.2,7],[-23.8,8.8]], link:null,
    pad:[[-25.5,-18],[-9.2,-22.4],[5.8,-29.2],[6.8,-18],[-3,-18],[-7.4,-11.8],[-7.4,-5.2],[-4.2,9.5],[7.6,15.8],[10.1,28.2],[-8,27],[-27.4,22],[-26.1,-0.5]] },
  { name:'TAM Autohof', where:'Tlmače, Kozmálovská cesta', x:-5464, z:-8399, shop:58802606, hide:[1340408444], pylon:[17,10.1],
    can:[[-13.4,2],[-8,-0.1],[-6.2,3.2],[-3.4,5.4],[0,4.1],[4.9,15.4],[-6.4,20.1]], link:null,
    pad:[[-36.8,29.5],[-21.8,14.5],[-13,2],[9.5,3.2],[37,-4.2],[37.8,-0.5],[14.5,9.5],[3.2,18.2],[-13,22],[-30.5,32]] },
  { name:'Slovbenz', where:'Kalná nad Hronom, Nitrianska', x:-5998, z:1478, shop:58798204, hide:[300910490], pylon:[-15.1,-21.2],
    can:[[-4.9,-11.1],[6.6,-8.8],[2.9,8.5],[-8.6,5.8]], link:[[5.4,-2.8],[11,-1.5],[9.2,5.4],[3.5,4.1]],
    pad:[[-30.5,-24.2],[-18,-15.5],[9.5,-11.1],[37,-2.4],[37,9.5],[20.8,18.2],[3.2,14.5],[-25.5,7],[-26.8,-13]] },
  { name:'Jurki', where:'Kalná nad Hronom, Červenej armády', x:-6495, z:2500, shop:58797909, hide:[], pylon:[18.9,-8.4],
    can:[[-4,-4.6],[2.9,-9.2],[6,-3.8],[-0.5,1]], link:[[-13.6,0.1],[-2.4,-5.2],[-0.5,0.5],[-11.1,3.9]],
    pad:[[-11.1,3.2],[-1.8,-4.2],[9.5,-14.2],[24.5,-19.2],[37,-21.8],[37.8,-16.8],[22,-4.2],[5.8,8.2],[-8,20.8],[-10.5,12]] },
  { name:'TAM Autohof', where:'Šarovce', x:1831, z:11677, shop:null, hide:[], pylon:null, small:true, tank:[7.5,14.1,0.75],
    can:[[-1.8,20.2],[1.2,19],[2.8,22.8],[-0.2,24]], link:null,
    pad:[[-21.8,-9.2],[3.2,3.2],[10.8,9.5],[-5.5,32],[-23,15.8],[-35.5,3.2]] },
  { name:'Jurki', where:'Dolná Seč', x:-2485, z:4575, shop:null, hide:[], pylon:null, at:[-0.5,9.8],
    can:null, link:null,
    pad:[[-6.8,8.2],[3.2,3.2],[5.8,9.5],[-1.8,14.5]] },
  { name:'Tanker', where:'Čaradice', x:-7621, z:-15510, shop:null, hide:[1318179921], pylon:[16.6,18.1], solar:true, kiosk:[[-27.8,15],[-18.4,20.6]],
    can:[[-9.2,-15.9],[2.2,-16.5],[4.1,18.2],[-6.9,18.6]], link:null,
    pad:[[-15.5,-16.8],[12,-16.8],[32,-0.5],[14.5,22],[-9.2,23.2],[-19.2,14.5],[-14.9,3.2]] },
  { name:'OMV', where:'Volkovce', x:-8871, z:-15335, shop:156040934, hide:['lls50293'], pylon:[-15,-33.8], arch:true,
    can:[[-20.6,-12.5],[-11,-11.2],[-14.8,24],[-24,23.1]], link:[[-12.4,-7.6],[-6.8,-7.1],[-8.4,7.9],[-13.9,7.5]],
    pad:[[-26.8,-13],[-19.2,-19.2],[24.5,-26.8],[32,-15.5],[32,14.5],[14.5,27],[-19.2,32],[-34.2,25.8],[-30.5,3.2]] }
];
const FUEL_ST={ M:{}, n:0, isl:0 };
// farby, ktoré nie sú v BRANDS (menšie siete: neutrálne, farby nepoznáme)
const FUEL_BR={ Gulf:{ text:'GULF', band:0xf26a21, sign:['#f26a21','#ffffff','#1c2f6b'] }, 'J.I.D GAS':{ text:'J.I.D GAS', band:0x2f7d5c, sign:['#2f7d5c','#ffffff'] } };

function fuelMat(k, hex, o){ return FUEL_ST.M[k]||(FUEL_ST.M[k]=new THREE.MeshLambertMaterial(Object.assign({ color:hex }, o||{}))); }
function fuelGlow(k, hex){ if(!FUEL_ST.M[k]){ const m=new THREE.MeshBasicMaterial({ color:hex }); m.userData.glow=true; FUEL_ST.M[k]=m; } return FUEL_ST.M[k]; }
function fuelBrand(F){ return FUEL_BR[F.name]||brandOf({ name:F.name }); }

// po bldInit: prístrešky z dát nahradí vlastný model, predajne dostanú vlastnú fasádu, chýbajúce stanice sa doplnia do zoznamu miest
function fuelMark(){
  const by=new Map(WORLD.buildings.map(b=>[String(b.id),b]));
  for(const F of FUEL){
    const W=p=>({ x:F.x+p[0], z:F.z+p[1] }); F.P=F.pad.map(W); F.C=F.can? F.can.map(W) : null; F.L=F.link? F.link.map(W) : null;
    WORLD.paved.push({ pts:F.P });
    for(const id of F.hide){ const b=by.get(String(id)); if(b){ b.custom='fuel-can'; b.ghost=true; b.noRender=true; } }
    const b=F.shop!==null? by.get(String(F.shop)) : null; if(b && !b.custom){ b.custom='fuel-shop'; b.namSigns=true; b.canopy=false; F.b=b; if(!b.obb) b.obb=footprintOBB(b.pts,b.area); }
    let q=null; for(const p of WORLD.pois) if(p.kind==='fuel' && Math.hypot(p.x-F.x,p.z-F.z)<45 && brandOf(p).text===brandOf({ name:F.name }).text) q=p;
    if(!q){ q={ x:F.x, z:F.z, kind:'fuel', name:F.name, brand:F.name }; WORLD.pois.push(q); }
    q.fuelOk=true; q.canopy=null;
  }
}
function fuelClear(){ for(const F of FUEL){ const xs=F.P.map(p=>p.x), zs=F.P.map(p=>p.z);
  for(let x=Math.min(...xs);x<=Math.max(...xs);x+=5) for(let z=Math.min(...zs);z<=Math.max(...zs);z+=5) if(pointInPoly(x,z,F.P)) artClear(x,z,3.6);      // na spevnenej ploche nič nerastie
  if(F.C){ const c=centroid(F.C); artClear(c.x,c.z,F.small? 5 : 11); } if(F.pylon) artClear(F.x+F.pylon[0],F.z+F.pylon[1],3); } }

// --- plátna: nápis na prístrešok, cenový pylón, presklená predajňa ---
function fuelSignMat(br){ const k='sg'+br.text; if(FUEL_ST.M[k]) return FUEL_ST.M[k];
  const t=new THREE.CanvasTexture(texCanvas(512,96,(g,w,h)=>{ const [bg,fg,ac]=br.sign; g.fillStyle=bg; g.fillRect(0,0,w,h); if(ac){ g.fillStyle=ac; g.fillRect(0,h-14,w,9); }
    let s=74; g.textAlign='center'; g.textBaseline='middle'; do{ g.font='800 '+s+'px "Segoe UI", Arial, sans-serif'; s-=2; }while(g.measureText(br.text).width>w-40); g.fillStyle=fg; g.fillText(br.text,w/2,ac? h/2-5 : h/2+2); })); t.anisotropy=8;
  const m=new THREE.MeshBasicMaterial({ map:t }); m.userData.glow=true; return FUEL_ST.M[k]=m; }
function fuelPylonMat(br, lpg){ const k='py'+br.text+(lpg?'L':''); if(FUEL_ST.M[k]) return FUEL_ST.M[k];
  const rows=lpg? [['LPG','0,79']] : [['95','1,62'],['98','1,79'],['D','1,55'],['LPG','0,79']];
  const t=new THREE.CanvasTexture(texCanvas(256,640,(g,w,h)=>{ const [bg,fg,ac]=br.sign; g.fillStyle=bg; g.fillRect(0,0,w,h); let s=60; g.textAlign='center'; g.textBaseline='middle';
    do{ g.font='800 '+s+'px "Segoe UI", Arial, sans-serif'; s-=2; }while(g.measureText(br.text).width>w-28); g.fillStyle=fg; g.fillText(br.text,w/2,86); if(ac){ g.fillStyle=ac; g.fillRect(0,150,w,12); }
    rows.forEach(([a,b],i)=>{ const y=182+i*112; g.fillStyle='#15171a'; g.fillRect(12,y,w-24,98); g.textAlign='left'; g.fillStyle='#ffffff'; g.font='700 '+(a.length>2? 28 : 40)+'px Arial, sans-serif'; g.fillText(a,20,y+51); g.textAlign='right'; g.fillStyle='#ffb52e'; g.font='700 54px "Courier New", monospace'; g.fillText(b,w-20,y+53); }); })); t.anisotropy=8;   // ilustračné ceny
  const m=new THREE.MeshBasicMaterial({ map:t }); m.userData.glow=true; return FUEL_ST.M[k]=m; }
function fuelGlassMat(){ if(FUEL_ST.M.shopGlass) return FUEL_ST.M.shopGlass;
  const cv=texCanvas(512,256,(g,w,h)=>{ for(let k=0;k<4;k++){ const x=k*128; g.fillStyle='#d9dcde'; g.fillRect(x,0,128,h); const gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#6f8796'); gr.addColorStop(.5,'#3f505c'); gr.addColorStop(1,'#2c3941'); g.fillStyle=gr; g.fillRect(x+6,8,116,h-30); facWinMark(g,x+6,8,116,h-30,true);
      g.fillStyle='rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(x+20,8); g.lineTo(x+58,8); g.lineTo(x+22,h-22); g.lineTo(x+6,h-22); g.lineTo(x+6,60); g.fill();
      if(k===1){ g.fillStyle='#c9cdd0'; g.fillRect(x+61,8,6,h-12); g.fillRect(x+6,h-34,116,12); g.fillStyle='#8c9296'; g.fillRect(x+52,120,4,40); g.fillRect(x+72,120,4,40); } } });          // pole 1 = posuvné dvere
  const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8; return FUEL_ST.M.shopGlass=new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide }); }

// výdajný stojan: dva displeje, na každej strane tri pištole s hadicami; os x = pozdĺž ostrovčeka
function fuelPump(P, br, x, lpg){
  const w=fuelMat('pw',0xf1f3f4), d=fuelMat('pd',0x2b3035), b=fuelMat('b'+br.band,br.band), h=fuelMat('ph',0x1c1e20), scr=fuelGlow('scr',0xbfe3c4), y=.16, N=[0x1e8a3e,0x22262a,0xd8a21a];
  P.box(d,1.14,.12,.56,x,y+.06,0); P.box(w,1.1,.95,.5,x,y+.58,0); P.box(d,1.1,.62,.44,x,y+1.36,0); P.box(b,1.2,.3,.56,x,y+1.82,0); P.box(w,.1,1.9,.54,x-.56,y+.95,0); P.box(w,.1,1.9,.54,x+.56,y+.95,0);
  for(const s of [-1,1]){ P.box(scr,.46,.2,.02,x-.22,y+1.46,s*.225); P.box(w,.3,.3,.02,x+.28,y+1.4,s*.225);
    for(let k=0;k<(lpg?1:3);k++){ const hx=x-.32+k*.32, n=fuelMat('nz'+N[k],N[k]); P.box(d,.16,.3,.04,hx,y+.9,s*.26); P.box(n,.07,.22,.1,hx,y+.92,s*.31,s*.25,0,0); P.rod(h,.018,[hx,y+.84,s*.33],[hx+.05,y+.36,s*.36],5); P.rod(h,.018,[hx+.05,y+.36,s*.36],[hx+.13,y+.5,s*.3],5); P.rod(h,.018,[hx+.13,y+.5,s*.3],[hx+.14,y+1.1,s*.27],5); } }
}
// ostrovček: obrubník, stojan, stĺp prístrešku, kôš, vedro so stierkou a zvodidlá na koncoch
function fuelIsland(P, br, yTop, col, lpg){
  const curb=fuelMat('curb',0xb9b7b0), yel=fuelMat('yel',0xe6b422), st=fuelMat('st',0xc8ccd0), b=fuelMat('b'+br.band,br.band), d=fuelMat('pd',0x2b3035);
  P.box(curb,3.6,.5,1.15,0,-.09,0); for(const s of [-1,1]){ P.cyl(curb,.575,.575,.5,14,s*1.8,-.09,0); P.cyl(yel,.06,.06,.75,8,s*2.15,.42,-.28); P.cyl(yel,.06,.06,.75,8,s*2.15,.42,.28); P.box(yel,.12,.12,.62,s*2.15,.78,0); }
  fuelPump(P,br,-.55,lpg);
  if(col){ P.box(st,.32,yTop,.32,.85,yTop/2,0); P.box(b,.36,.9,.36,.85,1.1,0); }
  P.box(d,.34,.7,.34,1.38,.5,0); P.box(b,.36,.08,.36,1.38,.88,0); P.cyl(fuelMat('bk',0x3a6ea5),.13,.1,.26,10,.35,.29,.3);
}
function fuelTank(F, x, z, a){   // ležatá nádrž na LPG v oplotenej ohrádke
  const P=farmParts(), w=fuelMat('tank',0xf0f1ef), st=fuelMat('st',0xc8ccd0), f=fuelMat('fen',0x6d7478), gy=groundH(x,z);
  P.cyl(w,.8,.8,5.2,18,0,1.25,0,0,0,Math.PI/2); for(const s of [-1,1]){ P.geo(new THREE.SphereGeometry(.8,14,8).scale(.5,1,1),w,s*2.6,1.25,0); P.box(fuelMat('curb',0xb9b7b0),.35,1.0,1.5,s*1.6,.3,0); } P.box(fuelMat('tkr',0xc0392b),1.2,.28,.02,0,1.35,.81); P.cyl(st,.16,.16,.3,10,0,2.12,0);
  for(const s of [-1,1]){ for(const y of [.5,1.1,1.7]){ P.box(f,8,.04,.04,0,y,s*2); P.box(f,.04,.04,4,s*4,y,0); } for(let k=0;k<=8;k++) P.box(f,.05,1.9,.05,-4+k,.9,s*2); for(let k=1;k<4;k++) P.box(f,.05,1.9,.05,s*4,.9,-2+k); }
  vmPut(P,x,gy,z,-a); artBarrier(x,z,8,4,a,'fuel-tank'+(FUEL_ST.n++),gy+2);
}
// rad nápisov so svetlom: doska s textúrou na hranu
function fuelPlane(mat,w,h,x,y,z,nx,nz){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat); m.position.set(x+nx*.03,y,z+nz*.03); m.rotation.y=Math.atan2(nx,nz); scene.add(m); return m; }

function fuelShop(F, br, tx, tz){
  const b=F.b; if(!b) return; const pts=namCcw(b.pts), { g0, g1 }=namGround(pts), A=b.area, H=F.hip? 3.4 : Math.max(3.6,Math.min(A<130? 4.2 : 5.2, b.lid? b.lid.h-.3 : 4.2)), yE=g1+H, y0=g0-.6;
  const wall=fuelMat('wall',0xe9eaea,{ side:THREE.DoubleSide }), plinth=fuelMat('pl',0x8a8d8f,{ side:THREE.DoubleSide }), bandM=fuelMat('bd'+br.band,br.band,{ side:THREE.DoubleSide }), roof=fuelMat('rf',0x8d9092,{ side:THREE.DoubleSide });
  const BW=chBuf(), BG=chBuf(), BB=chBuf(), BP=chBuf(), E=namEdges(pts,tx,tz); let best=null;
  for(const e of E){ const n=[e.nx,0,e.nz], Q=(B,o,ya,yb,ua,ub,u)=>{ const p=t=>[e.c.x+(e.a.x-e.c.x)*t+e.nx*o,0,e.c.z+(e.a.z-e.c.z)*t+e.nz*o], a=p(ua), c=p(ub); chQuad(B,[a[0],ya,a[2]],[c[0],ya,c[2]],[c[0],yb,c[2]],[a[0],yb,a[2]],n,[[0,0],[u||1,0],[u||1,1],[0,1]]); };
    Q(BW,0,y0,yE,0,1); Q(BP,.03,y0,g1+.35,0,1); Q(BB,.06,yE-.85,yE+.25,0,1);
    if(e.L>2.6 && e.dot>.25){ const m=.45/e.L, u=Math.max(1,Math.round((e.L-.9)/1.6))/4; Q(BG,.05,g1+.06,g1+2.75,m,1-m,u); if(!best || e.L*e.dot>best.L*best.dot) best=e; }          // presklená strana k stojanom
    else if(e.L>5){ Q(BG,.05,g1+1.5,g1+2.6,.3,.7,.25); } }
  chMesh(BW,wall); chMesh(BP,plinth); chMesh(BG,fuelGlassMat()); chMesh(BB,bandM);
  if(F.hip) namRoof(pts,yE+.2,2.6,26,F.hip,.7); else flatRoof(pts,yE+.1,0x8d9092);
  if(best){ const w=Math.min(4.4,best.L*.7); fuelPlane(fuelSignMat(br),w,w*.1875,(best.a.x+best.c.x)/2+best.nx*.06,yE-.3,(best.a.z+best.c.z)/2+best.nz*.06,best.nx,best.nz); }
  const o=b.obb, P=farmParts(), ac=fuelMat('ac',0xc4c8ca); if(!F.hip && A>60){ P.box(ac,1.6,.9,1.1,-o.a*.3,.5,0); P.box(ac,1.1,.7,1.1,o.a*.25,.4,o.b*.2); P.cyl(ac,.2,.2,.8,8,o.a*.05,.4,-o.b*.25); }
  if(F.solarShop||F.solar) fuelSolar(P,o.a*.85,o.b*.8,.25);
  vmPut(P,o.cx,yE+.1,o.cz,Math.atan2(-o.uz,o.ux)); b.yG=g1+3; b.yT=yE+(F.hip?2.6:.3);
}
function fuelSolar(P, a, b, y){ const m=fuelMat('sol',0x1d2a44), f=fuelMat('solf',0x9aa3ab); for(let u=-a+1.2;u<a-.6;u+=2.1) for(let v=-b+.8;v<b-.4;v+=1.5){ P.box(m,1.8,.05,1.05,u,y+.18,v,.2,0,0); P.box(f,1.7,.1,.06,u,y+.05,v+.4); } }

function fuelCanopy(F, br){
  const C=F.C, area=Math.abs(polyArea(C)), o=footprintOBB(namCcw(C),area), pts=namCcw(C); let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const clr=F.small? 3.1 : 4.7, fh=F.small? .5 : 1.0, y1=g1+clr, y2=y1+fh, ang=Math.atan2(o.uz,o.ux), ry=-ang;
  const white=fuelMat('cw',0xf2f3f4,{ side:THREE.DoubleSide }), band=fuelMat('bd'+br.band,br.band,{ side:THREE.DoubleSide }), top=fuelMat('rt'+(F.roof||0),F.roof||0xc3c8cc,{ side:THREE.DoubleSide });
  const BT=chBuf(), BS=chBuf(), BB=chBuf(), BW=chBuf(), slab=(B,poly,y,up)=>{ const f=THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p.x,p.z)),[]); for(const t of f){ let [a,b,c]=t.map(i=>[poly[i].x,y,poly[i].z]); if(chNormal(a,b,c)[1]*up<0){ const s=b; b=c; c=s; } chTri(B,a,b,c,[0,up,0],[0,0],[1,0],[1,1]); } };
  F.y1=y1; slab(BT,pts,y2-.12,1); slab(BS,pts,y1+.02,-1);
  // pás vo farbe značky, dole tenký biely lem, nápis na každej dlhšej strane
  for(const e of namEdges(pts,o.cx,o.cz)){ const n=[e.nx,0,e.nz], q=(B,k,ya,yb)=>chQuad(B,[e.c.x+e.nx*k,ya,e.c.z+e.nz*k],[e.a.x+e.nx*k,ya,e.a.z+e.nz*k],[e.a.x+e.nx*k,yb,e.a.z+e.nz*k],[e.c.x+e.nx*k,yb,e.c.z+e.nz*k],n,[[0,0],[1,0],[1,1],[0,1]]);
    q(BB,0,y1+fh*.18,y2); q(BW,.02,y1,y1+fh*.18);
    if(e.L>(F.small?3:6.5)){ const w=Math.min(F.small?2.4:5.2,e.L*.7), h=Math.min(fh*.74,w*.1875); fuelPlane(fuelSignMat(br),h/.1875,h,(e.a.x+e.c.x)/2,y1+fh*.6,(e.a.z+e.c.z)/2,e.nx,e.nz); } }
  chMesh(BT,top); chMesh(BS,white); chMesh(BB,band); chMesh(BW,white);
  // ostrovčeky: jeden alebo dva rady pozdĺž dlhšej osi; posunú sa, aby nestáli v jazdnom pruhu obslužnej cesty
  const rows=o.b>=6.1 && !F.small? 2 : 1, n=F.small? 1 : Math.max(1,Math.min(4,Math.floor(o.a*2/6.6))), gap=F.small? 0 : Math.min(8,(o.a*2-5.2)/Math.max(1,n-1)), L=farmParts(), lamp=fuelGlow('lamp',0xfffbe8);
  const at=(u,v)=>({ x:o.cx+o.ux*u-o.uz*v, z:o.cz+o.uz*u+o.ux*v }), bad=(u,v)=>{ let d=1e9; for(const k of [-2,0,2]){ const p=at(u+k,v), nr=nearestRoad(p.x,p.z); if(nr) d=Math.min(d,nr.d-nr.seg.hw-.6); } return Math.max(0,-d); };
  for(let r=0;r<rows;r++){ const v0=rows>1? (r? 1 : -1)*o.b*.48 : 0; let sv=v0, sc=1e9;
    for(let k=0;k<9;k++){ const v=v0+(k%2? 1 : -1)*Math.ceil(k/2)*.5; if(Math.abs(v)>o.b-1) continue; if(rows>1 && Math.abs(v)<2) continue; let s=0; for(let i=0;i<n;i++) s+=bad((i-(n-1)/2)*gap,v); if(s<sc-.01){ sc=s; sv=v; } }
    for(let i=0;i<n;i++){ const p=at((i-(n-1)/2)*gap,sv); let inside=pointInPoly(p.x,p.z,pts); if(!inside) continue; const g=groundH(p.x,p.z), P=farmParts(); fuelIsland(P,br,y1-g,!F.small,F.lpg); vmPut(P,p.x,g,p.z,ry); fuelPumpAdd(F,artBarrier(p.x,p.z,4.5,1.2,ang,'fuel-is'+(FUEL_ST.isl++),g+2)); } }
  if(F.small) for(const p of pts){ const dx=o.cx-p.x, dz=o.cz-p.z, l=Math.hypot(dx,dz), x=p.x+dx/l*.4, z=p.z+dz/l*.4, g=groundH(x,z), P=farmParts(); P.box(fuelMat('st',0xc8ccd0),.16,y1-g,.16,0,(y1-g)/2,0); vmPut(P,x,g,z,ry); }
  // svietidlá v podhľade
  for(let u=-o.a+1.6;u<=o.a-1.4;u+=F.small? 2 : 4) for(let v=-o.b+1.5;v<=o.b-1.3;v+=F.small? 2 : 3.4){ const p=at(u,v); if(pointInPoly(p.x,p.z,pts)) L.box(lamp,.8,.05,.8,u,-.02,v); }
  vmPut(L,o.cx,y1,o.cz,ry); if(F.solar){ const S=farmParts(); fuelSolar(S,o.a-.3,o.b-.5,0); vmPut(S,o.cx,y2-.1,o.cz,ry); }
  // spojka k predajni: oblúkové sklo alebo plochá strieška na stĺpikoch
  if(F.L){ const q=F.L, yl=y1-.12, B=chBuf(), m=F.arch? fuelMat('lg',0xbfd3dc,{ side:THREE.DoubleSide, transparent:true, opacity:.55 }) : white;
    if(F.arch && q.length===4){ const N=10, P=(s,t)=>{ const a=q[0], b=q[1], c=q[2], d=q[3], x=(a.x+(b.x-a.x)*s)*(1-t)+(d.x+(c.x-d.x)*s)*t, z=(a.z+(b.z-a.z)*s)*(1-t)+(d.z+(c.z-d.z)*s)*t; return [x,yl-.6+Math.sin(Math.PI*t)*1.1,z]; };
      for(let k=0;k<N;k++){ const a=P(0,k/N), b=P(1,k/N), c=P(1,(k+1)/N), d=P(0,(k+1)/N); let nn=chNormal(a,b,c); if(nn[1]<0) nn=nn.map(x=>-x); chQuad(B,a,b,c,d,nn,[[0,0],[1,0],[1,1],[0,1]]); const R=farmParts(); if(k%2===0){ R.rod(fuelMat('st',0xc8ccd0),.04,a,b,4); vmPut(R,0,0,0,0); } } chMesh(B,m); }
    else { const pq=namCcw(q); slab(B,pq,yl+.25,1); slab(B,pq,yl,-1); for(const e of namEdges(pq,o.cx,o.cz)) chQuad(B,[e.c.x,yl,e.c.z],[e.a.x,yl,e.a.z],[e.a.x,yl+.25,e.a.z],[e.c.x,yl+.25,e.c.z],[e.nx,0,e.nz],[[0,0],[1,0],[1,1],[0,1]]); chMesh(B,m); } }
  return { x:o.cx, z:o.cz };
}
// plocha presne po teréne tesne pod úrovňou kolies (POOL_Y); hĺbku nezapisuje, o poradí nad cestami rozhoduje renderOrder – vyššia plocha by odrezala spodok pneumatík
function fuelDrape(B, poly, uv){
  for(const t of THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p.x,p.z)),[])) groundPieces(t.map(i=>[poly[i].x,poly[i].z]),L=>{
    for(let k=1;k<L.length-1;k++) for(const p of [L[0],L[k],L[k+1]]){ B.pos.push(p[0],groundH(p[0],p[1])+POOL_Y,p[1]); B.nrm.push(0,1,0); const q=uv(p[0],p[1]); B.uv.push(q[0],q[1]); } });
}
// asfalt celej stanice a svetlejší betón pod prístreškom – pás po teréne, prekryje obrubníky obslužných ciest z OSM
function fuelPad(F){
  const tex=(k,base,r0)=>{ if(FUEL_ST.M[k]) return FUEL_ST.M[k]; const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ const r=artRnd(r0); g.fillStyle=base; g.fillRect(0,0,w,h);
      for(let i=0;i<2600;i++){ g.globalAlpha=.10+r()*.16; g.fillStyle=r()<.5?'#2f3235':'#c9c9c4'; g.fillRect(r()*w,r()*h,1.5,1.5); } for(let i=0;i<7;i++){ g.globalAlpha=.07; g.fillStyle='#1b1c1e'; g.beginPath(); g.ellipse(r()*w,r()*h,8+r()*18,5+r()*12,r()*3,0,7); g.fill(); }
      if(k==='padC'){ g.globalAlpha=.35; g.strokeStyle='#6d6e6c'; g.lineWidth=2; g.strokeRect(0,0,w,h); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8;
    return FUEL_ST.M[k]=new THREE.MeshLambertMaterial({ map:t, depthWrite:false, polygonOffset:true, polygonOffsetFactor:0, polygonOffsetUnits:-8 }); };
  const put=(poly,ord,m)=>{ const B={ pos:[], nrm:[], uv:[] }; fuelDrape(B,poly,(x,z)=>[x/5,z/5]); const q=lztMesh(B,m,ord); if(q && q.isObject3D && !q.parent) scene.add(q); if(q){ q.castShadow=false; q.receiveShadow=true; } };
  put(F.P,5.2,tex('padA','#6f7275',311)); if(F.C) put(F.C,5.4,tex('padC','#a7a7a2',313));
}
function fuelPylon(F, br){
  if(!F.pylon) return; let x=F.x+F.pylon[0], z=F.z+F.pylon[1], nr=nearestRoad(x,z); if(nr){ const need=nr.seg.hw+1.6; if(nr.d<need){ const l=Math.hypot(x-nr.x,z-nr.z)||1, dx=(x-nr.x)/l, dz=(z-nr.z)/l; x+=dx*(need-nr.d); z+=dz*(need-nr.d); } }
  // čelom proti premávke: kolmo na os najbližšej cesty (obojstranný)
  const s=nr? nr.seg : null, ry=s? Math.atan2(s.bx-s.ax,s.bz-s.az) : 0, gy=groundH(x,z), H=F.small? 4.2 : 6.8, w=F.small? 1.3 : 2.1, h=w*2.5, P=farmParts(), st=fuelMat('st',0xc8ccd0), b=fuelMat('b'+br.band,br.band);
  P.box(fuelMat('curb',0xb9b7b0),w+.5,.5,.9,0,-.05,0); for(const k of [-1,1]) P.box(st,.14,H,.2,k*(w/2+.05),H/2,0); P.box(b,w,h,.24,0,H-h/2-.05,0); P.box(b,w+.3,.14,.34,0,H+.02,0);
  const G=vmPut(P,x,gy,z,ry), m=fuelPylonMat(br,F.lpg); for(const k of [1,-1]){ const q=new THREE.Mesh(new THREE.PlaneGeometry(w-.06,h-.06),m); q.position.set(0,H-h/2-.05,k*.135); if(k<0) q.rotation.y=Math.PI; G.add(q); }
  artBarrier(x,z,w+.4,.6,-ry,'fuel-py'+(FUEL_ST.n++),gy+H);
}
// noc: plocha, stojany a podhľad pod prístreškom svietia vlastnou farbou (bez ďalších svetiel v scéne), okolo je kruh svetla
function fuelNight(lo){
  if(FUEL_ST.lo===lo || !FUEL_ST.M.padC) return; FUEL_ST.lo=lo;
  if(!FUEL_ST.lit){ const K={ padC:.62, cw:.8, pw:.8, curb:.55, pd:.5, yel:.7, st:.5 }; FUEL_ST.lit=[];
    for(const k in FUEL_ST.M){ const m=FUEL_ST.M[k], v=K[k]||(/^bd?\d+$/.test(k)? .75 : 0); if(!v || !m.emissive) continue; m.emissive.copy(m.color); if(m.map) m.emissiveMap=m.map; m.needsUpdate=true; FUEL_ST.lit.push([m,v]); } }
  for(const [m,v] of FUEL_ST.lit) m.emissiveIntensity=lo*v;
  if(FUEL_ST.spill){ FUEL_ST.spill.opacity=lo*.5; FUEL_ST.spill.visible=lo>.01; }
}
// kruh svetla po teréne okolo prístrešku (viditeľný len v noci)
function fuelSpill(F){
  if(!FUEL_ST.spill){ const t=new THREE.CanvasTexture(texCanvas(128,128,g=>{ const r=g.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,'rgba(255,250,232,.9)'); r.addColorStop(.5,'rgba(255,246,220,.45)'); r.addColorStop(1,'rgba(255,240,205,0)'); g.fillStyle=r; g.fillRect(0,0,128,128); }));
    const m=new THREE.MeshBasicMaterial({ map:t, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, polygonOffset:true, polygonOffsetFactor:0, polygonOffsetUnits:-12 }); m.userData.glow=true; m.visible=false; FUEL_ST.spill=m; }
  const o=footprintOBB(namCcw(F.C),Math.abs(polyArea(F.C))), a=o.a+9, b=o.b+9, at=(u,v)=>({ x:o.cx+o.ux*u-o.uz*v, z:o.cz+o.uz*u+o.ux*v }), B={ pos:[], nrm:[], uv:[] };
  fuelDrape(B,[at(-a,-b),at(a,-b),at(a,b),at(-a,b)],(x,z)=>{ const dx=x-o.cx, dz=z-o.cz; return [(dx*o.ux+dz*o.uz)/(2*a)+.5,(-dx*o.uz+dz*o.ux)/(2*b)+.5]; });
  const q=lztMesh(B,FUEL_ST.spill,2); q.receiveShadow=false;
}
function fuelPumpAdd(F, b){ b.pump=true; (F.pb||(F.pb=[])).push(b); }
function buildFuel(){
  let n=0; for(const F of FUEL){ try{ const br=fuelBrand(F); let c={ x:F.x, z:F.z }; fuelPad(F);
    if(F.C) fuelSpill(F);
    if(F.C) c=fuelCanopy(F,br); else if(F.at){ const x=F.x+F.at[0], z=F.z+F.at[1], g=groundH(x,z), P=farmParts(); fuelIsland(P,br,0,false); vmPut(P,x,g,z,0); fuelPumpAdd(F,artBarrier(x,z,4.5,1.2,0,'fuel-is'+(FUEL_ST.isl++),g+2)); }   // samostatný výdajný stojan bez prístrešku
    if(!F.small) fuelShop(F,br,c.x,c.z); else if(F.b) fuelShop(F,br,c.x,c.z);
    for(const k of F.kiosk||[]){ const x=F.x+k[0], z=F.z+k[1], g=groundH(x,z), P=farmParts(); P.box(fuelMat('wall2',0xe9eaea),4,2.9,3.4,0,1.3,0); P.box(fuelMat('b'+br.band,br.band),4.3,.4,3.7,0,2.9,0); P.box(fuelMat('pd',0x2b3035),1.6,1.1,.05,-.8,1.6,1.72); P.box(fuelMat('pd',0x2b3035),.9,2,.05,1.1,1.0,1.72); vmPut(P,x,g,z,Math.atan2(c.x-x,c.z-z)); artBarrier(x,z,4,3.4,-Math.atan2(c.x-x,c.z-z),'fuel-ki'+(FUEL_ST.n++),g+3); }
    if(F.tank) fuelTank(F,F.x+F.tank[0],F.z+F.tank[1],F.tank[2]);
    fuelPylon(F,br); n++; }catch(e){ console.warn('Benzínka '+F.name+' '+F.where+': '+e.message); } }
  console.log('Benzínky: '+n+', ostrovčeky '+FUEL_ST.isl);
}

// --- náraz auta do ostrovčeka so stojanom: výbuch, horiaci vrak a pokračovanie pred nemocnicou ---
const FUEL_BOOM_V=5;                                  // m/s kolmo na stojan (18 km/h) – pomalé ťuknutie pri parkovaní nevybuchne
const FUEL_FX={ booms:[], queue:[], cam:null, wreck:null, shots:[], burn:[], drop:[], fall:[], pumps:null, nB:0 };
// volá physBldCollide (physics.js); v = rýchlosť nárazu smerom do prekážky
function fuelPumpHit(b, v){
  if(v<FUEL_BOOM_V || state!=='drive' || arrestBusy || FOOT.on || JET.on) return;
  fuelExplode(b);
}
function fuelBoom(x, z, k){
  let B=FUEL_FX.booms.find(q=>!q.g.visible); if(!B){ B=jetMakeBoom(); FUEL_FX.booms.push(B); }
  jetBoomStart(B,new THREE.Vector3(x,groundH(x,z)+1.2,z),k); jetSfx('boom',Math.min(1,.6*k)); look.shake=1;
}
// volá loop(): naplánované ďalšie výbuchy a dohasínanie
function fuelFx(dt){
  for(let i=FUEL_FX.queue.length-1;i>=0;i--){ const q=FUEL_FX.queue[i]; if((q.t-=dt)<=0){ FUEL_FX.queue.splice(i,1); fuelBoom(q.x,q.z,q.k); } }
  for(const B of FUEL_FX.booms) jetBoomStep(B,dt);
  if(state!=='paused'){ fuelShotStep(dt); fuelDropStep(dt); }
  if(FUEL_FX.cam && RESCUE.wrecks.includes(FUEL_FX.wreck)) rescueWreckStep(FUEL_FX.wreck,dt);   // updateRescue mimo jazdy vraky nehýbe – oheň by nebolo vidno
}
/* ---------- zásah stojana strelou alebo výbuchom ----------
   Kolízne telá stojanov majú noRender, takže ich l39GunHitAt nevidí – strely sa skúšajú na kváder samotného stojana (nie celého ostrovčeka).
   Jeden zásah stačí. Stojan potom FUEL_BURN sekúnd horí a dovtedy znova nevybuchne. */
const FUEL_BURN=25, FUEL_SHOT_R=11, _fuE=new THREE.Vector3();      // s, m
function fuelPumps(){
  const F=FUEL_FX, W=WORLD.buildings; if(F.pumps && F.nB===W.length) return F.pumps; F.nB=W.length;
  return F.pumps=W.filter(b=>b.pump && !b.ghost).map(b=>{ const [p,q]=b.pts, L=Math.hypot(q.x-p.x,q.z-p.z)||1, ux=(q.x-p.x)/L, uz=(q.z-p.z)/L, u=b.type==='barrier'? -.55 : 0;      // na ostrovčeku stojí stojan mimo stredu (fuelIsland)
    const x=b.cx+ux*u, z=b.cz+uz*u; return b._fp||(b._fp={ b, x, z, y:groundH(x,z), h:Math.atan2(uz,ux), burn:0 }); });
}
// prvý stojan na úsečke A → B: { t: podiel 0…1, P } alebo null
function fuelShotSeg(A, B){
  if(HIST_ON()) return null; let best=null; const mx=(A.x+B.x)/2, mz=(A.z+B.z)/2, r=Math.hypot(B.x-A.x,B.z-A.z)/2+1.5;
  for(const P of fuelPumps()){ if(Math.abs(P.x-mx)>r || Math.abs(P.z-mz)>r) continue; const t=l39GunSegBox(A,B,P.x,P.z,P.h,.65,.36,P.y,2.15); if(t>=0 && (!best || t<best.t)) best={ t, P }; }
  return best;
}
// vis = strelil iný hráč online: len obraz, zásahy počíta strelec
function fuelIgnite(P, vis){
  if(P.burn>0) return; const F=FUEL_FX, add=(Q,t)=>{ Q.burn=FUEL_BURN+t; F.burn.push(Q); F.shots.push({ t, P:Q, vis:!!vis }); }; add(P,.05);
  const D=Q=>Math.hypot(Q.x-P.x,Q.z-P.z); fuelPumps().filter(Q=>Q.burn<=0 && D(Q)<22).sort((a,b)=>D(a)-D(b)).slice(0,3).forEach((Q,i)=>add(Q,.45+i*.4));      // susedné stojany chytia od prvého
  if(!vis) fuelDropPlan(F.shots.map(S=>S.P.b));
  if(!vis){ showMsg('Benzínka vyletela do vzduchu',2000); wantCrime(6,'výbuch benzínky','Vyhodil si do vzduchu benzínku'); }
}
// výbuch granátu, rakety alebo bomby pri stojane
function fuelBlastNear(p, r, vis){ if(HIST_ON()) return; if(!vis) tplBlast(p,r); for(const P of fuelPumps()) if(P.burn<=0 && Math.hypot(P.x-p.x,P.z-p.z,P.y+1-p.y)<r*.8+.6){ fuelIgnite(P,vis); return; } }
function fuelShotStep(dt){
  const F=FUEL_FX;
  for(let i=F.shots.length-1;i>=0;i--){ const S=F.shots[i]; if((S.t-=dt)>0) continue; F.shots.splice(i,1); const P=S.P, at=new THREE.Vector3(P.x,P.y+1.2,P.z);
    armsBlast(at,{ blast:FUEL_SHOT_R, dmg:30, own:'player', kind:'fuel', vis:S.vis }); if(S.vis) continue;
    footPanic(P.x,P.z,60); if(state!=='drive' || JET.on) continue;
    const Q=armsPlayerBox(), d=Math.max(0,Math.hypot(Q.x-P.x,Q.y-P.y,Q.z-P.z)-(FOOT.on? 0 : Q.hl*.6)), k=1-d/FUEL_SHOT_R; if(k<=0) continue;      // strelec príliš blízko
    if(FOOT.on) footHurt(130*k,'výbuch benzínky'); else vehHurt(110*k/(CAR.phys&&CAR.phys.armor||1),'výbuch benzínky'); }
  for(let i=F.burn.length-1;i>=0;i--){ const P=F.burn[i]; P.burn-=dt; if(P.burn<=0){ P.burn=0; F.burn.splice(i,1); continue; }
    if(P.burn>FUEL_BURN || Math.hypot(P.x-camera.position.x,P.z-camera.position.z)>500) continue; const k=Math.min(1,P.burn/8), r=()=>(Math.random()-.5);      // ku koncu dohasína
    if((P.fl=(P.fl||0)-dt)<=0){ P.fl=.07; armsFlash(P.x+r()*.9,P.y+.7+Math.random()*1.5*k,P.z+r()*.9,(2.2+Math.random()*2)*k,.18); }
    if((P.sm=(P.sm||0)-dt)<=0){ P.sm=.3; armsPuff(P.x+r(),P.y+2.2,P.z+r(),0x262322,1.1,4.6*k+1,2.2,2,.6); } }
}
/* ---------- výbuch zloží prístrešok aj stojany ----------
   Každá stanica je jedna položka v TPL.L (topple.js), aby ju online a neskôr pripojení hráči dostali rovnakým záznamom ako zvalený totem.
   Strecha dopadne naklonená: jedna hrana na zemi, druhá na zvyškoch ostrovčekov. Predajňa a cenník ostávajú, tie sa rúcajú samostatne. */
const FUEL_DROP=1.5, FUEL_TILT=.15;      // s od prvého výbuchu (susedné stojany chytajú do 1,25 s); náklon spadnutej strechy (rad)
// volá tplInit
function fuelTplInit(){
  for(const F of FUEL){ if(!F.pb) continue; const c=F.C? centroid(F.C) : { x:F.pb[0].cx, z:F.pb[0].cz }; let r=3; for(const p of [...F.C||[],...F.L||[]]) r=Math.max(r,Math.hypot(p.x-c.x,p.z-c.z));
    F.T={ x:c.x, z:c.z, r, H:F.C? 6 : 2.2, bs:F.pb, hw:0, fuel:F, done:false }; TPL.L.push(F.T); }
}
function fuelDropPlan(bs){ for(const F of FUEL) if(F.T && !F.T.done && F.pb.some(b=>bs.includes(b)) && !FUEL_FX.drop.some(q=>q.T===F.T)) FUEL_FX.drop.push({ T:F.T, t:FUEL_DROP }); }
// obhorený materiál: tmavší a v noci nesvieti
function fuelBurnt(m){ const K=FUEL_ST.burnt||(FUEL_ST.burnt=new Map()); let q=K.get(m); if(!q){ q=m.clone(); if(q.color) q.color.multiplyScalar(m.isMeshBasicMaterial? .22 : .42); if(q.emissive) q.emissive.setHex(0); q.emissiveMap=null; q.userData={ shared:true }; K.set(m,q); } return q; }
function fuelPart(x, y, z, B, test, only){ const G=new THREE.Group(); G.position.set(x,y,z); rubTake(G,B,test,0,only); G.traverse(o=>{ o.userData.rub=true; if(o.isMesh) o.material=Array.isArray(o.material)? o.material.map(fuelBurnt) : fuelBurnt(o.material); }); rubGroup().add(G); return G; }
// volá tplDrop; far: 0 moje, 1 iný hráč teraz, 2 zničené skôr (rovno leží)
function fuelDrop(T, far){
  const F=T.fuel, PS=fuelPumps().filter(P=>F.pb.includes(P.b)); if(far===1 && PS.length && !PS.some(P=>P.burn>0)) fuelIgnite(PS[0],true);      // výbuch po náraze auta sa online neposiela
  T.done=true; for(const b of F.pb) b.ghost=true; FUEL_FX.pumps=null; const W={ T, far, t:0, isl:[], slab:null, y:0, done:false }, m=1.2, X=[T.x-T.r-m,T.x+T.r+m,T.z-T.r-m,T.z+T.r+m], s=F.b;
  // stojany a zvyšok ostrovčekov (obrubník ostane)
  for(const P of PS){ const c=Math.cos(P.h), n=Math.sin(P.h), b=P.b, B=[b.cx-3,b.cx+3,b.cz-3,b.cz+3], loc=(x,z,q)=>[(x-q.x)*c+(z-q.z)*n,(z-q.z)*c-(x-q.x)*n], top0=F.C? F.y1-.9 : 1e9, ce={ x:b.cx, z:b.cz };
    const A=fuelPart(P.x,P.y,P.z,B,(x,y,z,top)=>{ if(top<P.y+.2 || y>P.y+2.25) return false; const [u,v]=loc(x,z,P); return Math.abs(u)<.68 && Math.abs(v)<.5; });
    const R=fuelPart(b.cx,P.y,b.cz,B,(x,y,z,top)=>{ if(top<P.y+.2 || y>top0) return false; const [u,v]=loc(x,z,ce); return Math.abs(u)<2.5 && Math.abs(v)<.75; });
    rubSeed(P.x*100+P.z*7919); const k=rubRnd()<.5? 1 : -1; W.isl.push({ A, R, y0:P.y, ax:new THREE.Vector3(c,0,n), a:k*(1.28+rubRnd()*.2) }); }
  if(F.C){ const g=groundH(T.x,T.z), own=(x,y,z)=>s && !s.ruined && y<s.yT+.2 && (pointInPoly(x,z,s.pts) || rubDist(x,z,s.pts)<.35), inC=(x,z)=>[F.C,F.L].some(P=>P && (pointInPoly(x,z,P) || rubDist(x,z,P)<.6));
    const all=y=>(x,yy,z,top)=>top>groundH(x,z)+.3 && yy>y && yy<F.y1+3 && inC(x,z) && !own(x,yy,z);
    W.slab=fuelPart(T.x,F.y1,T.z,X,all(F.y1-.9)); W.rest=fuelPart(T.x,g,T.z,X,all(-1e9));
    for(const k of ['padC','spill']){ const M=k==='spill'? FUEL_ST.spill : FUEL_ST.M.padC; if(!M) continue; const E=k==='spill'? 11 : 0, G=fuelPart(T.x,0,T.z,[X[0]-E,X[1]+E,X[2]-E,X[3]+E],()=>true,M); if(k==='spill') rubGroup().remove(G); else for(const q of G.children) q.renderOrder=5.4; }      // kruh svetla zhasne, betón sčernie
    const o=footprintOBB(namCcw(F.C),Math.abs(polyArea(F.C))); rubSeed(T.x*100+T.z*7919); const k=rubRnd()<.5? 1 : -1, a=Math.min(FUEL_TILT,1.5/o.b)*k; W.q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(o.ux,0,o.uz),a);
    // najnižšia poloha, v ktorej strecha nikde nezasahuje pod zem
    W.y=-1e9; const V=new THREE.Vector3(), pts=[...F.C]; for(let u=-1;u<=1;u+=.25) for(let v=-1;v<=1;v+=.25){ const x=o.cx+o.ux*o.a*u-o.uz*o.b*v, z=o.cz+o.uz*o.a*u+o.ux*o.b*v; if(pointInPoly(x,z,F.C)) pts.push({ x, z }); }
    for(const p of pts){ V.set(p.x-T.x,0,p.z-T.z).applyQuaternion(W.q); W.y=Math.max(W.y,groundH(T.x+V.x,T.z+V.z)+.06-V.y); } W.dur=Math.sqrt(2*Math.max(.5,F.y1-W.y)/9); }
  if(far===2){ fuelDropPose(W,1e3); return; } FUEL_FX.fall.push(W);
  const d=Math.hypot(T.x-camera.position.x,T.z-camera.position.z); if(d<400) knockSound('lamp',Math.max(.1,1-d/200));
  if(!far){ mprOwn(2,{ cx:T.x, cz:T.z },0,0,0); footPanic(T.x,T.z,60); }
}
function fuelDropPose(W, t){      // true = všetko leží
  const u=Math.min(1,t/.6); for(const I of W.isl){ I.A.quaternion.setFromAxisAngle(I.ax,I.a*u*u); I.A.position.y=I.y0+.24*u; }
  if(!W.slab){ if(!W.isl.every(I=>I.R.children.length===0)) for(const I of W.isl) I.R.scale.y=1-.5*u; return u>=1; }
  const k=Math.min(1,t/W.dur), q=k*k; W.slab.position.y=W.T.fuel.y1+(W.y-W.T.fuel.y1)*q; W.slab.quaternion.identity().slerp(W.q,q);
  for(const G of [W.rest,...W.isl.map(I=>I.R)]) G.scale.y=1-.88*q; return k>=1 && u>=1;
}
function fuelDropStep(dt){
  const D=FUEL_FX; for(let i=D.drop.length-1;i>=0;i--){ const q=D.drop[i]; if((q.t-=dt)>0) continue; D.drop.splice(i,1); if(!rubBusy()) tplDrop(q.T,0,0); }
  for(let i=D.fall.length-1;i>=0;i--){ const W=D.fall[i], T=W.T, F=T.fuel; W.t+=dt; if(!fuelDropPose(W,W.t)) continue; D.fall.splice(i,1); if(!F.C) continue;
    const d=Math.hypot(T.x-camera.position.x,T.z-camera.position.z); thud(Math.max(.1,1-d/260),'heavy'); look.shake=Math.max(look.shake||0,Math.max(0,.9-d/90));
    if(d<600) for(const [n,p] of F.C.entries()){ const c=F.C[(n+1)%F.C.length]; for(let j=0;j<5;j++){ const u=Math.random(), x=p.x+(c.x-p.x)*u, z=p.z+(c.z-p.z)*u; armsPuff(x,groundH(x,z)+.5,z,j%2? 0x8d857b : 0x5a5550,1.2,4.2,1.8+Math.random(),.7,.7); } }
    if(!W.far) for(const Q of footHumans()) if(pointInPoly(Q.x,Q.z,F.C)) footHitHuman(Q,new THREE.Vector3(0,0,1),2); }      // kto stál pod ním
}
// záber na výbuch zboku a zdola: bežná kamera za autom je nad prístreškom a ten by všetko zakryl
function fuelCamStart(b){
  let best=null; const a0=car.h+Math.PI;
  for(const k of [.5,-.5,1,-1,1.6,-1.6,2.2,-2.2,3]) for(const R of [30,22]){ const x=b.cx+Math.cos(a0+k)*R, z=b.cz+Math.sin(a0+k)*R;
    if(!inBuilding(x,z) && !losBlocked(x,z,b.cx,b.cz)){ best=best||{ x, z }; } }
  if(!best) best={ x:b.cx+Math.cos(a0)*22, z:b.cz+Math.sin(a0)*22 };
  FUEL_FX.cam={ x:best.x, z:best.z, tx:b.cx, tz:b.cz, y:Math.max(groundH(best.x,best.z),groundH(b.cx,b.cz))+3, ty:groundH(b.cx,b.cz)+2.6 };
}
// volá loop() po updateCamera
function fuelCamera(){
  const C=FUEL_FX.cam; if(!C) return; const s=look.shake*.5, r=()=>(Math.random()-.5)*s;
  camera.position.set(C.x+r(),C.y+r(),C.z+r()); camera.lookAt(C.tx,C.ty,C.tz);
}
async function fuelExplode(b){
  arrestBusy=true; hornOff();
  if(RACE.phase!=='off') raceStop('');                // skôr než state='arrest' – inak by preteky hlásili zatknutie
  state='arrest'; car.vx=car.vz=0; keys.ArrowUp=keys.KeyW=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0;
  fuelCamStart(b); fuelBoom(b.cx,b.cz,1);
  // susedné stojany tej istej stanice chytia od prvého
  const near=WORLD.buildings.filter(o=>o.pump && !o.ghost && o!==b && Math.hypot(o.cx-b.cx,o.cz-b.cz)<22).sort((p,q)=>Math.hypot(p.cx-b.cx,p.cz-b.cz)-Math.hypot(q.cx-b.cx,q.cz-b.cz)).slice(0,3);
  near.forEach((o,i)=>FUEL_FX.queue.push({ t:.45+i*.4, x:o.cx, z:o.cz, k:.9 }));
  if(!rubBusy()){ for(const P of fuelPumps()) if(P.burn<=0 && (P.b===b || near.includes(P.b))){ P.burn=FUEL_BURN; FUEL_FX.burn.push(P); } fuelDropPlan([b]); }
  // z auta ostane horiaci vrak (rescue.js), skutočné auto sa skryje, kým hráč nie je v nemocnici
  if(carGroup){ updateCarMesh(.016);                  // model presne na mieste nárazu (kreslí sa až po fyzike)
    const W=FUEL_FX.wreck=rescueWreck([carGroup,...(CAR.extra||[])],{ x:car.x, z:car.z, y:car.y, h:car.h, hl:CAR_HL, hw:CAR_HW },1); if(W) W.burn=.6; fuelCarShow(false); }
  // ľudia naokolo: blízkych zhodí, ostatní utekajú (do počítadla sa neráta – v nemocnici sa aj tak vynuluje)
  const d=new THREE.Vector3(); for(const H of footHumans()){ const dx=H.x-b.cx, dz=H.z-b.cz, l=Math.hypot(dx,dz); if(l<10) H.hit(d.set(l>.1? dx/l : 1,0,l>.1? dz/l : 0),3); }
  footPanic(b.cx,b.cz,60);
  showMsg('Narazil si do tankovacieho stojana',2400);
  await new Promise(r=>setTimeout(r,2800));           // výbuch ešte vidno
  stopPolice(); if(STO.on){ fuelCarShow(true); FUEL_FX.cam=FUEL_FX.wreck=null; state='drive'; arrestBusy=false; stoFail('Vrazil si do tankovacieho stojana'); return; }   // v misii príbehu kontrolný bod (story.js)
  await arrestScene('dead','Výbuch','Narazil si do <b>tankovacieho stojana</b> a benzínka vyletela do vzduchu.<br>Záchranka ťa odviezla do nemocnice…',3200);
  footMenuReset(); phantomHospitalRelease();          // ukradnuté auto zhorelo – späť vlastné, pred nemocnicou; počítadlo chodcov od nuly
  fuelCarShow(true); FUEL_FX.cam=FUEL_FX.wreck=null;
  await arrestScene('s3','Nemocnica Levice','Prebral si sa v <b>nemocnici</b> – popálený, ale živý.<br>Pred vchodom ťa čaká opravené auto. Pri stojanoch nabudúce brzdi!',3800);
  document.getElementById('arrest').className=''; state='drive'; arrestBusy=false;
  showMsg('Jazdíme ďalej – od nemocnice',2500);
}
function fuelCarShow(on){ if(carGroup) carGroup.visible=on; for(const o of CAR.extra||[]) o.visible=on; }
