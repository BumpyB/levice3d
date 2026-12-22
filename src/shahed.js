'use strict';
// Levice 3D – misia „Obrana Levíc“ (missions.js): nočný nálet od východu, desať dronov Shahed v troch vlnách a štyri strely
// Kalibr (nízko a rýchlo). Mieria na civilné ciele v meste aj na rozvodňu; budovy sa neničia, na mieste zásahu horí. Na strechách
// panelákov sú počas misie dvojhlavňové kanóny ZU-23-2; strieľajú po dronoch a na hráča neberú ohľad, takže ich
// strely zasiahnu aj jeho. PVO pri Mochovciach (sam.js) platí ako vždy. Dron, kanón aj čísla sú zjednodušené (odhad).
const SHD={ list:[], guns:[], tr:[], ti:0, mesh:null, built:false, on:false, geo:null, snd:null, hurt:0, warn:false, city:null };
const SHD_WAVES=[[3,9500],[3,12800],[4,16100]], SHD_V=55, SHD_MAXHIT=5, SHD_HP=5;       // [počet, m od cieľa], m/s, zásahy mesta do neúspechu, zásahy stíhačky do havárie
const SHD_ZU={ n:6, range:1600, v:970, rate:6.5, disp:.04, life:2.1, tr:260 };          // jedna stopovka = asi 3 náboje
const SHD_KAL={ V:200, D:15000, agl:85, wait:[70,150,205,213] };                         // Kalibr: m/s, m od cieľa, výška letu, s od začiatku misie
const SHD_TGT=['Železničná stanica Levice','Kaufland','Mestské kultúrne stredisko','Športová Hala','Mestský úrad Levice','Bytový dom Atóm','Zimný Štadión','Pokrok','Tesco','LEMAR'];
const _sdA=new THREE.Vector3(), _sdB=new THREE.Vector3(), _sdC=new THREE.Vector3(), _sdE=new THREE.Euler();
JET_WRECK_MSG.drone='🎯 Dron zostrelený!';

/* ---------- modely ---------- */
function shdDroneGeo(){   // delta s kýlikmi na koncoch a tlačnou vrtuľou, predok +z, rozpätie 2,5 m
  const c=[.62,.62,.58], d=[.16,.17,.18], P=[], C=[], tri=(a,b,e,k)=>{ P.push(...a,...b,...e); for(let i=0;i<3;i++) C.push(...k); };
  const N=[0,0,1.75], T=[0,.2,-.3], B=[0,-.2,-.3], R=[0,.05,-1.35];
  for(const s of [-1,1]){ const W=[s*1.25,0,-1.2], I=[s*.3,0,-1.45];
    for(const q of [T,B]){ tri(N,q,W,c); tri(q,I,W,c); tri(q,R,I,c); }
    tri([s*1.25,-.2,-1.45],[s*1.25,.42,-1.4],[s*1.25,0,-.75],c); }
  const n=P.length/3, g=prsGeom(P,C,new Array(n*2).fill(0),Array.from({ length:n },(_,i)=>i));
  const nose=new THREE.SphereGeometry(.17,8,6); nose.translate(0,0,1.62); const eng=new THREE.CylinderGeometry(.15,.15,.4,8); eng.rotateX(Math.PI/2); eng.translate(0,.05,-1.5);
  return prsMerge([g,prsTint(nose,d),prsTint(eng,d)].map(g=>({ g })));
}
function shdKalibrGeo(){   // strela s plochou dráhou letu: valcový trup 6,2 m, rovné krídla, krížové kormidlá, nasávanie zospodu
  const c=[.70,.72,.72], d=[.2,.21,.22], cyl=(a,b,l,z,k)=>{ const g=new THREE.CylinderGeometry(a,b,l,12); g.rotateX(Math.PI/2); g.translate(0,0,z); return prsTint(g,k); };
  const nose=new THREE.SphereGeometry(.265,12,8); nose.scale(1,1,2.2); nose.translate(0,0,2.5);
  return prsMerge([cyl(.265,.265,5,0,c),prsTint(nose,c),cyl(.265,.17,.6,-2.8,d),prsBox(3.1,.05,.42,0,.05,.1,c),prsBox(1.3,.04,.34,0,0,-2.4,c),prsBox(.04,1.3,.34,0,0,-2.4,c),prsBox(.26,.2,.9,0,-.32,-1.2,d)].map(g=>({ g })));
}
function shdZuModel(){   // ZU-23-2: podvozok, lafeta, dve hlavne, zásobníky a dvojčlenná obsluha
  const g=new THREE.Group(), M=shdMats(), add=(geo,m,x,y,z,p,rx)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); if(rx) o.rotation.x=rx; o.castShadow=true; (p||g).add(o); return o; };
  add(new THREE.CylinderGeometry(.75,.95,.22,12),M.olive,0,.25,0); for(let i=0;i<3;i++){ const a=i*2.094; add(new THREE.CylinderGeometry(.16,.2,.12,8),M.dark,Math.sin(a)*1.15,.06,Math.cos(a)*1.15); add(new THREE.BoxGeometry(.12,.1,1.1),M.olive,Math.sin(a)*.65,.16,Math.cos(a)*.65).rotation.y=a; }
  const tur=new THREE.Group(); tur.position.y=.36; g.add(tur);
  add(new THREE.BoxGeometry(1.0,.14,1.5),M.olive,0,.05,-.25,tur); for(const s of [-1,1]) add(new THREE.BoxGeometry(.08,.62,.5),M.olive,s*.34,.4,0,tur);
  const piv=new THREE.Group(); piv.position.y=.72; tur.add(piv);
  for(const s of [-1,1]){ add(new THREE.BoxGeometry(.15,.2,1.0),M.dark,s*.16,0,-.1,piv); add(new THREE.CylinderGeometry(.03,.038,1.9,8),M.dark,s*.16,.02,1.3,piv,Math.PI/2); add(new THREE.CylinderGeometry(.055,.045,.2,8),M.dark,s*.16,.02,2.2,piv,Math.PI/2);
    add(new THREE.BoxGeometry(.3,.36,.5),M.olive,s*.52,-.02,0,piv); }
  for(const [x,z] of [[-.42,-.85],[.42,-.85]]){ add(new THREE.BoxGeometry(.34,.5,.26),M.cloth,x,.5,z,tur); add(new THREE.SphereGeometry(.13,8,6),M.skin,x,.88,z,tur); add(new THREE.SphereGeometry(.16,8,5,0,Math.PI*2,0,Math.PI*.55),M.olive,x,.91,z,tur);
    for(const s of [-1,1]){ add(new THREE.BoxGeometry(.12,.13,.5),M.cloth,x+s*.09,.3,z+.3,tur); add(new THREE.BoxGeometry(.09,.09,.5),M.cloth,x+s*.2,.6,z+.28,tur); } }
  g.userData.tur=tur; g.userData.piv=piv; g.userData.sat=true; g.scale.setScalar(1.25); return g;
}
function shdMats(){ if(SHD.mats) return SHD.mats; const m=c=>{ const q=new THREE.MeshLambertMaterial({ color:c }); q.userData.shared=true; return q; };
  return SHD.mats={ olive:m(0x596044), dark:m(0x24282a), cloth:m(0x4a5238), skin:m(0xc99a78) }; }
// šesť najvyšších plochých panelákov čo najďalej od seba (aspoň 20 m vysokých)
function shdRoofs(){
  const c=project(48.2164,18.6071), L=WORLD.buildings.filter(b=>b.type==='apartments' || b.kind==='apartments').filter(b=>b.pts && !b.noRender && b.lid && b.lid.h>=20 && b.lid.rs!=='gabled' && b.area>200 && Math.hypot(b.cx-c.x,b.cz-c.z)<3200 && pointInPoly(b.cx,b.cz,b.pts));
  const out=[]; if(!L.length) return out; L.sort((a,b)=>b.lid.h-a.lid.h); out.push(L[0]);
  while(out.length<SHD_ZU.n){ let best=null, bd=150; for(const b of L){ const d=Math.min(...out.map(o=>Math.hypot(o.cx-b.cx,o.cz-b.cz))); if(d>bd){ bd=d; best=b; } } if(!best) break; out.push(best); }
  return out;
}
function shdSpot(b){   // voľné miesto medzi strojovňami výťahov (rozostup ako v bdFlatRoof)
  const o=b.obb; if(o){ const n=Math.max(1,Math.round(o.a/11)), st=2*o.a/n; for(const u of n%2? [st/2,-st/2,o.a*.6,-o.a*.6] : [0,st,-st]){ const x=o.cx+o.ux*u, z=o.cz+o.uz*u; if(pointInPoly(x,z,b.pts)) return { x, z }; } }
  return { x:b.cx, z:b.cz };
}
function shdBuild(){
  if(SHD.built) return; SHD.built=true; const c=SHD.city=project(48.2164,18.6071);
  for(const b of shdRoofs()){ const g=shdZuModel(), p=shdSpot(b); g.visible=false; scene.add(g); SHD.guns.push({ b, g, x:p.x, z:p.z, y:groundH(b.cx,b.cz)+b.lid.h, yaw:0, el:.4, cd:0, burst:0, acc:0, side:1, tgt:null, fire:false }); }
  if(SHD.guns.length){ c.x=SHD.guns.reduce((s,q)=>s+q.x,0)/SHD.guns.length; c.z=SHD.guns.reduce((s,q)=>s+q.z,0)/SHD.guns.length; }   // stred bránenej časti mesta
  shdTargets();
  SHD.geo=shdDroneGeo(); SHD.kgeo=shdKalibrGeo(); SHD.dm=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
  const n=SHD_WAVES.reduce((s,w)=>s+w[0],0), N=n+SHD_KAL.wait.length, gl=new THREE.MeshBasicMaterial({ color:0xffa040, fog:false }); gl.userData.glow=true;   // žeravý výfuk, aby bol cieľ v noci vidieť
  for(let i=0;i<N;i++){ const g=new THREE.Group(), kal=i>=n, m=new THREE.Mesh(kal? SHD.kgeo : SHD.geo,SHD.dm); m.scale.setScalar(1.25); g.add(m);
    const ex=new THREE.Mesh(new THREE.SphereGeometry(kal? .24 : .13,8,6),gl); ex.position.set(0,kal? 0 : -.2,kal? -3.9 : -1.9); if(kal) ex.scale.z=3; g.add(ex);
    if(!kal){ const pr=new THREE.Mesh(new THREE.BoxGeometry(1,.08,.03),shdMats().dark); pr.position.z=-2.15; g.add(pr); g.userData.pr=pr; }
    g.userData.sat=true; g.visible=false; scene.add(g);
    SHD.list.push({ g, kal, wait:0, pos:new THREE.Vector3(), vel:new THREE.Vector3(), alive:false, on:false }); }
  // svetlomety pri každom druhom kanóne (len kužeľ, žiadne svetlo v scéne)
  const bg=dnBeamGeo(38,1500), bm=dnBeamMat(1500); bm.uniforms.uI.value=.2; bm.uniforms.uC.value.set(0xdfe9ff);
  SHD.guns.forEach((G,i)=>{ if(i%2) return; const b=G.beam=new THREE.Mesh(bg,bm); b.rotation.order='YXZ'; b.frustumCulled=false; b.renderOrder=6; b.visible=false; scene.add(b); G.bh=i*2; G.be=.7; });
  for(let i=0;i<SHD_ZU.tr;i++) SHD.tr.push({ on:false, pos:new THREE.Vector3(), vel:new THREE.Vector3(), t:0 });
  // stopovky: tenké kvádre v jednej InstancedMesh (čiary majú vždy len 1 px)
  const tm=new THREE.MeshBasicMaterial({ color:0xff9a50, transparent:true, opacity:.95, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }); tm.userData.glow=true;
  SHD.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),tm,SHD_ZU.tr); SHD.mesh.count=0; SHD.mesh.frustumCulled=false; SHD.mesh.userData.sat=true; scene.add(SHD.mesh);
}
// ciele: známe budovy v meste, dva obytné paneláky bez kanóna a rozvodňa
function shdTargets(){
  const c=SHD.city, T=SHD.tgts=[], add=(b,name)=>T.push({ x:b.cx, z:b.cz, y:groundH(b.cx,b.cz)+(b.lid? b.lid.h*.7 : 5), name });
  for(const n of SHD_TGT){ const b=WORLD.buildings.find(b=>b.name===n && Math.hypot(b.cx-c.x,b.cz-c.z)<4000); if(b) add(b,n); }
  const A=WORLD.buildings.filter(b=>b.pts && b.lid && b.lid.h>14 && (b.type==='apartments' || b.kind==='apartments') && !b.name && Math.hypot(b.cx-c.x,b.cz-c.z)<1300 && !SHD.guns.some(G=>Math.hypot(G.x-b.cx,G.z-b.cz)<60));
  for(const i of [.25,.75]) if(A.length) add(A[Math.floor(A.length*i)],'obytný panelák');
  if(typeof SEPS!=='undefined' && SEPS.cx!==undefined) T.push({ x:SEPS.cx, z:SEPS.cz, y:groundH(SEPS.cx,SEPS.cz)+4, name:'rozvodňa ESt Levice' });
}
function shdNight(on){   // misia je v noci: čas dňa sa zastaví, po misii sa vráti pôvodný
  if(on){ if(SHD.dn0===undefined) SHD.dn0=DN.t; DN.t=.76*DN.T; } else if(SHD.dn0!==undefined){ DN.t=SHD.dn0; SHD.dn0=undefined; }
}
function shdLeft(){ return SHD.list.filter(S=>S.alive || S.wait>0).length; }
function shdClear(){ SHD.on=false; shdNight(false); SHD.fires=[]; for(const S of SHD.list){ S.alive=S.on=false; S.wait=0; S.g.visible=false; } for(const G of SHD.guns){ G.g.visible=G.fire=false; G.tgt=null; if(G.beam) G.beam.visible=false; } for(const R of SHD.tr) R.on=false; if(SHD.mesh) SHD.mesh.count=0; SHD.warn=false; shdSound(); }

/* ---------- drony ---------- */
function shdSpawn(){
  let i=0; const a0=-.5+Math.random()*1.0, Q=SHD.tgts.slice().sort(()=>Math.random()-.5), aim=(S,j)=>{ const T=Q[j%Q.length]; S.tx=T.x; S.tz=T.z; S.ty=T.y; S.tn=T.name; }; SHD.on=true; SHD.hurt=0; SHD.jOk=false;
  SHD_WAVES.forEach(([n,D],w)=>{ const a=a0+(w-1)*.5+(Math.random()-.5)*.2;   // každá vlna z trochu iného smeru (od východu)
    for(let k=0;k<n;k++){ const S=SHD.list[i++], off=(k-(n-1)/2)*260, c=Math.cos(a), s=Math.sin(a), dd=D+Math.random()*350;
      aim(S,i); S.agl=170+Math.random()*150; S.pos.set(SHD.city.x+c*dd-s*off,0,SHD.city.z+s*dd+c*off); S.pos.y=groundH(S.pos.x,S.pos.z)+S.agl;
      Object.assign(S,{ alive:true, on:true, hp:2, dive:false, V:SHD_V, h:Math.atan2(S.tz-S.pos.z,S.tx-S.pos.x), vy:0, bank:0, by:null, emit:0, n:i, ph:Math.random()*6 }); S.g.visible=true; } });
  for(const w of SHD_KAL.wait){ const S=SHD.list[i++], a=a0+(Math.random()-.5)*.9; aim(S,i); S.agl=SHD_KAL.agl; S.pos.set(S.tx+Math.cos(a)*SHD_KAL.D,0,S.tz+Math.sin(a)*SHD_KAL.D); S.pos.y=groundH(S.pos.x,S.pos.z)+S.agl;
    Object.assign(S,{ alive:false, on:false, wait:w, hp:3, dive:false, V:SHD_KAL.V, h:Math.atan2(S.tz-S.pos.z,S.tx-S.pos.x), vy:0, bank:0, by:null, emit:0, n:i, ph:0 }); }
  for(const G of SHD.guns){ G.g.visible=true; if(G.beam) G.beam.visible=true; G.cd=Math.random()*2; }
}
function shdKill(S,by){
  if(!S.alive) return; S.alive=S.on=false; S.by=by; misBlast(S.pos,.8);
  if(misIs('shahed')){ if(by==='me'){ if(S.kal) MIS.meK++; else MIS.me++; } else if(by==='zu'){ MIS.zu++; showMsg('💥 '+(S.kal? 'Kalibr' : 'Dron')+' zostrelila obsluha ZU-23',1400); } }
}
function shdStep(dt){   // volá updateMissions aj po skončení misie, kým sa neuprace
  if(!SHD.on) return; shdNight(true);
  for(const F of SHD.fires) if((F.e-=dt)<=0){ F.e=.09; const x=F.x+(Math.random()-.5)*8, z=F.z+(Math.random()-.5)*8;   // horiace miesto zásahu: plameň (žiari) a stúpajúci dym
    samFxEmit(SAM_FX.fire,x,F.y,z,.6,3+Math.random()*3,.3,9,3,.9+Math.random()*.5,.8,1,.42,.1,0,2);
    if(Math.random()<.45) samFxEmit(SAM_FX.smoke,x,F.y+5,z,2.2,6,.9,6,24,9,.6,1.15,.85,.66,0,.2); }
  for(const S of SHD.list){
    if(S.wait>0 && MIS.phase==='run' && (S.wait-=dt)<=0){ S.wait=0; S.alive=S.on=S.g.visible=true; misSay('🚀 Letí Kalibr! Nízko a rýchlo, cieľ: '+S.tn,3200); }
    if(!S.g.visible) continue; const P=S.pos;
    if(S.alive){
      const dx=S.tx-P.x, dz=S.tz-P.z, d=Math.hypot(dx,dz), gy=groundH(P.x,P.z);
      if(!S.dive && d<S.agl*(S.kal? 4.5 : 2.2)) S.dive=true;
      const hw=Math.atan2(dz,dx)+(S.dive? 0 : Math.sin(MIS.t*.25+S.ph)*.12), da=angWrap(hw-S.h), sp=S.kal? SHD_KAL.V : S.dive? 74 : SHD_V; S.h=angWrap(S.h+Math.max(-.5*dt,Math.min(.5*dt,da))); S.bank+=(Math.max(-.5,Math.min(.5,da*2))-S.bank)*Math.min(1,dt*2);
      S.V+=(sp-S.V)*Math.min(1,dt*.5); const wy=Math.max(gy,groundH(P.x+Math.cos(S.h)*S.V*4,P.z+Math.sin(S.h)*S.V*4))+S.agl;
      S.vy=S.dive? (S.ty-P.y)/Math.max(.2,d/S.V) : S.vy+(Math.max(S.kal? -30 : -8,Math.min(S.kal? 40 : 8,(wy-P.y)*.3))-S.vy)*Math.min(1,dt*(S.kal? 2 : 1)); S.vy=Math.max(-80,S.vy);
      S.vel.set(Math.cos(S.h)*S.V,S.vy,Math.sin(S.h)*S.V); P.addScaledVector(S.vel,dt);
      const hb=S.dive && jetObstacleAt(P.x,P.y,P.z);
      if(P.y<groundH(P.x,P.z)+1.5 || (S.dive && d<S.V*dt*1.5) || (hb && hb.kind==='bld')){ S.alive=S.on=false; S.g.visible=false; misBlast(P,S.kal? 3 : 2.2); SHD.fires.push({ x:P.x, y:P.y+1, z:P.z, e:0 }); if(misIs('shahed')){ MIS.city++; showMsg('🔥 '+(S.kal? 'Kalibr' : 'Dron')+' zasiahol cieľ: '+S.tn+' ('+MIS.city+' / '+SHD_MAXHIT+')',3000); } continue; }
      if(JET.crashT<=0 && !JET.ground && P.distanceTo(JET.pos)<6.5){ shdKill(S,'ram'); jetCrash(S.kal? '💥 Zrážka so strelou' : '💥 Zrážka s dronom'); }
      if(S.g.userData.pr) S.g.userData.pr.rotation.z+=dt*60; }
    else { // horiace trosky
      S.vel.y-=9.81*dt; S.vel.x*=1-.25*dt; S.vel.z*=1-.25*dt; P.addScaledVector(S.vel,dt); S.bank+=dt*5; S.vy=S.vel.y;
      if((S.emit-=dt)<=0){ S.emit=.04; jetMisPuff(P); }
      if(P.y<groundH(P.x,P.z)+1){ S.g.visible=false; misBlast(P,.9); if(misIs('shahed') && S.by==='me' && Math.hypot(P.x-SHD.city.x,P.z-SHD.city.z)<1500){ MIS.deb++; showMsg('⚠️ Trosky dopadli na mesto, zostreľuj ich skôr',2000); } continue; } }
    S.g.position.copy(P); S.g.quaternion.setFromEuler(_sdE.set(-Math.atan2(S.vy,S.V),Math.PI/2-S.h,S.bank,'YXZ')); }
  shdGuns(dt); shdTracers(dt); shdSound();
}

/* ---------- ZU-23-2 na strechách ---------- */
function shdGuns(dt){
  SHD.warn=false;
  for(const G of SHD.guns){ G.y= G.b.yT!==undefined? G.b.yT : G.y; G.g.position.set(G.x,G.y,G.z);   // výška strechy podľa postavenej budovy
    const by=G.y+1.25; G.fire=false; G.cd-=dt;
    let T=null, bd=SHD_ZU.range; for(const S of SHD.list) if(S.alive){ const d=Math.hypot(S.pos.x-G.x,S.pos.y-by,S.pos.z-G.z); if(d<bd){ bd=d; T=S; } }
    if(G.beam) shdBeam(G,T,dt);
    if(!T){ G.tgt=null; continue; }
    if(G.tgt!==T){ G.tgt=T; G.cd=Math.max(G.cd,.8+Math.random()); }
    const t=bd/(SHD_ZU.v*.93); _sdA.copy(T.pos).addScaledVector(T.vel,t); _sdA.y+=4.9*t*t; _sdA.x-=G.x; _sdA.y-=by; _sdA.z-=G.z; _sdA.normalize();
    G.yaw+=Math.max(-1.6*dt,Math.min(1.6*dt,angWrap(Math.atan2(_sdA.x,_sdA.z)-G.yaw))); G.el+=(Math.asin(_sdA.y)-G.el)*Math.min(1,dt*5);
    G.g.userData.tur.rotation.y=G.yaw; G.g.userData.piv.rotation.x=-G.el;
    if(Math.abs(angWrap(Math.atan2(_sdA.x,_sdA.z)-G.yaw))>.06) continue;
    if(G.burst<=0 && G.cd<=0) G.burst=1+Math.random()*.9;
    if(G.burst>0){ G.burst-=dt; if(G.burst<=0) G.cd=1.1+Math.random()*1.6;
      G.fire=true; G.acc+=dt*SHD_ZU.rate;
      while(G.acc>=1){ G.acc--; const R=SHD.tr[SHD.ti=(SHD.ti+1)%SHD_ZU.tr]; G.side=-G.side;
        _sdB.set(_sdA.x+(Math.random()+Math.random()-1)*SHD_ZU.disp*1.7,_sdA.y+(Math.random()+Math.random()-1)*SHD_ZU.disp*1.7,_sdA.z+(Math.random()+Math.random()-1)*SHD_ZU.disp*1.7).normalize();
        R.on=true; R.t=0; R.vel.copy(_sdB).multiplyScalar(SHD_ZU.v); R.pos.set(G.x+Math.cos(G.yaw)*G.side*.2,by,G.z-Math.sin(G.yaw)*G.side*.2).addScaledVector(_sdB,2.6); } }
    // výstraha: stíhačka je blízko smeru paľby
    _sdB.copy(JET.pos); _sdB.x-=G.x; _sdB.y-=by; _sdB.z-=G.z; const d=_sdB.length(); if(!JET.ground && d<SHD_ZU.range*1.15 && _sdB.dot(_sdA)/d>.985) SHD.warn=true; }
}
function shdBeam(G,T,dt){   // svetlomet: bez cieľa pomaly kývavo hľadá na východe, inak drží najbližší cieľ
  let h, e; G.sw=(G.sw||0)+dt;
  if(T){ const dx=T.pos.x-G.x, dz=T.pos.z-G.z; h=Math.atan2(dx,dz); e=Math.atan2(T.pos.y-G.y-1,Math.hypot(dx,dz)); } else { h=Math.PI/2+Math.sin(G.sw*.22+G.x)*.9; e=.5+Math.sin(G.sw*.31+G.z)*.25; }
  const k=Math.min(1,dt*(T? 3 : 1)); G.bh+=angWrap(h-G.bh)*k; G.be+=(e-G.be)*k; G.beam.position.set(G.x+2,G.y+1,G.z); G.beam.rotation.set(-G.be,G.bh,0);
}
function shdTracers(dt){
  const M=SHD.mesh, m4=SHD.m4||(SHD.m4=new THREE.Matrix4()), q=SHD.q||(SHD.q=new THREE.Quaternion()), fw=SHD.fw||(SHD.fw=new THREE.Vector3(0,0,1)), jv=SHD.jv||(SHD.jv=new THREE.Vector3()), live=JET.crashT<=0 && !JET.ground; let n=0;
  jv.copy(SHD.jOk? _sdC.copy(JET.pos).sub(SHD.jl) : _sdC.set(0,0,0)); (SHD.jl||(SHD.jl=new THREE.Vector3())).copy(JET.pos); SHD.jOk=true; if(jv.length()>60) jv.set(0,0,0);   // posun stíhačky za snímku
  // najmenšia vzdialenosť strely od cieľa počas snímky (relatívny pohyb)
  const near=(R,p,mx,my,mz,r)=>{ const vx=R.vel.x*dt-mx, vy=R.vel.y*dt-my, vz=R.vel.z*dt-mz, ax=R.pos.x-(p.x-mx), ay=R.pos.y-(p.y-my), az=R.pos.z-(p.z-mz), vv=vx*vx+vy*vy+vz*vz, u=vv>0? Math.max(0,Math.min(1,-(ax*vx+ay*vy+az*vz)/vv)) : 0;
    return (ax+vx*u)**2+(ay+vy*u)**2+(az+vz*u)**2<r*r; };
  for(const R of SHD.tr){ if(!R.on) continue; R.t+=dt; let hit=false;
    for(const S of SHD.list) if(S.alive && Math.abs(S.pos.x-R.pos.x)<60 && Math.abs(S.pos.z-R.pos.z)<60 && near(R,S.pos,S.vel.x*dt,S.vel.y*dt,S.vel.z*dt,S.kal? 3.2 : 2.8)){ hit=true; if(--S.hp<=0) shdKill(S,'zu'); break; }
    if(!hit && live && R.t>.1 && near(R,JET.pos,jv.x,jv.y,jv.z,JET.type==='l39'? 4.2 : 5.5)){ hit=true; shdHurt(); }
    R.pos.addScaledVector(R.vel,dt); R.vel.y-=9.81*dt;
    if(hit || R.t>SHD_ZU.life || R.pos.y<groundH(R.pos.x,R.pos.z)){ R.on=false; if(!hit && Math.random()<.3) samFxEmit((samFxInit(),SAM_FX.smoke),R.pos.x,R.pos.y,R.pos.z,0,0,0,1.5,6,2.2,.6,.35,.35,.36,0,0); continue; }   // samolikvidácia = obláčik
    const w=Math.max(.12,R.pos.distanceTo(camera.position)*.0022); q.setFromUnitVectors(fw,_sdC.copy(R.vel).normalize()); m4.compose(R.pos,q,_sdC.set(w,w,20)); M.setMatrixAt(n++,m4); }
  M.count=n; M.instanceMatrix.needsUpdate=true;
}
function shdHurt(){   // zásah vlastnou PVO
  if(!misIs('shahed')) return; SHD.hurt++; if(typeof jetSfx==='function') jetSfx('boom',.35);
  if(SHD.hurt>=SHD_HP) jetCrash('💥 Zostrelila ťa vlastná PVO'); else showMsg('⚠️ Zásah od vlastnej PVO ('+SHD.hurt+' / '+SHD_HP+')! Uhni z palebnej čiary',1800);
}
// zvuk: bzučanie najbližšieho drona a štekot najbližšieho strieľajúceho kanóna (dva stále uzly, mení sa len hlasitosť)
function shdSound(){
  if(!audio.ctx) return; const c=audio.ctx; let Q=SHD.snd;
  if(!Q){ if(!SHD.on) return; Q=SHD.snd={}; const o=c.createOscillator(), f=c.createBiquadFilter(); o.type='sawtooth'; o.frequency.value=88; f.type='lowpass'; f.frequency.value=620; Q.b=c.createGain(); Q.b.gain.value=0; o.connect(f); f.connect(Q.b); Q.b.connect(audio.master); o.start(); Q.o=o;
    const n=c.sampleRate, b=c.createBuffer(1,n,n), d=b.getChannelData(0); for(let i=0;i<n;i++){ const t=(i/n*16)%1; d[i]=(Math.random()*2-1)*Math.exp(-t*7); }   // 16 rán za sekundu
    const s=c.createBufferSource(), g=c.createBiquadFilter(); s.buffer=b; s.loop=true; g.type='lowpass'; g.frequency.value=900; Q.g=c.createGain(); Q.g.gain.value=0; s.connect(g); g.connect(Q.g); Q.g.connect(audio.master); s.start(); }
  let db=1e9, dg=1e9; if(SHD.on && state==='drive' && !audio.muted){ for(const S of SHD.list) if(S.alive && !S.kal) db=Math.min(db,S.pos.distanceTo(camera.position)); for(const G of SHD.guns) if(G.fire) dg=Math.min(dg,Math.hypot(G.x-camera.position.x,G.y-camera.position.y,G.z-camera.position.z)); }
  Q.b.gain.setTargetAtTime(db<900? .10*(1-db/900) : 0,c.currentTime,.1); Q.g.gain.setTargetAtTime(dg<3500? .5*(1-dg/3500)**2 : 0,c.currentTime,.03);
}

/* ---------- misia ---------- */
MIS_RUN.shahed={
  start(){ shdBuild(); shdClear(); samFxInit(); shdSpawn(); Object.assign(MIS,{ step:'air', me:0, meK:0, zu:0, city:0, deb:0, warnT:0 });
    misSiren(); misSay('🚨 Nočný nálet na Levice! Zostreľ drony a strely skôr, než doletia nad mesto',5000); },
  step(dt){
    if(MIS.city>=SHD_MAXHIT) return misFail('Mesto zasiahnuté '+MIS.city+'-krát');
    if(MIS.step==='air'){
      if(SHD.warn && (MIS.warnT-=dt)<=0){ MIS.warnT=1.1; jetWarnTone([740,560],.09,.06); }
      if(!shdLeft()){ MIS.step='home'; misSay('Obloha je čistá. Vráť sa na letisko',4000); } }
    else if(misParked()){ const sL=misLandScore(20), v=Math.max(0,MIS.me*8+MIS.meK*12+MIS.zu*4-MIS.deb*2+sL);
      misWin(v,v>=100? 3 : v>=65? 2 : 1,['Shahedy '+MIS.me+' (po 8 b) · Kalibry '+MIS.meK+' (po 12 b)','ZU-23 '+MIS.zu+' (po 4 b) · zásahy mesta '+MIS.city,(MIS.deb? 'trosky na mesto −'+MIS.deb*2+' · ' : '')+'pristátie '+sL+' / 20']); }
  },
  hud(){ if(MIS.step==='home') return ['Pristaň na letisku a zastav','k letisku '+misKm(misHomeD())];
    let n=null, d=1e9; for(const S of SHD.list) if(S.alive){ const q=Math.hypot(S.tx-S.pos.x,S.tz-S.pos.z)/S.V; if(q<d){ d=q; n=S; } }   // ktorý dopadne prvý
    return [SHD.warn? '⚠️ Uhni! Si v paľbe vlastnej PVO' : 'Zostreľ drony a strely pred mestom','zostáva '+shdLeft()+' / '+SHD.list.length+' · zásahy mesta '+MIS.city+' / '+SHD_MAXHIT,(n? (n.kal? 'Kalibr' : 'Shahed')+' o '+Math.ceil(d)+' s: '+n.tn : 'ďalšia vlna je na ceste')+(SHD.hurt? ' · poškodenie '+SHD.hurt+' / '+SHD_HP : '')]; },
  marks(){ if(MIS.step==='home') return [misHomeMark()]; const L=SHD.list.filter(S=>S.alive).sort((a,b)=>a.pos.distanceToSquared(JET.pos)-b.pos.distanceToSquared(JET.pos)).slice(0,4).map((S,i)=>({ p:S.pos, t:S.kal? 'KALIBR' : i? '' : 'SHAHED', c:S.kal? '#ffb02e' : '#ff4a3a' }));
    for(const G of SHD.guns) if(G.fire && Math.hypot(G.x-JET.pos.x,G.z-JET.pos.z)<3500) L.push({ p:new THREE.Vector3(G.x,G.y+3,G.z), t:'ZU-23', c:'#7fd4ff' }); return L; }
};
// mapy: dosah kanónov (modré kruhy) a všetky drony
function shdMapDraw(g,s){
  g.lineWidth=1; for(const G of SHD.guns){ const x=(G.x-car.x)*s, z=(G.z-car.z)*s; g.fillStyle=G.fire? 'rgba(60,150,230,.20)' : 'rgba(60,150,230,.08)'; g.strokeStyle='rgba(30,110,190,.7)'; g.beginPath(); g.arc(x,z,SHD_ZU.range*s,0,Math.PI*2); g.fill(); g.stroke(); g.fillStyle='#1f6fb8'; g.fillRect(x-2.5,z-2.5,5,5); }
  for(const S of SHD.list) if(S.alive){ g.fillStyle=S.kal? '#ff9d00' : '#e03020'; g.beginPath(); g.arc((S.pos.x-car.x)*s,(S.pos.z-car.z)*s,3,0,Math.PI*2); g.fill(); }
}
