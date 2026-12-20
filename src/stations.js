'use strict';
// ================================================================
//  Železničné stanice a zastávky okolia (OSM railway=station|halt, 17 okrem stanice Levice,
//  ktorá má vlastný model v landmarks.js). Polohy zo zoznamu RAIL_STOPS (trains.js) a z OSM.
//  Smer a poloha nástupišťa sa zarovnajú na najbližšiu koľaj v dátach hry (WORLD.rails).
//  Podklady nie sú fotky: tvar budov, prístreškov a nástupíšť je všeobecný odhad podľa typu
//  (stanica = budova s dlhým prístreškom, zastávka = len nástupište a čakáreň). Nápisy sa nekreslia.
// ================================================================

// [meno, typ: 's' stanica / 'z' zastávka, x, z] – herné metre
const STN_LIST=[
  ['Kalná nad Hronom','s',-6180,1359],['Psiare','z',-3625,-12561],['Hronský Beňadik','z',-2856,-14254],
  ['Tekovský Hrádok','z',-3350,6399],['Dolná Seč','z',-2302,4825],['Tlmače','z',-4396,-8240],
  ['Kozárovce','s',-4740,-10509],['Veľké Kozmálovce','s',-3775,-7147],['Hronské Kľačany','z',-1325,-3396],
  ['Tekovské Lužany','s',-2716,12915],['Volkovce','z',-10169,-14515],['Kozárovce zastávka','z',-6078,-10708],
  ['Beša','s',-14681,8674],['Horný Pial','z',-11160,6312],['Lok','s',-9438,3445],['Jesenské údolie','z',-13502,6179],
  ['Pozba','z',-15750,11240],['Tesárske Mlyňany','s',-17849,-14116]
];
const STN={ built:0 };

// najbližší bod koľaje k (x,z) do 80 m: poloha a jednotkový smer (ux,uz) úseku
function stnNearestRail(x,z){
  let best=null, bd=80;
  if(!WORLD.rails) return null;
  for(const r of WORLD.rails){
    for(let i=0;i+1<r.pts.length;i++){
      const a=r.pts[i], b=r.pts[i+1], dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz; if(L2<1e-9) continue;
      let t=((x-a.x)*dx+(z-a.z)*dz)/L2; t=Math.max(0,Math.min(1,t));
      const px=a.x+dx*t, pz=a.z+dz*t, d=Math.hypot(px-x,pz-z);
      if(d<bd){ bd=d; const L=Math.sqrt(L2); best={ x:px, z:pz, ux:dx/L, uz:dz/L }; }
    }
  }
  return best;
}

// do čistiny: stromy nesmú byť na nástupišti ani v budove
function stnClear(){
  for(const s of STN_LIST){ const r=stnNearestRail(s[2],s[3]); if(!r) continue; artClear(r.x,r.z,s[1]==='s'? 16 : 9); }
}

// stanica: dlhý prístrešok nad nástupiskom a budova z tehly s valbou/sedlovou strechou
function stnStationGroup(G,L,mats){
  const add=(geo,mat,x,y,z)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; G.add(m); return m; };
  // nástupište: betón nad terénom, 4 m široké, 4,6 m od osi koľaje
  add(new THREE.BoxGeometry(L,1.05,4),mats.conc,0,-.075,4.6);
  // prístrešok: stĺpy po 8 m a plech so svetlou krytinou
  for(let x=-L/2+4;x<=L/2-4;x+=8){ add(new THREE.CylinderGeometry(.12,.12,3.8,8),mats.steel,x,1.9,3.0); add(new THREE.CylinderGeometry(.12,.12,3.8,8),mats.steel,x,1.9,6.2); }
  add(new THREE.BoxGeometry(L,.18,4.6),mats.roofMetal,0,3.9,4.6);
  // budova priľahlá k nástupišťu (odhad: 18 m × 7 m × 5,2 m, sedlová strecha)
  const BL=Math.min(18,L*.4), BW=7, BH=5.2, bz=12;
  add(new THREE.BoxGeometry(BL,BH,BW),mats.plaster,0,BH/2,bz);
  const sh=new THREE.Shape([new THREE.Vector2(-BW/2-.2,0),new THREE.Vector2(BW/2+.2,0),new THREE.Vector2(0,2.3)]);
  const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{ depth:BL+.2, bevelEnabled:false }).translate(0,0,-(BL+.2)/2).rotateY(Math.PI/2),mats.roofTile);
  roof.position.set(0,BH,bz); roof.castShadow=true; G.add(roof);
  for(let x=-BL/2+2;x<=BL/2-2;x+=3) for(const y of [1.6,3.3]) add(new THREE.BoxGeometry(1.3,1.1,.1),mats.glass,x,y,bz-BW/2-.02);
}

// zastávka: čakáreň so sklom na nástupišti 30 m dlhom
function stnHaltGroup(G,L,mats){
  const add=(geo,mat,x,y,z)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; G.add(m); return m; };
  add(new THREE.BoxGeometry(L,1.05,3.2),mats.conc,0,-.075,4.2);
  add(new THREE.BoxGeometry(5,.14,2.6),mats.roofMetal,0,2.8,7.2);
  for(const x of [-2.4,2.4]) add(new THREE.CylinderGeometry(.09,.09,2.6,8),mats.steel,x,1.4,8.4);
  add(new THREE.BoxGeometry(5,1.6,.12),mats.glass,0,1.2,8.6);
  add(new THREE.BoxGeometry(5,.9,.12),mats.plaster,0,2.1,8.6);
}

function stnBuild(){
  const mats={
    conc: vmMat('stnC',0xb9b6ad), steel: vmMat('stnS',0x5f6670), roofMetal: vmMat('stnR',0xc3c7ca),
    plaster: vmMat('stnP',0xe6dcc2), roofTile: vmMat('stnT',0x6f747a), glass: vmMat('stnG',0x39434c) };
  for(const s of STN_LIST){
    const r=stnNearestRail(s[2],s[3]); if(!r) continue;
    const g=groundH(r.x,r.z), G=new THREE.Group();
    G.position.set(r.x,g,r.z);
    G.rotation.y=Math.atan2(-r.uz,r.ux);   // lokálne +x = smer koľaje, +z = strana nástupišťa
    if(s[1]==='s') stnStationGroup(G,60,mats); else stnHaltGroup(G,30,mats);
    scene.add(G); STN.built++;
  }
}
