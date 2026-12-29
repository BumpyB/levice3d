'use strict';
// Levice 3D – navádzané rakety stíhačky: podržaním medzerníka (mobil 🎯 ZAMERAŤ) sa po ~1 s zamkne cieľ blízko zameriavača
// (NPC auto, autobus, kamión, vagón/lokomotíva, kombajn, traktor – alebo slnko: tepelne navádzaná raketa ho naháňa).
// Zamknutý cieľ = červený zameriavač; raketa (R) ho potom sleduje. Zásah zničí vozidlo (aj nenavádzaná raketa do 6 m).
const JET_LOCK={ T:null, cand:null, t:0, locked:false, beepT:0, v:new THREE.Vector3(), p:new THREE.Vector3(), q:new THREE.Vector3(), ax:0, ay:0, cx:0, cy:0 };
const JET_LOCK_TIME=1.1, JET_LOCK_PX=70, JET_LOCK_RANGE=4500, JET_LOCK_CONE=.55;

// poloha cieľa vo svete (null = cieľ zmizol); slnko vráti bod ďaleko v smere slnka od bodu `from`
function jetLockPos(T, out, from){
  const o=T.o;
  if(T.kind==='traffic'){ if(!o.active) return null; return out.set(o.x,o.y+.8,o.z); }
  if(T.kind==='bus'){ if(!o.active || o.cx===undefined) return null; return out.set(o.cx,o.y+1.5,o.cz); }
  if(T.kind==='farm'){ if(!o.active) return null; return out.set(o.x,o.y+(o.isCombine? 2.2 : 1.3),o.z); }
  if(T.kind==='truck'){ if(!o.active) return null; return out.set(o.x+Math.cos(o.h)*1.2,o.y+2.2,o.z+Math.sin(o.h)*1.2); }
  if(T.kind==='train'){ const c=o.c; if(o.T.gone || !c.mesh.visible || c.cx===undefined || !(TRAINS.moving.includes(o.T) || TRAINS.parked.includes(o.T))) return null;
    return out.set(c.cx, c.mesh.matrix.elements[13]+2, c.cz); }
  if(T.kind==='spot') return out.copy(o);   // posledná známa poloha vypnutého radaru (missions.js)
  if(T.kind==='sam'){ if(!o.alive || (T.arm && o.quiet>0)) return null; return out.set(o.x,o.y+2.5,o.z); }
  if(T.kind==='air'){ return o.alive? out.copy(o.pos) : null; }   // neznáme lietadlo (missions.js)
  if(T.kind==='mp') return o.off? null : out.set(o.x,o.y+o.ht/2,o.z);   // iný hráč online (mp-damage.js)
  if(T.kind==='flare'){ return o.on? out.copy(o.pos) : null; }   // raketa odlákaná svetlicou narušiteľa
  if(T.kind==='sun'){ if(!SKY.sunDir || !SKY.sun || !SKY.sun.visible) return null; const f=from||camera.position; return out.copy(f).addScaledVector(SKY.sunDir,3000); }
  return null;
}
function jetTgtAir(T){ return !!T && (T.kind==='air' || T.kind==='mp' && T.o.mk==='air'); }
function jetLockRange(T){ return T.arm? 9000 : JET_LOCK_RANGE; }   // protiradarová raketa počuje vysielajúci radar z diaľky
function jetLockSame(a,b){ return a && b && a.kind===b.kind && (a.kind==='train'? a.o.c===b.o.c : a.o===b.o); }
// všetky možné ciele
function jetLockTargets(){
  const L=[];
  if(typeof TRAFFIC!=='undefined') for(const C of TRAFFIC.cars) if(C.active && !C.pkd) L.push({ kind:'traffic', o:C });
  for(const B of BUSES) if(B.active && B.cx!==undefined) L.push({ kind:'bus', o:B });
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars) if(c.mesh.visible && c.cx!==undefined) L.push({ kind:'train', o:{ T, c } });
  if(typeof FARM!=='undefined' && FARM.ok){ for(const C of FARM.combines) if(C.active) L.push({ kind:'farm', o:C }); for(const T of FARM.tractors) if(T.active) L.push({ kind:'farm', o:T }); }
  if(typeof TRUCKS!=='undefined' && TRUCKS.ok) for(const T of TRUCKS.list) if(T.active) L.push({ kind:'truck', o:T });   // kamión s návesom
  if(typeof samLockTargets==='function') samLockTargets(L);   // batérie PVO Mochoviec
  if(typeof misLockTargets==='function') misLockTargets(L);   // lietadlo z misie (missions.js)
  mpdLockTargets(L);   // ostatní hráči online
  if(SKY.sunDir && SKY.sun && SKY.sun.visible && SKY.sunDir.y>.02) L.unshift({ kind:'sun', o:SKY });   // slnko prvé (má prednosť)
  return L;
}
// bod na obrazovke (px) alebo null, ak je za kamerou
function jetLockScreen(p, out){
  const v=JET_LOCK.v.copy(p).project(camera); if(v.z>1 || v.z<-1) return null;
  out.x=(v.x+1)/2*innerWidth; out.y=(1-v.y)/2*innerHeight; return out;
}
function jetLockTone(kind){
  if(kind==='lock') jetWarnTone([1320],.09,.05); else jetWarnTone([880],.04,.035);
}
// volá slučka po kamere (pred HUD): hľadanie a držanie zámku
function jetLockUpdate(dt){
  const L=JET_LOCK, hold=!!keys['Space'] && state==='drive' && JET.on && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on);
  if(!hold){ L.cand=null; L.t=0; L.locked=false; L.T=null; return; }
  _jF.set(0,0,1).applyQuaternion(JET.q);
  const cs={ x:0, y:0 }; if(!jetLockScreen(L.q.copy(JET.pos).addScaledVector(_jF,1000), cs)) return;
  L.ax=cs.x; L.ay=cs.y;
  const px=JET_LOCK_PX*Math.min(innerWidth,innerHeight)/720*1.3, sp={ x:0, y:0 };
  if(L.locked){
    // zámok drží, kým cieľ existuje a je v kuželi pred nosom (slnko kdekoľvek pred nosom)
    if(jetLockPos(L.T, L.p)){ L.q.copy(L.p).sub(JET.pos); const d=L.q.length();
      if((L.T.kind==='sun' || d<jetLockRange(L.T)*1.3) && L.q.dot(_jF)/d>Math.cos(JET_LOCK_CONE)){ if(jetLockScreen(L.p,sp)){ L.cx=sp.x; L.cy=sp.y; } return; } }
    L.locked=false; L.T=null; L.cand=null; L.t=0; showMsg('Zámok stratený',700); return; }
  // najbližší cieľ k zameriavaču
  let best=null, bd=px;
  for(const T of jetLockTargets()){ if(!jetLockPos(T, L.p)) continue;
    const d=L.p.distanceTo(JET.pos); if(T.kind!=='sun' && d>jetLockRange(T)) continue;
    if(!jetLockScreen(L.p,sp)) continue; const e=Math.hypot(sp.x-cs.x,sp.y-cs.y);
    // tepelná hlavica: slnko v okolí zameriavača prebije každé vozidlo
    if(T.kind==='sun' && e<px*1.6){ best=T; L.cx=sp.x; L.cy=sp.y; break; }
    if(e<bd){ bd=e; best=T; L.cx=sp.x; L.cy=sp.y; } }
  if(!best){ L.cand=null; L.t=0; return; }
  if(jetLockSame(best,L.cand)) L.t+=dt; else { L.cand=best; L.t=0; }
  if((L.beepT-=dt)<=0){ L.beepT=.22; jetLockTone('seek'); }
  if(L.t>=JET_LOCK_TIME){ L.locked=true; L.T=L.cand; jetLockTone('lock'); showMsg(L.T.kind==='sun'? 'Zamknuté na slnko – tepelná hlavica ' : L.T.kind==='sam'? (L.T.arm? 'Zamknutý vysielajúci radar' : 'Zamknutá batéria PVO') : L.T.kind==='mp'? 'Zamknutý hráč '+L.T.o.name : 'Cieľ zamknutý',1000); }
}
// HUD: štvorec okolo cieľa (pri hľadaní sa sťahuje), pri zámku červený kosoštvorec; vráti true, ak je zamknuté (zameriavač sa sfarbí na červeno)
function jetLockDraw(g, C){
  const L=JET_LOCK; if(!keys['Space']) return false;
  g.save(); g.setLineDash([]);
  if(L.locked){ const r=18*C; g.strokeStyle='rgba(255,40,30,.95)'; g.lineWidth=Math.max(1.5,2.2*C);
    g.beginPath(); g.moveTo(L.cx,L.cy-r); g.lineTo(L.cx+r,L.cy); g.lineTo(L.cx,L.cy+r); g.lineTo(L.cx-r,L.cy); g.closePath(); g.stroke();
    g.font=`700 ${Math.round(11*C)}px Consolas,monospace`; g.fillStyle='rgba(255,40,30,.95)'; g.textAlign='center'; g.fillText(L.T.kind==='sun'? 'LOCK · SLNKO' : L.T.kind==='mp'? 'LOCK · '+L.T.o.name : 'LOCK',L.cx,L.cy+r+12*C); }
  else if(L.cand){ const k=1-Math.min(1,L.t/JET_LOCK_TIME), r=(14+30*k)*C; g.strokeStyle='rgba(255,220,60,.9)'; g.lineWidth=Math.max(1.2,1.6*C); g.strokeRect(L.cx-r,L.cy-r,2*r,2*r); }
  else { g.strokeStyle='rgba(130,255,90,.6)'; g.lineWidth=Math.max(1,1.2*C); g.beginPath(); g.arc(L.ax,L.ay,JET_LOCK_PX*C/.72*.95,0,Math.PI*2); g.stroke(); }
  g.restore(); return L.locked;
}

/* ---------- zničenie vozidiel ---------- */
// kvádre vozidiel (stredy, smer, polovice rozmerov, výška)
function jetVehBoxes(){
  const out=[];
  if(typeof TRAFFIC!=='undefined') for(const C of TRAFFIC.cars) if(C.active) out.push({ kind:'traffic', o:C, x:C.x, z:C.z, y:C.y, h:C.h, hl:C.hl, hw:C.hw, ht:1.6 });
  pkdBoxes(out);   // ostatné autá na parkovisku (parked.js)
  for(const B of BUSES) if(B.active && B.cx!==undefined) out.push({ kind:'bus', o:B, x:B.cx, z:B.cz, y:B.y, h:B.h, hl:BUS_L/2, hw:BUS_W/2, ht:BUS_H });
  if(typeof truckBodies==='function') for(const b of truckBodies(true)) out.push({ kind:'truck', o:b.V, x:b.x, z:b.z, y:b.y, h:b.h, hl:b.hl, hw:b.hw, ht:3.9 });
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars) if(c.mesh.visible && c.cx!==undefined)
    out.push({ kind:'train', o:{ T, c }, x:c.cx, z:c.cz, y:c.mesh.matrix.elements[13], h:c.h, hl:(c.L||14)/2, hw:1.5, ht:4.3 });
  rescueVehBoxes(out);   // sanitka, hasiči, vraky (rescue.js) – len pre zbrane pešo
  return out;
}
// náraz stíhačky alebo nenavádzanej rakety do vozidla
function jetVehObstacleAt(x,y,z){
  for(const b of jetVehBoxes()){ if(y>b.y+b.ht || y<b.y-1) continue;
    const dx=x-b.x, dz=z-b.z; if(dx*dx+dz*dz>(b.hl+2)**2) continue;
    const fx=Math.cos(b.h), fz=Math.sin(b.h);
    if(Math.abs(dx*fx+dz*fz)<b.hl+.4 && Math.abs(-dx*fz+dz*fx)<b.hw+.4) return { kind:'veh', V:b }; }
  return null;
}
function jetDestroy(b){
  if(b.kind==='traffic'){ const C=b.o; C.kn=null; trafficDespawn(C); }
  else if(b.kind==='truck'){ if(typeof truckWreck==='function') truckWreck(b.o); }
  else if(b.kind==='bus'){ b.o.active=false; b.o.mesh.visible=false; }
  else if(b.kind==='train'){ const T=b.o.T;
    if(TRAINS.moving.includes(T)) T.gone=true;
    else { const i=TRAINS.parked.indexOf(T); if(i>=0){ for(const c of T.cars){ scene.remove(c.mesh); if(c.type==='cont') c.mesh.geometry.dispose(); } TRAINS.parked.splice(i,1); } }
    // ostatné vagóny zmiznú hneď (vlak sa odstráni pri ďalšej aktualizácii)
    for(const c of T.cars) c.mesh.visible=false; }
}
// výbuch rakety: zničí vozidlá a stroje do 6 m; vráti, čo zasiahol (pre hlášku)
function jetWreckNear(x,y,z){
  let what=null;
  for(const b of jetVehBoxes()){ if(y>b.y+b.ht+6) continue;
    const dx=x-b.x, dz=z-b.z, fx=Math.cos(b.h), fz=Math.sin(b.h);
    if(Math.abs(dx*fx+dz*fz)>b.hl+6 || Math.abs(-dx*fz+dz*fx)>b.hw+6) continue;
    jetDestroy(b); what=what||b.kind; }
  if(typeof farmWreckNear==='function' && farmWreckNear(x,z)) what=what||'farm';
  if(typeof samWreckNear==='function' && samWreckNear(x,y,z)) what=what||'sam';
  if(mpdWreckNear(x,y,z)) what='mp';
  const mw=misWreckNear(x,y,z); if(mw) what=mw;   // lietadlo alebo dron z misie
  return what;
}
const JET_WRECK_MSG={ mp:'Zásah hráča', air:'Zásah – lietadlo zostrelené', rescue:'Zásah – vozidlo záchranárov zničené', police:'Zásah – policajné auto zničené', traffic:'🎯 Zásah – auto zničené', truck:'Zásah – kamión zničený', bus:'Zásah – autobus zničený', train:'Zásah – vlak zničený', farm:'Zásah stroja', sam:'Zásah – batéria PVO zničená' };
