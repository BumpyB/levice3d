'use strict';
// Levice 3D – totemy, stožiare a iné vysoké veci sa dajú zvaliť (tpl*): po náraze alebo zásahu padnú na zem a ostanú ležať
/* Cenníky benzínok, stĺp McDonald's, stožiar Tesca, bilbordy, vysielače, komíny, vodojemy, sochy, kríže… sú zlúčené v pevných sieťach (batch.js).
   Pri zvalení sa ich trojuholníky vystrihnú do vlastnej skupiny s počiatkom v päte (rubTake v ruins.js) a tá sa otáča okolo päty, kým sa
   nedotkne zeme alebo strechy. Ležia do obnovenia stránky a dá sa cez ne prejsť. Vidia ich aj ostatní hráči (mp-ruins.js).
   Výdrž a potrebná rýchlosť nárazu sú herný odhad. */
const TPL={ L:[], pre:[], fall:[], box:new THREE.Box3() };
const _tpA=new THREE.Vector3(), _tpV=new THREE.Vector3(), _tpD=new THREE.Vector3();
// začiatok id prekážky → polomer hornej časti (m); 0 = podľa prekážky
const TPL_ID=[[/^fuel-py/,1.8],[/^mcd-stlp/,1.8],[/^vin-pylon/,2.3],[/^vin-totem/,1.2],[/^vin-bpylon/,3.2],[/^vin-lamp/,2],[/^bmw-stlp/,3.2],[/^rg-mast/,3],[/^rw-komin/,3.6],[/^wt\d/,7],[/^dino-jur/,3.5],
  [/^(stefanik|panna-maria|trojnicny-stlp|stur-pomnik|pocta-kozmu|svedectvo|priemyselny-stlp|slnečne-hodiny|zena-s-|vm-nep|vm-obelisk|vm-kriz|mem\d|hb-kriz)/,0]];
/* rozľahlejšia vec (pole pergoly, brána, prístrešok zastávky): bs = jej prekážky, (x, z) päta, (ux, uz) smer dlhšej strany; patrí k nej všetko
   od u0 do u1 pozdĺž a do hv naprieč. Padá len naprieč. full = pevná po celej dĺžke, inak je dole len stĺp. Volajú stavby, musí to byť pred tplInit. */
function tplShape(bs, x, z, H, ux, uz, u0, u1, hv, full){ TPL.pre.push({ bs, x, z, H, q:{ ux, uz, u0, u1, hv, full:!!full } }); }
function tplIn(T, x, z){ const q=T.q, dx=x-T.x, dz=z-T.z, u=dx*q.ux+dz*q.uz; return u>=q.u0 && u<=q.u1 && Math.abs(dz*q.ux-dx*q.uz)<=q.hv; }
// po postavení pevných stavieb (boot)
function tplInit(){
  const add=(b,x,z,r,H)=>{ const T={ x, z, r, H, bs:[].concat(b), hw:0, hp:12+H*1.4, hp0:12+H*1.4, done:false }; T.hw=Math.max(.3,Math.min(2.4,T.bs[0].rad*.7)); for(const q of T.bs) q.tpl=T; TPL.L.push(T); };
  for(const b of WORLD.buildings){ if(!b.noRender || b.yT===undefined && b.type!=='pylon' && b.id!==-7912) continue; const g=groundH(b.cx,b.cz);
    if(b.id===-7900) add(b,b.cx,b.cz,3.8,17.5); else if(b.id===-7912) add(b,b.cx,b.cz,2.6,9.7); else if(b.type==='pylon') add(b,b.cx,b.cz,1.8,6.6);
    else if(b.type==='barrier'){ const F=TPL_ID.find(q=>q[0].test(b.id)); if(F && b.yT-g>1.8) add(b,b.cx,b.cz,F[1]||Math.max(1.1,b.rad*1.2),b.yT-g); } }
  for(const P of TPL.pre){ add(P.bs,P.x,P.z,Math.hypot(Math.max(-P.q.u0,P.q.u1),P.q.hv),P.H); TPL.L[TPL.L.length-1].q=P.q; } TPL.pre.length=0;
  const c=SHOP.b.citypark && SHOP.b.citypark.totem; if(c) add(artBarrier(c.x,c.z,.7,.7,0,'cpk-totem',c.y+14),c.x,c.z,1.9,16);
  for(const B of BBD.pos||[]) add(B.bs,B.x,B.z,B.r,B.H);
  fuelTplInit();
}
function tplFind(x, z){ return TPL.L.find(T=>mprC(T.x)===x && mprC(T.z)===z); }

/* ---------- náraz a zásah ---------- */
// volá physBldCollide; true = zvalené, auto ide ďalej
function tplRam(b){
  const T=b.tpl, sp=Math.hypot(car.vx,car.vz), bvp=carKey==='bvp'; if(T.done) return true; if(FOOT.on || CAR.light || JET.on || state!=='drive' || rubBusy()) return false;
  if(sp<(bvp? 2 : Math.min(22,4+T.H*.8))) return false; const l=sp||1, k=bvp? .75 : Math.max(.35,.8-T.H*.02), ux=car.vx/l, uz=car.vz/l; car.vx*=k; car.vz*=k;      // vysoký stožiar auto zvalí len vo veľkej rýchlosti
  look.shake=Math.max(look.shake||0,.35); knockSound('lamp',Math.min(1,sp/15)); tplDrop(T,Math.atan2(uz,ux),0); return true;
}
// úsečka strely A → B (volá armsTest): { t, T } najbližší zásah
function tplShot(A, B){
  if(rubBusy()) return null; let best=null; const mx=(A.x+B.x)/2, mz=(A.z+B.z)/2, R=Math.hypot(B.x-A.x,B.z-A.z)/2+8;
  for(const T of TPL.L){ const Rq=R+(T.q? T.r : 0); if(T.done || T.fuel || Math.abs(T.x-mx)>Rq || Math.abs(T.z-mz)>Rq) continue; const g=groundH(T.x,T.z), q=T.q;
    if(q){ const m=(q.u0+q.u1)/2, y=q.full? g : g+T.H-.6, t=l39GunSegBox(A,B,T.x+q.ux*m,T.z+q.uz*m,Math.atan2(q.uz,q.ux),(q.u1-q.u0)/2,q.hv,y,g+T.H+.3-y); if(t>=0 && (!best || t<best.t)) best={ t, T }; if(q.full) continue; }
    for(const [w,y,h] of q? [[T.hw,g,T.H]] : [[T.hw,g,T.H],[T.r*.7,g+T.H*.55,T.H*.45]]){ const t=l39GunSegBox(A,B,T.x,T.z,0,w,w,y,h); if(t>=0 && (!best || t<best.t)) best={ t, T }; } }
  return best;
}
function tplHit(T, dmg, dx, dz){ if(T.done || dmg<5) return; T.hp-=dmg; if(T.hp<=0) tplDrop(T,Math.atan2(dz,dx),0); }
// výbuch vedľa (volá fuelBlastNear)
function tplBlast(p, r){ if(r<5 || rubBusy()) return; for(const T of TPL.L){ if(T.done || T.fuel) continue; const dx=T.x-p.x, dz=T.z-p.z, d=Math.max(0,Math.hypot(dx,dz)-(T.q && T.q.full? T.r*.7 : T.hw)), g=groundH(T.x,T.z); if(d<r && p.y<g+T.H+r) tplHit(T,30*(1-d/r)+5,dx,dz); } }

/* ---------- pád ---------- */
function tplTake(T, G){
  const g=groundH(T.x,T.z), R=T.r+.4, lo=Math.max(T.bs[0].rad+.5,.8), near=[]; WORLD.bldGrid.query(T.x,T.z,near); const own=near.filter(b=>!b.noRender && !b.ghost && b.pts && Math.hypot(b.cx-T.x,b.cz-T.z)<b.rad+R);
  rubTake(G,[T.x-R,T.x+R,T.z-R,T.z+R],(x,y,z,top)=>{ if(top<g+.4) return false; if(T.q) return y<g+T.H+2 && tplIn(T,x,z); const d=Math.hypot(x-T.x,z-T.z), up=y-g; if(d>(up>Math.min(3,T.H*.4)? R : lo) && !T.bs.some(q=>Math.hypot(q.cx-x,q.cz-z)<.9)) return false; return up<T.H+9 && !own.some(b=>pointInPoly(x,z,b.pts)); });
}
// a = smer pádu; far: 0 moje, 1 iný hráč teraz, 2 zvalené skôr (rovno leží)
function tplDrop(T, a, far){
  if(T.done) return; if(T.fuel){ fuelDrop(T,far); return; } T.done=true; for(const b of T.bs) b.ghost=true; if(T.q){ const n=Math.atan2(T.q.ux,-T.q.uz); a=Math.cos(a-n)>=0? n : n+Math.PI; } a=Math.round(a*1e4)/1e4; const G=new THREE.Group(), g=groundH(T.x,T.z); G.position.set(T.x,g,T.z); tplTake(T,G); rubGroup().add(G); G.traverse(o=>{ o.userData.rub=true; });
  const S=[], pos=G.children.map(m=>m.geometry.attributes.position); let n=0, top=1; for(const p of pos){ n+=p.count; for(let i=0;i<p.count;i++) top=Math.max(top,p.getY(i)); } const st=Math.max(1,Math.ceil(n/260)); let i0=0;
  for(const p of pos) for(let i=0;i<p.count;i++) if(p.getY(i)>top*.3 && (p.getY(i)>top*.97 || i0++%st===0) && S.length<500) S.push(new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)));      // vzorka bodov, ktorými sa dotkne zeme
  const F={ T, G, S, H:top, dx:Math.cos(a), dz:Math.sin(a), th:0, w:.35+1.2/Math.sqrt(top), n:0, far }; if(far===2){ while(!tplFall(F,.03)); return; } TPL.fall.push(F);
  const d=Math.hypot(T.x-camera.position.x,T.z-camera.position.z); if(d<300) for(let i=0;i<6;i++) armsPuff(T.x+Math.random()*2-1,g+.5+Math.random(),T.z+Math.random()*2-1,0x9d948a,.8,3,1.4,.5,.7);
  if(!far){ mprOwn(2,{ cx:T.x, cz:T.z },0,0,a); footPanic(T.x,T.z,40); wantCrime(2); }
}
function tplFloor(x, z){ let y=groundH(x,z); const L=TPL.q||(TPL.q=[]); L.length=0; WORLD.bldGrid.query(x,z,L); for(const b of L) if(b.yT>y && !b.noRender && !b.ghost && b.pts && Math.hypot(b.cx-x,b.cz-z)<b.rad && pointInPoly(x,z,b.pts)) y=b.yT; return y; }
function tplPose(F){ F.G.quaternion.setFromAxisAngle(_tpA.set(F.dz,0,-F.dx),F.th); }
// krok pádu; true = leží
function tplFall(F, dt){
  F.w+=14/F.H*Math.sin(Math.max(.04,F.th))*dt; F.th+=F.w*dt; tplPose(F); let deep=0, P=null;
  if(F.w>0 && F.th>.2) for(const v of F.S){ _tpV.copy(v).applyQuaternion(F.G.quaternion).add(F.G.position); const e=tplFloor(_tpV.x,_tpV.z)-_tpV.y; if(e>deep){ deep=e; P=v; } }
  if(!P){ if(F.th<1.9) return false; F.w=0; return true; }
  if(P.y<F.H*.6 && F.th<1.45){ F.G.position.y+=deep; return false; }      // spodok sa opiera skôr než vrch: nadvihne sa a prevracia sa ďalej
  const arm=Math.max(1,Math.hypot(P.x,P.y,P.z)); F.th=Math.max(0,F.th-deep/arm*.98); tplPose(F); if(F.far!==2 && !F.n) tplLand(F,P); if(++F.n<3 && F.w>.5){ F.w*=-.18; return false; } F.w=0; return true;      // dvakrát nadskočí
}
function tplLand(F, P){
  const T=F.T, d=Math.hypot(T.x-camera.position.x,T.z-camera.position.z); thud(Math.max(.1,1-d/260),'heavy'); knockSound('lamp',Math.max(0,.9-d/200)); look.shake=Math.max(look.shake||0,Math.max(0,.7-d/70));
  for(let u=.3;u<=1;u+=.14) if(d<500) for(let i=0;i<2;i++){ const x=T.x+F.dx*F.H*u+Math.random()*2-1, z=T.z+F.dz*F.H*u+Math.random()*2-1; armsPuff(x,groundH(x,z)+.4,z,i? 0x9d948a : 0xb3aba0,1,3.6,1.6+Math.random(),.6,.7); }
  if(F.far) return; const r=Math.max(.7,T.r*.8); for(const Q of footHumans()){ const x=Q.x-T.x, z=Q.z-T.z, s=x*F.dx+z*F.dz, o=Math.abs(-x*F.dz+z*F.dx); if(s>.5 && s<F.H+.5 && o<(s>F.H*.5? r : .6)) footHitHuman(Q,_tpD.set(F.dx,0,F.dz),2); }      // kto stojí pod ním
}
// volá rubStep
function tplStep(dt){ for(let i=TPL.fall.length-1;i>=0;i--) if(tplFall(TPL.fall[i],Math.min(.04,dt))) TPL.fall.splice(i,1); }
