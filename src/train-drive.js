'use strict';
// Levice 3D – riadenie vlaku hráčom: nastúpi pešo do stojaceho alebo pomaly idúceho vlaku a vedie ho po skutočnej trati
/* Vlak zostáva v TRAINS.moving s príznakom drv (závory, zvuk, minimapa a premávka ho vidia ako každý iný), polohu na trase mení hráč.
   A/D prepína smer na najbližšom rozvetvení: trasy, ktoré sa s terajšou kryjú pod celým vlakom. */
const TRD={ T:null, dir:1, alt:[], ai:0, ck:0, info:'', stopN:'', cam:0 };
CAR_MODELS.vlak={ name:'Vlak', label:'VLAK', npc:true, train:true, kitFn:()=>trdKit(), maxSpeed:33, power:1, nitro:0, mass:60, armor:9, ht:4, rpmMax:1000, engine:'none', info:'W pridať, S brzda' };
function trdOn(){ return !!TRD.T && carKey==='vlak' && !FOOT.on && !JET.on; }
function trdKit(){
  const g=new THREE.Group(), b=new THREE.Group(); g.add(b); g.visible=false; scene.add(g);
  return { group:g, body:b, wheels:[], steer:[], mats:{}, flame:null, modelFlame:null, pops:null, lights:()=>{}, wr:.46, wx:.75, wz:[6,-6], hl:9, hw:1.5, cam:2, colR:1.5, colOffs:[0], drive:trdDrive, mesh:trdMesh, camera:trdCamera, reset:()=>{ if(TRD.T){ TRD.T.v=0; showMsg('Vlak stojí',900); } } };
}
// najbližší vozeň vlaku k hráčovi pešo
function trdNear(){
  let best=null, bd=30; for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){ if(T.mpg && T.other || c.cx===undefined || !c.mesh.visible || Math.abs(car.y-c.cy)>4) continue; const d=Math.hypot(c.cx-car.x,c.cz-car.z)-c.L/2; if(d<bd){ bd=d; best={ T, x:c.cx, z:c.cz, h:c.h, L:c.L, v:T.v }; } } return best;
}
function trdTake(N){
  const T=N.T; if(T.parked && !trdRoute(T)){ showMsg('Táto koľaj sa na trať nenapája',1800); return null; }
  T.drv=true; T.parked=false; T.state='run'; T.wait=0; TRD.T=T; TRD.ck=0; TRD.alt=[]; const i=TRAINS.parked.indexOf(T); if(i>=0) TRAINS.parked.splice(i,1); if(!TRAINS.moving.includes(T)) TRAINS.moving.push(T);
  const f=T.cars[0]; Object.assign(N,{ x:f.cx, z:f.cz, h:trdHead(T).h }); CAR_MODELS.vlak.kit.hl=f.L/2; showMsg('🚆 Riadiš vlak – W pridať, S brzda, K húkačka',3000); return 'vlak';
}
function trdHead(T){ const a=curveAt(T.R.C,T.s-1), b=curveAt(T.R.C,T.s-9); return { x:a.x, z:a.z, y:a.y, h:Math.atan2(a.z-b.z,a.x-b.x) }; }
// odstavený vlak: trasa z jeho bočnej koľaje na najdlhšiu trať (A* po koľajovom grafe)
function trdRoute(T){
  const G=TRAINS.G; if(!G) return false; const near=p=>{ let b=-1, bd=1e9; for(let i=0;i<G.X.length;i++){ const d=Math.hypot(G.X[i]-p.x,G.Z[i]-p.z); if(d<bd){ bd=d; b=i; } } return b; };
  const C0=T.R.C, ends=[near(C0[0]),near(C0[C0.length-1])], out=[]; for(const R of TRAINS.routes) for(const p of [R.C[0],R.C[R.C.length-1]]){ const n=near(p); if(!out.includes(n)) out.push(n); }
  let best=null; const mid=curveAt(C0,T.s-T.len/2);
  for(const k of [0,1]) for(const e of out){ const N=roadPath(ends[k],e,G,400000); if(!N || N.length<30) continue; const C=railCurve(G,N); let sm=-1, bd=2.5; for(let i=0;i<Math.min(C.length,600);i++){ const d=Math.hypot(C[i].x-mid.x,C[i].z-mid.z); if(d<bd){ bd=d; sm=C[i].s; } } if(sm<0) continue;
    let sharp=0; for(let i=4;i<C.length-4;i+=2){ const a=Math.atan2(C[i].z-C[i-4].z,C[i].x-C[i-4].x), b=Math.atan2(C[i+4].z-C[i].z,C[i+4].x-C[i].x); if(Math.abs(angWrap(b-a))>.75){ sharp=1; break; } }
    const len=C[C.length-1].s, sc=len-sharp*1e6; if(!best || sc>best.sc) best={ sc, C, len, s:sm+T.len/2, k }; }
  if(!best || best.len<2000) return false;
  const stops=[]; for(const [,x,z] of RAIL_STOPS){ let bd=60, bs=-1; for(const p of best.C){ const d=Math.hypot(p.x-x,p.z-z); if(d<bd){ bd=d; bs=p.s; } } if(bs>=0) stops.push(bs); } stops.sort((a,b)=>a-b);
  const h0=trdHead(T).h; T.R={ C:best.C, len:best.len, stopS:-1e6, stops }; T.s=Math.max(T.len+2,best.s); T.ns=0; if(Math.cos(trdHead(T).h-h0)<0){ T.cars.reverse(); for(const c of T.cars) c.flip=c.flip? 0 : 1; } placeTrain(T); return true;
}
// meno zastávky v dĺžke s danej trasy
function trdStopName(R, s){ const p=curveAt(R.C,s); if(Math.abs(s-R.stopS)<2) return 'Levice'; let b='', bd=90; for(const [n,x,z] of RAIL_STOPS){ const d=Math.hypot(p.x-x,p.z-z); if(d<bd){ bd=d; b=n; } } return b||'zastávka'; }
function trdEndName(R){ const L=R.stops||[]; return L.length? trdStopName(R,L[L.length-1]) : 'koniec trate'; }
// ďalšie trasy, na ktoré sa dá prejsť: rovnaká koľaj aj smer pod celým vlakom
function trdAlts(T){
  const all=[]; for(const R of TRAINS.routes){ all.push(R); if(R.rev) all.push(R.rev); } const pts=[0,.5,1].map(k=>curveAt(T.R.C,T.s-T.len*k)), h=trdHead(T).h, L=[{ R:T.R, s:T.s }];
  for(const R of all){ if(R===T.R) continue; let s=-1, bd=1.6; for(let i=0;i<R.C.length;i+=2){ const p=R.C[i], d=Math.hypot(p.x-pts[0].x,p.z-pts[0].z); if(d<bd){ bd=d; s=p.s; } } if(s<T.len+2) continue; const a=curveAt(R.C,s), b=curveAt(R.C,s-8); if(Math.cos(Math.atan2(a.z-b.z,a.x-b.x)-h)<.9) continue;
    if(pts.every((p,k)=>{ const q=curveAt(R.C,s-T.len*k*.5); return Math.hypot(q.x-p.x,q.z-p.z)<3.5; }) && !L.some(o=>trdEndName(o.R)===trdEndName(R))) L.push({ R, s }); }
  return L;
}
function trdSwitch(d){
  const T=TRD.T; if(!T) return; const L=trdAlts(T); if(L.length<2){ showMsg('Pred vlakom teraz nie je iná trať',1300); return; } TRD.ai=(TRD.ai+d+L.length)%L.length; const N=L[TRD.ai===0? (d>0? 1 : L.length-1) : TRD.ai]; TRD.ai=0; T.R=N.R; T.s=N.s; T.ns=0; showMsg('🔀 Smer: '+trdEndName(N.R),1800); raceBeep(520,.08);
}
window.addEventListener('keydown',e=>{ if(e.repeat || !trdOn() || state!=='drive' || ASK.on) return; if(e.code==='KeyA' || e.code==='ArrowLeft') trdSwitch(-1); else if(e.code==='KeyD' || e.code==='ArrowRight') trdSwitch(1); });
function trdDrive(dt){
  const T=TRD.T; if(!T) return; const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, dn=keys['ArrowDown']||keys['KeyS']||TOUCH.down||keys['Space'], heavy=T.kind==='freight'||T.kind==='shunt'? .6 : 1;
  if(up) T.v+=(T.v<-.1? 2.4 : 1.15*heavy*(1-Math.max(0,T.v)/33))*dt; else if(dn){ if(T.v>.15) T.v=Math.max(0,T.v-2.1*dt); else if(!keys['Space']) T.v=Math.max(-9,T.v-.8*heavy*dt); else T.v=0; } else T.v-=Math.sign(T.v)*Math.min(Math.abs(T.v),(.035+.0004*T.v*T.v)*dt);
  T.s+=T.v*dt; const hi=T.R.len-4, lo=T.len+3; if(T.s>hi){ T.s=hi; if(T.v>1) showMsg('🚧 Koniec trate na mape',1600); T.v=0; } if(T.s<lo){ T.s=lo; T.v=Math.max(0,T.v); }
  const H=trdHead(T), f=curveAt(T.R.C,T.s-T.cars[0].L/2); car.x=f.x; car.z=f.z; car.y=f.y-ROAD_Y; car.h=H.h; car.vx=Math.cos(H.h)*T.v; car.vz=Math.sin(H.h)*T.v; car.fwd=T.v; car.steer=0; car.yaw=0; car.air=false; car.flat=[0,0,0,0]; NITRO.active=false; NITRO.tank=1; curRoad=null; offRoad=false; car.braking=!!dn;
  TRD.ck-=dt; if(TRD.ck<=0){ TRD.ck=.5; const st=(T.R.stops||[]).find(s=>s+T.len/2>T.s-6); TRD.info= st===undefined? 'do konca trate '+trdKm(hi-T.s) : trdStopName(T.R,st)+' '+trdKm(Math.max(0,st+T.len/2-T.s)); TRD.at= st!==undefined && Math.abs(st+T.len/2-T.s)<18 && Math.abs(T.v)<.2? trdStopName(T.R,st) : ''; }
}
function trdKm(m){ return m>950? (m/1000).toFixed(1).replace('.',',')+' km' : Math.round(m/10)*10+' m'; }
function trdMesh(){ carGroup.position.set(car.x,car.y+ROAD_Y,car.z); carGroup.rotation.set(0,Math.PI/2-car.h,0); if(state==='drive' && TRD.info!==TRD.shown){ TRD.shown=TRD.info; elStreet.textContent=TRD.info; placeShown=placeCand; } }   // v riadku Ulica ďalšia zastávka
function trdCamera(dt){
  const v=Math.abs(car.fwd), a0=car.h; TRD.cam+=angWrap(a0-TRD.cam)*(1-Math.exp(-dt*1.6)); if(!look.drag){ look.idle+=dt; if(look.idle>2.5){ look.yaw=angWrap(look.yaw); const k=1-Math.exp(-dt*1.6); look.yaw-=look.yaw*k; look.pitch-=look.pitch*k; } }
  const R=(23+v*.25)*look.zoom, el=Math.max(.05,Math.min(1.3,.3+look.pitch)), a=TRD.cam+Math.PI+look.yaw, tx=car.x+Math.cos(a)*R*Math.cos(el), ty=car.y+3+R*Math.sin(el), tz=car.z+Math.sin(a)*R*Math.cos(el), k=1-Math.exp(-dt*(look.drag? 12 : 5));
  camPos.x+=(tx-camPos.x)*k+car.vx*dt*(1-k); camPos.z+=(tz-camPos.z)*k+car.vz*dt*(1-k); camPos.y+=(ty-camPos.y)*k; if(Math.hypot(camPos.x-tx,camPos.z-tz)>40) camPos.set(tx,ty,tz); camPos.y=Math.max(camPos.y,groundH(camPos.x,camPos.z)+1);
  camera.up.set(0,1,0); camera.position.copy(camPos); lookPos.set(car.x+Math.cos(a0)*7,car.y+3.2,car.z+Math.sin(a0)*7); camera.lookAt(lookPos); const f=62; if(Math.abs(camera.fov-f)>.05){ camera.fov+=(f-camera.fov)*Math.min(1,dt*4); camera.updateProjectionMatrix(); } camSun(car.x,car.y,car.z);
}
// opustený vlak: keď je hráč ďaleko, prevezme ho späť bežná prevádzka
function trdUpdate(){ const T=TRD.T; if(!T || trdOn()) return; const c=T.cars[0]; if(T.gone || state==='menu' || (carKey!=='vlak' && c.cx!==undefined && Math.hypot(c.cx-car.x,c.cz-car.z)>420)){ T.drv=false; T.state='run'; T.ns=0; while(T.ns<(T.R.stops||[]).length && T.R.stops[T.ns]+T.len/2<T.s+5) T.ns++; if(T.R.stopS<-1e5) T.R.stopS=-1e6; TRD.T=null; } }
