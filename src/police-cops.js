'use strict';
// Levice 3D – policajti pešo a vojaci z BVP (copTroop, copMil): hliadka pri hráčovi, ktorý ide pešo, zastaví, vystúpia dvaja policajti a strieľajú
/* Telo = model chodca (person.js), miesta v dave za cyklistami. Stavy: out (vystupuje) → act (mieri / dobieha) → back (späť do auta),
   fly / down / getup po zásahu. Kým sú vonku, hliadka stojí. Obaja zastrelení → auto ostane stáť opustené (POLICE.left).
   Počty zásahov, škoda, rozptyl a vzdialenosti sú herné odhady. */
const COP_N=20, COPS=[], COP_HP=2, COP_DMG=10, COP_RANGE=30, COP_RUN=4.7, COP_LEASH=75;
const COP_SAY=['Stoj! Polícia!','Zahoď zbraň!','Ruky hore!','Ľahni na zem!','Ani sa nehni!'];
const COP_FX={ tr:[], fl:[], ti:0, vb:null, vbT:0 };
const _cpA=new THREE.Vector3(), _cpB=new THREE.Vector3(), _cpD=new THREE.Vector3();
function copFree(){ for(let i=0;i<COP_N;i++){ const k=PED_N+PAX_N+CYC_N+i; if(!COPS.some(c=>c.k===k)) return k; } return -1; }
function copFxInit(){
  if(COP_FX.tr.length) return;
  const lm=new THREE.LineBasicMaterial({ color:0xffd890, transparent:true, opacity:.85, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }); lm.userData.glow=true;
  const sm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffc070, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); sm.userData.glow=true;
  for(let i=0;i<8;i++){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(6),3));
    const l=new THREE.Line(g,lm), s=new THREE.Sprite(sm); l.frustumCulled=false; l.visible=s.visible=false; s.scale.set(.8,.8,1); scene.add(l); scene.add(s); COP_FX.tr.push({ l, s, t:0 }); }
}
// dvere auta: i = 0 vodič (vľavo), 1 spolujazdec (vpravo)
function copDoor(U,i){ const c=Math.cos(U.h), s=Math.sin(U.h), w=i? 1.35 : -1.35; return { x:U.x+c*.3-s*w, z:U.z+s*.3+c*w }; }
function copBlocked(x,z){ return inBuilding(x,z) || safeBlock(x,z) || (typeof waterPedBlocked==='function' && waterPedBlocked(x,z)); }
// hliadka dobrzdila: vystúpia tí, čo ešte žijú (U.crew); vráti false, keď dvere nemajú kam
/* ---------- vojaci z BVP (wantBvpStep): vyskočia zadnými dverami, sami dobiehajú hráča a strieľajú dávkami, aj po vozidle ---------- */
const MIL_N=4, MIL_FOOT=45, MIL_CAR=70;      // počet v jednom BVP, dostrel na hráča pešo a vo vozidle (m) – odhad
// uniforma v maskáčoch aj s poťahom na prilbe, každý vojak má inak posunuté škvrny
function milLook(){
  const L=prsLook({ shirt:0, pants:0, skin:pick(SKIN_VILLAGE), hair:pick(HAIR), hs:null, shoe:0x1b1a17, torso:'torsoJ', ext:[['helm',1,0],['rifle',9,0x1e1f22]] }), n=Math.random()*30|0;
  L.shirt=L.sleeve=prsCamo(n); L.pants=L.shin=L.bottom=prsCamo(n+1); L.vest=prsCamo(n+2); L.ext[0][2]=prsCamo(n+3); return L;
}
function copTroop(U, i){
  copFxInit(); const k=copFree(); if(k<0) return false; const c=Math.cos(U.h), s=Math.sin(U.h), w=i%2? .6 : -.6; let D=null; for(const [b,o] of [[-4.1,w],[-4.1,-w],[-1.5,w*3.8],[-1.5,-w*3.8]]){ const x=U.x+c*b-s*o, z=U.z+s*b+c*o; if(!copBlocked(x,z)){ D={ x, z }; break; } } if(!D) return false;
  const m={ k, i, U:null, mil:true, active:true, x:D.x, z:D.z, y:.35, gy:undefined, vx:0, vz:0, vy:0, h:U.h+Math.PI, ph:Math.random()*7, sw:0, armS:.06, tilt:0, spin:0, sc:rnd(.98,1.06), wd:rnd(1.02,1.12), lang:'sk',
    st:'out', t:.35, hp:3, cd:rnd(.5,1.4), losT:0, los:false, aim:0, side:i%2? 1 : -1, pit:0, stand:rnd(14,32), burst:0, sh:0 };
  PRS.rec[k].L=milLook();
  COPS.push(m); if(!i){ thud(.4,'door'); showMsg('Z BVP vyskakujú vojaci so samopalmi',2400); } return true;
}
// vráti [mieri, beží rýchlosťou]
function copMil(c, dt, d, dx, dz, sp){
  c.y=Math.max(0,c.y-dt*2); if(JET.on || FOOT.dead || safeHidden() || state!=='drive') return [false,0]; const R=FOOT.on? MIL_FOOT : MIL_CAR, yh=FOOT.on? (c.ty||footChest()) : .9;
  c.losT-=dt; if(c.losT<=0){ c.losT=.25+Math.random()*.1; c.los=false; if(d<R*1.3){ copMuzzle(c,_cpA); for(const y of FOOT.on? [footChest(),footTop()-.2] : [.9,1.3]){ _cpB.set(car.x,car.y+ROAD_Y+y,car.z); if(copRay(_cpA,_cpB,null)>1){ c.los=true; c.ty=y; break; } } } }
  if(!(c.los && d<R) || c.run && d>c.stand){ c.run=true; c.burst=0; c.aimT=0; return [false,COP_RUN]; } c.run=false;
  c.aimT=(c.aimT||0)+dt; c.h+=angWrap(Math.atan2(dz,dx)-c.h)*Math.min(1,dt*9); c.pit+=(Math.atan2(car.y+yh-(c.gy||car.y)-1.4,d)-c.pit)*Math.min(1,dt*10);
  if(c.burst>0){ if((c.sh-=dt)<=0){ c.sh=.1; c.burst--; c.kick=.5; milShoot(c,d,yh,sp); if(!c.burst) c.cd=rnd(1.3,2.6); } } else if((c.cd-=dt)<=0 && c.aimT>.5 && !c.flinch) c.burst=4+(Math.random()*3|0);
  return [true,0];
}
function milShoot(c, d, yh, sp){
  copMuzzle(c,_cpA); const V=420, t=d/V*.8; _cpD.set(car.x+car.vx*t,car.y+ROAD_Y+yh,car.z+car.vz*t).sub(_cpA).normalize();
  const R=armsFire({ x:_cpA.x, y:_cpA.y, z:_cpA.z, d:_cpD, v:V, g:0, dmg:1, own:'enemy', spr:(FOOT.on? .06 : .045)+Math.min(.05,sp*.0025), life:.4, col:0xffd890, len:6, who:'vojak' }); R.foot=2; R.car=1; mpsPolice('mg',R);
  armsSound('mg',c.x,c.z,.7); armsFlash(_cpA.x,_cpA.y,_cpA.z,.55,.05); footPanic(c.x,c.z,24);
}
function copLook(gun){ return prsLook({ shirt:0x1d2742, pants:0x161c2e, skin:pick(SKIN_VILLAGE), hair:pick(HAIR), shoe:0x15161a, torso:'torsoJ', cap:0x161d33, vest:0xc9d820, gun }); }   // reflexná vesta – odhad
function copsDeploy(U){
  copFxInit(); U.cops=[];
  for(let i=0;i<(U.crew===undefined? 2 : U.crew);i++){
    const k=copFree(); if(k<0) break;
    let D=copDoor(U,i); if(copBlocked(D.x,D.z)) D=copDoor(U,1-i); if(copBlocked(D.x,D.z)) continue;
    const c={ k, i, U, active:true, x:D.x, z:D.z, y:0, gy:undefined, vx:0, vz:0, vy:0, h:U.h+(i? 1 : -1)*1.2, ph:Math.random()*7, sw:0, armS:.06, tilt:0, spin:0, sc:rnd(.98,1.06), wd:rnd(1,1.12), lang:'sk',
      st:'out', t:rnd(.4,.7), hp:COP_HP, cd:rnd(.7,1.3), losT:0, los:false, aim:0, side:i? 1 : -1, pit:0, stand:rnd(8,20) };
    PRS.rec[k].L=copLook(!POLICE.caught);
    COPS.push(c); U.cops.push(c); }
  if(!U.cops.length){ U.cops=null; return false; }
  thud(.25,'door'); say(U.cops[0], COP_SAY[0]);
  showMsg(POLICE.caught? 'Policajti vystúpili a bežia za tebou. Uteč im' : 'Policajti vystúpili a strieľajú po tebe. Kry sa alebo uteč',2600);
  return true;
}
function copRemove(c){ hidePed(c.k); c.active=false; const i=COPS.indexOf(c); if(i>=0) COPS.splice(i,1); if(c.U && c.U.cops){ const j=c.U.cops.indexOf(c); if(j>=0) c.U.cops.splice(j,1); } }
function copsClear(){ while(COPS.length) copRemove(COPS[0]); for(const U of POLICE.left) U.K.group.visible=false; POLICE.left=[]; }
// výbuch / zničenie auta: vonku stojaci policajti bojujú ďalej bez neho
function copsOrphan(U){ for(const c of U.cops||[]) c.U=null; U.cops=null; }
// zastaví hliadka pri hráčovi pešo? (volá updatePolice namiesto driveUnit)
function copUnitHold(U, dt, dist){
  if(U.bvp){ if(!(U.hold>0)) return false; const dv=11*dt; U.v=Math.abs(U.v)<=dv? 0 : U.v-Math.sign(U.v)*dv; const x=U.x+Math.cos(U.h)*U.v*dt, z=U.z+Math.sin(U.h)*U.v*dt; if(inBuilding(x+Math.cos(U.h)*3*Math.sign(U.v),z+Math.sin(U.h)*3*Math.sign(U.v))) U.v=0; else{ U.x=x; U.z=z; } return true; }      // BVP stojí, len kým vyskakujú vojaci (wanted.js)
  if(U.cops){ U.v=0; return true; }
  if(!FOOT.on || FOOT.dead) { U.braking=false; return false; }
  const sight=dist<26 && !losBlocked(U.x,U.z,car.x,car.z);
  if(dist<45 && Math.abs(U.v)<1.6) U.slowT=(U.slowT||0)+dt; else U.slowT=0;   // bližšie sa autom nedostane (dvor, park) – dobehnú pešo
  if(sight) U.braking=true; else if(dist>34) U.braking=false;
  if(!U.braking && U.slowT<2) return false;
  const dv=13*dt; U.v=Math.abs(U.v)<=dv? 0 : U.v-Math.sign(U.v)*dv;
  const nx=U.x+Math.cos(U.h)*U.v*dt, nz=U.z+Math.sin(U.h)*U.v*dt;
  if(inBuilding(nx+Math.cos(U.h)*2*Math.sign(U.v),nz+Math.sin(U.h)*2*Math.sign(U.v))) U.v=0; else { U.x=nx; U.z=nz; }
  if(U.v===0 && !copsDeploy(U)){ U.braking=false; U.slowT=-4; return false; }   // dvere pri stene – popojde a skúsi znova
  return true;
}
// prvá prekážka na úsečke A→B (podiel 0…1, >1 = voľno): budovy, terén, vozidlá okrem vlastného auta
function copRay(A,B,U){
  const L=A.distanceTo(B), n=Math.ceil(L/.8); let best=2;
  for(let i=1;i<n;i++){ const t=i/n; if(l39GunHitAt(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t,A.z+(B.z-A.z)*t)){ best=t; break; } }
  const now=performance.now(); if(!COP_FX.vb || now-COP_FX.vbT>90){ COP_FX.vbT=now; const V=COP_FX.vb=jetVehBoxes().filter(b=>Math.hypot(b.x-car.x,b.z-car.z)<70);
    for(const Q of POLICE.units.concat(POLICE.left)) V.push({ o:Q, x:Q.x, z:Q.z, y:Q.y, h:Q.h, hl:Q.bvp? 3.4 : 2.1, hw:Q.bvp? 1.58 : .85, ht:Q.bvp? 2.2 : 1.5 });
    for(const D of [FOOT.on? FOOT.park : null, FOOT.left]) if(D) V.push({ o:D, x:D.x, z:D.z, y:D.y, h:D.h, hl:D.hl, hw:D.hw, ht:1.4 }); }
  for(const b of COP_FX.vb){ if(b.o===U) continue; const t=l39GunSegBox(A,B,b.x,b.z,b.h,b.hl,b.hw,b.y,b.ht); if(t>=0 && t<best) best=t; }
  return best;
}
function copMuzzle(c,v){ const a=c.h, s=Math.sin(a), k=Math.cos(a); return v.set(c.x+k*.8-s*.2, c.gy+ROAD_Y+1.4*c.sc+Math.sin(c.pit)*.7, c.z+s*.8+k*.2); }
// výstrel: rozptyl rastie so vzdialenosťou, bežiaceho hráča ťažšie trafí; zásah = strela prejde valcom postavy a nič nie je v ceste
function copShoot(c){
  copMuzzle(c,_cpA); const d=Math.hypot(car.x-_cpA.x,car.z-_cpA.z)||1, sp=Math.hypot(FOOT.vx,FOOT.vz), sig=.02+sp*.0055, g=()=>(Math.random()+Math.random()+Math.random()-1.5)*1.4;
  const lie=FOOT.downT>0, yh=lie? .25 : Math.min(c.ty||footChest(),footTop()-.2), ty=car.y+ROAD_Y+yh, ex=g()*sig*d, ey=g()*sig*d*.8;      // odchýlka v mieste cieľa (m): bokom, zvislo
  _cpB.set(car.x,ty,car.z); _cpD.copy(_cpB).sub(_cpA).normalize();
  _cpB.x+=-_cpD.z*ex; _cpB.z+=_cpD.x*ex; _cpB.y+=ey;
  const on=Math.abs(ex)<.3 && (lie? Math.abs(ey)<.25 : yh+ey>0 && yh+ey<footTop()-.02), t=copRay(_cpA,_cpB,c.U), hit=on && t>1;
  if(!hit && t>1) _cpB.addScaledVector(_cpD,12); else if(t<=1) _cpB.lerpVectors(_cpA,_cpB,t);      // minul – letí ďalej / zastavila ho prekážka
  const E=COP_FX.tr[COP_FX.ti]; COP_FX.ti=(COP_FX.ti+1)%COP_FX.tr.length;
  const P=E.l.geometry.attributes.position; P.setXYZ(0,_cpA.x,_cpA.y,_cpA.z); P.setXYZ(1,_cpB.x,_cpB.y,_cpB.z); P.needsUpdate=true; E.l.visible=E.s.visible=true; E.s.position.copy(_cpA); E.t=.05;
  mpsFoot('pistol',_cpA,_cpB);      // výstrel uvidia aj ostatní online
  footShotSound({ rate:.92, vol:.5*Math.min(1,14/(d+6)) }); footPanic(c.x,c.z,22);
  if(hit){ footImpact(_cpB,_cpD,0x7a1612); footHurt(COP_DMG,'policajt'); }
  else if(t<=1) footImpact(_cpB,_cpD,0x8d806c);
}
// krok k bodu: keď je v ceste stena, skúša väčšie uhly na svoju stranu, potom na druhú
function copWalk(c,tx,tz,v,dt){
  const a0=Math.atan2(tz-c.z,tx-c.x);
  for(const k of [0,.5,1,1.5,2,-.5,-1,-1.5,-2]){ const a=a0+k*c.side, f=.7+v*dt;
    if(copBlocked(c.x+Math.cos(a)*f,c.z+Math.sin(a)*f)) continue;
    if(k<0) c.side=-c.side;                                                // ďalej obchádza touto stranou
    c.x+=Math.cos(a)*v*dt; c.z+=Math.sin(a)*v*dt; c.h+=angWrap(a-c.h)*Math.min(1,dt*10); return true; }
  return false;
}
// von z áut (policajné, vlastné hráča), aby cez ne nechodil
function copPush(c,dt){
  for(const o of COPS){ if(o===c || o.st==='fly' || o.st==='down') continue; const dx=c.x-o.x, dz=c.z-o.z, d=Math.hypot(dx,dz); if(d<.9 && d>1e-3){ c.x+=dx/d*(.9-d)*.5; c.z+=dz/d*(.9-d)*.5; } }   // nestoja v sebe
  const R=.32, B=POLICE.units.concat(POLICE.left).map(U=>({ x:U.x, z:U.z, h:U.h, hl:U.bvp? 3.4 : 2.1, hw:U.bvp? 1.58 : .85 })); if(FOOT.on && FOOT.park) B.push(FOOT.park); if(FOOT.left) B.push(FOOT.left);
  for(const b of B){ const fx=Math.cos(b.h), fz=Math.sin(b.h), dx=c.x-b.x, dz=c.z-b.z, lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, ex=b.hl+R-Math.abs(lx), ey=b.hw+R-Math.abs(ly);
    if(ex<=0 || ey<=0) continue;
    const T=c.st==='back'? copDoor(c.U||b,c.i) : car, tx=(T.x-b.x)*fx+(T.z-b.z)*fz, ty=-(T.x-b.x)*fz+(T.z-b.z)*fx, slip=c.mv? COP_RUN*1.8*dt : 0;
    if(ex<ey){ const s=Math.sign(lx)||1, o=c.mil? c.side : Math.sign(ty-ly)||1; c.x+=fx*s*ex-fz*o*slip; c.z+=fz*s*ex+fx*o*slip; c.slip=0; }       // predok / zadok: bokom na stranu cieľa, vojaci sa za BVP rozdelia na obe strany
    else { const s=Math.sign(ly)||1; if(Math.sign(ty)===s && Math.abs(ty)>b.hw){ c.x+=-fz*s*ey; c.z+=fx*s*ey; continue; }        // cieľ je na tej istej strane – stačí odsunúť
      if(!c.slip) c.slip=(lx+tx)>0? 1 : -1;                                     // cez auto nie: popri boku k rohu, zvolený smer drží až za roh
      c.x+=-fz*s*ey+fx*c.slip*slip; c.z+=fx*s*ey+fz*c.slip*slip; } }
}
function copKnock(c,dir,k,other){   // strela 1, výbuch 3, päsť .9; other = zasiahol ho iný hráč online, zločin nie je môj
  if(k>=1) c.hp-=k; c.shot=c.hp<=0; if(c.shot && !other) wantCrime(2);
  if(k>=1 && !c.shot){ c.cd=Math.max(c.cd,.9); c.flinch=.35; say(c,'Au! Som zasiahnutý!'); return; }       // prvý zásah zachytí vesta
  Object.assign(c,{ st:'fly', vx:dir.x*2.2*k, vz:dir.z*2.2*k, vy:1.6*k, y:Math.max(c.y,.05), spin:rnd(-1.5,1.5)*k, h:Math.atan2(-dir.z,-dir.x), t:2.4 });
}
function copHumans(L){   // ciele pre zbrane hráča (footHumans)
  for(const c of COPS) if(c.st!=='fly' && c.st!=='down' && c.gy!==undefined) L.push({ x:c.x, z:c.z, y:c.gy+ROAD_Y+c.y, ht:1.88*c.sc, who:c.mil? 'vojak' : 'policajt', hit:(d,k)=>copKnock(c,d,k) });
  mprMilHumans(L);      // policajti a vojaci, ktorí idú po inom hráčovi (mp-ruins.js)
}
function copPose(c, aiming){
  drawPed(c);
  if(!aiming) return;
  const q=PRS.rec[c.k].q, a=-(Math.PI/2+c.pit)-(c.kick||0)*.2; q.aR=a; q.aL=a+.06; q.eR=q.eL=0; q.sR=.16; q.sL=-.5; q.hy=0; q.hx=-c.pit*.6;   // pištoľ oboma rukami
}
function updateCops(dt, live){
  for(const E of COP_FX.tr){ if(E.t>0){ E.t-=dt; if(E.t<=0) E.l.visible=E.s.visible=false; } }
  if(!live) return;
  const onFoot=FOOT.on && !FOOT.dead, csp=Math.hypot(car.vx,car.vz);
  for(const c of COPS.slice()){
    const U=c.U, dx=car.x-c.x, dz=car.z-c.z, d=Math.hypot(dx,dz)||1; let moved=false, aiming=false, v=0;
    if(d>150 && (c.shot || !U)){ copRemove(c); continue; }
    if(c.st==='fly' || c.st==='down'){
      footRagStep(c,dt); if(c.st==='down' && !c.shot){ c.t-=dt; if(c.t<=0){ c.st='getup'; c.t=.8; } }
      drawPed(c); continue; }
    if(c.st==='getup'){ c.t-=dt; c.tilt*=Math.max(0,1-dt*5); if(c.t<=0){ c.tilt=0; c.st='act'; c.cd=.8; } c.armS+=(.06-c.armS)*Math.min(1,dt*6); drawPed(c); continue; }
    // hráč v aute ho zrazí
    if(!FOOT.on && csp>3.2 && d<8){ const fx=Math.cos(car.h), fz=Math.sin(car.h), lx=-dx*fx-dz*fz, ly=dx*fz-dz*fx;
      if(Math.abs(lx)<CAR_HL+.3 && Math.abs(ly)<CAR_HW+.3 && Math.abs(car.y-c.gy)<1.5){ c.hp=0; copKnock(c,{ x:car.vx/csp, z:car.vz/csp },Math.min(3,1+csp/12)); thud(.6,'body'); addHit(); drawPed(c); continue; } }
    c.kick=Math.max(0,(c.kick||0)-dt*6); c.flinch=Math.max(0,(c.flinch||0)-dt);
    const far=U? Math.hypot(c.x-U.x,c.z-U.z) : 0;
    if(c.st==='out'){ c.t-=dt; c.h+=angWrap(Math.atan2(dz,dx)-c.h)*Math.min(1,dt*6); if(c.t<=0) c.st='act'; }
    else if(c.st==='act' && c.mil){ [aiming,v]=copMil(c,dt,d,dx,dz,csp); if(v && d>4) moved=copWalk(c,car.x,car.z,v,dt); }
    else if(c.st==='act'){
      if(U && (!onFoot || d>COP_LEASH || far>60)){ if(!FOOT.dead){ c.st='back'; c.t=14; } }
      else if(onFoot && POLICE.caught){ if(d<1.3){ arrestSequence(); return; } v=COP_RUN; moved=copWalk(c,car.x,car.z,v,dt); c.aimT=0; }      // chytá rukami, nestrieľa (misia s vlastným priebehom chytenia)
      else if(onFoot){
        c.losT-=dt; if(c.losT<=0){ c.losT=.25; copMuzzle(c,_cpA); c.los=false;
          for(const y of [footChest(),footTop()-.2]){ _cpB.set(car.x,car.y+ROAD_Y+y,car.z); if(copRay(_cpA,_cpB,U)>1){ c.los=true; c.ty=y; break; } } }   // trup, inak aspoň hlava (ponad auto)
        c.run= c.run? !(c.los && d<c.stand) : !(c.los && d<COP_RANGE);          // dobehne na svoju vzdialenosť, potom stojí, kým hráč neujde
        if(c.run){ v=COP_RUN; moved= d>2 && copWalk(c,car.x,car.z,v,dt); c.aimT=0; }
        else { aiming=true; c.aimT=(c.aimT||0)+dt; c.h+=angWrap(Math.atan2(dz,dx)-c.h)*Math.min(1,dt*9);
          c.pit+=(Math.atan2(car.y+1.1-(c.gy||car.y)-1.4,d)-c.pit)*Math.min(1,dt*10);
          c.cd-=dt; if(c.cd<=0 && c.aimT>.45 && !c.flinch && FOOT.on){ c.cd=rnd(.8,1.6); c.kick=1; copShoot(c); if(Math.random()<.12) say(c,pick(COP_SAY)); } } } }
    else if(c.st==='back'){
      if(onFoot && d<COP_LEASH*.7 && far<45 && (!U || U.cops)){ c.st='act'; c.run=true; }
      else if(!U) c.st='act';
      else { const D=copDoor(U,c.i); c.t-=dt; v=COP_RUN;
        if(Math.hypot(D.x-c.x,D.z-c.z)<.5 || c.t<=0){ U.crewIn=(U.crewIn||0)+1; copRemove(c); continue; }
        moved=copWalk(c,D.x,D.z,v,dt); } }
    c.mv=moved; copPush(c,dt);
    // postava: krok ako bežiaci chodec
    if(moved) c.ph+=v*dt/1.9*Math.PI; const amp=moved? .85 : 0; c.sw+=(Math.sin(c.ph)*amp-c.sw)*Math.min(1,dt*14);
    const st=c.st; if(moved) c.st='run'; copPose(c,aiming); c.st=st;
  }
  // posádka: všetci živí späť → hliadka ide ďalej; nikto neprežil → auto ostane opustené
  for(const U of POLICE.units.slice()){ if(!U.cops || U.cops.some(c=>!c.shot)) continue;
    const n=U.crewIn||0; for(const c of U.cops) c.U=null; U.cops=null; U.crewIn=0; U.crew=n; U.braking=false; U.slowT=0; U.path=null; U.replanT=0; U.stuckT=0;
    if(!n){ POLICE.units.splice(POLICE.units.indexOf(U),1); U.v=0; POLICE.left.push(U); } }
  for(const U of POLICE.left.slice()){ policeBeacons(U.K);
    if(Math.hypot(U.x-car.x,U.z-car.z)>250){ U.K.group.visible=false; POLICE.left.splice(POLICE.left.indexOf(U),1); } }
  // stojace auto je prekážka: pešo obdĺžnik, v aute odraz ako od hliadky
  for(const U of POLICE.left.concat(POLICE.units.filter(U=>U.cops))){ if(FOOT.on) footBoxPush({ x:U.x, z:U.z, h:U.h, y:U.y, hl:2.1, hw:.85 },FOOT_R,0); else policeBump(U); }
}
