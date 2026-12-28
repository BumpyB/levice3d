'use strict';
// Levice 3D – záchranári: sanitka k zraneným chodcom, hasiči k rozbitým a horiacim autám
/* Udalosti:
   – med:  chodec zrazený nad ~50 km/h (rescueHurt z knock, peds.js) alebo postrelený (footKnockPed, onfoot.js) ostane ležať;
           sanitka zastaví pri ňom, dvaja záchranári prídu s nosidlami, ošetria ho, naložia a odvezú (najviac 3 naraz),
   – fire: auto po tvrdej zrážke (trafficKnockStep, traffic.js) alebo zničené streľbou (footHitVeh) ostane ako vrak a horí;
           hasiči ho uhasia prúdmi vody. Bez hasičov dohorí samo.
   Vozidlá (po jednom z druhu) idú po lomenej čiare trasy v pravom pruhu so sirénou; NPC autá im uhýbajú (rescueYield).
   Pri stíhačke, v menu a počas pretekov sa nič nové nespúšťa. Vzhľad vozidiel, rýchlosti, časy a prahy sú herný odhad. */
const RES_N=4;                                     // miesta v dave (person.js) za policajtmi: 2 záchranári + 2 hasiči
const RESCUE={ G:null, U:{}, inc:[], wrecks:[], fx:[], water:[], ok:false, T:{ med:'🚑', fire:'🚒' } };
const RES_HURT_V=14, RES_CRASH_V=14, RES_BURN_V=20, RES_WRECK_MAX=3;      // m/s: zranenie, vyradenie auta, horí naplno
const RES_VMAX=21, RES_DEF={
  med:{ hl:2.75, hw:1.0, ht:2.6, stop:8, glow:0x3a6bff, msg:'🚑 Záchranka je na ceste' },
  fire:{ hl:3.9, hw:1.25, ht:3.1, stop:13, glow:0x3a6bff, msg:'🚒 Hasiči sú na ceste' } };

/* ---------- modely ---------- */
// počiatok = stred vozidla na zemi, predok +z; materiály podľa druhu spoločné
function rescueModel(kind){
  const G=new THREE.Group(), P=farmParts(), D=RES_DEF[kind], med=kind==='med';
  const body=farmMat(med? 0xf2d21b : 0xc3161c), white=farmMat(0xf1f1ec), dark=farmMat(0x1a1c1f), glass=farmMat(0x22303a,{ name:'glass' }), grey=farmMat(0x8d9399),
        bl=farmMat(0x2550c8,{ emissive:0x2f62ff, emissiveIntensity:.2 }), br=bl.clone(), tail=farmMat(0x8f1414,{ emissive:0xa01a1c, emissiveIntensity:.4 }), head=farmMat(0xf4f0de,{ emissive:0xf4ecd0, emissiveIntensity:.5 });
  for(const m of [bl,br,tail,head]) m.userData.glow=true;
  const decal=(w,h,x,y,z,side,W,H,draw)=>G.add(farmDecal(farmTextTex(W,H,draw),w,h,x,y,z,side));
  const txt=(g,t,x,y,fs,col)=>{ g.fillStyle=col; g.font='900 '+fs+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,x,y); };
  let zf, zr, wr, wx;
  if(med){   // dodávka so zvýšenou strechou
    zf=1.75; zr=-1.65; wr=.35; wx=.86;
    P.box(body,1.96,1.75,4.0,0,1.42,-.72); P.box(body,1.8,.28,3.7,0,2.42,-.78);                       // skriňa, strecha
    P.box(body,1.94,.72,1.5,0,.9,1.98); P.box(body,1.86,.1,.75,0,1.3,2.25,.25);                       // predok, kapota
    P.box(glass,1.74,.95,.08,0,1.75,1.62,-.5); P.box(body,1.8,.1,.9,0,2.2,1.05);                      // čelné sklo
    for(const s of [-1,1]){ P.box(glass,.04,.55,.8,s*.985,1.72,.85); P.box(dark,.12,.22,.16,s*1.1,1.5,1.45); P.box(white,.02,.1,3.8,s*.985,1.02,-.7); }
    P.box(dark,1.96,.3,.12,0,.52,2.72); P.box(dark,1.96,.25,.1,0,.5,-2.73); P.box(glass,1.5,.6,.04,0,1.75,-2.735); P.box(dark,.03,1.6,.03,0,1.4,-2.74);
    for(const s of [-1,1]){ P.box(head,.36,.2,.06,s*.7,.98,2.74); P.box(tail,.14,.42,.05,s*.88,1.15,-2.74); }
    P.box(white,1.3,.1,.32,0,2.6,.75); P.box(bl,.5,.16,.28,.36,2.72,.75); P.box(br,.5,.16,.28,-.36,2.72,.75);
    for(const s of [-1,1]){ decal(2.9,1.0,s*.99,1.35,-1.1,s,580,200,(g,w,h)=>{ g.fillStyle='#c8201f'; for(let i=0;i<10;i++) g.fillRect(i*w/10+(0),h*.66,w/20,h*.3);   // pruh z červených polí
        txt(g,'AMBULANCIA',w/2,h*.32,84,'#c8201f'); });
      decal(.8,.4,s*.99,2.4,-.6,s,200,100,(g,w,h)=>txt(g,'155',w/2,h/2,90,'#c8201f')); }
    { const d=farmDecal(farmTextTex(400,60,(g,w,h)=>{ g.translate(w,0); g.scale(-1,1); txt(g,'AMBULANCIA',w/2,h/2,52,'#c8201f'); }),1.25,.19,0,1.12,2.745,0); G.add(d); }   // zrkadlovo – číta sa v spätnom zrkadle
  }else{   // cisternová striekačka
    zf=2.35; zr=-1.95; wr=.52; wx=1.02;
    P.box(dark,1.0,.3,7.2,0,.75,-.1);                                                                  // rám
    P.box(body,2.46,1.75,2.1,0,1.95,2.75); P.box(body,2.3,.16,1.9,0,2.88,2.72); P.box(white,2.5,.34,2.14,0,1.22,2.75);   // kabína
    P.box(glass,2.2,.85,.06,0,2.2,3.81); P.box(dark,2.5,.34,.16,0,.72,3.84);
    for(const s of [-1,1]){ P.box(glass,.04,.72,.8,s*1.235,2.2,3.0); P.box(glass,.04,.72,.62,s*1.235,2.2,2.15); P.box(dark,.14,.5,.2,s*1.38,2.1,3.65); }
    P.box(body,2.5,2.05,4.9,0,1.95,-1.3); P.box(grey,2.4,.1,4.8,0,3.02,-1.3); P.box(white,2.54,.3,4.94,0,1.18,-1.3);       // nadstavba
    for(const s of [-1,1]) for(const z of [.15,-1.3,-2.75]){ P.box(grey,.04,1.25,1.25,s*1.255,2.12,z); for(let k=0;k<5;k++) P.box(dark,.05,.015,1.2,s*1.262,1.65+k*.24,z); }   // roletky
    P.box(grey,1.6,1.3,.05,0,2.0,-3.765); P.box(dark,2.5,.25,.12,0,.62,-3.8);
    for(const s of [-1,1]){ P.rod(grey,.035,[s*.3,3.22,1.1],[s*.3,3.22,-3.6]); P.box(head,.34,.22,.06,s*.9,1.2,3.83); P.box(tail,.16,.36,.05,s*1.08,1.1,-3.79); P.box(dark,.05,.5,.9,s*1.16,.72,zf); }
    for(let k=0;k<13;k++) P.rod(grey,.022,[-.3,3.22,1.0-k*.37],[.3,3.22,1.0-k*.37]);                  // rebrík na streche
    P.cyl(dark,.1,.1,.5,10,.75,3.2,-3.0,0,0,Math.PI/2);
    P.box(white,1.9,.1,.34,0,3.01,3.0); P.box(bl,.62,.2,.32,.62,3.14,3.0); P.box(br,.62,.2,.32,-.62,3.14,3.0);
    for(const s of [-1,1]) decal(1.9,.34,s*1.275,1.18,2.7,s,380,68,(g,w,h)=>txt(g,'HASIČI',w/2,h/2,60,'#c3161c'));
    for(const s of [-1,1]) decal(.7,.35,s*1.275,1.18,-3.2,s,140,70,(g,w,h)=>txt(g,'150',w/2,h/2,62,'#c3161c'));
    decal(1.5,.3,0,1.62,3.812,0,300,60,(g,w,h)=>txt(g,'HASIČI',w/2,h/2,54,'#ffffff'));
  }
  G.add(P.build());
  const tire=farmTireMat(), wheels=[], steer=[];
  for(const [z,f] of [[zf,1],[zr,0]]) for(const s of [-1,1]){ const W=farmParts(); W.cyl(tire,wr,wr,med? .24 : .34,20,0,0,0,0,0,Math.PI/2); W.cyl(med? white : grey,wr*.58,wr*.58,med? .26 : .36,14,0,0,0,0,0,Math.PI/2);
    for(let k=0;k<5;k++){ const a=k/5*Math.PI*2; W.cyl(dark,.03,.03,med? .28 : .38,6,0,Math.cos(a)*wr*.36,Math.sin(a)*wr*.36,0,0,Math.PI/2); }
    const w=W.build(), h=new THREE.Group(); h.position.set(s*wx,wr,z); h.add(w); G.add(h); wheels.push(w); if(f) steer.push(h); }
  G.traverse(o=>{ if(o.isMesh && !o.material.transparent) o.castShadow=true; });
  const glow=[1,-1].map(s=>{ const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:D.glow, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, fog:false })); sp.material.userData.glow=true;
    sp.scale.set(2.2,2.2,1); sp.position.set(s*(med? .36 : .62),med? 2.75 : 3.2,med? .75 : 3.0); G.add(sp); return sp; });
  dmgMark(G,med? 'm' : 'b',true,wheels); G.visible=false; scene.add(G);
  return { g:G, wheels, steer, wr, zf, zr, bl, br, glow };
}
function rescueStretcher(){   // nosidlá na kolieskach, lôžko vo výške .68 m, predok (nohy pacienta) +z
  const P=farmParts(), fr=farmMat(0xd9dcdf), pad=farmMat(0xd9622b), w=farmMat(0x202226);
  P.box(pad,.56,.09,1.95,0,.66,0); P.box(farmMat(0xf3f3ef),.46,.08,.34,0,.73,-.78);
  for(const s of [-1,1]){ P.rod(fr,.02,[s*.3,.64,1.25],[s*.3,.64,-1.25]); P.rod(fr,.018,[s*.26,.62,.7],[s*.26,.1,-.55]); P.rod(fr,.018,[s*.26,.62,-.7],[s*.26,.1,.55]);
    for(const z of [-.55,.55]) P.cyl(w,.07,.07,.04,10,s*.26,.07,z,0,0,Math.PI/2); }
  const g=P.build(); g.visible=false; scene.add(g); return g;
}
function rescueInit(){   // pri štarte – modely vopred, nech sa hra pri prvom výjazde nezasekne
  if(RESCUE.ok || typeof THREE==='undefined' || !WORLD || !WORLD.roads) return;
  let k=PED_N+PAX_N+CYC_N+COP_N;
  for(const kind of ['med','fire']){ const D=RES_DEF[kind], U=Object.assign(rescueModel(kind),{ kind, hl:D.hl, hw:D.hw, ht:D.ht, st:'off', x:0, z:0, y:0, h:0, v:0, crew:[], siren:null, hits:0 }); U.slots=[k++,k++]; RESCUE.U[kind]=U; }
  RESCUE.str=rescueStretcher();
  // prúdy vody: kvapky na parabole; hadice: tenké valce po zemi
  const wm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xdcecf7, transparent:true, opacity:.55, depthWrite:false }), hm=farmMat(0xd8c9a0);
  const hg=new THREE.CylinderGeometry(.045,.045,1,6); hg.rotateX(Math.PI/2); hg.translate(0,0,.5);
  for(let i=0;i<2;i++){ const L=[]; for(let j=0;j<18;j++){ const s=new THREE.Sprite(wm); s.visible=false; scene.add(s); L.push(s); } const hose=new THREE.Mesh(hg,hm); hose.visible=false; scene.add(hose); RESCUE.water.push({ L, hose }); }
  rescueGraph();                                   // ~60 ms – radšej pri načítaní ako pri prvej nehode
  RESCUE.ok=true;
}
// graf ciest pre vozidlá (aj obslužné, obojsmerne – záchranári smú aj proti jednosmerke)
function rescueGraph(){ return RESCUE.G||(RESCUE.G=buildRoadGraph(r=>(RANK[r.hw]??9)<=7)); }
function rescueBusy(){ return state==='menu' || state==='dev' || JET.on || RACE.phase==='count' || RACE.phase==='run'; }

/* ---------- udalosti ---------- */
// zrazený chodec: má ostať zranený ležať? (volá knock – peds.js)
function rescueHurt(p,sp){
  if(!RESCUE.ok || rescueBusy() || sp<RES_HURT_V || RESCUE.inc.filter(I=>I.kind==='med').length>=5 || Math.random()>.6) return;
  p.inj=true; rescueCall('med',p);
}
function rescueCall(kind,o){
  if(!RESCUE.ok || rescueBusy() || RESCUE.inc.some(I=>I.o===o)) return;
  RESCUE.inc.push({ kind, o, t:0, wait:rnd(2.5,4.5), tries:0 });
}
function rescueLive(I){ const o=I.o; return I.kind==='fire'? RESCUE.wrecks.includes(o) && o.fire>0 : o.active && (o.st==='down' || o.st==='fly') && !!(o.inj || o.shot); }
function rescueDrop(I){ const i=RESCUE.inc.indexOf(I); if(i>=0) RESCUE.inc.splice(i,1); if(I.kind==='med' && I.o.inj && !I.o.shot && I.o.st==='down'){ I.o.inj=false; I.o.t=rnd(.5,3); } }   // nikto neprišiel – zranený vstane sám
function rescueReset(){ for(const k in RESCUE.U) rescueOff(RESCUE.U[k]); for(const I of RESCUE.inc.slice()) rescueDrop(I); while(RESCUE.wrecks.length) rescueWreckRemove(RESCUE.wrecks[0]); }

/* ---------- vraky a oheň ---------- */
// vrak = kópia práve zobrazeného vozidla s vlastnými materiálmi, ktoré ohňom sčernejú
function rescueWreck(groups,B,fire){
  if(!RESCUE.ok || rescueBusy()) return null;
  if(RESCUE.wrecks.length>=RES_WRECK_MAX){ const old=RESCUE.wrecks.filter(W=>W.fire<=0).sort((a,b)=>Math.hypot(b.x-car.x,b.z-car.z)-Math.hypot(a.x-car.x,a.z-car.z))[0]; if(!old) return null; rescueWreckRemove(old); }
  const g=new THREE.Group(), mats=new Map();
  for(const s of groups){ const c=s.clone(true); c.visible=true; g.add(c); }
  const del=[]; g.traverse(o=>{ if(o.isSprite || (o!==g && !o.visible)){ del.push(o); return; } if(!o.isMesh) return;
    const own=m=>{ let c=mats.get(m); if(!c){ c=m.clone(); c.userData=Object.assign({},m.userData,{ shared:false }); mats.set(m,c); } return c; };
    o.material=Array.isArray(o.material)? o.material.map(own) : own(o.material); });
  for(const o of del) if(o.parent) o.parent.remove(o);
  scene.add(g);
  const M=[...mats.values()].map(m=>({ m, c:m.color? m.color.clone() : null, e:m.emissiveIntensity, v:m.envMapIntensity }));
  for(const q of M) if(q.e!==undefined) q.m.emissiveIntensity=0;
  const W={ g, M, x:B.x, z:B.z, y:B.y, h:B.h, hl:B.hl, hw:B.hw, ht:B.ht||1.5, fire, burn:0, t:0, steam:0 };
  W.fx=RESCUE.fx.find(F=>!F.W)||rescueFireFx(); W.fx.W=W;
  RESCUE.wrecks.push(W); if(!(STO.on && STO.M && STO.M.noRescue)) rescueCall('fire',W); return W;
}
function rescueFireFx(){
  const F={ W:null, fl:[], sm:[] }, add=(L,n,o)=>{ for(let i=0;i<n;i++){ const m=new THREE.SpriteMaterial(Object.assign({ map:jetPuffTex(), transparent:true, depthWrite:false },o)); if(o.blending) m.userData.glow=true; const s=new THREE.Sprite(m); s.visible=false; s.userData={ p:(i+Math.random()*.6)/n, a:Math.random()*7, k:.7+Math.random()*.6 }; scene.add(s); L.push(s); } };
  add(F.fl,9,{ color:0xff8a2a, blending:THREE.AdditiveBlending, fog:false }); add(F.sm,9,{ color:0x2c2a29 }); RESCUE.fx.push(F); return F;
}
function rescueWreckRemove(W){ const i=RESCUE.wrecks.indexOf(W); if(i>=0) RESCUE.wrecks.splice(i,1); scene.remove(W.g); for(const q of W.M) q.m.dispose(); for(const s of W.fx.fl.concat(W.fx.sm)) s.visible=false; W.fx.W=null; }
function rescueWreckStep(W,dt){
  W.t+=dt; const now=performance.now()/1000, f=W.fire;
  if(f>0){ W.burn=Math.min(1,W.burn+dt*.12*f); if(W.t>75) W.fire=Math.max(0,f-dt*.04); if(W.fire<=0) W.steam=6; }   // bez hasičov dohorí asi po 100 s
  else W.steam=Math.max(0,W.steam-dt);
  for(const q of W.M){ if(q.c){ const k=1-W.burn*.88; q.m.color.setRGB(q.c.r*k,q.c.g*k,q.c.b*k); } if(q.v!==undefined) q.m.envMapIntensity=q.v*(1-W.burn*.9); }
  const fx=Math.cos(W.h), fz=Math.sin(W.h), zc=W.hl*.45, X=W.x+fx*zc, Z=W.z+fz*zc, Y=W.y+W.ht*.55, big=Math.min(1.6,W.hl/2);   // ohnisko v motore (vpredu)
  for(const s of W.fx.fl){ const u=s.userData; s.visible=f>.04; if(!s.visible) continue; const t=(now*1.5*u.k+u.p)%1, r=(.55-t*.35)*big*Math.min(1,f+.3), sz=(1.5-t*1.1)*big*(.35+f*.75);
    s.position.set(X+Math.cos(u.a)*r,Y+t*1.9*f*big,Z+Math.sin(u.a)*r); s.scale.set(sz,sz*1.25,1); s.material.opacity=(1-t)*.85; s.material.color.setHSL(.04+.07*(1-t),1,.55); }
  const sm=f>0? .35+f*.4 : W.steam>0? .5*Math.min(1,W.steam/3) : 0;
  for(const s of W.fx.sm){ const u=s.userData; s.visible=sm>.02; if(!s.visible) continue; const t=(now*.28*u.k+u.p)%1, sz=(.9+t*4.2)*big;
    s.position.set(X+Math.cos(u.a)*.4+t*t*2.2,Y+.5+t*7*big,Z+Math.sin(u.a)*.4); s.scale.set(sz,sz,1); s.material.opacity=sm*Math.sin(Math.PI*Math.min(1,t*1.02)); s.material.color.setHex(f>0? (W.wet? 0xa9adb0 : 0x2c2a29) : 0xd5dadd); }   // hasenie a para: svetlý dym
}
// rozbité NPC auto dobrzdilo po tvrdej zrážke (trafficKnockStep) → vrak; true = premávka ho má odstrániť
function rescueCrash(C){
  const v=C.crashV||0; C.crashV=0; if(v<RES_CRASH_V || C.rival || C.park) return false;
  const W=rescueWreck([C.g],{ x:C.x, z:C.z, y:C.y, h:C.h, hl:C.hl, hw:C.hw },v>=RES_BURN_V? 1 : .45); if(!W) return false;
  showMsg(v>=RES_BURN_V? '🔥 Auto začalo horieť!' : '💨 Z rozbitého auta sa dymí',1800); return true;
}
// vozidlo zničené streľbou pešo (footHitVeh) – ostane po ňom horiaci vrak
function rescueShot(b){
  const o=b.o; let g=null, B=b;
  if(b.kind==='traffic') g=[o.g]; else if(b.kind==='police') g=[o.K.group]; else if(b.kind==='bus') g=[o.mesh]; else if(b.kind==='rescue') g=[o.g];
  else if(b.kind==='truck'){ g=[o.g,o.tg]; B={ x:o.mx, z:o.mz, y:o.y, h:o.hT, hl:TRV.HL, hw:TRV.HW, ht:3.4 }; }
  if(g) rescueWreck(g,B,1);
}

/* ---------- trasa a výjazd ---------- */
// cieľ: najbližší bod vozovky; štart: uzol 170–380 m od udalosti, kde vozidlo hráč nevidí
function rescueRoadPoint(x,z){
  let b=null; for(let R=0;R<=60 && !b;R+=30) for(const [a,c] of R? [[R,0],[-R,0],[0,R],[0,-R]] : [[0,0]]) for(const s of WORLD.roadGrid.query(x+a,z+c,[])){ if(!s.road || (RANK[s.road.hw]??9)>7) continue; const q=segClosest(x,z,s.ax,s.az,s.bx,s.bz); if(!b || q.d<b.d) b={ x:q.x, z:q.z, d:q.d }; }
  return b && b.d<55? b : null;
}
function rescueSeen(x,z,far){ const cp=camera.position, dx=x-cp.x, dz=z-cp.z, d=Math.hypot(dx,dz); if(d>(far||300)) return false; if(d<25) return true;
  const e=camera.matrixWorld.elements, c=-(dx*e[8]+dz*e[10])/d; return c>.25 && !losBlocked(cp.x,cp.z,x,z); }
function rescueTrack(pts){   // lomená čiara → body so staničením c a najvyššou rýchlosťou v zákrute
  const P=[]; for(const q of pts){ const p=P[P.length-1], d=p? Math.hypot(q.x-p.x,q.z-p.z) : 0; if(p && d<.4) continue; P.push({ x:q.x, z:q.z, c:p? p.c+d : 0, vm:99 }); }
  for(let i=1;i<P.length-1;i++){ const a=Math.abs(angWrap(Math.atan2(P[i+1].z-P[i].z,P[i+1].x-P[i].x)-Math.atan2(P[i].z-P[i-1].z,P[i].x-P[i-1].x))); if(a>.15) P[i].vm=Math.max(4,13*(1-a/1.9)); }
  return P;
}
function rescueDispatch(I){
  const U=RESCUE.U[I.kind], G=rescueGraph(), T=rescueRoadPoint(I.o.x,I.o.z); if(!T) return false;
  const near=[]; for(let i=0;i<G.X.length;i++){ const d=Math.hypot(G.X[i]-T.x,G.Z[i]-T.z); if(d>170 && d<380 && G.adj[i].length && !rescueSeen(G.X[i],G.Z[i],340)) near.push(i); }
  const e=nearestNode(T.x,T.z,G); if(e<0) return false;
  for(let k=0;k<6 && near.length;k++){ const n=near[(Math.random()*near.length)|0], path=roadPath(n,e,G,6000); if(!path || path.length<2) continue;
    let pts=path.map(i=>({ x:G.X[i], z:G.Z[i] }));
    // skončiť pri bode udalosti: trasa cez neho prechádza → orezať, inak ho pridať
    let cut=-1; for(let i=1;i<pts.length;i++) if(pointSegDist(T.x,T.z,pts[i-1].x,pts[i-1].z,pts[i].x,pts[i].z)<1.5){ cut=i; break; }
    if(cut>0) pts=pts.slice(0,cut); pts.push({ x:T.x, z:T.z });
    const P=rescueTrack(pts), L=P.length>1? P[P.length-1].c : 0; if(L<90 || L>1100) continue;
    Object.assign(U,{ st:'go', I, P, s:0, end:Math.max(20,L-RES_DEF[I.kind].stop), v:9, lo:1.4, loT:1.4, ovT:0, stuck:0, ghost:0, x:P[0].x, z:P[0].z, h:Math.atan2(P[1].z-P[0].z,P[1].x-P[0].x), steerA:0, crew:[], hits:0, done:0, away:0, abort:false });
    U.x-=Math.sin(U.h)*1.4; U.z+=Math.cos(U.h)*1.4; U.y=typeof roadTopH==='function'? roadTopH(P[0].x,P[0].z) : surfaceH(U.x,U.z,groundH(U.x,U.z)).h; dmgRepair(U.g); U.g.visible=true; rescuePose(U,0); rescueSiren(U,true);
    showMsg(RES_DEF[I.kind].msg,2200); return true; }
  return false;
}
function rescueOff(U){ U.st='off'; U.I=null; U.g.visible=false; rescueSiren(U,false); for(const c of U.crew) hidePed(c.k); U.crew=[];
  if(U.kind==='med') RESCUE.str.visible=false; else rescueWaterOff(); }
function rescueWaterOff(){ for(const w of RESCUE.water){ w.hose.visible=false; for(const s of w.L) s.visible=false; } }
function rescueAt(P,s){ let i=1; while(i<P.length-1 && P[i].c<s) i++; const a=P[i-1], b=P[i], t=Math.max(0,Math.min(1,(s-a.c)/((b.c-a.c)||1))), l=(b.c-a.c)||1; return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, ux:(b.x-a.x)/l, uz:(b.z-a.z)/l, i }; }
function rescuePose(U,dt){
  const c=Math.cos(U.h), s=Math.sin(U.h), hy=z=>surfaceH(U.x+c*z,U.z+s*z,U.y,2.5).h, a=hy(U.zf), b=hy(U.zr); U.y=(a+b)/2;
  U.g.position.set(U.x,U.y+ROAD_Y,U.z); U.g.rotation.set(-Math.atan2(a-b,U.zf-U.zr),Math.PI/2-U.h,0,'YXZ');
  for(const w of U.wheels) w.rotation.x+=U.v/U.wr*dt; for(const h of U.steer) h.rotation.y=-U.steerA;
  const ph=(performance.now()/1000*1.9)%1, L=ph<.1||(ph>.18&&ph<.28), R=(ph>.5&&ph<.6)||(ph>.68&&ph<.78);
  U.bl.emissiveIntensity=L? 5 : .2; U.br.emissiveIntensity=R? 5 : .2; U.glow[0].visible=L; U.glow[1].visible=R;
}
// jazda po trase do staničenia end; vráti true, keď tam stojí
function rescueDrive(U,end,dt,vmax){
  const P=U.P, rem=end-U.s; let vT=vmax; const F0=rescueAt(P,U.s);
  for(let j=F0.i;j<P.length && P[j].c-U.s<55;j++) vT=Math.min(vT,Math.sqrt(P[j].vm**2+7*Math.max(0,P[j].c-U.s)));
  vT=Math.min(vT,Math.sqrt(6*Math.max(0,rem)));
  U.ghost=Math.max(0,U.ghost-dt); U.ovT=Math.max(0,U.ovT-dt);
  let gap=1e9; if(U.ghost<=0) gap=npcProbe(U,'aa'+U.kind,U.x,U.z,U.h,U.hl,U.hw,Math.max(4,Math.min(13,U.v*.9+3)));
  if(gap<1e8){ vT=Math.min(vT,Math.max(0,(gap-1)*1.1)); if(U.ovT<=0 && gap<10){ U.loT=U.loT>0? -1.5 : 1.4; U.ovT=3; } }       // pred autom: prejde do druhého pruhu
  else if(U.ovT<=0) U.loT=1.4;
  U.v+=Math.max(-9*dt,Math.min(3.6*dt,vT-U.v)); if(U.v<.05 && vT<.3) U.v=0;
  U.s=Math.min(end,U.s+U.v*dt); U.lo+=(U.loT-U.lo)*Math.min(1,dt*1.6);
  if(U.v<.6 && rem>1) U.stuck+=dt; else U.stuck=Math.max(0,U.stuck-dt*2);
  const F=rescueAt(P,U.s), A=rescueAt(P,Math.min(P[P.length-1].c,U.s+U.hl+1.5)), k=1-Math.exp(-dt*7);
  U.x+=(F.x-F.uz*U.lo-U.x)*k; U.z+=(F.z+F.ux*U.lo-U.z)*k;
  const dx=A.x-A.uz*U.lo-U.x, dz=A.z+A.ux*U.lo-U.z, dh=dx*dx+dz*dz>1? angWrap(Math.atan2(dz,dx)-U.h) : 0;
  U.steerA+=(Math.max(-.55,Math.min(.55,dh*1.4))-U.steerA)*Math.min(1,dt*8); U.h+=dh*Math.min(1,dt*Math.min(4,U.v*.6));
  if(U.stuck>3.5){ if(rem<40 && U.st==='go') return true; U.ghost=3; U.stuck=0; }        // blízko zastaví tu, inak sa pretlačí
  return rem<.8;
}
// uhni záchranárom: NPC auto, ku ktorému sa zozadu alebo oproti blíži vozidlo so sirénou (updateTraffic)
function rescueYield(C){
  for(const k in RESCUE.U){ const U=RESCUE.U[k]; if(U.st!=='go') continue; const dx=U.x-C.x, dz=U.z-C.z; if(dx*dx+dz*dz>38*38) continue;
    const al=dx*Math.cos(C.h)+dz*Math.sin(C.h), co=Math.cos(U.h-C.h), ahead=(-dx*Math.cos(U.h)-dz*Math.sin(U.h)); if(ahead>-3 && (co>.4 && al<0 || co<-.4 && al>0)) return true; }
  return false;
}

/* ---------- siréna ---------- */
function rescueSiren(U,on){
  if(!on){ const S=U.siren; if(S){ U.siren=null; S.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.1); S.o.stop(audio.ctx.currentTime+.6); } return; }
  if(!audio.ctx || U.siren) return; const c=audio.ctx, o=c.createOscillator(), f=c.createBiquadFilter(), g=c.createGain(), pn=c.createStereoPanner? c.createStereoPanner() : null;
  o.type='sawtooth'; f.type='lowpass'; f.frequency.value=1700; g.gain.value=0; o.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); o.start(); U.siren={ o, g, pn };
}
function rescueSirenStep(U){
  const S=U.siren; if(!S) return; const t=audio.ctx.currentTime, per=U.kind==='med'? 1.6 : 4.2, u=(performance.now()/1000%per)/per, w=u<.5? u*2 : 2-u*2;   // kvílivý tón, sanitka rýchlejšie
  S.o.frequency.setTargetAtTime((U.kind==='med'? 620 : 480)+w*(U.kind==='med'? 620 : 560),t,.03);
  const dx=U.x-car.x, dz=U.z-car.z, d=Math.hypot(dx,dz);
  S.g.gain.setTargetAtTime(state==='drive' && !audio.muted && U.st==='go'? .03*Math.min(1,24/(d+8)) : 0,t,.12);
  if(S.pn) S.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,(-dx*Math.sin(car.h)+dz*Math.cos(car.h))/(d+1)*.8)),t,.1);
}

/* ---------- posádka ---------- */
function resDoor(U,i){   // dvere kabíny; pri stene domu tie na druhej strane
  const c=Math.cos(U.h), s=Math.sin(U.h), f=U.zf-.6, at=k=>{ const w=(k? 1 : -1)*(U.hw+.55); return { x:U.x+c*f-s*w, z:U.z+s*f+c*w }; };
  const D=at(i); return copBlocked(D.x,D.z)? at(1-i) : D; }
function rescueDeploy(U){
  const med=U.kind==='med'; U.crew=[];
  for(let i=0;i<2;i++){ const D=resDoor(U,i), k=U.slots[i];
    PRS.rec[k].L=med? prsLook({ shirt:0xc5281f, pants:0xb8251d, skin:pick(SKIN_VILLAGE), hair:pick(HAIR), shoe:0x1c1d20, vest:0xe9e23a, fem:i===1, torso:i? 'torsoF' : 'torsoM', hs:i? 'hairB' : 'hairS' })
      : prsLook({ shirt:0x20242c, pants:0x20242c, skin:pick(SKIN_VILLAGE), hair:0x2a1d14, shoe:0x111111, torso:'torsoJ', vest:0x2c3038, cap:0xe8d23c });      // odev – odhad
    U.crew.push({ k, i, U, active:true, x:D.x, z:D.z, y:0, gy:undefined, vx:0, vz:0, vy:0, h:U.h, ph:Math.random()*7, sw:0, st:'walk', armS:.06, tilt:0, spin:0, sc:rnd(.98,1.05), wd:1.06, lang:'sk', side:i? 1 : -1, t:0 }); }
}
// pretína úsečka obdĺžnik B zväčšený o m?
function resSegBox(ax,az,bx,bz,B,m){
  const c=Math.cos(B.h), s=Math.sin(B.h), p=[(ax-B.x)*c+(az-B.z)*s,-(ax-B.x)*s+(az-B.z)*c], q=[(bx-B.x)*c+(bz-B.z)*s,-(bx-B.x)*s+(bz-B.z)*c], h=[B.hl+m,B.hw+m]; let t0=0, t1=1;
  for(let i=0;i<2;i++){ const d=q[i]-p[i]; if(Math.abs(d)<1e-6){ if(Math.abs(p[i])>h[i]) return false; continue; } let a=(-h[i]-p[i])/d, b=(h[i]-p[i])/d; if(a>b) [a,b]=[b,a]; t0=Math.max(t0,a); t1=Math.min(t1,b); if(t0>t1) return false; }
  return true;
}
// krok k bodu okolo vozidla záchranárov a vraku (cez rohy obdĺžnika); true = je tam. c.t stráži, aby sa niekde nezasekol
function resWalk(c,tx,tz,v,dt,boxes,m){
  const d=Math.hypot(tx-c.x,tz-c.z); if(d<.25){ c.t=0; c.mv=false; return true; }
  c.t+=dt; if(c.t>15){ c.x=tx; c.z=tz; c.t=0; return true; }
  if(d<1.1 && !boxes.some(B=>resSegBox(c.x,c.z,tx,tz,B,.05))){ const k=Math.min(1,v*dt/d); c.x+=(tx-c.x)*k; c.z+=(tz-c.z)*k; c.h+=angWrap(Math.atan2(tz-c.z,tx-c.x)-c.h)*Math.min(1,dt*10); c.mv=true; c.mvV=v; return false; }   // posledný meter priamo (copWalk sa pri stene cieľu vyhýba)
  m=m||.35; let gx=tx, gz=tz;
  for(const B of boxes){ if(!resSegBox(c.x,c.z,tx,tz,B,m)) continue;
    const co=Math.cos(B.h), si=Math.sin(B.h), a=B.hl+m+.25, b=B.hw+m+.25; let bs=1e9;
    for(const [l,w] of [[a,b],[a,-b],[-a,b],[-a,-b]]){ const x=B.x+co*l-si*w, z=B.z+si*l+co*w, dc=Math.hypot(x-c.x,z-c.z); if(dc<.08) continue;
      const s=dc+Math.hypot(tx-x,tz-z)+(resSegBox(c.x,c.z,x,z,B,m)? 50 : 0)+(resSegBox(x,z,tx,tz,B,m)? 8 : 0); if(s<bs){ bs=s; gx=x; gz=z; } }
    break; }
  v=Math.min(v,Math.hypot(gx-c.x,gz-c.z)/Math.max(dt,.001)); c.mv=copWalk(c,gx,gz,v,dt); c.mvV=v; return false;
}
function resAnim(c,dt){   // krok a kreslenie; c.pose: kneel | carry | hose
  const v=c.mv? c.mvV||1.5 : 0, run=v>2.6; c.ph+=v*dt/(run? 1.9 : 1.25)*Math.PI; c.sw+=(Math.sin(c.ph)*(v>.1? (run? .85 : .5) : 0)-c.sw)*Math.min(1,dt*14);
  if(c.st!=='fly' && c.st!=='down') c.st=run? 'run' : 'walk';
  drawPed(c); const q=PRS.rec[c.k].q;
  if(c.pose==='kneel'){ PRS.rec[c.k].B.elements[13]-=.42*c.sc; q.lL=-1.5; q.kL=1.5; q.lR=.12; q.kR=1.45; q.lean=.55; const w=Math.sin(performance.now()/170+c.k)*.12; q.aL=-1.0+w; q.aR=-1.0-w; q.eL=q.eR=-.35; q.hy=0; q.hx=.25; }   // kľačí na jednom kolene
  else if(c.pose==='carry'){ q.aL=q.aR=c.rear? .42 : -.42; q.eL=q.eR=-.25; q.sL=.12; q.sR=-.12; q.hy=0; }
  else if(c.pose==='hose'){ q.aL=-1.15; q.aR=-.85; q.eL=-.35; q.eR=-.9; q.sL=-.35; q.sR=.1; q.lean=.12; q.hy=0; }
  c.mv=false;
}
function resKnock(c,dir,k){ c.shot=k>=1; c.pose=null; Object.assign(c,{ st:'fly', vx:dir.x*2.2*k, vz:dir.z*2.2*k, vy:1.6*k, y:Math.max(c.y,.05), spin:rnd(-1.5,1.5)*k, h:Math.atan2(-dir.z,-dir.x) }); c.U.abort=true; }   // kolega to vzdá a odíde
function rescueHumans(L){ if(RESCUE.ok) for(const k in RESCUE.U) for(const c of RESCUE.U[k].crew) if(c.active && c.gy!==undefined && c.st!=='fly' && c.st!=='down') L.push({ x:c.x, z:c.z, y:c.gy+ROAD_Y+c.y, ht:1.85*c.sc, who:k==='med'? 'záchranár' : 'hasič', hit:(d,q)=>resKnock(c,d,q) }); }

/* ---------- práca na mieste ---------- */
function rescueMedStep(U,dt){
  const S=RESCUE.str, [A,B]=U.crew, I=U.I, p=I && I.o, box=[U], c=Math.cos(U.h), s=Math.sin(U.h), R={ x:U.x-c*(U.hl+1.6), z:U.z-s*(U.hl+1.6) };
  if(U.ph!=='load' && !rescueLive(I)){ U.ph='next'; }                              // pacient zmizol (hráč odišiel ďaleko)
  if(U.ph==='walk'){   // nosidlá tlačí prvý, druhý ide vedľa
    const hx=-Math.cos(p.h), hz=-Math.sin(p.h), mx=p.x+hx*.9, mz=p.z+hz*.9, nx=-hz, nz=hx, sd=((U.x-mx)*nx+(U.z-mz)*nz)>=0? 1 : -1;
    const a=resWalk(A,mx+nx*sd*.62,mz+nz*sd*.62,2.4,dt,box), b=resWalk(B,mx-nx*sd*.62,mz-nz*sd*.62,2.4,dt,box);
    U.sx=A.x+Math.cos(A.h)*1.35; U.sz=A.z+Math.sin(A.h)*1.35; U.sh=A.h; A.pose='carry';
    if(a){ A.pose='kneel'; A.h=Math.atan2(mz-A.z,mx-A.x); U.sx=mx+nx*sd*1.45; U.sz=mz+nz*sd*1.45; U.sh=p.h; } if(b){ B.pose='kneel'; B.h=Math.atan2(mz-B.z,mx-B.x); }
    if(a && b){ U.ph='treat'; U.t=0; say(A,pick(['Počujete ma?','Nehýbte sa, pomôžeme vám.','Dýcha, berieme ho!'])); }
  }else if(U.ph==='treat'){ U.t+=dt; if(U.t>6){ U.ph='lift'; U.t=0; U.px=p.x; U.pz=p.z; A.pose=B.pose='carry'; } }
  else if(U.ph==='lift'){ U.t+=dt; const k=Math.min(1,U.t/1.2), e=k*k*(3-2*k), tx=U.sx+Math.cos(U.sh)*.88, tz=U.sz+Math.sin(U.sh)*.88; p.x=U.px+(tx-U.px)*e; p.z=U.pz+(tz-U.pz)*e; p.y=.66*e; p.vy=0; if(k>=1){ U.ph='carry'; U.S={ x:U.sx, z:U.sz, h:U.sh, side:1, t:0 }; } }
  else if(U.ph==='carry'){ const T=U.S, ok=resWalk(T,R.x,R.z,1.7,dt,box,.9); U.sx=T.x; U.sz=T.z; U.sh=T.h;
    for(const [q,d] of [[A,1.45],[B,-1.45]]){ q.x=T.x+Math.cos(T.h)*d; q.z=T.z+Math.sin(T.h)*d; q.h=T.h; q.mv=!ok; q.mvV=1.7; q.rear=d>0; q.pose='carry'; }
    p.x=T.x+Math.cos(T.h)*.88; p.z=T.z+Math.sin(T.h)*.88; p.h=T.h; p.y=.66; p.vy=0;
    if(ok){ U.ph='load'; U.t=0; p.inj=false; p.shot=false; p.active=false; hidePed(p.k); U.done++; RESCUE.inc.splice(RESCUE.inc.indexOf(I),1); U.I=null; thud(.15,'door'); } }
  else if(U.ph==='load'){ U.t+=dt; if(U.t>1.2) U.ph='next'; }
  if(U.ph==='next'){ A.rear=B.rear=false; A.pose=B.pose=null; if(U.I && !rescueLive(U.I)) rescueDrop(U.I);
    // ďalší zranený nablízku (do 45 m), najviac traja v sanitke
    const N=U.done<3? RESCUE.inc.find(J=>J.kind==='med' && rescueLive(J) && J.o.st==='down' && Math.hypot(J.o.x-U.x,J.o.z-U.z)<45) : null;
    if(N){ U.I=N; U.ph='walk'; A.t=B.t=0; } else return true; }
  S.visible=U.ph!=='load'; S.position.set(U.sx,surfaceH(U.sx,U.sz,U.y).h+ROAD_Y,U.sz); S.rotation.y=Math.PI/2-U.sh; return false;
}
function rescueFireStep(U,dt){
  const I=U.I, W=I && I.o; if(!I || !RESCUE.wrecks.includes(W)) return true;
  const a0=Math.atan2(U.z-W.z,U.x-W.x), box=[U,W], R=W.hl+4.2; let on=0;
  U.crew.forEach((c,i)=>{ if(c.st==='fly' || c.st==='down') return; const w=RESCUE.water[i], a=a0+(i? .5 : -.5), tx=W.x+Math.cos(a)*R, tz=W.z+Math.sin(a)*R;
    if(!c.at && (c.at=resWalk(c,tx,tz,3.2,dt,box))) c.pose='hose';
    // hadica od zadku vozidla k hasičovi
    const hx=U.x-Math.cos(U.h)*(U.hl+.1), hz=U.z-Math.sin(U.h)*(U.hl+.1), dx=c.x-hx, dz=c.z-hz, L=Math.hypot(dx,dz)||1, y0=groundH(hx,hz)+.25, y1=(c.gy===undefined? groundH(c.x,c.z) : c.gy)+.25;
    w.hose.visible=true; w.hose.position.set(hx,y0,hz); w.hose.rotation.set(-Math.atan2(y1-y0,L),Math.atan2(dx,dz),0,'YXZ'); w.hose.scale.z=Math.hypot(L,y1-y0);
    if(!c.at) return; c.h+=angWrap(Math.atan2(W.z-c.z,W.x-c.x)-c.h)*Math.min(1,dt*8);
    const spray=W.fire>0 || U.t<1.6; if(W.fire>0) on++;
    const ny=c.gy+1.25, nx=c.x+Math.cos(c.h)*.75, nz=c.z+Math.sin(c.h)*.75, ex=W.x+Math.cos(W.h)*W.hl*.45, ez=W.z+Math.sin(W.h)*W.hl*.45, ey=W.y+W.ht*.6, T=.55, now=performance.now()/1000;
    w.L.forEach((s,j)=>{ s.visible=spray; if(!spray) return; const u=(now/T+j/w.L.length)%1, sz=.16+u*.75, jx=Math.sin(j*12.9)*.5*u, jz=Math.cos(j*7.3)*.5*u;
      s.position.set(nx+(ex-nx)*u+jx,ny+(ey-ny)*u+4.9*T*T*u*(1-u)*1.6,nz+(ez-nz)*u+jz); s.scale.set(sz,sz,1); }); });
  if(on){ W.wet=true; W.fire=Math.max(0,W.fire-dt*.055*on); U.t=0; if(W.fire<=0){ W.steam=7; say(U.crew[0],'Uhasené!'); RESCUE.inc=RESCUE.inc.filter(J=>J!==I); } }
  else if(W.fire<=0){ U.t+=dt; if(U.t>2.5) return true; }
  return false;
}
// odchod: trasa čo najviac rovno, 300–700 m; zmizne mimo dohľadu
function rescueLeave(U){
  const G=rescueGraph(), a=nearestNode(U.x+Math.cos(U.h)*12,U.z+Math.sin(U.h)*12,G); let best=null, bs=-9;
  for(let k=0;k<14;k++){ const r=rnd(300,700), b=angWrap(U.h+rnd(-1.6,1.6)), n=nearestNode(U.x+Math.cos(b)*r,U.z+Math.sin(b)*r,G); if(n<0 || n===a) continue; const p=roadPath(a,n,G,3000); if(!p || p.length<3) continue;
    const q=p.map(i=>({ x:G.X[i], z:G.Z[i] })), t=q.find(o=>Math.hypot(o.x-U.x,o.z-U.z)>14)||q[1], sc=((t.x-U.x)*Math.cos(U.h)+(t.z-U.z)*Math.sin(U.h))/(Math.hypot(t.x-U.x,t.z-U.z)||1); if(sc>bs){ bs=sc; best=q; } if(sc>.85) break; }
  if(!best) return false; while(best.length>2 && Math.hypot(best[0].x-U.x,best[0].z-U.z)<4) best.shift();
  const c=Math.cos(U.h), s=Math.sin(U.h), x=U.x+s*U.lo, z=U.z-c*U.lo;                                  // začiatok v osi cesty, nech sa odsadenie do pruhu nezdvojí
  Object.assign(U,{ P:rescueTrack([{ x, z },...best]), s:0, st:'leave', stuck:0, ghost:0 }); return U.P.length>1;
}
function rescueUnitStep(U,dt){
  const dP=Math.hypot(U.x-car.x,U.z-car.z), D=RES_DEF[U.kind];
  if(dP>650 || (dP>260 && U.st!=='go' && !rescueSeen(U.x,U.z))){ const I=U.I; rescueOff(U); if(I) rescueDrop(I); return; }
  if(U.st==='go'){
    if(!rescueLive(U.I)){ const I=U.I; U.I=null; rescueDrop(I); if(!rescueLeave(U)) rescueOff(U); return; }   // zranený medzitým zmizol, oheň dohorel
    if(rescueDrive(U,U.end,dt,RES_VMAX)){ U.v=0; U.st='work'; U.ph='walk'; U.t=0; rescueDeploy(U); thud(.2,'door'); }
  }else if(U.st==='work'){
    if(U.abort){ U.st='back'; U.away=0; if(U.kind==='med'){ if(U.ph==='carry' || U.ph==='lift'){ const p=U.I && U.I.o; if(p) p.vy=0; } RESCUE.str.visible=false; } rescueWaterOff(); }
    else if((U.kind==='med'? rescueMedStep : rescueFireStep)(U,dt)){ U.st='back'; U.away=0; if(U.kind==='med') RESCUE.str.visible=false; else rescueWaterOff(); for(const c of U.crew){ c.t=0; c.pose=null; c.rear=false; } }
  }else if(U.st==='back'){ let left=0, ok=0;
    for(const c of U.crew){ if(!c.active) { ok++; continue; } if(c.st==='fly' || c.st==='down') continue; left++; c.pose=null; const T=resDoor(U,c.i);
      if(resWalk(c,T.x,T.z,2.2,dt,[U,...RESCUE.wrecks],.3)){ c.active=false; hidePed(c.k); } }
    if(!left && ok){ const I=U.I; U.I=null; if(I) rescueDrop(I); thud(.2,'door'); if(!rescueLeave(U)) U.st='stay'; }
    else if(!left) U.st='stay';                                                             // nikto neprežil – vozidlo ostane stáť
  }else if(U.st==='leave'){ if(rescueDrive(U,U.P[U.P.length-1].c,dt,14)){ if(!rescueSeen(U.x,U.z)) return rescueOff(U); if(!rescueLeave(U)) U.st='stay'; } if(dP>180 && !rescueSeen(U.x,U.z)) return rescueOff(U); }
  // posádka
  const sp=Math.hypot(car.vx,car.vz);
  for(const c of U.crew){ if(!c.active) continue;
    if(c.st==='fly' || c.st==='down'){ footRagStep(c,dt); drawPed(c); continue; }
    const dx=c.x-car.x, dz=c.z-car.z;                                                      // hráč ho zrazí autom
    if(!FOOT.on && sp>3.2 && c.gy!==undefined && Math.abs(car.y-c.gy)<1.5){ const lx=dx*Math.cos(car.h)+dz*Math.sin(car.h), ly=-dx*Math.sin(car.h)+dz*Math.cos(car.h);
      if(Math.abs(lx)<CAR_HL+.3 && Math.abs(ly)<CAR_HW+.3){ resKnock(c,{ x:car.vx/sp, z:car.vz/sp },Math.min(3,1+sp/12)); thud(.6,'body'); addHit(); } }
    resAnim(c,dt); }
  rescuePose(U,dt); rescueSirenStep(U);
}
function updateRescue(dt,live){
  if(!RESCUE.ok) return;
  if(rescueBusy()){ if(RESCUE.inc.length || RESCUE.wrecks.length || Object.values(RESCUE.U).some(U=>U.st!=='off')) rescueReset(); return; }
  if(!live){ for(const k in RESCUE.U) if(RESCUE.U[k].siren) rescueSirenStep(RESCUE.U[k]); return; }
  for(const I of RESCUE.inc.slice()){ const U=RESCUE.U[I.kind]; if(U.I===I) continue; I.t+=dt;
    if(!rescueLive(I) || I.t>120 || Math.hypot(I.o.x-car.x,I.o.z-car.z)>450){ rescueDrop(I); continue; }
    I.wait-=dt; if(I.wait>0 || U.st!=='off' || I.o.st==='fly') continue;
    if(!rescueDispatch(I)){ I.wait=4; if(++I.tries>4) rescueDrop(I); } }                  // bez cesty alebo bez skrytého miesta – skúsi neskôr
  for(const k in RESCUE.U) if(RESCUE.U[k].st!=='off') rescueUnitStep(RESCUE.U[k],dt);
  for(const W of RESCUE.wrecks.slice()){ rescueWreckStep(W,dt); const d=Math.hypot(W.x-car.x,W.z-car.z); if(d>420 || (W.fire<=0 && W.t>60 && d>90 && !rescueSeen(W.x,W.z))) rescueWreckRemove(W); }
}

/* ---------- prekážky a mapa ---------- */
function rescueBoxes(){ const L=[]; if(!RESCUE.ok) return L; for(const k in RESCUE.U){ const U=RESCUE.U[k]; if(U.st!=='off') L.push(U); } return L.concat(RESCUE.wrecks); }
function rescueCollide(R){ for(const B of rescueBoxes()) if(!(B.flat && carKey==='bvp')) footBoxPush(B,R,FOOT.on? 0 : 1.2); }   // hráč v aute (physStaticCollide) aj pešo
function rescueVehBoxes(out){ if(JET.on) return; for(const B of rescueBoxes()) out.push({ kind:B.kind? 'rescue' : 'wreck', o:B, x:B.x, z:B.z, y:B.y, h:B.h, hl:B.hl, hw:B.hw, ht:B.ht }); }
function rescueDestroy(U){ const I=U.I; rescueOff(U); if(I){ I.wait=12; } }                     // zničené vozidlo: po čase príde ďalšie
function rescueMapDraw(miniVeh){ for(const k in RESCUE.U){ const U=RESCUE.U[k]; if(U.st!=='off') miniVeh(U.x,U.z,U.h,U.hl*2,U.hw*2,(performance.now()%600)<300? '#3a6bff' : k==='med'? '#f2d21b' : '#c3161c','#fff'); } }
