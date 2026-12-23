'use strict';
// Levice 3D – začiatok príbehu (sti*): rýchlik z Bratislavy, gauč z káričky do autobusu, domov hrdinu na Vinohradoch, cudzí zámok na otcovej dielni
/* Skutočná je železničná stanica s predstaničným priestorom a panelák na Južnej ulici s nápisom „dosa“. Lavička pri vchode je vymyslená a otcova
   dielňa tiež: je to autoservis na Kasárenskej (story-places.js), kde má potom základňu Dodo s Kikou.
   Misie „uvod“ a „garaz“ idú v zozname pred ostatné (unshift): uvod spustí stoBegin() pri prvom vstupe do príbehu, garaz sa začne sama, keď
   hráč príde ku garáži. Súradnice scén: f = dopredu, s = doprava od počiatku C.at (story.js). */

/* ---------- domov ---------- */
// počiatok = dvere vchodu (domov) a stred brány dielne; d = metre od steny, l = pozdĺž domu (doprava pri pohľade von)
const STI_HOME={ x:1669.64, z:88.03, h:-.9016 }, STI_GAR={ x:698.76, z:-467.81, h:STP_YARD_H };
function stiAt(O, f, s, dh){ const c=Math.cos(O.h), n=Math.sin(O.h); return { x:O.x+c*f-n*s, z:O.z+n*f+c*s, h:O.h+(dh||0) }; }
// vlastné vozidlá: bicykel pri dverách, autá na parkovisku pred domom v poradí, v akom ich hráč získal
function stiSlot(k){ if(k==='bmx') return stiAt(STI_HOME,6.4,2.2,-.35); const i=stoMine().filter(q=>q!=='bmx').indexOf(k); return stiAt(STI_HOME,15,2+2.8*Math.max(0,i)); }
function stiHomeSpot(){ return Object.assign(stiAt(STI_HOME,6.2,.4,.25),{ park:stiSlot(stoBest()) }); }
function stiTalkSpot(){ return stiAt(STI_HOME,4.7,-3); }
// kde stojí vozidlo pri spustení príbehu z menu (než sa načíta scéna)
function stiSpawn(){ return stoDone('uvod')? stiSlot(stoBest()) : { x:-507, z:566, h:-.4 }; }
function stiSit(A){ const p=stiAt(STI_HOME,3.4,-3); actPut(A,p.x,p.z,p.h); A.mode='sit'; }
// hrdina doma pri vchode, bicykel pri dverách, dedo na lavičke; postavy a veci z predošlej časti misie preč (úvod, koniec misie pasteta)
function stiHomeSet(S, t){
  S.time(t); for(const A of STO.men.slice()) stoManFree(A); for(const o of STO.props.slice()) if(o.parent) o.parent.remove(o);
  const p=stiHomeSpot(), b=stiSlot('bmx'); S.drive('bmx',b.x,b.z,b.h); S.foot(p.x,p.z,p.h,b); stiHomeProps(true); stiSit(S.act('dedo'));
}
// lavička pri vchode; vráti jej prekážku (on=false schová)
function stiHomeProps(on){
  let H=STO.homeG; if(!H){ if(!on) return null; const B=stoBoxMesh, w=0x8a6236, g=new THREE.Group(), p=stiAt(STI_HOME,3.4,-3), y=stoSpotY(p.x,p.z);
    for(const z of [-.13,.02,.17]) g.add(B(1.7,.04,.13,w,0,.44,z)); for(const q of [.62,.8]) g.add(B(1.7,.12,.035,w,0,q,-.235)); for(const x of [-.68,.68]) g.add(B(.08,.42,.4,0x8d9195,x,.21,.02),B(.07,.5,.05,0x8d9195,x,.66,-.26));
    g.position.set(p.x,y+ROAD_Y,p.z); g.rotation.y=Math.PI/2-p.h; scene.add(g); H=STO.homeG={ g, seat:{ x:p.x, z:p.z, h:p.h, y, hl:.28, hw:.85, ht:.9 } }; }
  H.g.visible=on; return on? H.seat : null;
}
// Otcova dielňa: kým Dodo hrdinovi nezavolá s robotou (koniec misie pasteta), je brána zamknutá a visí na nej tabuľa Riťúlie. Potom ju otvára Dodo, tabuľa
// visí na stene vedľa a po skončení príbehu zmizne. Mimo príbehu je to obyčajná garáž – úkryt. Volá stpUpdate každú snímku.
function stiGate(){
  const w=WORLD.stpServis; if(!w || !STO.sv) return; const lk=STO.mode? !stoDone('pasteta') && !stoDone('kurier') : !!(STO.on && STO.M && STO.M.id==='garaz'), on=lk || STO.mode && !STO.sv.end && !STO.d.mine; let H=STO.gateG; w.lock=lk;
  if(!H){ if(!on) return; const B=stoBoxMesh, s=new THREE.Group(), pad=new THREE.Group(), tab=new THREE.Mesh(new THREE.PlaneGeometry(.95,.62),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(texCanvas(512,334,(c,W,Hh)=>{ c.fillStyle='#f4f1e8'; c.fillRect(0,0,W,Hh); c.fillStyle='#b3211f'; c.fillRect(0,0,W,96); c.textAlign='center'; c.textBaseline='middle'; c.fillStyle='#fff'; c.font='900 64px Segoe UI, Arial, sans-serif'; c.fillText('RIŤÚLIA s. r. o.',W/2,54,W-40); c.fillStyle='#1b1b1b'; c.font='800 47px Segoe UI, Arial, sans-serif'; c.fillText('SÚKROMNÝ MAJETOK',W/2,156,W-40); c.font='600 33px Segoe UI, Arial, sans-serif'; c.fillText('Predám. Aj s tým, čo je vnútri.',W/2,222,W-40); c.fillText('Volať Ďusa, nie políciu.',W/2,274,W-40); c.strokeStyle='#b3211f'; c.lineWidth=10; c.strokeRect(5,5,W-10,Hh-10); })) }));
    pad.add(B(.5,.035,.03,0x9aa0a6,0,1.02,.02),B(.15,.17,.07,0xc9a227,0,.93,.05)); const r=new THREE.Mesh(new THREE.TorusGeometry(.055,.014,6,14,Math.PI),new THREE.MeshLambertMaterial({ color:0xb9bec4 })); r.position.set(0,1.015,.05); pad.add(r); pad.position.z=-.17;
    s.add(tab,pad); s.rotation.y=-Math.PI/2; w.G.add(s); H=STO.gateG={ s, pad, tab, lk:null }; }      // súradnice brány: z = von na ulicu, x = vpravo pri pohľade dnu
  H.s.visible=on && !w.hid; if(H.lk!==lk){ H.lk=lk; H.pad.visible=lk; H.tab.position.set(lk? 0 : -3.1,lk? 1.62 : 1.75,lk? -.14 : .03); }
}

/* ---------- autobus s otvorenými strednými dverami ---------- */
// súradnice karosérie (buses.js): +z predok, −x pravý bok s dverami; textúra kreslí stredné dvere medzi z −1,45 a −0,20
const STI_DOOR={ a:-1.45, b:-.2, top:2.82, fl:.38 };
function stiBus(){
  const m=makeBusMesh(), U=m.userData, hw=BUS_W/2, hl=BUS_L/2, y0=.32, y1=BUS_H, D=STI_DOOR, B=stoBoxMesh, P=[], T=[]; busScheme(m,'region'); U.drv.visible=false; m.traverse(o=>{ if(o.geometry) o.geometry.userData.shared=true; });
  const q=(za,zb,ya,yb)=>{ for(const [z,y] of [[za,ya],[zb,ya],[zb,yb],[za,ya],[zb,yb],[za,yb]]){ P.push(-hw,y,z); T.push((z+hl)/BUS_L,(y-y0)/(y1-y0)); } }; q(-hl,D.a,y0,y1); q(D.b,hl,y0,y1); q(D.a,D.b,D.top,y1);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2)); g.computeVertexNormals(); U.parts[0].geometry=g;      // pravý bok s vyrezanými dverami
  // vnútro: steny, podlaha, svetlé okná oproti dverám, modré sedadlá, žlté tyče
  const inn=B(2.48,2.52,8.85,0x7f878e,0,1.64,-1.525,{ side:THREE.BackSide }), add=(...a)=>{ const o=B(...a); m.add(o); return o; }; m.add(inn); add(2.46,.06,8.8,0x474b51,0,D.fl-.03,-1.525); add(.02,1.05,8.2,0x86a9b8,1.225,1.95,-1.6,{ emissive:0x1c2c33 });
  for(const z of [-5.2,-4.35,-3.5,-2.65,1.2,2]) for(const x of [-.74,.74]){ add(.88,.12,.44,0x2a55a5,x,.83,z); add(.88,.68,.09,0x2a55a5,x,1.2,z-.24); add(.88,.16,.1,0xf2c200,x,1.6,z-.24); }
  for(const [x,z] of [[-1.05,D.a-.02],[-1.05,D.b+.04],[.35,-1.75],[.35,.2]]){ const c=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,2.4,8),new THREE.MeshLambertMaterial({ color:0xf0c419, emissive:0x2a2000 })); c.position.set(x,1.58,z); m.add(c); }
  for(const z of [D.a,D.b]) add(.09,2.5,.05,0x14181c,-hw,1.57,z); add(.09,.05,1.25,0xe8c21a,-hw+.02,D.fl,(D.a+D.b)/2);                                                    // rám dverí a žltá čiara na prahu
  for(const z of [D.a-.33,D.b+.33]){ add(.05,2.4,.6,0x14181c,-hw-.09,1.56,z); add(.06,2.0,.42,0x3d5a68,-hw-.09,1.62,z,{ emissive:0x0e1a20 }); }                          // krídla otvorené po bokoch
  STO.props.push(m); return m;
}
// gauč: dlhá os cez šírku autobusu (x), operadlom dozadu (−z)
function stiCouch(){
  const g=new THREE.Group(), B=stoBoxMesh, a=0x6a4634, b=0x8f6a4c, d=0x2f2018; g.add(B(1.9,.24,.86,a,0,.24,0),B(1.9,.56,.2,a,0,.6,-.33)); for(const x of [-.84,.84]) g.add(B(.22,.42,.86,a,x,.48,0)); for(const x of [-.37,.37]){ g.add(B(.72,.14,.62,b,x,.43,.08)); const c=B(.7,.42,.13,b,x,.68,-.19); c.rotation.x=-.16; g.add(c); }
  for(const x of [-.82,.82]) for(const z of [-.34,.34]) g.add(B(.07,.12,.07,d,x,.06,z)); return g;
}
// kárička: dvojkolesový ručný vozík s oblúkovým držadlom vzadu (−z). Ložná plocha je vo výške podlahy autobusu; gauč na nej leží krížom na zloženom koberci, nohy má mimo nej
function stiCart(){
  const g=new THREE.Group(), B=stoBoxMesh, w=0x9a7448, m=0x3f6b4a, k=0x24272b, W=g.userData.w=[]; g.add(B(.84,.04,1.2,w,0,.38,0),B(.9,.045,.045,m,0,.2,0),B(.7,.1,.74,0x8c3b3b,0,.45,0),B(.71,.025,.75,0xd9b45a,0,.45,0));
  for(const x of [-.38,.38]) g.add(B(.045,.06,1.26,m,x,.33,0),B(.045,.12,.05,m,x,.255,0)); for(const z of [-.2,.2]) g.add(B(.845,.042,.012,0x6d4f2d,0,.38,z));
  const dy=.62, dz=.68, L=Math.hypot(dy,dz); for(const x of [-.31,.31]){ const o=B(.035,.035,L,m,x,.33+dy/2,-.6-dz/2); o.rotation.x=Math.atan2(dy,dz); g.add(o); } g.add(B(.66,.04,.04,k,0,.95,-1.28));
  for(const x of [-.485,.485]){ const q=new THREE.Group(), t=new THREE.Mesh(new THREE.TorusGeometry(.175,.027,8,22),new THREE.MeshLambertMaterial({ color:k })); t.rotation.y=Math.PI/2; q.add(t,B(.05,.07,.07,m,0,0,0)); for(let i=0;i<3;i++){ const s=B(.014,.32,.022,0xb9bec4,0,0,0); s.rotation.x=i*Math.PI/3; q.add(s); } q.position.set(x,.2,0); g.add(q); W.push(q); }
  scene.add(g); STO.props.push(g); return g;
}

/* ---------- vlak ---------- */
// rýchlik z Bratislavy tesne pred zastavením: 362 a tri vozne (opačný smer trasy ide od Bratislavy, priamy od Zvolena); rem = koľko metrov mu chýba
const STI_CONS=[['l362',0],['coach',0],['coach',0],['coach',0]], STI_DU=26.95;      // predné dvere prvého vozňa sú po zastavení 27 m za bodom zastávky; pri dverách ďalších vozňov stoja trakčné stožiare
function stiTrain(rem){
  const R=TRAINS.routes[0].rev, T=makeTrain('362',STI_CONS,R,0); for(const O of TRAINS.moving) if(!O.drv) O.gone=true; TRAINS.spawnT=120; T.ns=0; while(T.ns<R.stops.length-1 && Math.abs(R.stops[T.ns]-R.stopS)>1) T.ns++;
  T.s=R.stopS+T.len/2-rem; T.v=Math.sqrt(1.1*rem)+.3; TRAINS.moving.push(T); placeTrain(T); return T;
}
// predné dvere prvého vozňa na strane budovy: tmavý otvor, svetlo z chodbičky a dva schodíky (dvere vlaku sú inak len namaľované); vráti polohu na osi vozňa pri dverách
function stiTrainDoor(T, bx, bz){
  const c=T.cars[1], l=c.L/2-1.4, sx=Math.sin(c.h), sz=-Math.cos(c.h), k=(bx-c.cx)*sx+(bz-c.cz)*sz>0? 1 : -1, g=new THREE.Group(), B=stoBoxMesh; g.add(B(.02,2.2,.84,0x14181b,k*1.49,2.33,l),B(.02,1.7,.3,0xd9c48a,k*1.495,2.4,l-.24,{ emissive:0x5a4a20 }),B(.03,.05,.84,0xf2c200,k*1.5,1.24,l),B(.36,.05,.8,0x3a3e44,k*1.6,.86,l),B(.36,.05,.8,0x3a3e44,k*1.72,.5,l)); for(const q of [-.47,.47]) g.add(B(.03,1.1,.03,0xe8c21a,k*1.53,1.75,l+q));
  c.mesh.add(g); STO.props.push(g); return { x:c.cx+Math.cos(c.h)*l, z:c.cz+Math.sin(c.h)*l, nx:sx*k, nz:sz*k, y:c.cy, h:Math.atan2(sz*k,sx*k) };
}

/* ================= ÚVOD ================= */
const STI_BUS={ x:-488.5, z:549.9, h:-.414 };
STO_MIS.unshift({
  id:'uvod', a:1, hid:true, quiet:true, act:'PRÍBEH', name:'Nitky v Leviciach', info:'Návrat do Levíc.', need:[], gain:{ eur:4 }, tip:'🚲 E = nasadnúť na BMX · otcova garáž je na mape',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-507,566,-.4,false); },
      run:async S=>{
        const O=STI_BUS; let bus=null, couch=null, go=0, bs=0; const cx={ v:2.35, to:2.35 }, ct={ f:-10, to:-10, v:0, vm:1.3, on:true }, G=S.act('gejza'); let cart=null, M2=null;
        const pose=()=>{ const c=Math.cos(O.h), n=Math.sin(O.h), x=O.x+c*bs, z=O.z+n*bs, y=stoSpotY(O.x,O.z)+ROAD_Y; bus.position.set(x,y,z); bus.rotation.y=Math.PI/2-O.h;
          const p=stiAt(O,ct.f,2.35), cy=stoSpotY(p.x,p.z)+ROAD_Y, k=Math.min(1,Math.max(0,(2.35-cx.v)/.6)); cart.position.set(p.x,cy,p.z); cart.rotation.y=Math.PI/2-O.h; for(const w of cart.userData.w) w.rotation.x=ct.f/.2; couch.position.set(-cx.v,STI_DOOR.fl+.02+(1-k)*(cy-y),ct.on? ct.f-bs : -.82); };      // gauč ide s káričkou, pri nakladaní sa z nej zošmykne na podlahu autobusu
        // ruky na veci: x = vľavo od postavy, z = pred ňou
        const grip=(A,sd,x,y,z)=>{ const r=actReach(A,sd,x,y,z), n=sd>0? 'L' : 'R'; A.over=A.over||{}; A.over['a'+n]=r.a; A.over['s'+n]=r.s; A.over['e'+n]=r.e; };
        const off=S.tick(dt=>{
          for(const B of BUSES) if(B.active && Math.hypot(B.x-O.x,B.z-O.z)<150){ B.active=false; B.mesh.visible=false; } for(const C of TRAFFIC.cars) if(C.active && !C.sto && Math.hypot(C.x-O.x-10,C.z-O.z)<30){ C.active=false; C.g.visible=false; }      // zastávka patrí scéne
          if(!bus) return; cx.v+=(cx.to-cx.v)*Math.min(1,dt*3.2); const df=ct.to-ct.f, vt=Math.min(ct.vm,Math.sqrt(1.1*Math.abs(df))); ct.v+=Math.max(-1.6*dt,Math.min(1.1*dt,vt-ct.v)); if(Math.abs(df)<.02){ ct.f=ct.to; ct.v=0; } else ct.f+=Math.sign(df)*Math.min(Math.abs(df),ct.v*dt);
          if(M2){ const d=ct.on || ct.to>-10? 1 : -1, p=stiAt(O,ct.f-1.7,2.35,d>0? 0 : Math.PI); M2.x=p.x; M2.z=p.z; M2.h=p.h; M2.y=stoSpotY(p.x,p.z)+ROAD_Y; M2.mode=ct.v>.12? 'walk' : 'idle'; M2.sp=ct.v; for(const q of [1,-1]) grip(M2,q,.24*q,.95,.42*d); M2.over.lean=d>0? .16 : .1; }
          if(ct.on && G.g.visible && !G.path && ct.v>.1){ const p=stiAt(O,ct.f+.15,3.64); G.x=p.x; G.z=p.z; G.h=O.h; G.y=stoSpotY(p.x,p.z)+ROAD_Y; G.mode='walk'; G.sp=ct.v; grip(G,1,.36,1.08,.12); }
          if(go){ go=Math.min(6,go+dt*1.05); bs+=go*dt; } pose();
          if(G.ride){ const p=stiAt({ x:bus.position.x, z:bus.position.z, h:O.h },-.78,cx.v+.42); G.x=p.x; G.z=p.z; G.y=bus.position.y+STI_DOOR.fl+.02; G.h=O.h; if(go) G.over={ aR:-2.55, eR:-.55+.4*Math.sin(STO.t*8), sR:-.3 }; }
        });
        await S.scene(async C=>{
          const R=TRAINS.routes[0].rev, st=WORLD.buildings.find(b=>b.station), T=stiTrain(72); let P; const org=u=>{ P=curveAt(R.C,R.stopS+u); const Q=curveAt(R.C,R.stopS+u+2); C.at(P.x,P.z,Math.atan2(Q.z-P.z,Q.x-P.x)); }; org(2.5); const b=(st.cx-P.x)*-Math.sin(C.K.O.h)+(st.cz-P.z)*Math.cos(C.K.O.h)>0? 1 : -1;      // b: strana budovy
          // vlak prichádza
          C.shot([17,b*3.7,1.9],[-40,b*.6,2.2],{ p2:[12,b*3.9,1.8], q2:[-14,b*.4,2], t:13, fov:46 }); await C.wait(7); const an=C.say('rozhlas','Rýchlik z Bratislavy prišiel načas. Za túto mimoriadnosť sa ospravedlňujeme.',{ off:true, fx:'amp' }); await an; await C.until(()=>T.state==='wait' || T.v<.5); await C.wait(.8);
          // hrdina vystúpi
          org(STI_DU); const D=stiTrainDoor(T,st.cx,st.cz), H=C.put('hero',0,0,0); actHold(H,actProp('bag'),-1); let u=0; const y0=D.y+1.24, y1=stoSpotY(D.x+D.nx*3.4,D.z+D.nz*3.4)+ROAD_Y, put=()=>{ const k=.75+u*2.9; H.x=D.x+D.nx*k; H.z=D.z+D.nz*k; H.y=y0+(y1-y0)*Math.min(1,Math.max(0,(k-1.5)/.85)); };      // vyjde z tmavých dverí a zíde po schodíkoch
          H.h=D.h; put(); H.mode='idle';
          C.shot([5.6,b*4.9,1.6],[0,b*1.7,1.75],{ p2:[4.9,b*4.6,1.6], t:7, fov:42 }); await C.wait(1.1); H.mode='walk'; H.sp=1; await C.until(dt=>{ u=Math.min(1,u+dt/2.5); put(); return u>=1; }); u=1; put(); H.mode='idle'; H.look={ x:P.x+20, z:P.z+40 };
          const vo=C.say('hero','Päť rokov v Anglicku. Vrátil som sa s jednou taškou, jedným plánom a bez peňazí.',{ vo:true }); await C.wait(1.5); H.look=null; C.go('hero',[[2.6,b*3.7],[12,b*4.2]],1.35); await vo;
          // pred stanicou
          C.at(O.x,O.z,O.h); bus=stiBus(); couch=stiCouch(); cart=stiCart(); bus.add(couch); pose();
          const fl=bus.position.y+STI_DOOR.fl, push={ aL:-1.2, aR:-1.2, eL:-.45, eR:-.45, lean:.2 }, M1=S.man({ shirt:0xd8d2c4, pants:0x2f3a52, skin:0xa8744c, hair:0x1d1713, hs:'hairS', stache:true, belly:.3, shoe:0x2a2a2a, torso:'torsoM' },0,0,0), MB=S.man({ shirt:0x7a2f3a, pants:0x2a2d34, skin:0xb07c52, hair:0x15110e, hs:'hairS', cap:0x2b2f36, shoe:0x3a3a3e, torso:'torsoJ' },0,0,0), W=S.man({ fem:true, shirt:0x9a3a5e, pants:0x33405e, skirt:true, tights:0x3a3034, skin:0xb07c52, hair:0x15110e, hs:'hairL', shoe:0x2a2a2a, torso:'torsoF' },0,0,0), K=S.man({ shirt:0xe8b030, pants:0x2f4f7a, short:true, skin:0xb07c52, hair:0x15110e, hs:'hairS', shoe:0xf0f0f0, torso:'torsoM', sc:.68 },0,0,0);
          C.put(G,ct.f+.15,3.64,0); C.put(M1,-.82,.95,90); M1.y=fl; M1.over={ aL:-1.05, aR:-1.05, eL:-.5, eR:-.5, lean:-.06 }; C.put(MB,ct.f-1.7,2.35,0); M2=MB; C.put(W,-11.3,4.1,0); actHold(W,actProp('bag'),1); C.put(K,-8.8,4.9,0);
          const roll=()=>{ ct.to=-.82; C.go(W,[[-4.9,4.3],[-3.9,3.7]],1.25,'point'); C.go(K,[[-3.9,5.3],[-2.9,4.5]],1.9); };      // rodina tlačí káričku s gaučom k stredným dverám
          C.put('vodic',5.2,2.1,[-.8,3]);
          const heave=d=>{ ct.on=false; cx.to=d; thud(.35); if(G.g.visible && !G.ride){ C.go(G,[[-.82,d+1.4]],1.1); G.path.then=()=>{ G.h=O.h-Math.PI/2; }; } C.go(M1,[[-.82,d-1.4]],1.1); M1.path.then=()=>{ M1.h=O.h+Math.PI/2; M1.y=fl; }; };
          H.over=null; C.put('hero',-30.4,-4.6,[-12,5.6]); C.go('hero',[[-27.6,-3.4],[-22.4,-.6],[-12.3,5.6]],2); C.shot([-12.6,4.4,1.75],[-29,-4.6,3.4],{ p2:[-14.4,3.4,1.7], q2:[-26,-2.8,2.2], t:4.6, fov:44 }); setTimeout(()=>{ if(STO.cine===C.K) roll(); },1200);
          const lv=C.say('hero','Levice. Bál som sa, že ich nespoznám.',{ vo:true }); await C.wait(4); C.shot([-24.5,6.2,2.7],[-4,2.6,1.4],{ p2:[-18.6,8.6,2.3], q2:[-2,2.4,1.3], t:5.5, fov:44 }); await lv; await C.until(()=>!H.path && ct.f>-1); if(ct.to<-1) roll(); C.go(G,[[-.82,3.78]],1); G.path.then=()=>{ G.h=O.h-Math.PI/2; G.over=push; }; H.h=O.h+.5; H.look=G; await C.wait(.7);
          C.shot([-4.9,5.6,1.75],[-.5,2.3,1.05],{ p2:[-4.3,5.1,1.65], t:5, fov:44 }); setTimeout(()=>{ if(STO.cine===C.K) heave(1.62); },900); await C.say('gejza','Tlač, tlač! Ešte operadlo a sme vnútri!'); await C.wait(.5);
          C.go('vodic',[[2.4,3.5],[1.7,3.7]],1.7); const V=S.act('vodic'); C.shot([-2.7,4.7,1.62],[1.6,3.6,1.5],{ t:5, fov:36 }); await C.wait(.9); V.look=G; await C.say('vodic','Pán, toto je autobus, nie sťahovacia firma!');
          G.over=null; G.h=Math.atan2(V.z-G.z,V.x-G.x); V.h=G.h+Math.PI; C.shot([2.3,4.5,1.6],[-.8,3,1.38],{ p2:[2.1,4.4,1.58], t:5, fov:33 }); await C.say('gejza','Veď má lístok! Jeden dospelý gauč do Kozároviec.');
          C.shot([-1.9,4.4,1.62],[1.7,3.7,1.5],{ t:4, fov:27 }); await C.say('vodic','A kto si naň sadne?');
          C.shot([1.2,5.9,1.6],[-.9,2.3,1.15],{ p2:[.9,5.6,1.6], t:6, fov:38 }); await C.say('gejza','Kto prvý príde. Konečne budete mať jedno pohodlné miesto.');
          C.shot([-1.9,4.4,1.62],[1.7,3.7,1.5],{ p2:[-1.7,4.4,1.62], t:4, fov:27 }); V.over={ aR:-.55, eR:-2.1, sR:-.2 }; await C.wait(.9); await C.say('vodic','Dobre. Ale za žltú čiaru nesmie.'); V.over=null;
          // odchod: gauč trčí z dverí, Gejza na ňom sedí a máva
          C.hide('vodic',M1,W,K); ct.f=-3.4; ct.to=-19; ct.vm=1.15; ct.v=.9; bus.userData.drv.visible=true; G.over=null; G.path=null; G.mode='sit'; G.ride=true; cx.to=cx.v=.86; G.look=H; C.put('hero',-11.5,7.6,[4,4]); H.look=null; pose(); C.shot([2.9,5.4,1.5],[-.7,1.6,1.25],{ p2:[3.3,5.9,1.5], q2:[1.2,1.7,1.25], t:3.4, fov:40 }); await C.wait(.7); go=.05; await C.wait(2.4);
          C.go('hero',[[-6.2,10.4],[9,10.6],[22,10.8]],1.75); C.shot([-15.5,12.4,2],[3,4.6,1.3],{ p2:[-9.5,13.2,2.1], q2:[12,6.2,1.4], t:9, fov:44 }); await C.wait(.8); await C.say('hero','Spoznal som ich hneď.',{ vo:true }); await C.wait(3); await C.fade(true); C.K.keep=false;
        }); off();
      } },
    { cut:true, at:async S=>stiHomeSet(S,'day'),
      run:async S=>{
        await S.scene(async C=>{
          const O=STI_HOME, D=S.act('dedo'); C.at(O.x,O.z,O.h); C.put('hero',9.5,2.4,180); C.go('hero',[[6.2,.4]],1.3); stiSit(D);
          C.shot([19,9.5,2.1],[1,-1,15],{ p2:[15.5,6.5,2], q2:[3.6,-.6,1.3], t:5.2, fov:46 }); await C.wait(4.2); C.shot([8.2,-4.8,1.55],[3.4,-2.6,1.05],{ p2:[7.7,-4.6,1.5], t:5, fov:36 }); await C.say('dedo','Výťah nejde, teplá voda bude v utorok. Inak ťa vítam doma.');
          const H=S.act('hero'); H.path=null; H.mode='idle'; C.put('hero',6.2,.4,[3.4,-3]); C.shot([3.2,-1.2,1.5],[6.2,.4,1.5],{ t:4, fov:36 }); await C.say('hero','Dedo, idem pozrieť otcovu garáž. Kľúč mám.');
          C.shot([8.6,-3.9,1.7],[3.6,-1,.95],{ p2:[9.4,-1.6,1.8], q2:[5.4,1.2,.8], t:5.5, fov:42 }); await C.say('dedo','Auto v nej nehľadaj. Ale tvoju BMX-ku som ti zachránil. Skoro celú.'); C.put('hero',6.2,.4,14);
        });
      } }
  ] },
/* ================= CUDZÍ ZÁMOK ================= */
{
  id:'garaz', a:1, hid:true, quiet:true, auto:true, act:'1. kapitola · Autičkári', name:'Cudzí zámok', ic:'🔑', mk:'G', who:null, pl:'otcova garáž na Kasárenskej', spot:Object.assign(stiAt(STI_GAR,3,1.2),{ h:0 }), need:['uvod'], info:'Pozri sa na otcovu garáž.',
  ph:[
    { at:async S=>{ S.time('day'); const b=stiAt(STI_GAR,7.4,1.4,2.6), p=stiAt(STI_GAR,3.2,.4,Math.PI); S.drive('bmx',b.x,b.z,b.h); S.foot(p.x,p.z,p.h,b); },
      run:async S=>{
        await S.scene(async C=>{
          const O=STI_GAR; C.at(O.x,O.z,O.h); const H=C.put('hero',7.2,.1,[0,0]); C.go('hero',[[1.15,.05]],1.3); C.shot([21,-1.4,2.4],[0,1.3,2.5],{ p2:[10.5,-1.9,1.9], q2:[0,.6,1.7], t:7, fov:46 });
          await C.say('hero','Otcova garáž. Mal v nej dielňu, rádio a jedno pravidlo: najprv uprac, potom sa pýtaj.',{ vo:true }); await C.until(()=>!H.path); H.h=O.h+Math.PI;
          H.over={ aR:-1.05, eR:-.5, hx:.25 }; C.shot([1.75,1.25,1.5],[.05,-.05,1.22],{ p2:[1.55,1.05,1.45], t:4, fov:38 }); for(let i=0;i<3;i++){ await C.wait(.42); footClick(); } await C.say('hero','Kľúč nesedí.'); H.over=null;
          C.put('dodo',10.4,2.5,180); C.put('kika',11.4,.7,180); C.go('dodo',[[3.4,2.1]],2,'hips'); C.go('kika',[[3.8,-.7]],1.8,'cross'); C.shot([.9,-2.2,1.75],[5,1.2,1.3],{ t:5, fov:50 }); await C.wait(2.2); H.h=O.h+.5; C.auto();
          await C.say('dodo','Beťár! Človeče, teba už tu odpísali aj s bicyklom!',{ to:'hero' }); await C.until(()=>!S.act('dodo').path && !S.act('kika').path); for(const id of ['dodo','kika']){ const A=S.act(id); A.h=Math.atan2(H.z-A.z,H.x-A.x); }
          await C.say('hero','Čau, Dodo. Prečo mi nesedí kľúč?',{ to:'dodo' });
          await C.say('dodo','Dielňu kúpila Riťúlia. Tá z nákupného centra. Ďuso Husorýž má celé námestie, aj s holubmi.',{ to:'hero' });
          await C.say('kika','My dvaja sme tu len v nájme.',{ to:'hero' });
          await C.say('hero','Otec by mu ju nikdy nepredal.',{ to:'dodo' });
          await C.say('kika','Ani nepredal. Zmluvu podpísal mestský úrad. V sobotu, o pol tretej v noci.',{ to:'hero' });
          await C.say('hero','Tak si ju vezmem späť.',{ to:'kika' });
          await C.say('kika','Za koľko? Ďuso pýta dvadsaťtisíc.',{ to:'hero' });
          await C.say('hero','Mám štyri eurá a lístok na vlak.',{ to:'kika', cam:'near' });
          await C.say('dodo','Tak na začiatok skús ZF. Berú tam každého. Majster Šichta naberá na zastávke pri strednej škole.',{ to:'hero' });
          C.hide('dodo','kika'); C.put('hero',3.2,.4,20);
        });
      } }
  ] });
