'use strict';
// Levice 3D – zobrazenie hitboxov: obrysy všetkého, do čoho vie auto naraziť, a výpis, do čoho naozaj narazilo.
// Slúži na hľadanie neviditeľných prekážok. Zapína sa klávesom F3 (jazda aj režim vývojára), tlačidlom „Hitboxy“ v paneli
// režimu vývojára alebo DEV.hitbox(true). Farby: oranžová = viditeľná budova, červená = kolízia bez vlastnej budovy (ploty, stĺpy, areály…),
// zelená = strom, fialová = vozidlo, modrá = zábradlie mosta, tyrkysová = hráč, sivá = telo, ktoré teraz neplatí (iná výška, zrazené).
// Kým je vypnuté, fyzika beží bez zmeny; po zapnutí sa kolízne funkcie obalia (hbxWrap) a po vypnutí sa vrátia pôvodné.
const HBX={ on:false, mesh:null, pos:null, col:null, n:0, max:120000, el:null, log:[], wrap:null, v0:0, named:false, inPhys:false };
const HBX_C={ bld:[1,.62,.1], bar:[1,.12,.12], tree:[.25,1,.3], veh:[1,.3,1], rail:[.25,.55,1], me:[.1,1,1], off:[.55,.55,.55] };

function hbxSet(on){
  on=!!on; if(on===HBX.on) return; HBX.on=on;
  if(on){ hbxInit(); hbxWrap(); HBX.log=[]; } else hbxUnwrap();
  HBX.mesh.visible=on; HBX.el.style.display=on? '' : 'none'; hbxPanel();
  if(typeof devPanelSync==='function') devPanelSync();
}
function hbxInit(){
  if(HBX.mesh) return;
  HBX.pos=new Float32Array(HBX.max*3); HBX.col=new Float32Array(HBX.max*3);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(HBX.pos,3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color',new THREE.BufferAttribute(HBX.col,3).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.LineBasicMaterial({ vertexColors:true, depthTest:false, transparent:true, opacity:.9, fog:false }); m.userData.glow=true;   // vidno aj cez steny a v noci
  HBX.mesh=new THREE.LineSegments(g,m); HBX.mesh.frustumCulled=false; HBX.mesh.renderOrder=999; scene.add(HBX.mesh);
  const el=document.createElement('div'); el.id='hbxLog';
  el.style.cssText='position:fixed;right:10px;bottom:10px;z-index:60;max-width:460px;background:rgba(18,22,26,.86);color:#e8eaec;font:11px/1.4 Consolas,monospace;padding:7px 10px;border-radius:8px;white-space:pre-wrap;pointer-events:none';
  document.body.appendChild(el); HBX.el=el;
}
// --- kreslenie čiar do spoločného poľa ---
function hbxLine(ax,ay,az,bx,by,bz,c){
  const n=HBX.n; if(n+2>HBX.max) return; const P=HBX.pos, C=HBX.col, i=n*3;
  P[i]=ax; P[i+1]=ay; P[i+2]=az; P[i+3]=bx; P[i+4]=by; P[i+5]=bz;
  C[i]=C[i+3]=c[0]; C[i+1]=C[i+4]=c[1]; C[i+2]=C[i+5]=c[2]; HBX.n=n+2;
}
function hbxPrism(pts,y0,y1,c){ for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; hbxLine(a.x,y0,a.z,b.x,y0,b.z,c); hbxLine(a.x,y1,a.z,b.x,y1,b.z,c); hbxLine(a.x,y0,a.z,a.x,y1,a.z,c); } }
function hbxCircle(x,z,r,y0,y1,c){ const P=[]; for(let k=0;k<10;k++) P.push({ x:x+Math.cos(k*Math.PI/5)*r, z:z+Math.sin(k*Math.PI/5)*r }); hbxPrism(P,y0,y1,c); }
function hbxObb(b,c){ const u=Math.cos(b.h), v=Math.sin(b.h); hbxPrism([[1,1],[1,-1],[-1,-1],[-1,1]].map(([s,t])=>({ x:b.x+u*b.hl*s-v*b.hw*t, z:b.z+v*b.hl*s+u*b.hw*t })),b.y,b.y+(b.ht||1.6),c); }
function hbxNear(G,x,z,R,fn){ if(!G) return; const s=new Set(); for(let i=-Math.ceil(R/G.cell);i<=Math.ceil(R/G.cell);i++) for(let j=-Math.ceil(R/G.cell);j<=Math.ceil(R/G.cell);j++){ const A=G.m.get(G.key(x+i*G.cell,z+j*G.cell)); if(A) for(const o of A) if(!s.has(o)){ s.add(o); fn(o); } } }

// platí kolízia budovy pre auto v jeho terajšej výške? (rovnaké výnimky ako physBldCollide)
function hbxBldActive(b){
  if(b.canopy || b.ghost || b.heliPark && !HELI.parked || b.l39Park && L39.state!=='parked' || b.jetPark && !JET.parkedMig) return false;
  if(b.knock && (b.knock.fallen || b.knock._fallDir)) return false;
  if(state==='dev') return true;
  if(b.knock && car.y-groundH(b.cx,b.cz)>3) return false;
  return !(b.type==='pier' && car.bridge) && !(b.yT!==undefined && b.yT<car.y+.2) && !(b.yB!==undefined && b.yB>car.y+2) && !(b.carOnly && CAR.light) && !(b.carOnly && FOOT.on);
}
// vozidlá ako obdĺžniky { kind, x, z, y, h, hl, hw, ht, vis } – rovnaké zdroje, ako používajú kolízie
function hbxVehicles(){
  const L=[], add=(kind,b,vis,ht)=>L.push({ kind, x:b.x, z:b.z, y:b.y, h:b.h, hl:b.hl, hw:b.hw, ht:ht||b.ht||1.6, vis:vis!==false });
  if(state==='dev' && !DEV.npcOn){ for(const T of TRAINS.parked) for(const c of T.cars) if(c.cx!==undefined) add('vlak',{ x:c.cx, z:c.cz, y:c.cy, h:c.h, hl:c.L/2, hw:1.5 },c.mesh.visible,3); return L; }
  if(TRAFFIC.ok) for(const C of TRAFFIC.cars) if(C.active) add('auto',C,C.g && C.g.visible);
  for(const b of truckBodies(true)) add('kamión',b,b.V.g && b.V.g.visible,2.8);
  for(const b of farmBodies()) add('poľný stroj',b,b.V.g && b.V.g.visible,2.6);
  for(const B of BUSES) if(B.active && B.cx!==undefined) add('autobus',{ x:B.cx, z:B.cz, y:B.y, h:B.h, hl:BUS_L/2, hw:BUS_W/2 },B.mesh.visible,2.8);
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars) if(c.mesh.visible && c.cx!==undefined) add('vlak',{ x:c.cx, z:c.cz, y:c.cy, h:c.h, hl:c.L/2, hw:1.5 },true,3);
  for(const b of rescueBoxes()) add(b.kind? 'záchranári' : 'vrak',b,b.g && b.g.visible);
  if(FOOT.left) add('opustené auto',FOOT.left);
  const pol=U=>add('polícia',{ x:U.x, z:U.z, y:U.y, h:U.h, hl:2.1, hw:.85 },!U.K || U.K.group.visible);
  if(POLICE.on) for(const U of POLICE.units) pol(U); for(const U of POLICE.left) pol(U);
  if(POLICE.parkT>0) add('odstavená polícia',{ x:POLICE.x, z:POLICE.z, y:POLICE.y, h:POLICE.h, hl:2.1, hw:.85 });
  for(const t of RACE.traps||[]) if(!t.done) add('radar (preteky)',{ x:t.x, z:t.z, y:t.y, h:t.h, hl:2.1, hw:.85 });
  return L;
}
// volá loop() a devLoop() tesne pred kreslením
function hbxTick(){
  if(!HBX.on) return; HBX.n=0; const dev=state==='dev', x=car.x, z=car.z, R=dev? 160 : 90, C=HBX_C;
  hbxNear(WORLD.bldGrid,x,z,R+20,b=>{ if(!b.pts || Math.hypot(b.cx-x,b.cz-z)>R+(b.rad||0)) return; const g=groundH(b.cx,b.cz), y1=b.yT!==undefined? b.yT : g+(b.levels? b.levels*3 : b.noRender? 2 : 4);
    hbxPrism(b.pts,b.yB!==undefined? Math.max(g,b.yB) : g,y1,!hbxBldActive(b)? C.off : b.noRender? C.bar : C.bld); });
  hbxNear(WORLD.treeGrid,x,z,R*.6,t=>{ if(Math.hypot(t.x-x,t.z-z)>R*.6) return; const g=groundH(t.x,t.z), off=t.fallen || t._fallDir || !dev && car.y-g>2.5; hbxCircle(t.x,t.z,t.r,g,g+2.5,off? C.off : C.tree); });
  // zábradlie: čiara, za ktorú stred auta nepustí bridgeNearestSeg (physics.js) – o polovicu auta posunutá k parapetu
  hbxNear(WORLD.bridgeGrid,x,z,R,s=>{ if(s.rail) return; const dx=s.bx-s.ax, dz=s.bz-s.az, L=Math.hypot(dx,dz)||1, w=s.hw+1.35; for(const k of [1,-1]){ const ox=-dz/L*w*k, oz=dx/L*w*k; for(const h of [.05,1]) hbxLine(s.ax+ox,s.ha+h,s.az+oz,s.bx+ox,s.hb+h,s.bz+oz,C.rail); } });
  if(FNT.built && Math.hypot(FNT.x-x,FNT.z-z)<R) hbxCircle(FNT.x,FNT.z,FNT_R_OUT,groundH(FNT.x,FNT.z),groundH(FNT.x,FNT.z)+1,C.bar);
  for(const b of hbxVehicles()) if(Math.hypot(b.x-x,b.z-z)<R+b.hl) hbxObb(b,b.vis? C.veh : C.bar);   // neviditeľné vozidlo s kolíziou = červené
  if(!dev && !JET.on){ const r=FOOT.on? FOOT_R : CAR.colR||1.35; for(const o of FOOT.on? [0] : CAR.colOffs||[0]) hbxCircle(x+Math.cos(car.h)*o,z+Math.sin(car.h)*o,r,car.y+.1,car.y+1.4,C.me); }
  for(const e of HBX.log) if(performance.now()-e.at<8000){ hbxLine(e.x,e.y,e.z,e.x,e.y+12,e.z,C.bar); hbxCircle(e.x,e.z,.5,e.y,e.y+.4,C.bar); }   // miesto posledných nárazov
  const g=HBX.mesh.geometry; g.setDrawRange(0,HBX.n); g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
}

// --- výpis nárazov ---
function hbxHit(what){
  HBX.named=true; const now=performance.now(), last=HBX.log[0];
  if(last && last.what===what && now-last.at<1500){ last.at=now; return; }
  HBX.log.unshift({ what, at:now, x:car.x, y:car.y, z:car.z, v:Math.round(HBX.v0*3.6) }); HBX.log.length=Math.min(HBX.log.length,6); console.log('[hitbox]',what,car.x.toFixed(1),car.z.toFixed(1),car.y.toFixed(1)); hbxPanel();
}
function hbxPanel(){
  if(!HBX.el) return;
  HBX.el.textContent='Hitboxy (F3 vypnúť) – posledné nárazy:\n'+(HBX.log.length? HBX.log.map(e=>'• '+e.what+'\n   x '+e.x.toFixed(1)+'  z '+e.z.toFixed(1)+'  y '+e.y.toFixed(1)+'  '+e.v+' km/h').join('\n') : '• zatiaľ žiadne');
}
// najbližšia budova / vozidlo k miestu nárazu
function hbxBldName(x,z){
  let best=null, bd=1e9; hbxNear(WORLD.bldGrid,x,z,40,b=>{ if(!b.pts || !hbxBldActive(b)) return; let d=pointInPoly(x,z,b.pts)? 0 : 1e9; for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length]; d=Math.min(d,segClosest(x,z,a.x,a.z,c.x,c.z).d); } if(d<bd){ bd=d; best=b; } });
  return best? (best.noRender? 'prekážka' : 'budova')+' '+(best.name||best.knockKind||best.type||'')+' id '+best.id : 'budova ?';
}
function hbxVehName(kinds,x,z){ let best=null, bd=1e9; for(const b of hbxVehicles()){ if(!kinds.includes(b.kind)) continue; const d=Math.hypot(b.x-x,b.z-z); if(d<bd){ bd=d; best=b; } } return best? best.kind+(best.vis? '' : ' (NEVIDITEĽNÉ)')+' ['+best.x.toFixed(1)+', '+best.z.toFixed(1)+', y '+best.y.toFixed(1)+']' : kinds[0]; }
const HBX_FN={ physBldCollide:(x,z)=>hbxBldName(x,z), physTreeCollide:()=>'strom', fntCollide:()=>'fontána', trafficCollide:(x,z)=>hbxVehName(['auto'],x,z), farmCollide:(x,z)=>hbxVehName(['poľný stroj'],x,z),
  truckCollide:(x,z)=>hbxVehName(['kamión'],x,z), busCollide:(x,z)=>hbxVehName(['autobus'],x,z), mpCollide:()=>'iný hráč', trainCollide:(x,z)=>hbxVehName(['vlak'],x,z), rescueCollide:(x,z)=>hbxVehName(['záchranári','vrak'],x,z), footLeftCollide:()=>'opustené auto',
  policeBump:(x,z)=>hbxVehName(['polícia'],x,z), updateParkedPolice:()=>'odstavená polícia', raceTrapsUpdate:()=>'radar (preteky)', knockHit:()=>'zrazená lampa / tabuľa / strom', carKerbs:()=>'obrubník', waterCarTick:()=>'voda' };
function hbxWrap(){
  const W=HBX.wrap={};
  for(const n in HBX_FN){ const f=window[n]; if(typeof f!=='function') continue; W[n]=f;
    window[n]=function(...a){ const x=car.x, z=car.z, v=Math.hypot(car.vx,car.vz), r=f.apply(this,a);
      if(state==='drive' && !JET.on && (Math.hypot(car.x-x,car.z-z)>.004 || v-Math.hypot(car.vx,car.vz)>.3)) hbxHit(HBX_FN[n](x,z)); return r; }; }
  // celý krok fyziky: prudká strata rýchlosti, ktorú nevysvetľuje žiadna známa zrážka ani brzda
  const ph=W.physics=physics;
  window.physics=function(dt){ const v=HBX.v0=Math.hypot(car.vx,car.vz); HBX.named=false; const r=ph(dt), v2=Math.hypot(car.vx,car.vz);
    if(!HBX.named && v-v2>30*dt+.6){ const b=car.air? null : bridgeNearestSeg(car.x,car.z,car.y);
      hbxHit(b && b.d>b.s.hw+.3? 'zábradlie mosta' : 'neznáma strata rýchlosti '+((v-v2)*3.6).toFixed(0)+' km/h'); } return r; };
}
function hbxUnwrap(){ if(HBX.wrap) for(const n in HBX.wrap) window[n]=HBX.wrap[n]; HBX.wrap=null; }
window.addEventListener('keydown',e=>{ if(e.code==='F3' && !e.repeat && (state==='drive' || state==='dev' || state==='paused')){ e.preventDefault(); hbxSet(!HBX.on); } });   // F3 inak otvára hľadanie v stránke
