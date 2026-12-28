'use strict';
// Levice 3D – BMX: vlastná fyzika bicykla, skoky, triky, jazda po zábradliach a skejtpark na Vinohradoch
/* Hráč na BMX je vozidlo ako ostatné (CAR_MODELS.bmx), ale pohyb, model a kameru rieši tento súbor (kit.drive / mesh / camera).
   Ovládanie ako v GTA San Andreas: W šliapanie (rýchle ťukanie alebo Shift = šprint), S brzda, A/D riadenie, šípky hore/dole len náklon tela
   (dozadu jazda po zadnom – manual, dopredu nos dolu), C (B) ručná brzda, medzerník (Num 0) skrčiť sa a pustením vyskočiť (dlhšie = vyššie) –
   v GTA je to Ctrl, ale Ctrl+W v prehliadači zatvorí kartu. Vo vzduchu: A/D točenie, šípky alebo W/S salto, medzerník + smer = trik: A barspin, D tailwhip,
   W superman, S no-hander, bez smeru tabletop. Dopad: bicykel musí byť približne v smere letu a podvozkom k zemi. */
const BMX={ s:0, vyG:0, vy:0, vx:0, vz:0, airT:0, y0:0, top:0, pitch:0, ps:0, lean:0, yawR:0, crouch:0, spOld:false, spFresh:false, flip:0, spin:0, fr:0, sr:0,
  tr:null, trP:0, hold:{ super:0, nohand:0, table:0 }, held:{ super:0, nohand:0, table:0 }, done:{ bar:0, whip:0 }, crash:0, cv:null, gr:null, grLen:0, fk:0, ch:0, cy:0, ph:0, px:NaN, pz:NaN, airK:0, seat:0,
  bl:0, wa:0, mn:0, up:0, pk:0, gn:0, std:false, tap:0, combo:null, last:'', total:0, best:0, ses:null, free:{ up:false, dn:false, l:false, r:false }, rails:[], K:null, ker:0, kick:0, says:0 };
const BMX_G=9.3, BMX_VMAX=10.5, BMX_SPRINT=14.5;
try{ BMX.best=+localStorage.getItem('levice-bmx-best')||0; }catch(e){}

/* ---------- model ---------- */
const BMX_BB={ y:.32, z:-.08, r:.16 };      // stred kľúk a ich dĺžka (póza jazdca z nich počíta polohu pedálov)
function bmxBike(color){
  const Y=new THREE.Vector3(0,1,0), paint=new THREE.Color(color), chrome=new THREE.Color(0xc8ccd2), dark=new THREE.Color(0x1f1f21), tyre=new THREE.Color(0x1b1b1b), wall=new THREE.Color(0xb98a52), W=[1,1,1];
  const tube=(L,a,b,r,c,s)=>{ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), l=d.length(), m=new THREE.Matrix4().compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),new THREE.Quaternion().setFromUnitVectors(Y,d.normalize()),new THREE.Vector3(1,1,1));
    L.push({ g:prsTint(new THREE.CylinderGeometry(r,r,l,s||8),W), m, c }); };
  const mesh=L=>{ const m=new THREE.Mesh(prsMerge(L),prsMat()); m.castShadow=!IS_TOUCH; return m; };
  const wheel=()=>{ const L=[], q=new THREE.Matrix4().makeRotationY(Math.PI/2); L.push({ g:prsTint(new THREE.TorusGeometry(.235,.035,8,26),W), m:q, c:tyre },{ g:prsTint(new THREE.TorusGeometry(.222,.03,6,26),W), m:q, c:wall },{ g:prsTint(new THREE.TorusGeometry(.2,.011,5,26),W), m:q, c:chrome });
    for(let i=0;i<9;i++) L.push({ g:prsTint(new THREE.BoxGeometry(.005,.4,.005),W), m:new THREE.Matrix4().makeRotationX(i*Math.PI/9), c:chrome }); tube(L,[-.055,0,0],[.055,0,0],.022,chrome); return mesh(L); };
  const g=new THREE.Group(), piv=[0,.64,.405], front=new THREE.Group(), rear=new THREE.Group(), P=(x,y,z)=>[x-piv[0],y-piv[1],z-piv[2]];
  for(const o of [front,rear]){ o.position.set(...piv); g.add(o); }
  const RH=.29, { y:by, z:bz, r:cl }=BMX_BB, sz=bz-.085, HB=P(0,.55,.43), HT=P(0,.73,.38), BB=P(0,by,bz), ST=P(0,.575,sz), R=[], F=[];
  // rám a zadná časť (pri tailwhipe sa točí okolo riadenia)
  tube(R,HB,HT,.034,paint,12); tube(R,P(0,.685,.393),ST,.024,paint); tube(R,P(0,.60,.42),BB,.028,paint); tube(R,BB,ST,.024,paint);
  for(const s of [-1,1]){ tube(R,P(s*.04,by,bz),P(s*.05,RH,-.5),.016,paint); tube(R,P(s*.03,.565,sz),P(s*.05,RH,-.5),.014,paint); tube(R,P(s*.06,RH,-.5),P(s*.17,RH,-.5),.019,chrome); }
  tube(R,P(-.05,by,bz),P(-.038,by,bz),.075,dark,18); tube(R,P(-.05,RH,-.5),P(-.038,RH,-.5),.035,dark,12); tube(R,P(-.045,by+.075,bz),P(-.045,RH+.035,-.5),.006,dark,5); tube(R,P(-.045,by-.075,bz),P(-.045,RH-.035,-.5),.006,dark,5);
  tube(R,ST,P(0,.655,sz-.027),.015,chrome); { const m=new THREE.Matrix4().makeRotationX(Math.PI/2-.1); m.setPosition(...P(0,.675,sz-.05)); R.push({ g:prsLoft([[-.13,.035,.01],[-.115,.062,.019],[-.07,.07,.024],[-.02,.056,.022],[.03,.036,.019],[.09,.026,.017],[.125,.02,.011],[.132,.01,.005]],10,2.4), m, c:dark }); }      // nízke sedlo so zdvihnutou špičkou
  rear.add(mesh(R));
  // vidlica a riadidlá (natáčanie, barspin)
  tube(F,P(-.05,.55,.43),P(.05,.55,.43),.02,paint); tube(F,HT,P(0,.77,.43),.024,chrome); tube(F,P(-.14,.90,.415),P(.14,.90,.415),.011,chrome);
  for(const s of [-1,1]){ tube(F,P(s*.05,.55,.43),P(s*.05,RH,.5),.017,paint); tube(F,P(s*.06,RH,.5),P(s*.17,RH,.5),.019,chrome); tube(F,P(0,.77,.43),P(s*.26,1.02,.40),.014,chrome); tube(F,P(s*.25,1.02,.40),P(s*.36,1.02,.40),.026,dark); }
  front.add(mesh(F));
  const wf=wheel(), wr=wheel(), crank=new THREE.Group(), C=[]; wf.position.set(...P(0,RH,.5)); front.add(wf); wr.position.set(...P(0,RH,-.5)); rear.add(wr); crank.position.set(...BB); rear.add(crank);
  const ped=[-1,1].map(s=>{ C.push({ g:prsTint(new THREE.BoxGeometry(.018,cl+.02,.025),W), m:new THREE.Matrix4().setPosition(s*.075,s*cl/2,0), c:chrome }); const o=mesh([{ g:prsTint(new THREE.BoxGeometry(.095,.02,.085),W), c:dark }]); o.position.set(s*.13,s*cl,0); crank.add(o); return o; });      // pedále sa pri šliapaní držia vodorovne
  crank.add(mesh(C));
  return { g, front, rear, wf, wr, crank, ped };
}
// prsty zohnuté okolo rukoväte: dlaň je v spoločnom modeli vystretá, jazdcovi sa jej koniec raz natrvalo stočí
function bmxGrip(R){
  for(const [i,s] of [[8,1],[9,-1]]){ const g=R.P[i].geometry, P=g.attributes.position, r=.03; for(let j=0;j<P.count;j++){ const y=P.getY(j), t=(-.336-y)/r; if(t<=0) continue; const x=P.getX(j)*s; P.setXY(j,s*((r+x)*Math.cos(t)-r),-.336-(r+x)*Math.sin(t)); } P.needsUpdate=true; g.computeVertexNormals(); }
}
function bmxCarKit(){
  const group=new THREE.Group(), body=new THREE.Group(), bike=bmxBike(0x1f8f8c), R=heroMake();
  bmxGrip(R); group.name='bmx'; group.add(body); body.add(bike.g); body.add(R.g); group.visible=false; scene.add(group);
  const gun=actHold(R,actProp('gun'),-1), smg=actHold(R,actProp('smg'),-1), muz=new THREE.Object3D(); muz.position.set(0,-PRS.HANDL-.2,.02); gun.parent.add(muz); gun.visible=smg.visible=false;   // zbraň v pravej ruke (pravé tlačidlo myši)
  BMX.K={ group, body, bike, R, gun, smg, muz }; bmxPose(0,true);
  const lights=()=>{};
  return { group, body, wheels:[], steer:[], mats:{}, flame:null, modelFlame:null, pops:null, lights, wr:.29, wx:.12, wz:[.5,-.5], hl:.85, hw:.32, cam:.6, colR:.36, colOffs:[0],
    light:true, off(){ bmxAimOn(false); }, drive:bmxDrive, mesh:bmxMesh, camera:bmxCamera, leave(){ bmxAimOn(false); R.g.visible=false; body.rotation.z=.16; bmxHud(false); }, enter(){ R.g.visible=true; body.rotation.z=0; bmxReset(); } };
}
function bmxOn(){ return !!CAR.light && !FOOT.on && !JET.on; }

/* ---------- stav ---------- */
function bmxReset(){
  const B=BMX; Object.assign(B,{ s:0, vyG:0, vy:0, vx:0, vz:0, pitch:0, lean:0, crouch:0, spFresh:false, flip:0, spin:0, fr:0, sr:0, tr:null, trP:0, crash:0, cv:null, gr:null, fk:0, ch:car.h, combo:null, kick:0, bl:0, wa:0, mn:0 });
  bmxClear(); car.air=false; B.px=car.x; B.pz=car.z; B.cy=car.y;
}
function bmxClear(){ const B=BMX; B.flip=B.spin=B.airT=B.grLen=0; for(const k in B.hold){ B.hold[k]=0; B.held[k]=0; } B.done.bar=B.done.whip=0; B.tr=null; B.trP=0; }
function bmxInput(){
  const air=car.air, w=!!(keys['KeyW']||TOUCH.up), s=!!(keys['KeyS']||TOUCH.down), l=!!(keys['ArrowLeft']||keys['KeyA']), r=!!(keys['ArrowRight']||keys['KeyD']);
  const st= l||r? (r?1:0)-(l?1:0) : (TOUCH.steer||0);
  // šípky hore/dole nakláňajú stále, W/S (na dotyku plyn a brzda) len vo vzduchu – na zemi sú to pedále a brzda
  return { up:!!keys['ArrowUp']||(air&&w), dn:!!keys['ArrowDown']||(air&&s), w, s, st, l:st<-.4, r:st>.4, sp:!!(keys['Space'] || keys['Numpad0'] || (IS_TOUCH && keys['KeyB'])), br:!air&&s, hb:!!(keys['KeyC'] || (!IS_TOUCH && keys['KeyB'])), ped:!air&&bmxPed(), run:bmxRun() };
}
function bmxPed(){ return !!(keys['KeyW']||TOUCH.up||keys['ShiftLeft']||keys['ShiftRight']); }
function bmxRun(){ return !!(keys['ShiftLeft']||keys['ShiftRight']) || BMX.tap>.45; }
window.addEventListener('keydown',e=>{ if(e.code==='KeyW' && !e.repeat && bmxOn()) BMX.tap=Math.min(1,BMX.tap+.3); });   // ťukanie do W = rýchlejšie šliapanie
// výška povrchu pod kolesom (terén, mostovka, prekážky parku)
function bmxH(x, z){ return carSurfH(x,z,car.y+.15); }

/* ---------- jazda ---------- */
function bmxDrive(dt){
  const B=BMX, I=bmxInput(), CP=CAR.phys;
  if(!(Math.hypot(car.x-B.px,car.z-B.pz)<3+Math.hypot(car.vx,car.vz)*.1)) bmxReset();     // presun (štart, R, misia) = čistý stav
  const nr=nearestRoad(car.x,car.z); curRoad=nr; offRoad=!nr || nr.d>(nr.seg? nr.seg.hw : 3)+1.4;
  const smooth=!offRoad || !!surfPadAt(car.x,car.z) || bmxInPark(car.x,car.z);
  physFlatRepair(dt,0); car.flat=[0,0,0,0]; car.hb=false; car.braking=false; car.acc=0; NITRO.active=NITRO.locked=false; NITRO.tank=1;
  if(I.sp && !B.spOld) B.spFresh=true; const rel=!I.sp && B.spOld; B.spOld=I.sp;
  if(B.crash>0) bmxCrashStep(dt);
  else if(B.gr) bmxGrind(dt,I,rel);
  else if(car.air) bmxAir(dt,I);
  else bmxGround(dt,I,rel,smooth);
  // prekážky: rýchlosť pred nárazom a po ňom – prudká zmena = pád
  const vx0=car.vx, vz0=car.vz;
  DMG.wall=1; if(!B.gr) physWorld(dt,!offRoad);
  const dv=Math.hypot(car.vx-vx0,car.vz-vz0)*(DMG.wall||1);
  if(!B.crash && dv>.05){
    if(dv>4.2) bmxCrash(dv,'náraz');
    else if(car.air){ B.vx=car.vx; B.vz=car.vz; } else B.s=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h); }
  B.px=car.x; B.pz=car.z; car.fwd=B.s; car.yaw=B.yawR;
  if(car.air) B.top=Math.max(B.top,car.y);
}
function bmxGround(dt, I, rel, smooth){
  const B=BMX; let ux=Math.cos(car.h), uz=Math.sin(car.h);
  const hF=bmxH(car.x+ux*.5,car.z+uz*.5), hR=bmxH(car.x-ux*.5,car.z-uz*.5), p=Math.atan2(hF-hR,1), v=Math.abs(B.s);
  let a=-BMX_G*Math.sin(p);
  const vm=I.run? BMX_SPRINT : BMX_VMAX; B.tap=Math.max(0,B.tap-dt*.95);
  if(I.ped && B.s<vm) a+=(I.run? 5.4 : 3.6)*(1-Math.max(0,B.s)/vm)+.35;
  if(I.br){ if(B.s>.4){ a-=8.5; car.braking=true; } else if(B.s>-1.6) a-=2.2; }
  if(I.hb && v>.2) a-=Math.sign(B.s)*Math.min(v/dt,5.5);
  a-=Math.sign(B.s)*Math.min(v/dt,(I.ped? .1 : .28)+(I.up? .0027 : .0035)*v*v+(smooth? 0 : .55+.06*v));      // náklon dopredu = menší odpor vzduchu
  bmxLean(dt,I,v);
  car.acc=a; B.s+=a*dt;
  // zatáčanie: v rýchlosti podľa náklonu, pomaly podľa natočenia riadidiel; bočný svah ťahá dolu
  const g2=bmxH(car.x-uz*.35,car.z+ux*.35)-bmxH(car.x+uz*.35,car.z-ux*.35);
  car.steer+=(I.st*.62-car.steer)*Math.min(1,dt*9);
  const lim=Math.min(2.9,v*1.35,BMX_G*1.15/Math.max(v,1.5)), yr=car.steer/.62*lim*Math.sign(B.s||1)*(I.hb? 1.7 : 1)-Math.max(-.7,Math.min(.7,g2))*BMX_G*.3/Math.max(v,3)*Math.min(1,v/2);
  B.yawR+=(yr-B.yawR)*Math.min(1,dt*12); car.h+=B.yawR*dt; ux=Math.cos(car.h); uz=Math.sin(car.h);
  const cp=Math.cos(p); car.vx=ux*B.s*cp; car.vz=uz*B.s*cp; car.x+=car.vx*dt; car.z+=car.vz*dt;
  if(I.hb && v>4){ SKIDS.push({ x:car.x-ux*.5, z:car.z-uz*.5, y:car.y, a:.22 }); if(SKIDS.length>MAX_SKIDS) SKIDS.shift(); }
  // povrch po posune a odlepenie: hrana rampy (zvislá rýchlosť klesne rýchlejšie, ako stihnú nohy), pád z hrany
  const nF=bmxH(car.x+ux*.5,car.z+uz*.5), nR=bmxH(car.x-ux*.5,car.z-uz*.5), y=(nF+nR)/2, p2=Math.atan2(nF-nR,1), vy2=B.s*Math.sin(p2), vy1=B.vyG;
  B.ps=p2; B.crouch=I.sp && B.spFresh? Math.min(1,B.crouch+dt*3.2) : Math.max(0,B.crouch-dt*5);
  const pop=rel && B.spFresh, drop=y<car.y-.1;
  if(pop || drop || (vy1>1 && (vy1-vy2)/dt>24)){
    const k=pop? Math.max(.25,B.crKeep||0) : 0; bmxTakeoff(Math.max(0,vy1)+(pop? 2.75+2.05*k : 0)+(!pop && vy1>1? B.crouch*1.5 : 0)); if(!pop && vy1>1) B.spFresh=false; }
  else { car.y=y; B.vyG=vy2; }
  B.crKeep=I.sp? B.crouch : 0;
  if(rel) B.spFresh=false;
}
// náklon tela na zemi: S zdvihne predné koleso (manual, v pohybe drží aj kombo), W tlačí nos dolu, s brzdou zdvihne zadné koleso
function bmxLean(dt, I, v){
  const B=BMX; B.bl+=((I.dn? 1 : 0)-(I.up? 1 : 0)-B.bl)*Math.min(1,dt*7);
  const man=I.dn && B.s>1.6 && !I.sp, nose=I.up && (I.br||I.hb) && B.s>3.5, w=man? .46+.05*Math.sin(performance.now()/260) : nose? -.42 : 0; B.wa+=(w-B.wa)*Math.min(1,dt*(w? 5.5 : 8));
  if(man && B.wa>.25){ B.mn+=v*dt; if(B.combo) B.combo.t=Math.max(B.combo.t,.5); if(B.mn>3) bmxLiveLine('Manual '+B.mn.toFixed(0)+' m'); } else if(B.mn>0 && !man) bmxManEnd();
}
function bmxManEnd(){ const B=BMX, m=B.mn; B.mn=0; if(m>3) bmxAdd([{ n:'Manual '+m.toFixed(1).replace('.',',')+' m', p:Math.round(40+m*24) }]); }
function bmxLiveLine(s){ const B=BMX, C=B.combo; if(!B.ses || B._lv===s && B.lineT>.3) return; B._lv=s; bmxLine((C? C.L.slice(-4).join(' + ')+' + ' : '')+s,.6); }
function bmxTakeoff(vy){
  if(BMX.mn>0) bmxManEnd();
  const B=BMX; car.air=true; B.vy=vy; B.vx=car.vx; B.vz=car.vz; B.airT=0; B.y0=B.top=car.y; B.pitch=(B.pitch||B.ps)+B.wa*.5; B.wa=0; B.spFresh=false; B.crouch=0; B.kick=1;
  const n=B.combo; bmxClear(); B.combo=n; const I=bmxInput(); B.free={ up:keys['ArrowUp']? vy>3.6 : !I.w, dn:keys['ArrowDown']? vy>3.6 : !I.s, l:!I.l, r:!I.r };   // náklon šípkou držaný už na rampe prejde do salta, W/S treba stlačiť až vo vzduchu
  B.fr=0; B.sr=B.yawR*.5; if(vy>2) bmxNoise('hop');
}
function bmxAir(dt, I){
  const B=BMX, F=B.free; B.airT+=dt; if(!I.up) F.up=true; if(!I.dn) F.dn=true; if(!I.l) F.l=true; if(!I.r) F.r=true;
  B.vy-=BMX_G*dt; car.y+=B.vy*dt; car.vx=B.vx; car.vz=B.vz; car.x+=B.vx*dt; car.z+=B.vz*dt;
  const trick=I.sp && B.spFresh; let fl=0, tw=0;
  if(trick){ if(!B.tr){ if(I.l) B.tr='bar'; else if(I.r) B.tr='whip'; else B.tr= I.up&&F.up? 'super' : I.dn&&F.dn? 'nohand' : B.airT>.08? 'table' : null; if(B.tr) B.trP=0; }
    else if(/super|nohand|table/.test(B.tr) && B.hold[B.tr]<.3){ const n= I.l? 'bar' : I.r? 'whip' : I.up&&F.up? 'super' : I.dn&&F.dn? 'nohand' : B.tr; if(n!==B.tr){ B.tr=n; B.trP=0; } } }
  else { fl=(I.dn&&F.dn? 1 : 0)-(I.up&&F.up? 1 : 0); tw=I.st*((I.l&&F.l)||(I.r&&F.r)? 1 : .35); }
  // rotačné triky dobehnú samy, držané len kým je medzerník stlačený
  if(B.tr==='bar' || B.tr==='whip'){ B.trP+=dt/(B.tr==='bar'? .46 : .6); if(B.trP>=1){ B.done[B.tr]++; B.trP=0; B.tr=null; bmxNoise('tick'); } }
  else if(B.tr && !trick) B.tr=null;
  for(const k in B.hold){ const on=B.tr===k; B.hold[k]+=((on?1:0)-B.hold[k])*Math.min(1,dt*(on? 9 : 12)); if(on && B.hold[k]>.5) B.held[k]+=dt; }
  // otáčanie: salto a točenie, bez vstupu sa bicykel sám vyrovná k dráhe letu
  B.fr+=(fl*7.3-B.fr)*Math.min(1,dt*(fl? 8 : 5)); B.sr+=(tw*7-B.sr)*Math.min(1,dt*(tw? 9 : 5)); B.pitch+=B.fr*dt; B.flip+=B.fr*dt; car.h+=B.sr*dt; B.spin+=B.sr*dt; B.yawR=B.sr;
  const vh=Math.hypot(B.vx,B.vz), want=Math.atan2(B.vy,Math.max(vh,3))*.55, dp=angWrap(want-B.pitch);
  if(!fl && Math.abs(dp)<1.1) B.pitch+=dp*Math.min(1,dt*4.5);
  if(!tw && vh>1.5){ const vd=Math.atan2(B.vz,B.vx), dy=angWrap(vd-car.h), d2=Math.abs(dy)>Math.PI/2? angWrap(dy+Math.PI) : dy; if(Math.abs(d2)<.8){ const q=d2*Math.min(1,dt*4); car.h+=q; } }
  if(bmxGrindFind()) return;
  // dopad: stred oboch kolies na povrchu
  const ux=Math.cos(car.h), uz=Math.sin(car.h), nF=bmxH(car.x+ux*.5,car.z+uz*.5), nR=bmxH(car.x-ux*.5,car.z-uz*.5), gy=(nF+nR)/2;
  if(car.y<=gy && (B.vy<=0 || car.y<gy-.12)) bmxLand(gy,nF,nR);
}
function bmxLand(gy, nF, nR){
  const B=BMX, vh=Math.hypot(B.vx,B.vz); let ps=Math.atan2(nF-nR,1);
  car.y=gy; const dp=angWrap(B.pitch-ps), vd=vh>1? Math.atan2(B.vz,B.vx) : car.h; let dy=angWrap(car.h-vd); const fakie=Math.abs(dy)>Math.PI/2; if(fakie) dy=angWrap(dy-Math.PI);
  const pr=(B.tr==='bar'||B.tr==='whip')? B.trP : 0, holdMax=Math.max(B.hold.super,B.hold.nohand,B.hold.table);
  const slopeN=B.vy*Math.cos(ps)-(B.vx*Math.cos(car.h)+B.vz*Math.sin(car.h))*Math.sin(ps), imp=-slopeN;   // rýchlosť kolmo na povrch
  car.air=false;
  let why=null; if(Math.abs(dp)>.95) why=dp>0? 'dopad na zadné' : 'dopad na nos'; else if(vh>2.5 && Math.abs(dy)>.85) why='dopad bokom'; else if(pr>.12 && pr<.8) why='nedotočený trik'; else if(holdMax>.62) why='nestihol si chytiť riadidlá'; else if(imp>11.5) why='príliš vysoko';
  if(why){ bmxCrash(4+Math.max(0,imp)*.5,why); return; }
  if(pr>=.8) B.done[B.tr]++;
  // rýchlosť pokračuje v smere letu; pri fakie sa bicykel po dopade plynule dotočí
  const nh= vh>1? vd : car.h; B.fk=angWrap(car.h-nh); car.h=nh; ps=fakie? -ps : ps;
  B.s=vh*Math.cos(ps)*Math.cos(dy)+B.vy*Math.sin(ps); B.s=Math.max(0,B.s); B.vyG=B.s*Math.sin(ps); B.ps=ps; B.pitch=fakie? -angWrap(B.pitch) : angWrap(B.pitch); B.yawR=0; B.kick=-Math.min(1,imp*.16);
  car.vx=Math.cos(car.h)*B.s; car.vz=Math.sin(car.h)*B.s; B.spFresh=false;
  if(imp>1.2) bmxNoise('land',Math.min(1,imp/8)); if(imp>5) look.shake=Math.max(look.shake||0,Math.min(.5,imp*.05));
  bmxScore(fakie); bmxClear();
}

/* ---------- hrany a zábradlia ---------- */
function bmxGrindFind(){
  const B=BMX; if(B.vy>.9 || B.airT<.12 || (B.tr && B.trP>.12)) return false;
  const vh=Math.hypot(B.vx,B.vz); if(vh<1.6) return false;
  for(const r of B.rails){ if(Math.abs(car.x-r.mx)>r.L || Math.abs(car.z-r.mz)>r.L) continue;
    const t=((car.x-r.ax)*r.ux+(car.z-r.az)*r.uz); if(t<.05 || t>r.L-.15) continue;
    const y=r.ay+(r.by-r.ay)*t/r.L, dy=car.y-y; if(dy>.3 || dy<-.3) continue;
    const ox=car.x-r.ax-r.ux*t, oz=car.z-r.az-r.uz*t; if(Math.hypot(ox,oz)>(r.rail? .55 : .32)) continue;
    const c=(B.vx*r.ux+B.vz*r.uz)/vh; if(Math.abs(c)<.62 || Math.abs(angWrap(B.pitch))>.9) continue;
    B.gr={ r, t, dir:Math.sign(c), s:Math.max(2.4,vh*Math.abs(c)) }; car.air=false; B.grLen=0; B.fk=0; bmxNoise('land',.4); return true; }
  return false;
}
function bmxGrind(dt, I, rel){
  const B=BMX, G=B.gr, r=G.r; G.s-=(.9+BMX_G*(r.by-r.ay)/r.L*G.dir)*dt; G.t+=G.dir*G.s*dt; B.grLen+=G.s*dt;
  car.x=r.ax+r.ux*G.t; car.z=r.az+r.uz*G.t; car.y=r.ay+(r.by-r.ay)*G.t/r.L; car.vx=r.ux*G.dir*G.s; car.vz=r.uz*G.dir*G.s;
  const hd=Math.atan2(car.vz,car.vx), d=angWrap(hd-car.h); car.h+=d*Math.min(1,dt*10); B.pitch+=(0-angWrap(B.pitch))*Math.min(1,dt*12); B.yawR=0; B.s=G.s;
  bmxSpark(car.x-Math.cos(hd)*.45,car.y+ROAD_Y+.28,car.z-Math.sin(hd)*.45,G.s);
  const pop=(I.sp && B.spFresh);
  if(pop || G.s<.7 || G.t<=0 || G.t>=r.L){ const len=B.grLen, name=r.rail? 'Grind na zábradlí' : 'Grind na hrane'; B.gr=null; const c=B.combo; bmxTakeoff(pop? 3.7 : .4); B.combo=c; B.pitch=0; car.h=hd;
    if(len>.6) bmxAdd([{ n:name+' '+len.toFixed(1).replace('.',',')+' m', p:Math.round(90+len*85) }]); }
}

/* ---------- pády ---------- */
function bmxCrash(sp, why){
  const B=BMX; if(B.crash>0) return; const v=Math.min(9,Math.hypot(car.vx,car.vz)*.7);
  B.crash=.001; B.cv={ vx:car.air? B.vx*.7 : car.vx*.8, vz:car.air? B.vz*.7 : car.vz*.8, h:1.0, vh:1.6+sp*.12, roll:0, fwd:0, v, spin:(Math.random()<.5? -1 : 1)*(2+Math.random()*3), a:0, tilt:0 };
  car.air=false; B.gr=null; B.s=0; NITRO.active=false; B.pitch=angWrap(B.pitch)*.3; bmxNoise('land',1); thud(.5,'body'); look.shake=Math.max(look.shake||0,.45);
  if(B.ses) if(B.combo && B.combo.p>0) bmxLine(''+(why? why[0].toUpperCase()+why.slice(1)+' – ' : '')+'kombo '+B.combo.p+' b. stratené',2.2); else bmxLine(''+(why? why[0].toUpperCase()+why.slice(1) : 'Pád'),1.8);
  B.combo=null; bmxClear(); if(typeof voxSay==='function') voxSay('hero',['ow1','ow2','ow3'],{ sub:false });
}
function bmxCrashStep(dt){
  const B=BMX, C=B.cv; B.crash+=dt; const fr=Math.exp(-dt*(C.h>0? .4 : 3.2)); C.vx*=fr; C.vz*=fr; car.vx=C.vx; car.vz=C.vz; car.x+=C.vx*dt; car.z+=C.vz*dt;
  const gy=bmxH(car.x,car.z); car.y= car.y>gy+.02? Math.max(gy,car.y-6*dt) : gy;
  C.vh-=9.8*dt; C.h=Math.max(0,C.h+C.vh*dt); C.roll+=(Math.PI/2-C.roll)*Math.min(1,dt*7);
  if(C.h>0){ C.fwd+=C.v*.25*dt; C.a+=C.spin*dt; }
  if(B.crash>(I_ANY()? 1.15 : 1.7)){ B.crash=0; B.cv=null; B.s=0; B.pitch=0; B.ps=0; B.vyG=0; B.ch=car.h; }
}
function I_ANY(){ return bmxPed() || !!keys['Space']; }

/* ---------- body ---------- */
// body, názvy trikov a dôvod pádu sa počítajú a ukazujú len v súťaži (BMX.ses: J v skejtparku, BMX Jam v príbehu); mimo nej sa jazdí bez nápisov
function bmxScore(fakie){
  const B=BMX, L=[], n180=Math.floor(Math.abs(B.spin)/Math.PI+.28), nf=Math.floor(Math.abs(B.flip)/(2*Math.PI)+.22), x=n=>n>1? ' ×'+n : '';
  if(nf) L.push({ n:(nf>1? (nf===2? 'Dvojité ' : 'Trojité ') : '')+(B.flip>0? 'Backflip' : 'Frontflip'), p:Math.round(600*Math.pow(nf,1.35)) });
  if(n180) L.push({ n:n180*180+'°', p:Math.round(110*Math.pow(n180,1.3)) });
  if(B.done.bar) L.push({ n:'Barspin'+x(B.done.bar), p:300*B.done.bar }); if(B.done.whip) L.push({ n:'Tailwhip'+x(B.done.whip), p:420*B.done.whip });
  if(B.held.super>.18) L.push({ n:'Superman', p:260+Math.round(B.held.super*260) }); if(B.held.nohand>.18) L.push({ n:'No-hander', p:220+Math.round(B.held.nohand*220) }); if(B.held.table>.18) L.push({ n:'Tabletop', p:180+Math.round(B.held.table*200) });
  const up=B.top-B.y0; if(B.airT>.75 && (L.length || up>1.1)) L.push({ n:'Výška '+Math.max(up,0).toFixed(1).replace('.',',')+' m', p:Math.round(B.airT*110) });
  if(fakie && n180) L.push({ n:'Fakie', p:60 });
  if(L.length) bmxAdd(L);
}
function bmxAdd(L){
  const B=BMX; if(!B.ses) return; const C=B.combo||(B.combo={ p:0, k:0, L:[], sum:0, t:0 }); for(const e of L){ C.sum+=e.p; C.k++; C.L.push(e.n); } C.p=C.sum*Math.min(8,C.k); C.t=1.5;
  bmxLine((C.L.length>5? '… ' : '')+C.L.slice(-5).join(' + ')+'<b>'+C.sum+' × '+Math.min(8,C.k)+' = '+C.p+'</b>',9); raceBeep(500+Math.min(8,C.k)*70,.07);
}
function bmxBank(){
  const B=BMX, C=B.combo; B.combo=null; if(!C || !C.p || !B.ses) return; B.total+=C.p; if(B.ses) B.ses.p+=C.p; if(B.onBank) B.onBank(C);
  const rec=C.p>B.best; if(rec){ B.best=C.p; try{ localStorage.setItem('levice-bmx-best',B.best); }catch(e){} }
  bmxLine('+'+C.p+' b.'+(rec && C.p>=500? ' najlepšie kombo' : ''),1.8); raceBeep(880,.12);
}
function bmxHudInit(){
  const B=BMX, st=document.createElement('style'); st.textContent='#bmxHud{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);text-align:center;font:500 18px/24px Barlow,system-ui,sans-serif;color:#fff;text-shadow:0 1px 5px #000,0 0 2px #000;pointer-events:none;opacity:0;transition:opacity .25s;max-width:80vw}#bmxHud.on{opacity:1}#bmxHud b{display:block;font-size:28px;line-height:36px;font-weight:600;color:#ffd23f}#bmxSes{position:absolute;left:50%;top:72px;transform:translateX(-50%);padding:8px 16px;border-radius:12px;background:var(--panel);color:var(--tx);font:500 16px/24px Barlow,system-ui,sans-serif;font-variant-numeric:tabular-nums;display:none;pointer-events:none}#bmxSes.on{display:block}#bmxSes i{font-style:normal;color:#ffd23f}@media (max-height:480px){#bmxHud{font-size:13px;bottom:30%}#bmxHud b{font-size:18px}#bmxSes{font-size:14px;top:52px}}';
  document.head.appendChild(st); B.el=document.createElement('div'); B.el.id='bmxHud'; B.sel=document.createElement('div'); B.sel.id='bmxSes'; const h=document.getElementById('hud'); h.appendChild(B.el); h.appendChild(B.sel);
}
function bmxLine(html, t){ const B=BMX; if(!B.el) bmxHudInit(); B.el.innerHTML=html; B.el.classList.add('on'); B.lineT=t; }
function bmxHud(on){ if(!on && BMX.el){ BMX.el.classList.remove('on'); BMX.sel.classList.remove('on'); } }

/* ---------- skejtpark ---------- */
function bmxInPark(x, z){ return x>1908 && x<2002 && z>-178 && z<-99 && pointInPoly(x,z,BMX.ring||(BMX.ring=SKP.ring.map(p=>({ x:p[0], z:p[1] })))); }
// jazdné plochy a hrany (volá sa po postavení parku): lo = len pre BMX a pešieho, autám ostáva prekážka
function bmxParkInit(){
  const pad=(P,o)=>{ const X=P.map(p=>p[0]), Z=P.map(p=>p[1]); SURF_PADS.push(Object.assign({ pts:P.map(p=>({ x:p[0], z:p[1] })), cx:(Math.min(...X)+Math.max(...X))/2, cz:(Math.min(...Z)+Math.max(...Z))/2, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z), lo:true },o)); };
  const rail=(a,b,ya,yb,isRail)=>{ const L=Math.hypot(b[0]-a[0],b[1]-a[1]); BMX.rails.push({ ax:a[0], az:a[1], bx:b[0], bz:b[1], ay:ya, by:yb, L, ux:(b[0]-a[0])/L, uz:(b[1]-a[1])/L, mx:(a[0]+b[0])/2, mz:(a[1]+b[1])/2, rail:!!isRail }); };
  for(const [a,b,w,h] of [...SKP_BLOCKS,...SKP_BENCH.map(q=>[q[0],q[1],.6,.45])]){ const L=Math.hypot(b[0]-a[0],b[1]-a[1]), nx=-(b[1]-a[1])/L*w/2, nz=(b[0]-a[0])/L*w/2, y=groundH((a[0]+b[0])/2,(a[1]+b[1])/2)+h-ROAD_Y;
    pad([[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],{ y }); for(const s of [-1,1]) rail([a[0]+nx*s,a[1]+nz*s],[b[0]+nx*s,b[1]+nz*s],y,y,false); }
  for(const [a,b] of SKP_RAILS){ const y=groundH((a[0]+b[0])/2,(a[1]+b[1])/2)+.49-ROAD_Y; rail(a,b,y,y,true); }
  for(const [a,b,dx,dz,h] of SKP_BANKS){ const D=Math.hypot(dx,dz), ux=dx/D, uz=dz/D, x2=b[0]-a[0], z2=b[1]-a[1], L=Math.hypot(x2,z2), nx=-z2/L, nz=x2/L, w=dx*nx+dz*nz;   // vzdialenosť od hornej hrany kolmo na ňu
    pad([a,b,[b[0]+dx,b[1]+dz],[a[0]+dx,a[1]+dz]],{ hf:(x,z)=>{ const k=Math.max(0,Math.min(1,((x-a[0])*nx+(z-a[1])*nz)/w)); return groundH(x,z)+h+(.1-h)*k-ROAD_Y; } }); rail(a,b,groundH(a[0],a[1])+h-ROAD_Y,groundH(b[0],b[1])+h-ROAD_Y,false); }
  const W=skBowl(), O=W.O.map(p=>{ const dx=p.x-W.c[0], dz=p.z-W.c[1], r=Math.hypot(dx,dz), k=(r+2.6)/r; return [W.c[0]+dx*k,W.c[1]+dz*k]; }); pad(O,{ hf:(x,z)=>W.h(x,z)-ROAD_Y });
  console.log('Skejtpark: '+BMX.rails.length+' hrán, '+SURF_PADS.filter(p=>p.lo).length+' jazdných plôch');
}
const BMX_MEDAL=[2500,7000,15000];
// J v parku: 90 sekúnd na čo najviac bodov
function bmxKeyJ(){
  if(BMX.ses){ showMsg('Jazda na body už beží',1200); return true; }
  if(!bmxInPark(car.x,car.z)) return false;
  BMX.ses={ t:90, p:0 }; BMX.combo=null; showMsg('90 sekúnd na body. Medzerník = skok, vo vzduchu A/D točenie, šípky hore/dole salto, medzerník + smer = trik',5000); raceBeep(880,.35); return true;
}
function bmxSessionStep(dt){
  const S=BMX.ses; if(!S) return; const o=Math.ceil(S.t); S.t-=dt; if(S.t<5.5 && Math.ceil(S.t)<o && S.t>0) raceBeep(660,.08);
  if(!BMX.sel) bmxHudInit(); BMX.sel.classList.add('on'); hudHtml(BMX.sel,''+Math.max(0,Math.ceil(S.t))+' s &nbsp; <i>'+S.p+'</i> b.');
  if(S.t<=0 && !(BMX.combo && car.air)){ bmxBank(); BMX.ses=null; BMX.sel.classList.remove('on'); let old=0; try{ old=+localStorage.getItem('levice-bmx-ses')||0; if(S.p>old) localStorage.setItem('levice-bmx-ses',S.p); }catch(e){}
    const m=uiMedal(S.p>=BMX_MEDAL[2]? 3 : S.p>=BMX_MEDAL[1]? 2 : S.p>=BMX_MEDAL[0]? 1 : 0); bmxLine('Koniec jazdy '+m+'<b>'+S.p+' bodov</b>'+(S.p>old? 'Nový rekord' : 'rekord '+old)+(S.p<BMX_MEDAL[2]? ' · ďalšia medaila '+BMX_MEDAL.find(v=>S.p<v) : ''),6); raceBeep(1175,.4); }
}
function hudHtml(el, s){ if(el._h!==s) el.innerHTML=el._h=s; }

/* ---------- iskry a zvuky ---------- */
function bmxSpark(x, y, z, v){
  const S=FLAT_SPARK; if(!S.pts) return; for(let i=0;i<2;i++){ const P=S.p[S.i]; S.i=(S.i+1)%S.n; P.x=x+(Math.random()-.5)*.1; P.y=y; P.z=z+(Math.random()-.5)*.1; P.t=0; P.L=.15+Math.random()*.3; P.vx=(Math.random()-.5)*2-car.vx*.1; P.vy=.6+Math.random()*1.6; P.vz=(Math.random()-.5)*2-car.vz*.1; }
}
function bmxNoise(kind, k){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t=c.currentTime, g=c.createGain(), o=c.createOscillator();
  if(kind==='hop'){ o.type='triangle'; o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(70,t+.09); g.gain.setValueAtTime(.16,t); g.gain.exponentialRampToValueAtTime(.001,t+.1); }
  else if(kind==='tick'){ o.type='square'; o.frequency.value=1900; g.gain.setValueAtTime(.05,t); g.gain.exponentialRampToValueAtTime(.001,t+.04); }
  else { o.type='triangle'; o.frequency.setValueAtTime(210,t); o.frequency.exponentialRampToValueAtTime(60,t+.13); g.gain.setValueAtTime(.12+.25*(k||.3),t); g.gain.exponentialRampToValueAtTime(.001,t+.16); }
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t+.2);
}
// voľnobeh: západky ťukajú po jednej (výška ostáva, mení sa len rýchlosť); inak je bicykel na ceste ticho – šum pneumatík bez motora rušil
// škrabanie pegov znie len pri grinde: šum cez dve úzke rezonancie, aby to bol kov a nie syčanie
function bmxSndInit(c){
  const sr=c.sampleRate, n=Math.round(sr*.016), b=c.createBuffer(1,n,sr), d=b.getChannelData(0); for(let i=0;i<n;i++){ const t=i/sr*6.2832; d[i]=(Math.sin(t*1750)*.75+Math.sin(t*2900)*.35)*Math.exp(-i/sr*430)*Math.min(1,i/10); }
  const q=c.createBuffer(1,sr,sr), e=q.getChannelData(0); for(let i=0;i<sr;i++) e[i]=Math.random()*2-1; const s=c.createBufferSource(), g=c.createGain(), k=c.createGain(); s.buffer=q; s.loop=true; g.gain.value=0; k.gain.value=.05;
  for(const [f,w,a] of [[1900,9,1.6],[3300,12,1.2]]){ const F=c.createBiquadFilter(), G=c.createGain(); F.type='bandpass'; F.frequency.value=f; F.Q.value=w; G.gain.value=a; s.connect(F); F.connect(G); G.connect(g); }
  g.connect(audio.master); k.connect(audio.master); s.start(); return { tick:b, g, k, nx:0 };
}
function bmxLoopSound(){
  if(!audio.ctx) return; const c=audio.ctx, B=BMX, S=B.snd||(B.snd=bmxSndInit(c)), on=state==='drive' && !audio.muted && bmxOn(), v=Math.abs(B.s), t=c.currentTime;
  const gr=!!(on && B.gr); if(gr!==S.gr){ S.gr=gr; S.g.gain.setTargetAtTime(gr? .3 : 0,t,.03); }
  if(!on || B.crash || B.gr || v<1 || (bmxPed() && !car.air)){ S.nx=0; return; }
  if(S.nx<t) S.nx=t+.01; const T=1/Math.min(26,2.4*v); while(S.nx<t+.06){ const s=c.createBufferSource(); s.buffer=S.tick; s.playbackRate.value=.97+Math.random()*.06; s.connect(S.k); s.start(S.nx); S.nx+=T; }      // plán 60 ms dopredu, aby ťukanie nekolísalo so snímkami
}

/* ---------- póza jazdca ---------- */
/* Pomaly jazdec sedí nízko na sedle, chrbát má zaoblený a ruky natiahnuté k riadidlám. Od 5,5 m/s (20 km/h), pri šprinte a v kopci sa postaví do pedálov.
   Póza je [výška bedier, ich posun dopredu, predklon panvy, ohnutie chrbta]; nohy a ruky sa k pedálom a rukovätiam dopočítajú. */
const BMX_POSE={ sit:[.775,-.335,-.02,.85], sitP:[.78,-.32,.08,.8], up:[1.1,-.29,.5,.34], upP:[1,-.2,.42,.34], air:[.93,-.34,.62,.4], low:[.8,-.37,.7,.5], back:[.9,-.47,.48,.3], nose:[1.02,-.13,.64,.3] };
const BMX_P=BMX_POSE.sit.slice();
function bmxPose(dt, snap){
  const B=BMX, K=B.K; if(!K) return; const q=K.R.q, R=K.R, b=K.bike, H=B.hold, I=dt? bmxInput() : { ped:false }, ez=r=>snap? 1 : 1-Math.exp(-dt*r), mix=(x,y,t)=>x+(y-x)*t, v=Math.abs(B.s);
  const ped=I.ped && !I.br && !I.hb && !car.air && !B.gr && !B.crash, air=car.air||B.gr? 1 : 0;
  if(ped) B.ph+=Math.max(1.5,Math.min(v,12))*dt*1.75*(I.run? 1.2 : 1);                // kľuky dopredu
  else { const w=Math.round((B.ph-Math.PI/2)/Math.PI)*Math.PI+Math.PI/2; B.ph+=(w-B.ph)*Math.min(1,(dt||1)*10); }   // pedále vodorovne
  // sed alebo státie, šliapanie, skrčenie pred skokom
  const cr=Math.max(B.crouch,Math.max(0,-B.kick)*.8); B.std=v>(B.std? 4.3 : 5.5); B.up+=((B.std||ped&&I.run||Math.abs(B.ps)>.22||cr>.05? 1 : 0)-B.up)*ez(6); B.pk+=((ped? 1 : 0)-B.pk)*ez(8);
  B.gn+=((v<.4 && !ped && !air && !B.crash && cr<.05 && !B.tr? 1 : 0)-B.gn)*ez(7); const gn=B.gn;                                           // keď stojí, oprie sa ľavou nohou o zem
  const Q=BMX_POSE, k=ez(12), wh=B.tr==='whip'? Math.sin(Math.min(1,B.trP)*Math.PI) : 0, aim=1-.35*(B.aK||0), T=[0,1,2,3].map(i=>{ let t=mix(mix(Q.sit[i],Q.sitP[i],B.pk),mix(Q.up[i],Q.upP[i],B.pk),B.up); t=mix(t,Q.air[i],air); t=mix(t,Q.low[i],cr); return mix(t,(B.bl>0? Q.back : Q.nose)[i],Math.min(1,Math.abs(B.bl))*(cr>.5? .4 : 1)); });
  T[0]+=.05*H.super-.06*H.table+.16*wh+B.pk*B.up*.02*Math.sin(B.ph*2); T[1]+=-.36*H.super+.1*wh; T[2]=(T[2]+.8*H.super-.1*H.nohand+B.pk*(1-B.up)*.02*Math.sin(B.ph*2))*aim; T[3]*=(1-H.super)*aim; for(let i=0;i<4;i++) BMX_P[i]+=(T[i]-BMX_P[i])*k;
  const off=Math.max(H.super,wh), py=BMX_BB.y+.02, foot=a=>[py+BMX_BB.r*Math.cos(a),BMX_BB.z+BMX_BB.r*Math.sin(a)], FL=foot(B.ph), FR=foot(B.ph+Math.PI), dl=.13*Math.sin(.45*H.table), HZ=BMX_P[1], LN=BMX_P[2], BW=BMX_P[3]; let HY=BMX_P[0];
  FL[0]+=dl; FR[0]-=dl; if(off<.1) for(const f of [FL,FR]) HY=Math.min(HY,f[0]+Math.sqrt(Math.max(0,.725-(f[1]-HZ)**2)));                                        // noha na spodnom pedáli bedrá vyššie nepustí
  const A=prsIK(mix(FL[0]-HY,-HY/.968,gn),mix(FL[1],.03,gn)-HZ,PRS.THIGH,PRS.SHIN,1), D=prsIK(FR[0]-HY,FR[1]-HZ,PRS.THIGH,PRS.SHIN,1);
  q.lL=mix(A.a,H.super>wh? .95 : -.75,off); q.kL=mix(A.b,H.super>wh? .25 : 1.35,off); q.lR=mix(D.a,H.super>wh? .8 : -.95,off); q.kR=mix(D.b,H.super>wh? .4 : 1.5,off);
  q.sp=mix(mix(Math.asin(Math.min(.3,.05/Math.max(.1,PRS.THIGH+PRS.SHIN*(Math.cos(A.b)+Math.cos(D.b))/2))),.25,gn),.15,off);                             // pokrčené kolená idú do strán, chodidlá ostávajú na pedáloch
  // ruky na rukoväte aj pri natočených riadidlách a naklonenom bicykli (v stoji sa pri šliapaní kýve zo strany na stranu)
  const st=-(car.steer||0)*(car.air? .25 : .9), rel=.45*H.table+.07*Math.sin(B.ph)*B.pk*B.up-.05*gn, rr=.75*H.table, pv=BMX_BB.y*H.table, X=.02*Math.sin(B.ph)*B.pk*B.up+.045*gn, bs=B.tr==='bar'? Math.sin(Math.min(1,B.trP)*Math.PI) : 0, fr=Math.max(H.nohand,bs*.75), cf=Math.cos(st), sf=Math.sin(st), co=Math.cos(rel), si=Math.sin(rel);
  q.lean=LN; q.bow=BW; q.hx=Math.max(-1.02,.1-.86*(LN+BW)); q.hy=st*.45;
  const grip=s=>{ const x=s*.305*cf-.005*sf, y=1.05-pv, z=-s*.305*sf-.005*cf+.405; return actReach(R,s,x*co-y*si-X,x*si+y*co+pv-HY+PRS.HIP,z-HZ); }, l=grip(1), r=grip(-1);
  q.aL=mix(l.a,-.55-1.1*H.nohand-BW*.6,fr); q.aR=mix(r.a,-.55-1.1*H.nohand-BW*.6,fr); q.eL=mix(l.e,-.35,fr); q.eR=mix(r.e,-.35,fr); q.sL=mix(l.s,1.27,fr); q.sR=mix(r.s,-1.27,fr); q.oL=q.oR=(.55+.25*B.up)*(1-fr);
  bmxAimPose(q,LN+BW,dt,k);
  { const y=HY-PRS.HIP-pv, c=Math.cos(rr), n=Math.sin(rr); R.g.position.set(X*c-y*n,X*n+y*c+pv+.12*H.table,HZ); R.g.rotation.set(0,0,rr); }
  // bicykel: riadidlá, tailwhip, tabletop
  b.front.rotation.y=st+(B.tr==='bar'? B.trP*2*Math.PI : 0); b.rear.rotation.y= B.tr==='whip'? -B.trP*2*Math.PI : 0; b.g.rotation.z=rel+rr; b.g.position.set(pv*Math.sin(rel+rr),pv*(1-Math.cos(rel+rr))+.12*H.table,0);
  b.crank.rotation.x=B.ph; for(const p of b.ped) p.rotation.x=-B.ph; const sp=(B.s||0)/.29*(dt||0); b.wf.rotation.x+=sp; b.wr.rotation.x+=B.tr==='whip'? 0 : sp;
  // pád: jazdec letí od bicykla, bicykel leží na boku, potom vstane
  if(B.crash>0 && B.cv){ const C=B.cv, up=Math.max(0,Math.min(1,(B.crash-1.05)/.5)), dn=1-up; b.g.rotation.z=C.roll*dn; b.g.position.set(0,.05*dn,0); C.tilt+=((C.h>.02? -1.1 : -Math.PI/2)-C.tilt)*Math.min(1,dt*8);
    R.g.position.set(.75*dn,(C.h+.12)*dn+(HY-PRS.HIP)*up,C.fwd*dn+.3*dn+HZ*up); R.g.rotation.set(C.tilt*dn,C.a*dn,0,'YXZ'); q.lean=.1*dn+LN*up; q.bow=.3*dn+BW*up; q.oL*=up; q.oR*=up; q.lL=mix(.3*Math.sin(B.crash*9),q.lL,up); q.lR=mix(-.4,q.lR,up); q.kL=mix(.5,q.kL,up); q.kR=mix(.8,q.kR,up); q.aL=mix(-1.4,q.aL,up); q.aR=mix(-.7,q.aR,up); q.eL=mix(-.5,q.eL,up); q.eR=mix(-.5,q.eR,up); }
  actPose(R);
}
const _bmE=new THREE.Euler(0,0,0,'YXZ'), _bmQ=new THREE.Quaternion(), _bmV=new THREE.Vector3();
function bmxMesh(dt){
  const B=BMX, K=B.K, live=state==='drive'; if(!live) dt=Math.min(dt,.001);
  if(live){ bmxSessionStep(dt); if(B.combo && !car.air && !B.gr){ B.combo.t-=dt; if(B.combo.t<=0) bmxBank(); } if(B.lineT>0){ B.lineT-=dt; if(B.lineT<=0 && B.el) B.el.classList.remove('on'); } }
  if(!car.air && !B.gr && !B.crash) B.pitch+=angWrap(B.ps-B.pitch)*Math.min(1,dt*18);
  B.fk*=Math.exp(-dt*7); B.kick*=Math.exp(-dt*6);
  const ln=car.air||B.gr||B.crash? 0 : Math.atan(Math.abs(B.s)*B.yawR/BMX_G)*.9*Math.sign(B.s||1); B.lean+=(ln-B.lean)*Math.min(1,dt*10);
  const kz=car.air||B.gr||car.bridge? 0 : (stKerbAt(car.x+Math.cos(car.h)*.5,car.z+Math.sin(car.h)*.5,.12).h+stKerbAt(car.x-Math.cos(car.h)*.5,car.z-Math.sin(car.h)*.5,.12).h)/2; B.ker+=(kz-B.ker)*Math.min(1,dt*18);
  B.airK+=((car.air? 1 : 0)-B.airK)*Math.min(1,dt*(car.air? 12 : 9));
  bmxGunStep(dt); bmxPose(dt); const g=K.group; _bmE.set(-B.pitch-B.wa,Math.PI/2-car.h-B.fk,B.lean); _bmQ.setFromEuler(_bmE); g.quaternion.copy(_bmQ);
  _bmV.set(0,.78,0).applyQuaternion(_bmQ); const a=B.airK; g.position.set(car.x-_bmV.x*a,car.y+ROAD_Y+B.ker+(.78-_bmV.y)*a+(B.gr? .02 : 0)+.5*Math.sin(Math.abs(B.wa)),car.z-_bmV.z*a);   // vo vzduchu sa točí okolo ťažiska jazdca
  bmxLoopSound();
}
/* ---------- streľba z bicykla: pravé tlačidlo mieri, ľavé (alebo J) strieľa ---------- */
function bmxAimOn(on){
  const B=BMX; if(!!B.aim===on) return; if(on && !FOOT_WPN[FOOT.wpn].mag){ const k=['pistol','smg'].find(footHas); if(!k){ showMsg('Zbraň zatiaľ nemáš',1000); return; } if(!FOOT.g) footBuild(); footWpnSet(k); } B.aim=on; AIM.fire=false; document.body.classList.toggle('armedVeh',on);
  if(on){ if(!FOOT.g) footBuild(); AIM.y=B.ch+look.yaw; AIM.p=-.05; look.yaw=look.pitch=0; look.drag=false; footAmmoHud(); AIM.msg=''; }
  else { FOOT.muzO=null; if(document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); B.ch=AIM.y; }
}
function bmxGunStep(dt){
  const B=BMX, F=FOOT, K=B.K; if(B.aim && (!bmxOn() || state!=='drive' || B.crash>0)) bmxAimOn(false);
  K.gun.visible=!!B.aim && F.wpn==='pistol'; K.smg.visible=!!B.aim && F.wpn==='smg'; if(!B.aim) return;
  F.cd-=dt; F.hitT-=dt; F.recoil=Math.max(0,F.recoil-dt*7); if(F.reloadT>0){ F.reloadT-=dt; if(F.reloadT<=0){ F.reloadT=0; F.ammo=F.mag; footAmmoHud(); } } if(F.ammo<=0 && F.reloadT<=0) footReload();
  const a=document.getElementById('footAim'); if(a) a.classList.toggle('hit',F.hitT>0);
  if((AIM.fire || keys['KeyJ']) && F.cd<=0 && F.reloadT<=0){ F.muzO=K.muz; F.aimHeld=true; const n=F.ammo; footShoot(); F.aimHeld=false; if(F.ammo<n){ K.muz.getWorldPosition(_bmV); armsFlash(_bmV.x,_bmV.y,_bmV.z,.7,.05); } }
}
// pravá ruka mieri v smere kamery, hlava sa otočí za ňou
function bmxAimPose(q, LN, dt, k){
  const B=BMX; B.aK=(B.aK||0)+((B.aim?1:0)-(B.aK||0))*Math.min(1,(dt||1)*12); const w=B.aK; if(w<.01) return; const d=Math.max(-2,Math.min(2,angWrap(AIM.y-car.h-B.fk)));
  q.aR+=(-Math.PI/2-LN-AIM.p*Math.cos(d)-FOOT.recoil*.12-q.aR)*w; q.eR+=(0-q.eR)*w; q.sR+=(-d-q.sR)*w; q.oR*=1-w; q.hy+=(-d*.75-q.hy)*w;
}
(()=>{ const cv=document.getElementById('game'), locked=()=>document.pointerLockElement===cv;
  cv.addEventListener('mousedown',e=>{ if(!bmxOn() || state!=='drive' || ASK.on || IS_TOUCH) return; if(e.button===2){ bmxAimOn(true); if(!locked()){ try{ const r=cv.requestPointerLock(); if(r && r.catch) r.catch(()=>{}); }catch(_){} } } else if(e.button===0 && BMX.aim){ AIM.fire=true; look.drag=false; } });
  window.addEventListener('mouseup',e=>{ if(e.button===2 && BMX.aim) bmxAimOn(false); else if(e.button===0) AIM.fire=false; });
  window.addEventListener('mousemove',e=>{ if(!BMX.aim) return; AIM.y+=e.movementX*.0021; AIM.p=Math.max(-.9,Math.min(1,AIM.p-e.movementY*.0021)); });
  window.addEventListener('keydown',e=>{ if(!BMX.aim || e.repeat) return; if(e.code==='KeyQ' || /^Digit[34]$/.test(e.code)){ const k=e.code==='Digit3' || (e.code==='KeyQ' && FOOT.wpn==='smg')? 'pistol' : 'smg'; if(e.code!=='KeyQ' || footHas(k)) footWeapon(k); } });
})();
function bmxAimCamera(dt){
  const a=AIM.y, p=AIM.p, cp=Math.cos(p), fx=Math.cos(a)*cp, fy=Math.sin(p), fz=Math.sin(a)*cp, R=3.3*look.zoom, sx=-Math.sin(a)*.75, sz=Math.cos(a)*.75, hy=car.y+ROAD_Y+1.62, x=car.x+sx-fx*R, z=car.z+sz-fz*R, k=1-Math.exp(-dt*22);
  camPos.x+=(x-camPos.x)*k; camPos.y+=(hy-fy*R-camPos.y)*k; camPos.z+=(z-camPos.z)*k; camPos.y=Math.max(camPos.y,groundH(camPos.x,camPos.z)+.4); camera.up.set(0,1,0); camera.position.copy(camPos); camera.lookAt(camPos.x+fx,camPos.y+fy,camPos.z+fz);
  camera.fov+=(48-camera.fov)*Math.min(1,dt*10); camera.updateProjectionMatrix(); BMX.cy=car.y; camSun(car.x,car.y,car.z);
}
function bmxCamera(dt){
  if(BMX.aim){ bmxAimCamera(dt); return; }
  const B=BMX, v=Math.hypot(car.vx,car.vz), hd= v>1.5 && (car.air||B.gr)? Math.atan2(car.vz,car.vx) : car.h; B.ch+=angWrap(hd-B.ch)*(1-Math.exp(-dt*4.2));
  if(!look.drag){ look.idle+=dt; if(look.idle>1.1){ look.yaw=angWrap(look.yaw); const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  B.cy+=(car.y-B.cy)*(1-Math.exp(-dt*(car.air? 3.2 : 9))); if(Math.abs(B.cy-car.y)>4) B.cy=car.y;
  const R=(4.9+Math.min(v,15)*.09)*look.zoom, el=Math.max(.04,Math.min(1.35,.3+look.pitch)), a=B.ch+Math.PI+look.yaw, tx=car.x+Math.cos(a)*R*Math.cos(el), ty=B.cy+.75+R*Math.sin(el), tz=car.z+Math.sin(a)*R*Math.cos(el), k=1-Math.exp(-dt*(look.drag? 14 : 9));
  camPos.x+=(tx-camPos.x)*k; camPos.y+=(ty-camPos.y)*k; camPos.z+=(tz-camPos.z)*k; if(Math.hypot(camPos.x-tx,camPos.z-tz)>25) camPos.set(tx,ty,tz);
  camPos.y=Math.max(camPos.y,groundH(camPos.x,camPos.z)+.6); camera.position.copy(camPos); camera.up.set(0,1,0);
  if(look.shake>0){ const s=look.shake*.2; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; camera.position.z+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.8); }
  lookPos.set(car.x+Math.cos(B.ch)*1.2,B.cy+1.05+(car.y-B.cy)*.45,car.z+Math.sin(B.ch)*1.2); camera.lookAt(lookPos);
  const f=60+Math.min(14,v*.9); camera.fov+=(f-camera.fov)*(1-Math.exp(-dt*3)); camera.updateProjectionMatrix(); camSun(car.x,car.y,car.z);
}
