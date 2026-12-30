'use strict';
// Levice 3D – zrážky medzi hráčmi v online voľnej jazde (mph*)
/* Každý hráč počíta len svoje vozidlo; ostatní sú preň pohyblivá prekážka s hmotnosťou.
   Poloha: hráč do MPH_NEAR metrov sa kreslí tam, kde je práve teraz (posledná správa + rýchlosť × jej vek), nie o MP_LAG neskôr –
   obaja tak vidia rovnakú vzájomnú polohu. Rozdiel po každej správe sa plynule vyhladí (R.ex0…).
   Náraz: kto ho zistí, zmení svoju rýchlosť hneď a druhému pošle jeho zmenu rýchlosti (položka druhu 5 medzi položkami premávky, server ju len
   prepustí). Kto ten istý náraz zistil sám, správu zahodí (MPH_SAME), inak by ho dostal dvakrát.
   Hráči stoja na štarte na tom istom mieste: prekážkou je druhý hráč, až keď sa raz od seba vzdialili (R.solid); po presune a po pauze znova.
   Položka: [5e9+hráč*1e4+poradie, 1, 5, x, z, komu, dvx, dvz, sila] */
const MPH={ kick:[], seen:new Map(), seq:0, kx:0, kz:0, px:0, pz:0 };
const MPH_NEAR=50, MPH_FAR=100, MPH_SAME=450, MPH_DOWN=128;      // MPH_DOWN: príznak stavu „hráč pešo leží“ (MP_F)

/* ---------- poloha blízkeho hráča ---------- */
// volá mpRemote po dopočítaní medzi správami; upraví R.x, R.y, R.z, R.h a _mpQ
function mphPredict(R, dt, now){
  const B=R.buf, n=B[B.length-1], p=R.pn, ix=R.x, iy=R.y, iz=R.z;
  if(n!==p){
    const ox=R.qx, oy=R.qy, oz=R.qz; let vx=0, vy=0, vz=0, wh=0, jump=!p || p[1]!==n[1]; const h=mphYaw(n);
    if(!jump){ const d=(n[0]-p[0])/1000, X=n[2]-p[2], Y=n[3]-p[3], Z=n[4]-p[4], v=Math.max(Math.abs(n[9]),Math.abs(p[9]));
      if(Math.hypot(X,Z)>8+v*d*2.5) jump=true;
      else if(d>.02 && d<.6){ vx=X/d; vy=Y/d; vz=Z/d; wh=Math.max(-3,Math.min(3,angWrap(h-mphYaw(p))/d)); }
      else if(d>=.6){ vx=Math.cos(h)*n[9]; vz=Math.sin(h)*n[9]; } }      // rozbeh po státí: medzi správami sú až 2 s
    R.pn=n; R.nh=h; R.vx=vx; R.vy=vy; R.vz=vz; R.wh=wh;
    if(jump){ R.solid=false; R.ex0=R.ey0=R.ez0=0; R.kvx=R.kvz=0; if(R.mdl && p) dmgRepair(R.mdl); }      // presun alebo iné vozidlo
    else{ const T=mphAge(R,now), f=dt>0? 1 : 0; R.ex0+=ox+vx*dt*f-(n[2]+vx*T); R.ey0+=oy+vy*dt*f-(n[3]+vy*T); R.ez0+=oz+vz*dt*f-(n[4]+vz*T); if(Math.hypot(R.ex0,R.ez0)>8) R.ex0=R.ey0=R.ez0=0; }
  }
  if(R.pause){ R.solid=false; R.vx=R.vy=R.vz=R.wh=0; }
  // moja rana mu mení rýchlosť hneď; keď príde stav, v ktorom ju už má, prestane sa pripočítavať
  if(R.kvx || R.kvz){ if(R.pn[0]>R.kT+250 || now-R.kAt>700) R.kvx=R.kvz=0; else{ R.ex0+=R.kvx*dt; R.ez0+=R.kvz*dt; } }
  const T=mphAge(R,now), e=Math.exp(-dt*9); R.ex0*=e; R.ey0*=e; R.ez0*=e; R.qx=n[2]+R.vx*T; R.qy=n[3]+R.vy*T; R.qz=n[4]+R.vz*T;
  const d=Math.hypot(R.qx-car.x,R.qz-car.z); let w= JET.on || R.air || n[1]==='vlak'? 0 : Math.max(0,Math.min(1,(MPH_FAR-d)/(MPH_FAR-MPH_NEAR))); R.near=w>=1;
  if(w>0){ R.x+=(R.qx+R.ex0-R.x)*w; R.y+=(R.qy+R.ey0-R.y)*w; R.z+=(R.qz+R.ez0-R.z)*w;
    const q=_mpQ2.set(n[5],n[6],n[7],n[8]).normalize(), a=-R.wh*T/2; _mphQ.set(0,Math.sin(a),0,Math.cos(a)).multiply(q); if(!R.qh) R.qh=_mphQ.clone(); R.qh.slerp(_mphQ,1-Math.exp(-dt*14)); _mpQ.slerp(R.qh,w);      // nový smer sa vyhladí
    _mpV.set(0,0,1).applyQuaternion(_mpQ); R.h=Math.atan2(_mpV.z,_mpV.x); }
  else R.qh=null;
  R.sx=R.x-ix; R.sy=R.y-iy; R.sz=R.z-iz;      // o toľko sa posunie aj náves
}
const _mphQ=new THREE.Quaternion();
function mphYaw(s){ const x=s[5], y=s[6], z=s[7], w=s[8]; return Math.atan2(1-2*(x*x+y*y),2*(x*z+w*y)); }      // smer +z modelu v rovine (x, z)
function mphAge(R, now){ return Math.max(0,Math.min(.35,(now-R.off-R.pn[0])/1000)); }

/* ---------- náraz ---------- */
function mphMass(R){ return R.key[0]==='@'? .15 : R.air? 8 : (CAR_MODELS[R.key]||{}).mass||1; }
// obdĺžniky hráča R: vozidlo a náves
function mphBoxes(R){
  const K=!R.A && CAR_MODELS[R.key] && CAR_MODELS[R.key].kit, L=[{ x:R.x, z:R.z, h:R.h, hl:R.A? .25 : K? K.hl : 6, hw:R.A? .25 : K? K.hw : 1.6 }];
  if(R.ex && R.ex.visible){ _mpV.set(0,0,1).applyQuaternion(R.ex.quaternion); L.push({ x:R.ex.position.x, z:R.ex.position.z, h:Math.atan2(_mpV.z,_mpV.x), hl:TRV.HL, hw:TRV.HW }); } return L;
}
// kruh (x, z, r) proti obdĺžniku: smer od neho von, hĺbka a miesto dotyku; null = nedotýkajú sa
function mphTouch(b, x, z, r){
  const fx=Math.cos(b.h), fz=Math.sin(b.h), dx=x-b.x, dz=z-b.z, lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, cx=Math.max(-b.hl,Math.min(b.hl,lx)), cy=Math.max(-b.hw,Math.min(b.hw,ly));
  let nx=lx-cx, ny=ly-cy, d=Math.hypot(nx,ny); if(d>=r) return null;
  if(d<1e-6){ const px=b.hl-Math.abs(lx), py=b.hw-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else{ nx=0; ny=Math.sign(ly)||1; d=-py; } } else{ nx/=d; ny/=d; }
  return { d:r-d, wx:nx*fx-ny*fz, wz:nx*fz+ny*fx, cx, cy };
}
// moje vozidlo ako kruhy pozdĺž osi [posun, polomer]
function mphProbes(){
  if(FOOT.on) return [[0,FOOT_R]]; const r=Math.min(CAR_HW||.9,CAR_HL||2), e=Math.max(0,(CAR_HL||2)-r), n=Math.ceil(e/r), L=[]; if(!n) return [[0,r]]; for(let i=-n;i<=n;i++) L.push([e*i/n,r]); return L;
}
// volá physWorld (vozidlo) a footCollide (pešo)
function mpCollide(){
  if(!MP.ok || JET.on) return; const now=performance.now(), PM=physPlayerMass(), P=mphProbes(), c=Math.cos(car.h), s=Math.sin(car.h);
  if(Math.hypot(car.x-MPH.px,car.z-MPH.pz)>8+Math.hypot(car.vx,car.vz)*.2) for(const R of MP.P.values()) R.solid=false;      // presunul som sa ja
  if(MPH.kx || MPH.kz){ car.vx+=MPH.kx; car.vz+=MPH.kz; MPH.kx=MPH.kz=0; }      // rana od iného hráča: tu, aby ju prevzala fyzika každého vozidla
  for(const R of MP.P.values()){
    if(!R.near || !R.g || !R.has || R.pause || R.gone || R.key==='vlak' || Math.abs(R.y-car.y)>2.5){ if(R.pause || R.gone || !R.near) R.solid=false; continue; }
    if(Math.hypot(R.x-car.x,R.z-car.z)>30) { R.solid=true; continue; }
    const B=mphBoxes(R), M=mphMass(R);
    if(!R.solid){ if(!B.some(b=>P.some(([o,r])=>mphTouch(b,car.x+c*o,car.z+s*o,r+.4)))) R.solid=true; continue; }
    for(const b of B) for(const [o,r] of P){
      const q=mphTouch(b,car.x+c*o,car.z+s*o,r); if(!q) continue; const k=M/(PM+M); car.x+=q.wx*q.d*k; car.z+=q.wz*q.d*k;
      if(now-(R.evT||0)<MPH_SAME) continue;      // túto ranu mi už poslal on
      const vn=(car.vx-R.vx-R.kvx)*q.wx+(car.vz-R.vz-R.kvz)*q.wz; if(vn>=0) continue;
      const j=-(1+(vn<-2? .3 : 0))*vn/(1/PM+1/M), jx=q.wx*j, jz=q.wz*j; car.vx+=jx/PM; car.vz+=jz/PM; DMG.off=o;
      R.kvx-=jx/M; R.kvz-=jz/M; R.kT=now-R.off; R.kAt=now; R.ax-=jx/M; R.az-=jz/M; R.av=Math.max(R.av,-vn); if(vn<-.5) R.hitT=now;
      if(vn<-3){ mphHurt(R,q.wx,q.wz,j/M); thud(Math.min(1,-vn/15),R.A || FOOT.on? 'body' : undefined); MP.sendT=Math.min(MP.sendT,now); }      // silný náraz neodkladať do ďalšieho pravidelného odoslania
    }
  }
  MPH.px=car.x; MPH.pz=car.z;
}
// plechy a okná druhého hráča u mňa; (wx, wz) = smer od neho ku mne
function mphHurt(R, wx, wz, v){ if(R.A || !R.mdl) return; const m=DMG.mute; DMG.mute=true; dmgHit(R.mdl,R.h,wx,wz,v,R.vx,R.vz,R.y); DMG.mute=m; }

/* ---------- posielanie rán ---------- */
// volá mpnItems pri každom odosielaní; rana sa opakuje pol sekundy, server z jedného hráča posiela ďalej len poslednú správu
function mphItems(out, now){
  for(const R of MP.P.values()){ if(!(Math.hypot(R.ax,R.az)>.25)) continue; const r=v=>Math.round(v*100)/100; MPH.kick.push({ t:now, q:[5e9+MP.id*1e4+(++MPH.seq%1e4),1,5,r(car.x),r(car.z),R.id,r(R.ax),r(R.az),r(R.av)] }); R.ax=R.az=R.av=0; }
  if(MPH.kick.length) MPH.kick=MPH.kick.filter(k=>now-k.t<500).slice(-8); for(const k of MPH.kick) out.push(k.q);
}
function mphRecv(R, q){
  if(q[5]!==MP.id || q.length<9 || MPH.seen.has(q[0])) return; const now=performance.now(); for(const [g,t] of MPH.seen) if(now-t>5000) MPH.seen.delete(g); MPH.seen.set(q[0],now);
  let [vx,vz,v]=[+q[6],+q[7],+q[8]]; if(state!=='drive' || JET.on || !R.solid || !R.g || !(Math.hypot(q[3]-car.x,q[4]-car.z)<30) || now-(R.hitT||0)<MPH_SAME) return;
  const u=Math.hypot(vx,vz); if(!(u>0)) return; const k=Math.min(1,40/u); MPH.kx+=vx*k; MPH.kz+=vz*k; if(v>.5) R.evT=now;
  if(v>3){ const M=mphMass(R), PM=FOOT.on? .15 : physPlayerMass(); mphHurt(R,vx/u,vz/u,u*k*PM/M); thud(Math.min(1,v/15),R.A || FOOT.on? 'body' : undefined); }
}
