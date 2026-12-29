'use strict';
// Zraziteľné pouličné lampy, tabule obcí a stromy: pri náraze rýchlejšom ako KNOCK_MIN spadnú v smere jazdy, auto len spomalia
// (tabuľa najmenej, lampa stredne, strom najviac) a stratia kolíziu. Obnovia sa, keď hráč odíde z ich dlaždice a vráti sa
// (ďalej ako 150 m a mimo záberu) – alebo pri novej stavbe dlaždice. Dlaždice ich registrujú (knockRegister) pri stavbe:
// časti = inštancie v InstancedMesh (lampy, stromy) alebo samostatný objekt (tabuľa).
const KNOCK_MIN=15/3.6;   // pod ~15 km/h len náraz bez zlomenia
const KNOCK_LOSS={ fence:.12, sign:.1, lamp:.3, tree:.6 };
const KNOCK={ anim:[], fallen:[], fr:new THREE.Frustum(), pm:new THREE.Matrix4(), v:new THREE.Vector3() };
const _knM=new THREE.Matrix4(), _knR=new THREE.Matrix4(), _knT=new THREE.Matrix4(), _knA=new THREE.Vector3(), _knS=new THREE.Vector3();

// o = objekt hry (lampa, strom, tabuľa); parts = [{ im, i }] inštancie alebo [{ obj }]; pivot = päta v súradniciach siete;
// hide = [{ o, i }] časti, ktoré po páde zmiznú cez o.hide(i,on) (svetelný kruh, lampPools); halo = { pts, i } žiara lampy
function knockRegister(o, kind, parts, pivot, hide, halo){
  const R={ kind, parts, pivot:pivot.clone? pivot.clone() : new THREE.Vector3(pivot.x,pivot.y,pivot.z), hide:hide||[], halo:halo||null, m0:[] };
  for(const p of parts){ if(p.im){ const m=new THREE.Matrix4(); p.im.getMatrixAt(p.i,m); R.m0.push(m); } else R.m0.push(p.obj.quaternion.clone()); }
  if(halo){ const a=halo.pts.geometry.attributes.position; R.h0=[a.getX(halo.i),a.getY(halo.i),a.getZ(halo.i)]; }
  o._kn=R;
  if(o.fallen) knockPose(o, 1);   // dlaždica postavená znova, kým objekt ležal – ostane ležať (obnoví ho až pravidlo návratu)
}
/* pletivový plot: každé 3 m pole je samostatný kus. F = spoločné { mesh, im } (pletivo v jednej sieti, stĺpiky ako inštancie), v = prvý zo šiestich
   vrcholov poľa, i = jeho stĺpik, (nx, nz) = kolmica na plot. Záznam o póze vznikne až pri náraze, polí sú tisíce. */
function knockFence(F, v, i, x, z, nx, nz){ return { F, v, i, x, z, nx, nz }; }
function knockFenceInit(o){
  const a=o.F.mesh.geometry.attributes.position, m0=[]; for(let k=0;k<6;k++) m0.push(new THREE.Vector3(a.getX(o.v+k),a.getY(o.v+k),a.getZ(o.v+k)));
  knockRegister(o,'fence',o.F.im? [{ im:o.F.im, i:o.i }] : [],{ x:o.x, y:(m0[0].y+m0[1].y)/2+.05, z:o.z }); o._kn.v0=m0;
}
function knockFencePose(o, M){ const a=o.F.mesh.geometry.attributes.position; o._kn.v0.forEach((p,k)=>{ KNOCK.v.copy(p); if(M) KNOCK.v.applyMatrix4(M); a.setXYZ(o.v+k,KNOCK.v.x,KNOCK.v.y,KNOCK.v.z); }); a.needsUpdate=true; }
// natočenie dielov pri páde: k = 0 (stojí) … 1 (leží)
function knockPose(o, k){
  const R=o._kn; if(!R) return;
  const F=o.fallen||o._fallDir; if(!F) return;
  const ang=(R.kind==='tree'? 1.5 : 1.45)*(k*k);   // zrýchľuje ako padajúci kmeň
  _knA.set(F.z,0,-F.x).normalize();
  _knR.makeRotationAxis(_knA,ang); _knT.makeTranslation(R.pivot.x,R.pivot.y,R.pivot.z); _knR.premultiply(_knT); _knT.makeTranslation(-R.pivot.x,-R.pivot.y,-R.pivot.z); _knR.multiply(_knT);
  R.parts.forEach((p,j)=>{ if(p.im){ _knM.multiplyMatrices(_knR,R.m0[j]); p.im.setMatrixAt(p.i,_knM); p.im.instanceMatrix.needsUpdate=true; }
    else { p.obj.quaternion.setFromAxisAngle(_knA,ang).multiply(R.m0[j]); } });
  if(R.v0) knockFencePose(o,_knR);
  if(k>0){ for(const h of R.hide) if(!h.off){ h.off=true; h.o.hide(h.i,true); }
    if(R.halo){ const a=R.halo.pts.geometry.attributes.position; a.setXYZ(R.halo.i,0,-1e4,0); a.needsUpdate=true; } }
}
function knockRestore(o){
  const R=o._kn; o.fallen=null; o._fallDir=null; if(!R) return;
  R.parts.forEach((p,j)=>{ if(p.im){ p.im.setMatrixAt(p.i,R.m0[j]); p.im.instanceMatrix.needsUpdate=true; } else p.obj.quaternion.copy(R.m0[j]); });
  if(R.v0) knockFencePose(o,null);
  for(const h of R.hide) if(h.off){ h.off=false; h.o.hide(h.i,false); }
  if(R.halo){ const a=R.halo.pts.geometry.attributes.position; a.setXYZ(R.halo.i,...R.h0); a.needsUpdate=true; }
}
// náraz auta: objekt spadne v smere jazdy, auto stratí časť rýchlosti (vráti true = prejde cez neho)
function knockHit(o, kind, x, z){
  if(o.fallen || o._fallDir) return true;   // padá alebo leží
  const sp=Math.hypot(car.vx,car.vz); if(sp<KNOCK_MIN) return false; const fence=kind==='fence'; if(fence && (FOOT.on || CAR.light)) return false;      // pletivo neprerazí chodec ani bicykel
  let loss=KNOCK_LOSS[kind]; if(kind==='tree') loss=Math.min(.85,loss+(o.r||0)*.25);   // hrubší kmeň zastaví viac
  let dir={ x:car.vx/sp, z:car.vz/sp }; if(fence){ const vn=dir.x*o.nx+dir.z*o.nz; if(Math.abs(vn)*sp<KNOCK_MIN*.7) return false; const s=Math.sign(vn); dir={ x:o.nx*s, z:o.nz*s }; if(!o._kn) knockFenceInit(o); }      // popri plote sa auto len šúcha; pole padá kolmo od auta
  car.vx*=1-loss; car.vz*=1-loss;
  o._fallDir=dir; o.fallen=null;
  KNOCK.anim.push({ o, t:0, dur:kind==='tree'? 1.1 : kind==='lamp'? .8 : fence? .4 : .55 });
  knockSound(kind, Math.min(1,sp/20));
  if(typeof look!=='undefined') look.shake=Math.max(look.shake||0, kind==='tree'? .5 : .25);
  const t=tileAt(o.x,o.z); KNOCK.fallen.push({ o, tile:t, left:false });
  return true;
}
// každý snímok: animácia pádu, obnova po návrate do dlaždice
function updateKnock(dt){
  for(let i=KNOCK.anim.length-1;i>=0;i--){ const A=KNOCK.anim[i]; A.t+=dt; const k=Math.min(1,A.t/A.dur);
    knockPose(A.o,k); if(k>=1){ A.o.fallen=A.o._fallDir; KNOCK.anim.splice(i,1); } }
  if(!KNOCK.fallen.length || !TILES.list) return;
  const pt=tileAt(car.x,car.z); let frOk=false;
  for(let i=KNOCK.fallen.length-1;i>=0;i--){ const F=KNOCK.fallen[i], o=F.o;
    if(!o.fallen && !o._fallDir){ KNOCK.fallen.splice(i,1); continue; }
    if(pt!==F.tile){ F.left=true; continue; }
    if(!F.left || Math.hypot(o.x-car.x,o.z-car.z)<150) continue;
    if(!frOk){ camera.updateMatrixWorld(); KNOCK.pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); KNOCK.fr.setFromProjectionMatrix(KNOCK.pm); frOk=true; }
    if(KNOCK.fr.containsPoint(KNOCK.v.set(o.x,groundH(o.x,o.z)+3,o.z))) continue;   // v zábere – počká
    knockRestore(o); KNOCK.fallen.splice(i,1);
  }
}
// zvuk nárazu: kov (lampa, tabuľa) – zvonivý úder; drevo (strom) – tupé prasknutie
function knockSound(kind, vol){
  if(!audio.ctx || audio.muted) return;
  const c=audio.ctx, t=c.currentTime, n=c.sampleRate*.5|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*(kind==='tree'? .06 : .03)));
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type= kind==='tree'? 'lowpass' : 'bandpass'; f.frequency.value= kind==='tree'? 700 : 2400; f.Q.value=1;
  const g=c.createGain(); g.gain.value=.55*vol; s.connect(f); f.connect(g); g.connect(audio.master); s.start(t);
  if(kind!=='tree'){ czvHit(.6*vol,'metal'); const o=c.createOscillator(), og=c.createGain(); o.frequency.value= kind==='lamp'? 520 : 880; og.gain.setValueAtTime(.18*vol,t); og.gain.exponentialRampToValueAtTime(.001,t+.9);
    o.connect(og); og.connect(audio.master); o.start(t); o.stop(t+.95); }
  else if(typeof thud==='function') thud(Math.min(1,vol*1.2));
}
