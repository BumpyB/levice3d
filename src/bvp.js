'use strict';
// Levice 3D – BVP-2: pásové bojové vozidlo, na ktorom sa dá jazdiť aj strieľať (kanón 30 mm, guľomet, riadená strela)
/* Rozmery podľa verejných údajov (6,74 × 3,15 × 2,45 m, 65 km/h, na vode 7 km/h), detaily karosérie sú zjednodušené.
   Riadenie: A/D otáča pásmi aj na mieste. Myš (klik zamkne kurzor) mieri vežou, ľavé tlačidlo / J strieľa, pravé priblíži,
   Q alebo 1–3 mení zbraň. Vozidlo pláva, pneumatiky nemá a cez bežné autá prejde po streche a zošliape ich. */
const BVP={ K:null, park:[], ty:0, gp:0, w:0, cd:0, rel:0, am:[120,600,4], max:[120,600,4], relT:[5,6,9], track:[0,0], v:[0,0], rec:0, alarm:0, crushT:0, spd:0, ov:[0,0,0,0], loop:null };
const BVP_W=[{ n:'Kanón 30 mm', rate:5, v:960, dmg:7, blast:2.6, spr:.003 },{ n:'Guľomet 7,62', rate:12, v:855, dmg:1.5, blast:0, spr:.006 },{ n:'Riadená strela', rate:.4, v:95, dmg:70, blast:8, spr:0 }];
CAR_MODELS.bvp={ name:'BVP-2', label:'BVP-2', tag:'BVP', kitFn:()=>bvpCarKit(), maxSpeed:18, power:3.4, nitro:3, grassK:.05, mass:13, armor:7, ht:2.2, amph:true, armed:'bvp', rpmMax:2400, engine:'bv6', info:'pásové vozidlo s kanónom 30 mm · myš mieri, ľavé tlačidlo strieľa, Q mení zbraň · pláva' };

/* ---------- model ---------- */
function bvpCamo(){ const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#56633c'; g.fillRect(0,0,w,h); let s=11; const r=()=>(s=(s*16807)%2147483647)/2147483647;
    for(const [c,n] of [['#6b5433',9],['#2b2f27',7],['#6d7a4b',5]]){ g.fillStyle=c; for(let i=0;i<n;i++){ const x=r()*w, y=r()*h, a=r()*7, R=16+r()*30; for(const ox of [-w,0,w]) for(const oy of [-h,0,h]){ g.beginPath(); for(let k=0;k<=12;k++){ const q=k/12*2*Math.PI, rr=R*(.7+.45*Math.sin(q*3+a)); g.lineTo(x+ox+Math.cos(q)*rr*1.7,y+oy+Math.sin(q)*rr*.8); } g.fill(); } } }
    for(let i=0;i<900;i++){ g.fillStyle='rgba(0,0,0,'+(.03+r()*.05)+')'; g.fillRect(r()*w,r()*h,1.5,1.5); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; return t; }
function bvpModel(){
  const G=new THREE.Group(), hull=new THREE.Group(), tur=new THREE.Group(), gun=new THREE.Group(), camo=bvpCamo(); G.add(hull); camo.repeat.set(.28,.28);
  const cm=new THREE.MeshLambertMaterial({ map:camo }), cb=new THREE.MeshLambertMaterial({ map:camo.clone(), color:0xffffff }), dark=new THREE.MeshLambertMaterial({ color:0x24261f }), steel=new THREE.MeshLambertMaterial({ color:0x3c3f38 }), glass=new THREE.MeshPhongMaterial({ color:0x1b2a30, specular:0x9fb4c0, shininess:90 }), lampM=new THREE.MeshLambertMaterial({ color:0xf1efe0, emissive:0xfff2cf, emissiveIntensity:0 }), tailM=new THREE.MeshLambertMaterial({ color:0x8c1512, emissive:0xff2010, emissiveIntensity:.1 });
  cb.map.wrapS=cb.map.wrapT=THREE.RepeatWrapping; cb.map.needsUpdate=true; cb.map.repeat.set(1,1); lampM.userData.glow=tailM.userData.glow=true;
  // bočný profil [z, y] vytiahnutý na šírku w
  const ext=(P,w,m,par)=>{ const s=new THREE.Shape(); P.forEach((p,i)=>i? s.lineTo(p[0],p[1]) : s.moveTo(p[0],p[1])); const g=new THREE.ExtrudeGeometry(s,{ depth:w-.06, bevelEnabled:true, bevelThickness:.03, bevelSize:.03, bevelSegments:1 }); g.rotateY(-Math.PI/2); g.translate((w-.06)/2,0,0); const o=new THREE.Mesh(g,m); (par||hull).add(o); return o; };
  ext([[-3.24,1.0],[-3.28,1.6],[1.3,1.64],[3.36,1.13],[3.38,1.03]],3.06,cm);                                       // vrchná časť s veľmi plochým predkom
  ext([[-3.1,1.02],[-2.92,.47],[2.35,.44],[3.3,1.02]],2.02,cm);                                                   // spodná vaňa medzi pásmi
  const P=farmParts(), B=(m,w,h,d,x,y,z,rx,ry,rz)=>P.box(m,w,h,d,x,y,z,rx,ry,rz), sl=-Math.atan2(.51,2.06);
  B(cm,2.3,.035,1.05,0,1.36,2.55,-sl);                                                                              // vlnolam na predku
  for(const s of [-1,1]){ B(cm,.05,.17,6.1,s*1.55,1.0,-.1); B(cm,.46,.03,.7,s*1.31,1.06,3.02,.2);                   // zásterky a blatníky
    B(dark,.24,.18,.12,s*1.12,1.34,2.62); P.cyl(lampM,.085,.085,.05,14,s*1.12,1.34,2.69,Math.PI/2); B(steel,.32,.26,.03,s*1.12,1.34,2.78);          // svetlomety s mriežkou
    B(tailM,.12,.07,.04,s*1.34,1.4,-3.3); B(cb,1.0,1.02,.16,s*.56,1.09,-3.36); B(dark,.05,.24,.05,s*.12,1.12,-3.46);                                // zadné dvere s nádržami
    B(steel,.1,.12,.16,s*.72,.62,3.02); B(steel,.1,.12,.12,s*.8,.62,-3.1); for(let k=0;k<4;k++) B(dark,.03,.09,.16,s*1.545,1.36,-.95-k*.62); }          // ťažné háky, strieľne výsadku
  B(dark,.82,.03,1.1,-.86,1.66,1.02); for(let k=0;k<7;k++) B(steel,.8,.035,.04,-.86,1.68,.56+k*.15);                 // mriežka motora vpravo vpredu
  B(cb,.78,.06,.62,.62,1.66,1.0); for(const x of [.42,.62,.82]) B(glass,.15,.08,.06,x,1.72,1.34);                      // poklop a priezory vodiča
  for(const s of [-1,1]) B(cb,.86,.05,.78,s*.56,1.65,-2.3); B(steel,.62,.12,.24,-1.12,1.6,.12); P.rod(dark,.012,[1.2,1.64,-1.6],[1.25,3.5,-1.95],5);   // strešné poklopy, výfuk, anténa
  P.rod(steel,.028,[-1.45,1.68,-2.7],[-1.45,1.68,-.6],6); B(cb,.34,.16,.86,1.3,1.72,-1.2);                              // lano, debna
  hull.add(P.build());
  // veža
  tur.position.set(0,1.64,-.35); hull.add(tur); { const T=farmParts(); T.cyl(cb,.74,1.16,.4,28,0,.2,0); T.cyl(steel,1.18,1.18,.05,28,0,.01,0); T.box(cb,.62,.3,.5,0,.2,.78); T.cyl(cb,.27,.3,.12,18,.42,.45,-.1); T.cyl(cb,.27,.3,.12,18,-.42,.45,-.1);
    T.box(steel,.2,.2,.26,.36,.52,.38); T.box(glass,.14,.12,.02,.36,.53,.52); T.box(steel,.16,.18,.22,-.3,.5,.42); T.box(glass,.1,.1,.02,-.3,.51,.54); T.cyl(lampM,.07,.07,.05,12,.58,.42,.5,Math.PI/2);
    for(const s of [-1,1]) for(let k=0;k<3;k++) T.cyl(dark,.04,.04,.24,8,s*(.86+k*.05),.26,.3-k*.17,.9,0,-s*.5);                                                         // dymovnice
    T.box(steel,.1,.2,.1,-.1,.52,-.36); T.cyl(new THREE.MeshLambertMaterial({ color:0x4c5637 }),.078,.078,1.25,14,-.1,.7,-.1,Math.PI/2); T.box(steel,.14,.05,.7,-.1,.63,-.16); tur.add(T.build()); }
  gun.position.set(0,.22,.82); tur.add(gun); { const T=farmParts(); T.cyl(steel,.1,.12,.5,14,0,0,.2,Math.PI/2); T.cyl(steel,.05,.055,2.1,12,0,0,1.42,Math.PI/2); T.cyl(dark,.075,.075,.2,12,0,0,2.5,Math.PI/2); for(const z of [.75,1.45]) T.cyl(steel,.064,.064,.07,12,0,0,z,Math.PI/2); T.cyl(dark,.028,.028,.7,8,.2,-.02,.3,Math.PI/2); gun.add(T.build()); }
  const muz=new THREE.Object3D(); muz.position.set(0,0,2.62); gun.add(muz); const muz2=new THREE.Object3D(); muz2.position.set(.2,-.02,.7); gun.add(muz2); const muz3=new THREE.Object3D(); muz3.position.set(-.1,.7,.6); tur.add(muz3);
  // pojazdové kolesá: jedna inštancovaná sieť (6 + napínacie a hnacie na každej strane)
  const wp=[], W=farmParts(); W.cyl(dark,.32,.32,.24,22,0,0,0,0,0,Math.PI/2); W.cyl(cb,.22,.22,.27,18,0,0,0,0,0,Math.PI/2); W.cyl(steel,.07,.07,.31,10,0,0,0,0,0,Math.PI/2); for(let k=0;k<6;k++){ const a=k/6*2*Math.PI; W.cyl(dark,.03,.03,.28,6,0,Math.cos(a)*.14,Math.sin(a)*.14,0,0,Math.PI/2); }
  for(const s of [-1,1]){ for(let k=0;k<6;k++) wp.push([s,.37,2.0-k*.79,1]); wp.push([s,.72,2.78,.92]); wp.push([s,.66,-2.72,.86]); }
  const wg=W.build(), wi=wg.children.map(m=>{ const I=new THREE.InstancedMesh(m.geometry,m.material,wp.length); I.frustumCulled=false; G.add(I); return I; });
  // pás: slučka článkov okolo kolies
  const path=[], arc=(cz,cy,r,a0,a1,n)=>{ for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n; path.push([cz+Math.cos(a)*r,cy+Math.sin(a)*r]); } };
  arc(2.78,.72,.35,Math.PI/2,-Math.PI/3.1,7); path.push([2.12,.045]); path.push([-2.05,.045]); arc(-2.72,.66,.33,-Math.PI*.66,-Math.PI*1.5,7); path.push([-1.4,.93]); path.push([.4,.96]);
  const S=[0]; for(let i=0;i<path.length;i++){ const a=path[i], b=path[(i+1)%path.length]; S.push(S[i]+Math.hypot(b[0]-a[0],b[1]-a[1])); }
  const LT=S[S.length-1], n=Math.round(LT/.155), at=s=>{ s=((s%LT)+LT)%LT; let i=0; while(S[i+1]<s) i++; const a=path[i], b=path[(i+1)%path.length], k=(s-S[i])/(S[i+1]-S[i]); return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,Math.atan2(b[1]-a[1],b[0]-a[0])]; };
  const lk=farmParts(); lk.box(steel,.3,.035,.142,0,0,0); lk.box(dark,.3,.03,.045,0,-.025,0); lk.box(steel,.04,.075,.05,0,.045,0); const lb=lk.build(), li=lb.children.map(m=>{ const I=new THREE.InstancedMesh(m.geometry,m.material,n*2); I.frustumCulled=false; G.add(I); return I; });
  G.traverse(o=>{ if(o.isMesh) o.castShadow=!IS_TOUCH || o.geometry.type==='ExtrudeGeometry'; });
  const M={ g:G, hull, tur, gun, muz:[muz,muz2,muz3], wi, wp, li, n, LT, at, lampM, tailM, t0:[NaN,NaN] }; bvpTracks(M,[0,0]); return M;
}
const _bvM=new THREE.Matrix4(), _bvQ=new THREE.Quaternion(), _bvE=new THREE.Euler(), _bvP=new THREE.Vector3(), _bvS=new THREE.Vector3(1,1,1);
function bvpTracks(M, off){   // poloha článkov a natočenie kolies podľa prejdenej dráhy každého pásu
  for(let s=0;s<2;s++){ if(M.t0[s]===off[s]) continue; M.t0[s]=off[s]; const sx=s? 1 : -1;
    for(let i=0;i<M.n;i++){ const p=M.at(i*M.LT/M.n-off[s]); _bvE.set(-p[2]+Math.PI,0,0); _bvM.compose(_bvP.set(sx*1.33,p[1],p[0]),_bvQ.setFromEuler(_bvE),_bvS); for(const I of M.li) I.setMatrixAt(s*M.n+i,_bvM); }
    M.wp.forEach((w,i)=>{ if(w[0]!==sx) return; _bvE.set(off[s]/(.32*w[3]),0,0); _bvP.set(sx*1.33,w[1],w[2]); _bvM.compose(_bvP,_bvQ.setFromEuler(_bvE),new THREE.Vector3(1,w[3],w[3])); for(const I of M.wi) I.setMatrixAt(i,_bvM); });
    for(const I of [...M.li,...M.wi]) I.instanceMatrix.needsUpdate=true; }
}
function bvpCarKit(){
  const M=bvpModel(), group=new THREE.Group(), body=new THREE.Group(); group.name='bvp'; body.position.y=.8; M.g.position.y=-.8; body.add(M.g); group.add(body); group.visible=false; scene.add(group); BVP.K=M;
  const lights=brake=>{ const on=bigNightOn(), k=(brake?1:0)+on*2; if(lights.last===k) return; lights.last=k; M.lampM.emissiveIntensity=on*2.2; M.tailM.emissiveIntensity=brake? 2 : .1+on*.7; };
  return { group, body, wheels:[], steer:[], mats:{}, flame:null, modelFlame:null, pops:null, lights, tick:bvpTick, drive:bvpDrive, camera:bvpCamera, wr:.36, wx:1.33, wz:[2.0,-1.95], hl:3.4, hw:1.58, cam:1.35, colR:1.6, colOffs:[-1.8,0,1.8],
    over:i=>BVP.ov[i], enter(){ BVP.ov.fill(0); BVP.ty=0; AIM.y=car.h; AIM.p=-.06; armsAimOn(true); }, leave(){ armsAimOn(false); } };
}

/* ---------- jazda ---------- */
// medzerník: vaňa sa stáča pod vežu, kým nesmeruje tam, kam hlaveň (A/D má prednosť); pri cúvaní sa riadenie obracia
function bvpFace(){ const e=-angWrap(BVP.ty), f=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h); return Math.max(-1,Math.min(1,e*2.5))*(f<-.5? -1 : 1); }
function bvpDrive(dt){
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, dn=keys['ArrowDown']||keys['KeyS']||TOUCH.down, l=keys['ArrowLeft']||keys['KeyA'], r=keys['ArrowRight']||keys['KeyD'], st= l||r? (r?1:0)-(l?1:0) : TOUCH.steer||(keys['Space']? bvpFace() : 0), hb=keys['KeyB'], CP=CAR.phys;
  const nr=nearestRoad(car.x,car.z); curRoad=nr; offRoad=!nr || nr.d>(nr.seg? nr.seg.hw : 3)+1.4; car.flat=[0,0,0,0]; armsAimOn(true);
  let ux=Math.cos(car.h), uz=Math.sin(car.h), f=car.vx*ux+car.vz*uz, q=-car.vx*uz+car.vz*ux; const wl=typeof waterLevelAt==='function'? waterLevelAt(car.x,car.z) : null, swim=wl!==null && wl-surfaceH(car.x,car.z).h>1.05; car.swim=swim;
  const vm=swim? 2.2 : CP.maxSpeed*(NITRO.active? 1.25 : 1)*(offRoad? .86 : 1), sl=(carSurfH(car.x+ux*1.8,car.z+uz*1.8,car.y)-carSurfH(car.x-ux*1.8,car.z-uz*1.8,car.y))/3.6; f-=9.81*Math.max(-.7,Math.min(.55,sl))*.55*dt;
  let a=0; const brake=(dn && f>.6) || (up && f<-.6) || hb; if(brake) a=-Math.sign(f)*Math.min(Math.abs(f)/dt,7.5); else if(up) a=(CP.power+(NITRO.active? CP.nitro : 0))*(1-Math.max(0,f)/vm)+.2; else if(dn && f>-6) a=-2.6;
  NITRO.active=!!keys['ShiftLeft'] && !NITRO.locked && NITRO.tank>0 && up; if(NITRO.active){ NITRO.tank=Math.max(0,NITRO.tank-dt/NITRO.dur); if(NITRO.tank<=0) NITRO.locked=true; } else { NITRO.tank=Math.min(1,NITRO.tank+dt/NITRO.recharge); if(NITRO.tank>=1) NITRO.locked=false; }
  f-=9.81*Math.max(-.5,Math.min(.4,swim? 0 : bvpClimb(dt,f,up||dn)))*.55*dt;
  if(!up && !dn) a-=Math.sign(f)*Math.min(Math.abs(f)/dt,1.7); if(f>vm) a-=Math.min((f-vm)/dt,4); f+=a*dt; q*=Math.exp(-(swim? 1.4 : 9)*dt);
  car.steer+=(st*.5-car.steer)*Math.min(1,dt*7); const w=car.steer*2*(swim? .5 : 1.25-.7*Math.min(1,Math.abs(f)/CP.maxSpeed))*(f<-.5? -1 : 1); car.h+=w*dt; if(Math.abs(st)>.1 && !swim) f-=Math.sign(f)*Math.min(Math.abs(f)/dt,1.1*Math.abs(st))*dt;
  ux=Math.cos(car.h); uz=Math.sin(car.h); car.vx=ux*f-uz*q; car.vz=uz*f+ux*q; car.x+=car.vx*dt; car.z+=car.vz*dt; car.fwd=f; car.yaw=w; car.acc=a*.5; car.braking=brake; car.hb=hb;
  BVP.v[0]=f-w*1.33; BVP.v[1]=f+w*1.33; for(const s of [0,1]) BVP.track[s]+=BVP.v[s]*dt;           // pravý pás (−x) a ľavý (+x) – pri otáčaní na mieste idú proti sebe
  if(Math.abs(w)>.35 && !swim && Math.abs(f)<9 && Math.random()<.4) for(const s of [-1,1]){ SKIDS.push({ x:car.x+uz*s*1.33-ux*1.5, z:car.z-ux*s*1.33-uz*1.5, y:car.y, a:.24 }); if(SKIDS.length>MAX_SKIDS) SKIDS.shift(); }
  physWorld(dt,!offRoad);
}
/* prejazd cez autá: auto, ktorého sa BVP dotkne, sa stane vrakom v plnej výške (W.flat = BVP doň nenaráža, rescueCollide). Pásy naň vylezú (B.ov = zdvih štyroch
   rohov nad zemou, pripočíta ho main.js cez CAR.over) a vrak pod váhou klesá (W.k = podiel pôvodnej výšky) */
const BVP_MINK=.42;
function bvpSquash(C){
  dmgNpc(C,-Math.cos(car.h),-Math.sin(car.h),9,0,0); const W=C.g && !C.kit && rescueWreck([C.g],{ x:C.x, z:C.z, y:C.y, h:C.h, hl:C.hl||2, hw:C.hw||.85, ht:.7, flat:true },0); if(!W) return false;
  W.k=1; W.steam=5; trafficDespawn(C); FOOT.hits.delete(C); return true;
}
// dotýka sa vaňa (tri kruhy pozdĺž osi) obdĺžnika auta o?
function bvpTouch(o){
  const fx=Math.cos(o.h), fz=Math.sin(o.h), ux=Math.cos(car.h), uz=Math.sin(car.h); if(Math.abs(o.y-car.y)>2 || Math.hypot(o.x-car.x,o.z-car.z)>9) return false;
  return [-2.2,0,2.2].some(s=>{ const dx=car.x+ux*s-o.x, dz=car.z+uz*s-o.z; return Math.hypot(Math.max(0,Math.abs(dx*fx+dz*fz)-(o.hl||2)),Math.max(0,Math.abs(dz*fx-dx*fz)-(o.hw||.85)))<1.45; });
}
// výška vraku nad zemou v bode x,z: kapota, strecha, kufor; po krajoch krátky nábeh
function bvpWreckH(W, x, z){
  const fx=Math.cos(W.h), fz=Math.sin(W.h), dx=x-W.x, dz=z-W.z, u=dx*fx+dz*fz, q=Math.abs(dz*fx-dx*fz), l=W.hl, e=Math.min((l-Math.abs(u))/.45,(W.hw+.15-q)/.3); if(e<=0) return 0;
  const S=(a,b,v)=>{ const t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); }, roof=S(l*.6,l*.12,u)*S(-l*.88,-l*.5,u); return (.82+.6*roof)*W.k*Math.min(1,e);
}
function bvpClimb(dt, f, gas){
  const B=BVP, ux=Math.cos(car.h), uz=Math.sin(car.h), hit=()=>{ thud(1,'heavy'); look.shake=Math.max(look.shake||0,.35); };
  if(Math.abs(f)>.6 || gas){ for(const C of TRAFFIC.cars.slice()) if(C.active && !C.sto && !C.rival && bvpTouch(C) && bvpSquash(C)) hit();
    for(const W of RESCUE.wrecks) if(!W.flat && W.hl<3 && W.ht<2 && bvpTouch(W)){ W.flat=true; W.k=1; hit(); } }      // aj skôr rozbité auto
  const L=RESCUE.wrecks.filter(W=>W.flat && Math.hypot(W.x-car.x,W.z-car.z)<8 && Math.abs(W.y-groundH(W.x,W.z))<9);
  for(let i=0;i<4;i++){ const e=i<2? 1 : -1, lx=i%2? -1.33 : 1.33; let h=0;      // rohy v poradí ako v main.js: predný +x, predný −x, zadný +x, zadný −x
    if(L.length) for(let s=-1.2;s<=3.4;s+=.23){ const w=s<0? 1+s/1.2 : s>2.2? 1-(s-2.2)/1.2 : 1, x=car.x+ux*s*e+uz*lx, z=car.z+uz*s*e-ux*lx;      // pás unesie prekážku pod celou svojou polovicou, za stredom sa BVP preklopí
      for(const W of L){ const v=bvpWreckH(W,x,z); if(v<=0) continue; if(w>.7) W.press=true; if(v*w>h) h=v*w; } }
    B.ov[i]+=(h-B.ov[i])*Math.min(1,dt*15); if(B.ov[i]<.002) B.ov[i]=0; }
  for(const W of L) if(W.press){ W.press=false; if(W.k>BVP_MINK){ W.k=Math.max(BVP_MINK,W.k-dt*(.22+Math.min(.55,Math.abs(f)*.08))); for(const c of W.g.children) c.scale.y=W.k; } }
  return (B.ov[0]+B.ov[1]-B.ov[2]-B.ov[3])/2/3.95;      // sklon – do kopca z plechu ide ťažšie
}
// drvenie áut, ktorým sa dostane pred vaňu
function bvpCrush(dt){
  BVP.crushT-=dt; const v0=BVP.spd=Math.max(Math.hypot(car.vx,car.vz),BVP.spd-dt*7), push=v0<2.5 && !car.braking && car.acc>.8; if(BVP.crushT>0 || v0<2.5 && !push) return;   // spd: rýchlosť tesne pred nárazom (náraz vozidlo hneď pribrzdí); push: zápcha z áut príbehu alebo polície povolí aj pri tlačení z miesta
  BVP.crushT=push? .35 : .12; const ux=Math.cos(car.h), uz=Math.sin(car.h);
  for(const b of armsVeh()){ if(b.kind!=='traffic' && b.kind!=='police' || b.kind==='traffic' && !b.o.sto && (push || !b.o.rival && !rescueBusy())) continue;      // bežné autá rieši bvpClimb
    const dx=b.x-car.x, dz=b.z-car.z, a=dx*ux+dz*uz, c=-dx*uz+dz*ux; if((!push || a>0) && Math.abs(a)<6.1 && Math.abs(c)<2.4 && Math.abs(b.y-car.y)<2){ armsVehHit(b,3,new THREE.Vector3(b.x,b.y+.8,b.z)); thud(.6); armsPuff(b.x,b.y+.8,b.z,0x8a8a88,.6,2.2,.6,1,.6); } }
}

/* ---------- veža a streľba ---------- */
const _bvA=new THREE.Vector3(), _bvB=new THREE.Vector3(), _bvC=new THREE.Vector3();
function bvpTick(dt){
  const B=BVP, M=B.K, live=state==='drive' && !FOOT.on && carKey==='bvp'; bvpTracks(M,B.track); if(!live){ if(state!=='menu') return; M.tur.rotation.y=Math.sin(performance.now()/2600)*.5; return; }
  bvpCrush(dt); B.cd-=dt; if(B.rel>0){ B.rel-=dt; if(B.rel<=0){ B.am[B.w]=B.max[B.w]; } }
  // veža a hlaveň dobiehajú smer pohľadu
  armsAimPoint(_bvA,900,9,B.w===2? 0 : BVP_W[B.w].v); M.tur.getWorldPosition(_bvB); const dx=_bvA.x-_bvB.x, dz=_bvA.z-_bvB.z, dy=_bvA.y-_bvB.y-.2, wantY=angWrap(car.h-Math.atan2(dz,dx)), wantP=Math.max(-.12,Math.min(1.1,Math.atan2(dy,Math.hypot(dx,dz))+carTilt.p*-Math.cos(wantY))), dY=angWrap(wantY-B.ty), mx=dt*2.1;
  B.ty+=Math.max(-mx,Math.min(mx,dY)); B.gp+=Math.max(-mx,Math.min(mx,wantP-B.gp)); B.rec=Math.max(0,B.rec-dt*6); M.tur.rotation.y=B.ty; M.gun.rotation.x=-B.gp; M.gun.position.z=.82-.09*B.rec;
  const W=BVP_W[B.w]; if(AIM.fire && B.cd<=0 && B.rel<=0 && B.am[B.w]>0) bvpFire(W,Math.abs(dY)<.06); if(B.am[B.w]<=0 && B.rel<=0) B.rel=B.relT[B.w];
  armsHud(W.n+(B.rel>0? ' · nabíjam '+Math.ceil(B.rel)+' s' : ' · '+B.am[B.w])+(ARMS.lock? ' · vrtuľník' : ''));
}
function bvpFire(W, onAim){
  const B=BVP, M=B.K, mz=M.muz[B.w]; B.cd=1/W.rate; B.am[B.w]--; mz.getWorldPosition(_bvB); if(onAim) _bvC.subVectors(_bvA,_bvB).normalize(); else{ mz.getWorldDirection(_bvC); }
  if(B.w===2){ const t={ m:jetMissileMesh(false) }; t.m.scale.setScalar(.55); const R=armsFire({ x:_bvB.x, y:_bvB.y, z:_bvB.z, d:_bvC, v:55, g:0, dmg:W.dmg, blast:W.blast, life:9, col:0xffb070, len:4, kind:'atgm', mesh:t.m, safe:.05,
      guide(R,dt){ const sp=Math.min(150,R.v.length()+90*dt); if(carKey==='bvp' && !FOOT.on) armsAimPoint(_bvA,900,9); _bvC.subVectors(_bvA,R.p).normalize(); _bvB.copy(R.v).normalize().lerp(_bvC,Math.min(1,dt*3.4)).normalize(); R.v.copy(_bvB).multiplyScalar(sp); if(Math.random()<dt*70) armsPuff(R.p.x,R.p.y,R.p.z,0xd8d4cc,.3,1.4,.9,.3,.5); } }); armsSound('launch',car.x,car.z,1); }
  else{ armsFire({ x:_bvB.x, y:_bvB.y, z:_bvB.z, d:_bvC, v:W.v, dmg:W.dmg, blast:W.blast, spr:W.spr, life:2.6, col:B.w? 0xffe0a0 : 0xff9a50, len:B.w? 9 : 16 }); armsSound(B.w? 'mg' : 'cannon',car.x,car.z,1); if(!B.w){ B.rec=1; look.shake=Math.max(look.shake||0,.12); } }
  armsFlash(_bvB.x,_bvB.y,_bvB.z,B.w===1? .8 : 2,.05); footPanic(car.x,car.z,60); armsAlarm(B.w===1? .12 : 1);
}
// ozbrojená výtržnosť: po piatich výstreloch ju ohlási vysielačka (police-radio.js); v misiách, ktoré políciu nevypli, príde po chvíli
function armsAlarm(k){ if(prdShot()) return; if(POLICE.on || ARMS.noAlarm || HIST_ON()) return; BVP.alarm+=k; if(BVP.alarm>6){ BVP.alarm=0; startPolice({ why:'Strieľaš z ťažkých zbraní', crime:'streľbu z ťažkých zbraní' }); } }
function bvpWeapon(d){ const B=BVP; B.w= typeof d==='string'? Math.max(0,Math.min(2,+d)) : (B.w+d+3)%3; B.rel=B.am[B.w]>0? 0 : B.relT[B.w]; showMsg(BVP_W[B.w].i+' '+BVP_W[B.w].n,900); }

/* ---------- mierenie myšou vo vozidle so zbraňou (BVP, vrtuľník) ---------- */
const AIM={ on:false, lo:-.6, hi:1.1, y:0, p:-.06, fire:false, zoom:false, zk:0, msg:'' };
function armsAimOn(on, tip){ if(AIM.on===on) return; AIM.on=on; AIM.fire=AIM.zoom=false; document.body.classList.toggle('armedVeh',on); if(on){ AIM.y=car.h; armsInit(); if(!IS_TOUCH) showMsg(tip||'Klikni do hry – myš mieri, ľavé tlačidlo strieľa, Q mení zbraň',3800); } else if(document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
function armsHud(s){ const e=document.getElementById('footAmmo'); if(e && AIM.msg!==s) e.textContent=AIM.msg=s; const a=document.getElementById('footAim'); if(a) a.classList.toggle('hit',ARMS.hitT>0); }
(()=>{ const cv=document.getElementById('game'), ok=()=>AIM.on && state==='drive' && !ASK.on && !FOOT.on && !JET.on, locked=()=>document.pointerLockElement===cv;
  cv.addEventListener('mousedown',e=>{ if(!ok() || IS_TOUCH) return; look.drag=false; if(!locked()){ try{ const r=cv.requestPointerLock(); if(r && r.catch) r.catch(()=>{}); }catch(_){} if(!wbdOn()) return; } if(e.button===0) AIM.fire=true; else if(e.button===2) AIM.zoom=true; });
  window.addEventListener('mouseup',e=>{ if(e.button===0) AIM.fire=false; else if(e.button===2) AIM.zoom=false; });
  window.addEventListener('mousemove',e=>{ if(!ok() || !locked()) return; const k=.0024*(1-.6*AIM.zk); AIM.y+=e.movementX*k; AIM.p=Math.max(AIM.lo,Math.min(AIM.hi,AIM.p-e.movementY*k)); });
  cv.addEventListener('wheel',e=>{ if(ok() && locked() && carKey==='bvp') bvpWeapon(e.deltaY>0? 1 : -1); },{ passive:true });
  window.addEventListener('keydown',e=>{ if(!ok()) return; if(e.code==='KeyJ') AIM.fire=true; if(e.repeat || carKey!=='bvp') return; if(e.code==='KeyQ') bvpWeapon(1); else if(/^Digit[123]$/.test(e.code)) bvpWeapon(String(+e.code[5]-1)); });
  window.addEventListener('keyup',e=>{ if(e.code==='KeyJ') AIM.fire=false; });
})();
function armsAimStep(dt){ if(look.yaw || look.pitch){ AIM.y+=look.yaw; AIM.p=Math.max(AIM.lo,Math.min(AIM.hi,AIM.p-look.pitch*.9)); look.yaw=look.pitch=0; } if(!keys['KeyJ'] && IS_TOUCH) AIM.fire=false; AIM.zk+=((AIM.zoom?1:0)-AIM.zk)*Math.min(1,dt*9); }
function bvpCamera(dt){
  armsAimStep(dt); const k=AIM.zk, a=AIM.y, p=AIM.p, cp=Math.cos(p), R=(11-6.5*k)*look.zoom, fx=Math.cos(a)*cp, fy=Math.sin(p), fz=Math.sin(a)*cp, hy=carGroup.position.y+3.6-.4*k, sx=-Math.sin(a)*1.2*k, sz=Math.cos(a)*1.2*k;
  let x=car.x+sx-fx*R, y=hy-fy*R, z=car.z+sz-fz*R; for(let i=1;i<=7;i++){ const t=R*i/7; if(i>2 && l39GunHitAt(car.x+sx-fx*t,hy-fy*t,car.z+sz-fz*t)){ const q=Math.max(3,t-.8); x=car.x+sx-fx*q; y=hy-fy*q; z=car.z+sz-fz*q; break; } }
  camPos.set(x,Math.max(y,groundH(x,z)+.7),z); camera.up.set(0,1,0); camera.position.copy(camPos); if(look.shake>0){ const s=look.shake*.3; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; camera.position.z+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.8); }
  camera.lookAt(camera.position.x+fx,camera.position.y+fy,camera.position.z+fz); lookPos.set(x+fx*20,y+fy*20,z+fz*20); const f=60-34*k; if(Math.abs(camera.fov-f)>.05){ camera.fov+=(f-camera.fov)*Math.min(1,dt*9); camera.updateProjectionMatrix(); } camSun(car.x,car.y,car.z);
}

/* ---------- BVP zaparkované v kasárňach (pešo k nemu a E) ---------- */
function bvpParkInit(){
  if(!WORLD.kasPlac) return; for(const [x,z,h] of WORLD.kasPlac){ const M=bvpModel(); M.g.position.set(x,groundH(x,z)+ROAD_Y,z); M.g.rotation.y=Math.PI/2-h; scene.add(M.g); const P={ M, x, z, h, hl:3.4, hw:1.58, on:true }; BVP.park.push(P); artBarrierDyn(P); }
}
function artBarrierDyn(P){ const b=artBarrier(P.x,P.z,P.hl*2,P.hw*2,P.h,'bvp-park'+Math.round(P.x),groundH(P.x,P.z)+2.2); P.b=b; }
function bvpNear(){ for(const P of BVP.park) if(P.on && Math.hypot(P.x-car.x,P.z-car.z)<8) return Object.assign(P,{ take(){ P.on=false; P.M.g.visible=false; P.b.ghost=true; setTimeout(()=>{ if(!POLICE.on && state==='drive' && !ARMS.noAlarm) startPolice({ why:'Ukradol si BVP', crime:'krádež BVP' }); },9000); return 'bvp'; } }); return null; }
