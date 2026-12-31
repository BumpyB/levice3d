'use strict';
// Levice 3D – spoločné zbrane vozidiel, nepriateľov a historických lietadiel: strely s dráhou, bomby, rakety, výbuchy
/* Strela letí skutočnou rýchlosťou a každú snímku sa skúša celá úsečka (budovy, vozidlá, ľudia, ciele misií, hráč).
   Ciele misií sú v ARMS.targets: { x,y,z, h?, hl,hw,ht, side:'enemy'|'friend', hit(dmg,at,dir) } – pridáva ich príbeh a historické misie. */
const ARMS={ R:[], n:0, max:260, tr:null, fx:[], fi:0, sm:[], si:0, targets:new Set(), snd:{}, hitT:0, kills:0 };
const _arA=new THREE.Vector3(), _arB=new THREE.Vector3(), _arD=new THREE.Vector3(), _arH=new THREE.Vector3(), _arC=new THREE.Color();
function armsInit(){
  const A=ARMS; if(A.tr) return;
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(A.max*6),3)); g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(A.max*6),3));
  const m=new THREE.LineBasicMaterial({ vertexColors:true, transparent:true, opacity:.95, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }); m.userData.glow=true;
  A.tr=new THREE.LineSegments(g,m); A.tr.frustumCulled=false; A.tr.userData.sat=true; scene.add(A.tr); g.setDrawRange(0,0);
  for(let i=0;i<70;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), transparent:true, depthWrite:false })); s.visible=false; s.userData.sat=true; scene.add(s); A.fx.push({ s, t:9, L:1, vx:0, vy:0, vz:0, a:1, s0:1, s1:2 }); }
  for(let i=0;i<24;i++){ const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb060, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); fm.userData.glow=true; const s=new THREE.Sprite(fm); s.visible=false; s.userData.sat=true; scene.add(s); A.sm.push({ s, t:9, L:.1, k:1 }); }
}
// jeden obláčik (prach, dym) alebo záblesk
function armsPuff(x, y, z, col, s0, s1, L, vy, a){ const A=ARMS; if(!A.tr) armsInit(); const P=A.fx[A.fi=(A.fi+1)%A.fx.length]; P.s.material.color.setHex(col); P.s.position.set(x,y,z); P.s.visible=true; Object.assign(P,{ t:0, L, s0, s1, a:a||.8, vx:(Math.random()-.5)*1.2, vy:vy||.6, vz:(Math.random()-.5)*1.2 }); }
function armsFlash(x, y, z, k, L){ const A=ARMS; if(!A.tr) armsInit(); const P=A.sm[A.si=(A.si+1)%A.sm.length]; P.s.position.set(x,y,z); P.s.scale.set(k,k,1); P.s.material.opacity=1; P.s.visible=true; P.t=0; P.L=L||.06; P.k=k; }
/* o: { x,y,z, d:Vector3 (smer), v, g (tiaž, m/s²), dmg, blast (polomer výbuchu, 0 = nič), own:'player'|'enemy'|'friend', spr, life, col, len, vel (pridaná rýchlosť nosiča), kind, mesh, guide(R,dt) } */
function armsFire(o){
  const A=ARMS; if(!A.tr) armsInit(); if(A.R.length>=A.max) armsKill(A.R.shift()); const s=o.spr||0; _arD.copy(o.d); if(s){ _arD.x+=(Math.random()-.5)*s; _arD.y+=(Math.random()-.5)*s; _arD.z+=(Math.random()-.5)*s; } _arD.normalize();
  const R={ p:new THREE.Vector3(o.x,o.y,o.z), v:_arD.clone().multiplyScalar(o.v), g:o.g===undefined? 9.81 : o.g, dmg:o.dmg||1, blast:o.blast||0, own:o.own||'player', t:0, life:o.life||3, col:o.col||0xffc870, len:o.len||10, kind:o.kind||'gun', mesh:o.mesh||null, guide:o.guide||null, who:o.who||null, trace:o.trace!==false, safe:o.safe||0 };
  slvTracer(R); if(o.vel) R.v.add(o.vel); if(R.mesh) scene.add(R.mesh); A.R.push(R); if(R.own==='player') mpsShot(R); return R;      // online ju uvidia aj ostatní (mp-shots.js)
}
function armsKill(R){ if(R.mesh){ scene.remove(R.mesh); R.mesh=null; } R.dead=true; }
function armsClear(){ for(const R of ARMS.R) armsKill(R); ARMS.R.length=0; ARMS.targets.clear(); if(ARMS.tr) ARMS.tr.geometry.setDrawRange(0,0); }
// zásah kvádrom hráča (vozidlo alebo postava)
function armsPlayerBox(){ return FOOT.on? { x:car.x, z:car.z, y:car.y, h:car.h, hl:.35, hw:.35, ht:footTop() } : JET.on? { x:JET.pos.x, z:JET.pos.z, y:JET.pos.y-1.4, h:car.h, hl:6, hw:4, ht:2.8 } : { x:car.x, z:car.z, y:car.y, h:car.h, hl:CAR_HL, hw:CAR_HW, ht:CAR.phys&&CAR.phys.ht||1.6 }; }
let ARMS_VB=null, ARMS_VBT=-1, ARMS_HU=null;
function armsVeh(){ if(ARMS_VBT!==TILES.frame){ ARMS_VBT=TILES.frame; ARMS_VB=jetVehBoxes(); if(FARM.ok) for(const b of farmBodies()) ARMS_VB.push({ kind:'farm', o:b.V, x:b.x, z:b.z, y:b.y, h:b.h, hl:b.hl, hw:b.hw, ht:b.V.isCombine? 4.2 : 3 });
  for(const U of POLICE.units.concat(POLICE.left)) ARMS_VB.push({ kind:'police', o:U, x:U.x, z:U.z, y:U.y, h:U.h, hl:U.bvp? 3.4 : 2.1, hw:U.bvp? 1.6 : .85, ht:U.bvp? 2.3 : 1.5 }); ARMS_HU=footHumans(); } return ARMS_VB; }
function armsTargets(){ const L=[...ARMS.targets]; L.push(heliTarget()); return L; }   // ciele misií a policajný vrtuľník
function armsUpdate(dt, live){
  const A=ARMS; if(!A.tr) return; let n=0; const P=A.tr.geometry.attributes.position.array, C=A.tr.geometry.attributes.color.array;
  if(live) for(let i=0;i<A.R.length;i++){ const R=A.R[i]; if(R.dead) continue; R.t+=dt; if(R.t>R.life){ if(R.blast && R.kind!=='bomb') armsBlast(R.p,R); armsKill(R); continue; }
    if(R.guide) R.guide(R,dt); _arA.copy(R.p); R.v.y-=R.g*dt; R.p.addScaledVector(R.v,dt); if(R.kind!=='bomb') slvFly(R,R.p,R.v,R.t,!!R.mesh,dt); if(R.t<R.safe) continue; armsTest(R,_arA); }
  if(live) for(let i=A.R.length-1;i>=0;i--) if(A.R[i].dead) A.R.splice(i,1);
  for(const R of A.R){ if(R.mesh){ R.mesh.position.copy(R.p); _arD.copy(R.v).normalize(); R.mesh.quaternion.setFromUnitVectors(_arH.set(0,0,1),_arD); } if(!R.trace || n>=A.max) continue; const sp=R.v.length()||1, k=Math.min(R.len,sp*R.t)/sp, o=n*6; P[o]=R.p.x; P[o+1]=R.p.y; P[o+2]=R.p.z; P[o+3]=R.p.x-R.v.x*k; P[o+4]=R.p.y-R.v.y*k; P[o+5]=R.p.z-R.v.z*k; _arC.setHex(R.col); C[o]=_arC.r; C[o+1]=_arC.g; C[o+2]=_arC.b; C[o+3]=C[o+4]=C[o+5]=0; n++; }
  A.tr.geometry.setDrawRange(0,n*2); if(n || A.pn){ A.tr.geometry.attributes.position.needsUpdate=true; A.tr.geometry.attributes.color.needsUpdate=true; } A.pn=n;
  for(const F of A.fx) if(F.s.visible){ F.t+=dt; const u=F.t/F.L; if(u>=1){ F.s.visible=false; continue; } const s=F.s0+(F.s1-F.s0)*Math.sqrt(u); F.s.scale.set(s,s,1); F.s.material.opacity=F.a*(1-u); F.s.position.x+=F.vx*dt; F.s.position.y+=F.vy*dt; F.s.position.z+=F.vz*dt; }
  for(const F of A.sm) if(F.s.visible){ F.t+=dt; if(F.t>=F.L) F.s.visible=false; else F.s.material.opacity=1-F.t/F.L; }
  A.hitT-=dt;
}
// skúška úsečky A → R.p: najbližší zásah
function armsTest(R, A){
  const B=R.p, len=A.distanceTo(B); let best=1.01, hit=null;
  const st=Math.max(1,Math.ceil(len/3)); for(let i=1;i<=st;i++){ const t=i/st, h=l39GunHitAt(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t,A.z+(B.z-A.z)*t); if(h){ let lo=(i-1)/st, hi=t; for(let k=0;k<5;k++){ const m=(lo+hi)/2; if(l39GunHitAt(A.x+(B.x-A.x)*m,A.y+(B.y-A.y)*m,A.z+(B.z-A.z)*m)) hi=m; else lo=m; } best=hi; hit={ k:h.kind, b:h.b }; break; } }
  if(!R.vis) for(const T of armsTargets()){ if(T.off || T.side===R.side || (R.own==='enemy' && T.side==='enemy') || (R.own!=='enemy' && T.side==='friend')) continue; const rr=(T.hl||1)+len+4, dx=T.x-B.x, dz=T.z-B.z; if(dx*dx+dz*dz>rr*rr) continue;
    const t=l39GunSegBox(A,B,T.x,T.z,T.h||0,T.hl||.4,T.hw||.4,T.y,T.ht||1.8); if(t>=0 && t<best){ best=t; hit={ k:'target', T }; } }
  if(R.own==='enemy' || R.vis){ const Q=armsPlayerBox(), t=l39GunSegBox(A,B,Q.x,Q.z,Q.h,Q.hl,Q.hw,Q.y,Q.ht); if(t>=0 && t<best && state==='drive'){ best=t; hit={ k:'player' }; } }
  if(!HIST_ON()){ for(const b of armsVeh()){ const dx=b.x-B.x, dz=b.z-B.z; if(dx*dx+dz*dz>(b.hl+len+3)**2) continue; const t=l39GunSegBox(A,B,b.x,b.z,b.h,b.hl+.1,b.hw+.1,b.y,b.ht); if(t>=0 && t<best){ best=t; hit={ k:'veh', V:b }; } }
    if(R.own==='player' && ARMS_HU){ const dx=B.x-A.x, dy=B.y-A.y, dz=B.z-A.z, L2=dx*dx+dz*dz||1e-9; for(const H of ARMS_HU){ const t=Math.max(0,Math.min(1,((H.x-A.x)*dx+(H.z-A.z)*dz)/L2)); if(t>=best) continue; const cx=A.x+dx*t-H.x, cz=A.z+dz*t-H.z; if(cx*cx+cz*cz>.2) continue; const y=A.y+dy*t; if(y<H.y-.05||y>H.y+H.ht) continue; best=t; hit={ k:'ped', H }; } } }
  if(R.own==='player' || R.vis){ const Q=fuelShotSeg(A,B); if(Q && Q.t<best){ best=Q.t; hit={ k:'pump', P:Q.P }; } }   // tankovací stojan (fuel.js)
  if(R.own==='player' && R.dmg>=5){ const Q=tplShot(A,B); if(Q && Q.t<best){ best=Q.t; hit={ k:'top', T:Q.T }; } }      // totem alebo stožiar (topple.js)
  if(!hit) return; _arH.lerpVectors(A,B,Math.min(1,best)); _arD.copy(R.v).normalize(); const at=_arH.clone(), d=_arD.clone(); armsKill(R); if(!R.blast) slvHit(at); if(hit.k==='pump') fuelIgnite(hit.P,R.vis);
  if(R.vis){ if(R.blast) armsBlast(at,R); else{ const v=hit.k==='veh' || hit.k==='player'; armsPuff(at.x,at.y,at.z,hit.k==='ground'? 0x9a8a70 : 0x8b8a88,.25,1,.5,1.1,.7); if(v) armsFlash(at.x,at.y,at.z,.8,.05); } return; }      // strela iného hráča online: len obraz, zásah počíta strelec
  if(hit.b && R.own==='player') rubHit(hit.b,R.dmg,at,d);      // rozbíjanie budov (ruins.js)
  if(hit.k==='top') tplHit(hit.T,R.dmg,d.x,d.z);
  if(hit.k==='target'){ hit.T.hit(R.dmg,at,d,R); if(R.own==='player') ARMS.hitT=.15; }
  else if(hit.k==='player') armsPlayerHit(R,at,d);
  else if(hit.k==='veh') armsVehHit(hit.V,R.dmg,at,R.own);
  else if(hit.k==='ped' && !R.blast) footHitHuman(hit.H,d,Math.min(3,1+R.dmg*.3));
  if(R.blast) armsBlast(at,R); else { armsPuff(at.x,at.y,at.z,hit.k==='ground'? 0x9a8a70 : hit.k==='ped'? 0x7a1612 : 0x8b8a88,.25,.9+R.dmg*.12,.5,1.1,.7); if(hit.k==='veh'||hit.k==='target') armsFlash(at.x,at.y,at.z,.8,.05); }
}
// poškodenie vozidla premávky: dmg = koľko zásahov pištoľou to zodpovedá
function armsVehHit(b, dmg, at, own){
  if(b.o && b.o.sto){ stoCarHit(b.o,dmg,at,own); return; }   // auto misie (story.js)
  if(b.kind==='police' && b.o.bvp){ wantBvpHit(b.o,dmg,at,own); return; }   // BVP v naháňačke (wanted.js)
  if(b.kind==='train'){ if(dmg>=20){ jetDestroy(b); footBoomFx(at,1.2); } return; }
  const hp=FOOT_VEH_HP[b.kind]||15, n=(FOOT.hits.get(b.o)||0)+dmg; FOOT.hits.set(b.o,n); if(n<hp) return; FOOT.hits.set(b.o,hp-1); footHitVeh(b,at);
}
// výbuch: ciele misií, vozidlá a ľudia v okruhu, hráč pri nepriateľskej strele
function armsBlast(at, R){
  const r=R.blast, p=at.clone(); if(R.kind==='flak'){ slvBoom(p,.6); armsFlash(p.x,p.y,p.z,3.4,.07); for(let i=0;i<2;i++) armsPuff(p.x+(Math.random()-.5)*1.5,p.y+(Math.random()-.5)*1.5,p.z+(Math.random()-.5)*1.5,0x1f1d1c,1.6,6.5,2.6+Math.random(),.2,.8); jetSfx('boom',Math.max(.03,.22-p.distanceTo(camera.position)/2200)); } else footBoomFx(p,Math.max(.35,r/9)); if(R.kind!=='flak') for(let i=0;i<3;i++) armsPuff(p.x+(Math.random()-.5)*r*.4,p.y+.5,p.z+(Math.random()-.5)*r*.4,0x6b6258,r*.25,r*.9,1.6+Math.random(),1.4,.55);
  if(R.kind!=='fuel' && (R.own==='player' || R.vis)) fuelBlastNear(p,r,R.vis);      // stojany benzínky chytia aj od výbuchu vedľa
  if(R.vis) return; if(R.kind==='atgm') mpsEnd(R,p);
  for(const T of armsTargets()){ if(T.off || (R.own==='enemy')===(T.side==='enemy')) continue; const d=Math.hypot(T.x-p.x,T.z-p.z,(T.y+(T.ht||1.8)*.4-p.y)*.7)-(T.hl||.4)*.6; if(d<r) T.hit(R.dmg*Math.max(.25,1-Math.max(0,d)/r),p,_arD.set(T.x-p.x,0,T.z-p.z).normalize().clone(),R); }
  if(R.own!=='enemy' && !HIST_ON()){ ARMS_VBT=-1; for(const b of armsVeh()){ const d=Math.hypot(b.x-p.x,b.z-p.z)-b.hl*.6; if(d<r*.8 && Math.abs(b.y-p.y)<r) armsVehHit(b,R.dmg*Math.max(.3,1-Math.max(0,d)/r),p); } }
  if(!HIST_ON()) for(const H of footHumans()){ const dx=H.x-p.x, dz=H.z-p.z, d=Math.hypot(dx,dz); if(d<r*.7 && Math.abs(H.y-p.y)<r) footHitHuman(H,_arD.set(d>.1? dx/d : 1,0,d>.1? dz/d : 0),2.4); }
  const Q=armsPlayerBox(), dP=Math.hypot(Q.x-p.x,Q.z-p.z,Q.y-p.y); if(R.own==='enemy' && dP<r+Q.hl*.5) armsPlayerHit({ ...R, dmg:R.dmg*Math.max(.3,1-dP/(r+Q.hl)) },p,_arD.set(Q.x-p.x,0,Q.z-p.z).normalize());
}
function footBoomFx(at, k){   // samotný výbuch bez zásahov (footBoom z onfoot.js počíta aj ľudí)
  let B=FOOT.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); FOOT.booms.push(B); } jetBoomStart(B,at.clone? at.clone() : new THREE.Vector3(at.x,at.y,at.z),k||.8);
  const d=Math.hypot(at.x-camera.position.x,at.y-camera.position.y,at.z-camera.position.z); jetSfx('boom',Math.min(1,k||.8)*Math.max(.12,1-d/900)); look.shake=Math.max(look.shake||0,Math.max(0,(1-d/70)*Math.min(1,k)));
}
// zásah hráča: pešo zdravie, vo vozidle výdrž pancierovania (CAR.hp), v historickom lietadle vlastná obsluha
function armsPlayerHit(R, at, d){
  if(ARMS.onPlayer && ARMS.onPlayer(R,at,d)) return; look.shake=Math.max(look.shake||0,.2);
  if(FOOT.on){ footHurt(R.foot||8,R.who||'nepriateľ'); return; }
  if(JET.on) return; const arm=CAR.phys&&CAR.phys.armor||1; vehHurt((R.car||R.dmg*2.2)/arm,R.who);
}
/* ---------- výdrž hráčovho vozidla (len pri streľbe v misiách a z BVP) ---------- */
const VHP={ hp:100, t:9 };
function vehHurt(dmg, who){ VHP.hp-=dmg; VHP.t=0; vehHpHud(); if(VHP.hp<=0){ VHP.hp=100; vehHpHud(); const p=new THREE.Vector3(car.x,car.y+1,car.z); footBoomFx(p,1); if(ARMS.onWreck && ARMS.onWreck(who)){ if(wbdOn()) wbdOut(true); return; } vehWrecked(who); } }
function vehWrecked(who){ car.vx=car.vz=0; if(BMX.s) BMX.s=0; showMsg('Vozidlo zničené – '+(who||'zásah')+'. Pokračuješ s novým.',2600); resetCar(); }
function vehHpHud(){ let e=VHP.el; if(!e){ e=VHP.el=document.createElement('div'); e.id='vehHp'; e.style.cssText='position:absolute;left:50%;bottom:14px;transform:translateX(-50%);width:208px;height:4px;border-radius:2px;overflow:hidden;background:rgba(0,0,0,.55);display:none;pointer-events:none'; e.innerHTML='<i style="display:block;height:100%;background:#e5645a"></i>'; document.getElementById('hud').appendChild(e); }
  e.style.display=VHP.hp<100? 'block' : 'none'; e.firstChild.style.width=Math.max(0,VHP.hp)+'%'; }
function vehHpStep(dt){ VHP.t+=dt; if(VHP.hp<100 && VHP.t>9){ VHP.hp=Math.min(100,VHP.hp+dt*8); vehHpHud(); } }
/* ---------- zvuky zbraní ---------- */
function armsSound(kind, x, z, vol){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, A=ARMS.snd, S={ mg:[.09,1500,.5,.5], cannon:[.32,420,.7,1], rifle:[.14,1900,.6,.6], gun88:[.7,220,.6,1.1], launch:[.9,900,.5,.8], bmg:[.11,1150,.5,.6] }[kind]||[.1,1500,.5,.5];
  if(!A[kind]){ const n=c.sampleRate*S[0]|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); let l=0; for(let i=0;i<n;i++){ const t=i/n, w=Math.random()*2-1; l+=(w-l)*.55; d[i]=(l*.8+w*.35)*Math.exp(-t*(kind==='launch'? 2.5 : 6))*Math.min(1,i/40); } A[kind]=b; }
  const d=Math.hypot(x-camera.position.x,z-camera.position.z), v=S[3]*(vol||1)*Math.min(1,38/(d+30)); if(v<.012) return; const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=A[kind]; s.playbackRate.value=.92+Math.random()*.16; f.type='lowpass'; f.frequency.value=S[1]*Math.max(.35,1-d/900)*1.6; g.gain.value=v*.55; s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
// smer pohľadu kamery ako smer mierenia (BVP, vrtuľník)
function armsAim(out){ return camera.getWorldDirection(out); }
// bod, kam mieri kamera: policajný vrtuľník blízko zameriavača (v = rýchlosť strely, kvôli predsunu), inak prvý zásah zeme alebo budovy, najviac max metrov
function armsAimPoint(out, max, skip, v){
  camera.getWorldDirection(_arD); const O=camera.position; let t=skip||6; for(;t<max;t+=t<60? 1.5 : t<250? 4 : 9) if(l39GunHitAt(O.x+_arD.x*t,O.y+_arD.y*t,O.z+_arD.z*t)) break;
  { const Q=fuelShotSeg(O,_arB.copy(O).addScaledVector(_arD,t)); if(Q && Q.t*t>(skip||6)) t*=Q.t; }      // stojan benzínky
  const T=heliTarget(); ARMS.lock=false; if(!T.off){ const y=T.y+T.ht*.5, dx=T.x-O.x, dy=y-O.y, dz=T.z-O.z, s=dx*_arD.x+dy*_arD.y+dz*_arD.z, m=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-s*s)); if(s>0 && s<t && m<4+s*.04){ const k=v? s/v : 0; ARMS.lock=true; return out.set(T.x+HELI.vx*k,y,T.z+HELI.vz*k); } }
  const P=mpdAim(O,_arD,t); if(P){ const k=v? P.s/v : 0; ARMS.lock=true; return out.set(P.x+P.v.x*k,P.y+P.ht*.5+P.v.y*k,P.z+P.v.z*k); }   // iný hráč online
  return out.set(O.x+_arD.x*t,O.y+_arD.y*t,O.z+_arD.z*t);
}
function HIST_ON(){ return typeof HIST!=='undefined' && HIST.on; }   // historická mapa: súčasné vozidlá a ľudia sa nekreslia ani netrafia
