'use strict';
// Levice 3D – hra viacerých hráčov vo voľnej jazde (mp*): spojenie so serverom (server/worker.js), ostatní hráči vo svete a na mape
/* Každý prehliadač počíta svoj svet sám, po sieti ide poloha vozidla alebo postavy hráča a premávka v okolí iných hráčov (mp-npc.js).
   Cudzie vozidlo je kópia modelu z ponuky (zdieľaná geometria), zrážky rieši mp-hit.js. Kreslí sa o MP_LAG neskôr, aby bolo medzi čím
   dopočítavať polohu. Bez adresy servera alebo bez voľby Online sa nič nepripája a hra ostáva offline. */
const MP_URL='wss://levice3d-online.bumpyb.workers.dev/ws';      // server (server/worker.js) na Cloudflare; prázdna adresa = karta Online sa v menu neukáže
const MP_VER=2, MP_LAG=220, MP_AIR=new Set(['mig','l39','mi8','b534','bf109']);
const MP={ url:'', on:false, name:'', ws:null, ok:false, id:0, P:new Map(), skew:0, sendT:0, sentAt:0, last:'', st:null, rep:0, retry:0, retryAt:0, stop:false, zim:null, n:-1 };
const MP_F={ brake:1, crouch:2, pause:4, gear:8, pistol:16, smg:32, aim:64 };

(()=>{ const q=new URLSearchParams(location.search).get('mp');      // ?mp=8787: skúšobný server na tomto počítači (iná adresa sa cez odkaz podstrčiť nedá)
  MP.url= /^\d{2,5}$/.test(q||'')? 'ws://localhost:'+q+'/ws' : MP_URL;
  try{ MP.on=!!MP.url && localStorage.getItem('levice3dOnline')==='1'; MP.name=(localStorage.getItem('levice3dMeno')||'').slice(0,16); }catch(e){}
  if(!MP.name) MP.name='Hráč '+(100+Math.floor(Math.random()*900)); })();

/* ---------- prezývka v menu (sám alebo online sa volí kartou v hlavnom menu, menuChooseMode) ---------- */
function mpMenuInit(){
  const inp=document.getElementById('mpName'); if(!inp || !MP.url) return;
  inp.value=MP.name;
  for(const ev of ['keydown','keyup']) inp.addEventListener(ev,e=>{ e.stopPropagation(); if(ev==='keydown' && /^(Enter|NumpadEnter|Escape)$/.test(e.code)){ e.preventDefault(); inp.blur(); } });      // písmená prezývky nesmú ovládať menu
  inp.addEventListener('click',e=>e.stopPropagation());
  inp.addEventListener('change',()=>{ MP.name=inp.value.replace(/\s+/g,' ').trim().slice(0,16)||MP.name; inp.value=MP.name; try{ localStorage.setItem('levice3dMeno',MP.name); }catch(e){} });
  mpSync();
}
function mpSet(on){ MP.on=on; try{ localStorage.setItem('levice3dOnline',on? '1' : '0'); }catch(e){} mpSync(); }
function mpSync(){ document.getElementById('mpBox').style.display=MP.on? '' : 'none'; }      // prezývka vo výbere miesta len pri hre online

/* ---------- spojenie ---------- */
function mpWant(){ return MP.on && !!MP.url && (state==='drive' || state==='paused' || state==='arrest') && !STO.mode && !STO.on && !HIST.on; }      // 'arrest' = zatknutie alebo nemocnica, spojenie ostáva
function mpNoPause(){ return mpWant() && !MP.stop; }      // svet ostatných beží ďalej, preto sa hra online pozastaviť nedá
function mpConnect(){
  let ws; try{ ws=new WebSocket(MP.url); }catch(e){ mpRetry(); return; }
  MP.ws=ws; MP.ok=false;
  ws.onopen=()=>{ if(MP.ws===ws) ws.send(JSON.stringify(['h',MP_VER,MP.name])); };
  ws.onmessage=e=>{ if(MP.ws!==ws) return; let m; try{ m=JSON.parse(e.data); }catch(_){ return; } mpMsg(m); };
  ws.onclose=e=>{ if(MP.ws!==ws) return; const was=MP.ok; mpDrop();
    if(e.code===4001){ MP.stop=true; showMsg('Server má novšiu verziu hry – obnov stránku (Ctrl + F5)',5000); return; }
    if(e.code===4002 && !MP.retry) showMsg('Server je plný – skúšam ďalej',3500);
    else if(was) showMsg('Spojenie sa prerušilo – pripájam znova',3000); else if(!MP.retry) showMsg('Server neodpovedá – zatiaľ jazdíš sám',3500);
    mpRetry(); };
}
function mpRetry(){ MP.retry=Math.min(6,MP.retry+1); MP.retryAt=performance.now()+Math.min(60,2**MP.retry)*1000*(.8+Math.random()*.4); }
// zahodí spojenie aj cudzích hráčov
function mpDrop(){ const ws=MP.ws; MP.ws=null; MP.ok=false; mpnReset(); mpsReset(); mpdReset(); mprReset(); MP.last=''; MP.st=null; if(ws){ ws.onopen=ws.onmessage=ws.onclose=null; try{ ws.close(); }catch(e){} } for(const R of MP.P.values()) mpFree(R); MP.P.clear(); }
function mpMsg(m){
  if(m.t==='w'){
    MP.ok=true; MP.id=m.id; MP.skew=m.now-Date.now(); MP.retry=0; MPD.safe=performance.now()+MPD_SAFE; mprHello(500); mpSeason(true);
    for(const [id,n,s] of m.p){ mpJoin(id,n); if(s) mpState(id,s); }
    showMsg(m.p.length? 'Online – '+mpCount(m.p.length)+' v hre s tebou' : 'Online – zatiaľ si tu sám',3000);
  }
  else if(m.t==='j'){ mpJoin(m.id,m.n); mprHello(1000); if(state==='drive') showMsg(''+m.n+' je v hre',2200); }
  else if(m.t==='l'){ const R=MP.P.get(m.id); if(R){ mpFree(R); MP.P.delete(m.id); } }
  else if(m.t==='s') for(const [id,s,npc] of m.p) if(id!==MP.id) mpState(id,s,npc);
}
function mpCount(n){ return n+(n===1? ' ďalší hráč' : n<5? ' ďalší hráči' : ' ďalších hráčov'); }
function mpJoin(id, name){ if(id===MP.id || MP.P.has(id)) return; MP.P.set(id,{ id, name:String(name), col:'hsl('+(id*137.5%360).toFixed(0)+',85%,62%)', buf:[], off:null, key:'', x:0, y:0, z:0, h:0, has:false, pn:null, solid:false, near:false, vx:0, vy:0, vz:0, wh:0, qx:0, qy:0, qz:0, ex0:0, ey0:0, ez0:0, kvx:0, kvz:0, ax:0, az:0, av:0 }); }
// stav od hráča: časy sú podľa jeho hodín, rozdiel hodín sa drží podľa najrýchlejšie doručenej správy
function mpState(id, s, npc){
  const R=MP.P.get(id); if(!R) return; const now=performance.now(), o=now-s[0];
  if(R.off===null || Math.abs(o-R.off)>4000){ R.off=o; R.buf.length=0; } else R.off= o<R.off? o : R.off+(o-R.off)*.01;
  const B=R.buf, L=B[B.length-1]; if(L && s[0]<=L[0]) return; s.npc=npc||0; mpnRecv(R,s); if(L && L[1]!==s[1]) B.length=0;      // prestup do iného vozidla: medzi nimi sa nedopočítava
  B.push(s); if(B.length>30) B.shift();
}
// ročné obdobie je online pre všetkých rovnaké (podľa mesiaca servera); po odpojení sa vráti voľba hráča
function mpSeason(on){
  if(on){ const mo=new Date(Date.now()+MP.skew).getUTCMonth(), w=mo===11 || mo<2; if(ZIM.on===w) return; if(MP.zim===null) MP.zim=ZIM.on; mpZim(w); }
  else if(MP.zim!==null){ const z=MP.zim; MP.zim=null; if(ZIM.on!==z) mpZim(z); }
}
function mpZim(on){ let k=null; try{ k=localStorage.getItem('levice3dSezona'); }catch(e){} zimSet(on); try{ if(k===null) localStorage.removeItem('levice3dSezona'); else localStorage.setItem('levice3dSezona',k); }catch(e){} }      // uložená voľba hráča sa nemení

/* ---------- vlastný stav ---------- */
function mpVehKey(){
  if(JET.on) return JET.type==='l39'? 'l39' : 'mig';
  if(carKey!=='jack') return carKey;
  const n=(CAR_MODELS.jack||{}).name||'', C=FOOT.parkC; if(/Hummer/.test(n)) return 'hummer'; if(/Phantom/.test(n)) return 'phantom'; return C && C.key && CAR_MODELS[C.key]? C.key : 'felicia';      // ukradnuté auto: najbližší model z ponuky
}
const _mpE=new THREE.Euler(), _mpQ=new THREE.Quaternion(), _mpQ2=new THREE.Quaternion(), _mpV=new THREE.Vector3(), _mpV2=new THREE.Vector3();
function mpOwn(){
  const r=(v,k)=>Math.round(v*k)/k, q4=q=>[r(q.x,1e4),r(q.y,1e4),r(q.z,1e4),r(q.w,1e4)], t=Math.round(performance.now()); let f=0;
  if(FOOT.on){
    const W=FOOT_WPN[FOOT.wpn], aim=FOOT.aimHeld || FOOT.aimT>0; _mpQ.setFromEuler(_mpE.set(0,Math.PI/2-FOOT.body,0));
    if(FOOT.crK>.5) f|=MP_F.crouch; if(FOOT.downT>0) f|=MPH_DOWN; if(W && W.mag) f|=(FOOT.wpn==='smg'? MP_F.smg : MP_F.pistol)|(aim? MP_F.aim : 0);
    return [t,'@'+heroKey,r(car.x,100),r(car.y+ROAD_Y,100),r(car.z,100),...q4(_mpQ),r(Math.hypot(FOOT.vx,FOOT.vz),10),0,f,0];
  }
  const jet=JET.on, g= jet? (JET.type==='l39'? L39.group : JET.group) : carGroup; if(!g) return null;
  let q=g.quaternion, body=!jet && carKey && CAR_MODELS[carKey]; if(body && (body.wbd || carKey==='mi8')){ _mpQ.copy(g.quaternion).multiply(body.kit.body.quaternion); q=_mpQ; }      // lietajúce stroje nakláňajú karosériu, nie skupinu
  if(car.braking) f|=MP_F.brake; if(jet && JET.gear) f|=MP_F.gear;
  const v= jet? JET.V||0 : car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h), e=!jet && CAR.extra && CAR.extra[0], p=_mpV.copy(g.position); if(q===_mpQ){ const o=body.kit.body.position; p.add(o).sub(_mpV2.copy(o).applyQuaternion(q)); }      // náklon je okolo karosérie, u ostatných okolo počiatku skupiny
  return [t,mpVehKey(),r(p.x,100),r(p.y,100),r(p.z,100),...q4(q),r(Math.max(-1500,Math.min(1500,v)),10),r(Math.max(-1,Math.min(1,car.steer||0)),100),f, e? [r(e.position.x,100),r(e.position.y,100),r(e.position.z,100),...q4(e.quaternion)] : 0];
}
// 10× za sekundu; kto stojí a nikoho pri sebe nemá, posiela stav len raz za 2 s (šetrí limit servera), pri spoločnej premávke 5× za sekundu
function mpSend(now){
  if(!MP.ok || MP.ws.readyState!==1 || now<MP.sendT) return; MP.sendT=Math.max(MP.sendT+100,now-50); const s=mpOwn(); if(!s) return;
  const k=JSON.stringify(s.slice(1)), npc=mpnItems(); if(npc && k===MP.last && now-MP.sentAt<190) return; MP.rep= k===MP.last? MP.rep+1 : 0; if(!npc && MP.rep>2 && now-MP.sentAt<2000) return;      // po zastavení ešte dvakrát to isté, aby ostatní nedopočítavali pohyb ďalej
  MP.last=k; MP.sentAt=now; MP.st=s; MP.ws.send(JSON.stringify(['s',s,npc])); mprSent();
}
// karta na pozadí nekreslí snímky (loop stojí): stojím na mieste s príznakom „preč“, moju premávku hneď prevezmú ostatní; spojenie drží časovač
function mpAway(){ if(!MP.ok || !MP.st || MP.ws.readyState!==1) return; const s=MP.st.slice(); s[0]=Math.round(performance.now()); s[9]=0; s[11]|=MP_F.pause; MP.st=s; MP.last=''; MP.sentAt=performance.now(); MP.ws.send(JSON.stringify(['s',s,0])); }
setInterval(()=>{ if(performance.now()-MP.sentAt>=5000) mpAway(); },5000);

/* ---------- modely ostatných ---------- */
// kópia bez svetiel (počet svetiel v scéne sa nemení), bez žiar a bez userData (odkazy na objekty); map: pôvodný objekt → kópia
function mpClone(o, map){
  const u=o.userData; o.userData={}; let c; try{ c=o.clone(false); }finally{ o.userData=u; } map.set(o,c);
  if(u._dc) c.layers.mask|=u._dc; for(const n of ['dmgPane','dmgK','dmgSelf','noDmg','spinK','steerK']) if(u[n]!==undefined) c.userData[n]=u[n];      // vzor môže byť práve skrytý pre vzdialenosť (batch.js)
  for(const q of o.children) if(!q.isLight && !q.isSprite) c.add(mpClone(q,map)); return c;
}
function mpTrainCar(){ for(const T of TRAINS.moving.concat(TRAINS.parked)) if(T.cars[0]) return T.cars[0].mesh; return null; }
function mpBuild(R, key){
  mpModelFree(R); R.key=key; const G=R.g=new THREE.Group(); G.rotation.order='YXZ'; scene.add(G); R.wheels=[]; R.steer=[]; R.gear=[]; R.spin=[]; R.tail=null; R.air=MP_AIR.has(key); R.top=2.1;
  if(key[0]==='@'){
    const H=HERO_LOOKS.find(h=>h.key===key.slice(1))||HERO_LOOKS[0], A=R.A=actMake(Object.assign({},H.look())); R.prop=''; R.top=2.15; scene.add(A.g); return; }
  const map=new Map(); let src, K=null;
  if(key==='mig'){ src=JET.group; R.top=5; } else if(key==='l39'){ src=L39.group; R.top=5; } else if(key==='vlak'){ src=mpTrainCar(); R.top=5; }
  if(!src){ const M=CAR_MODELS[key] && CAR_MODELS[key].kit && CAR_MODELS[key].kit.group? CAR_MODELS[key] : CAR_MODELS.p307; K=M.kit; if(!K) return; src=K.group; R.top=key==='mi8'? 6 : (M.ht||1.6)+.7; }
  const m=mpClone(src,map); m.visible=true; m.position.set(0,0,0); m.quaternion.identity(); G.add(m); R.mdl=m;
  const at=o=>map.get(o), all=L=>(L||[]).map(at).filter(Boolean);
  if(key==='mig' || key==='l39'){ R.gear=all(key==='mig'? JET.gearParts : L39.gearParts); for(const f of all(JET.flames)) f.visible=false; }
  if(K){
    R.wheels=all(K.wheels); R.steer=all(K.steer); R.wr=K.wr||.32; const b=at(K.body); if(b){ if(R.air) b.quaternion.identity(); else b.rotation.x=b.rotation.z=0; }      // pruženie vzoru sa neprenáša
    for(const o of all([K.flame,K.modelFlame,K.pops])) o.visible=false;
    const t=K.mats && K.mats.tail; if(t){ R.tail=t.clone(); m.traverse(o=>{ if(o.material===t) o.material=R.tail; }); }      // brzdové svetlá má každý svoje
    if(key==='mi8' && HFL.K){ R.spin=[[at(HFL.K.rotor),'y',18],[at(HFL.K.tail),'x',30]].filter(q=>q[0]); }
    if(K.M && K.M.prop && at(K.M.prop)){ R.spin=[[at(K.M.prop),'z',30]]; }
    if(K.extra && K.extra[0]){ R.ex=mpClone(K.extra[0],new Map()); R.ex.visible=true; scene.add(R.ex); }
    dmgRepair(m);
  }
}
function mpModelFree(R){
  if(R.mdl){ dmgRepair(R.mdl); R.mdl=null; }      // preliačené plechy majú vlastnú geometriu
  if(R.A){ actFree(R.A); R.A=null; } if(R.ex){ scene.remove(R.ex); R.ex=null; } if(R.tail){ R.tail.dispose(); R.tail=null; } if(R.g){ scene.remove(R.g); R.g=null; } R.key='';      // geometria a ostatné materiály patria vzoru
}
function mpFree(R){ mpModelFree(R); mpdFree(R); mprFree(R); if(R.lab){ scene.remove(R.lab); R.lab.material.map.dispose(); R.lab.material.dispose(); R.lab=null; } }
// menovka nad vozidlom: rovnako veľká na obrazovke v každej vzdialenosti
function mpLabel(R){
  const c=document.createElement('canvas'), g=c.getContext('2d'), F='700 34px Barlow, Segoe UI, sans-serif'; g.font=F; const w=Math.ceil(g.measureText(R.name).width)+36; c.width=w; c.height=52;
  g.font=F; g.fillStyle='rgba(16,22,32,.72)'; g.beginPath(); if(g.roundRect) g.roundRect(0,0,w,52,16); else g.rect(0,0,w,52); g.fill(); g.fillStyle=R.col; g.textAlign='center'; g.textBaseline='middle'; g.fillText(R.name,w/2,28);
  const t=new THREE.CanvasTexture(c); t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; const m=new THREE.SpriteMaterial({ map:t, transparent:true, depthWrite:false, fog:false }); m.userData.glow=true;
  R.lab=new THREE.Sprite(m); R.lab.renderOrder=20; R.asp=w/52; scene.add(R.lab);
}

/* ---------- pohyb ostatných ---------- */
function mpRemote(R, dt, now){
  const B=R.buf; if(!B.length) return; const t=now-R.off-MP_LAG; while(B.length>2 && B[1][0]<=t) B.shift();
  const a=B[0], b=B[1], far=(x,z)=>Math.hypot(x-camera.position.x,z-camera.position.z); let k=0, s=a;
  if(b){ k=Math.max(0,(t-a[0])/Math.max(1,b[0]-a[0])); if(t>=b[0]) s=b; k=Math.min(k,1+250/Math.max(60,b[0]-a[0])); if(Math.hypot(b[2]-a[2],b[4]-a[4])>Math.max(30,Math.abs(b[9])*(b[0]-a[0])/1000*2.5)) k=k<1? 0 : 1; }      // k > 1: správa mešká, chvíľu ide ďalej rovno; skok (R, nové miesto) sa nedopočítava
  const L=(i,p,q)=>p[i]+(q[i]-p[i])*k;
  if(b){ R.x=L(2,a,b); R.y=L(3,a,b); R.z=L(4,a,b); } else{ R.x=a[2]; R.y=a[3]; R.z=a[4]; }
  _mpQ.set(a[5],a[6],a[7],a[8]).normalize(); if(b) _mpQ.slerp(_mpQ2.set(b[5],b[6],b[7],b[8]).normalize(),Math.min(1,k));
  _mpV.set(0,0,1).applyQuaternion(_mpQ); R.h=Math.atan2(_mpV.z,_mpV.x); R.has=true; const v=s[9], f=s[11], air=MP_AIR.has(s[1]), foot=s[1][0]==='@', d=far(R.x,R.z), lim=air? 9000 : foot? 450 : 1300;
  R.pause=!!(f&MP_F.pause); mpnApply(R,a,b,k); mphPredict(R,dt,now); if(d>lim){ if(R.g){ R.g.visible=false; if(R.A) R.A.g.visible=false; if(R.ex) R.ex.visible=false; } if(R.lab) R.lab.visible=false; return; }
  if(R.key!==s[1] || !R.g){ mpBuild(R,s[1]); }
  const gone=mpdGone(R,now,v); R.g.visible=!gone && !(R.drv && s[1]==='vlak'); R.g.position.set(R.x,R.y,R.z); R.g.quaternion.copy(_mpQ); const st=R.pause? 0 : dt;
  if(R.A){
    const A=R.A, w=f&MP_F.smg? 'smg' : f&MP_F.pistol? 'gun' : ''; if(w!==R.prop){ actDrop(A); if(w){ const o=actProp(w); actHold(A,o,1); } R.prop=w; }
    A.g.visible=true; A.x=R.x; A.y=R.y; A.z=R.z; A.h=R.h; A.sp=v; A.cr=f&MP_F.crouch? 1 : 0; A.mode=f&MPH_DOWN? 'lie' : v>.28? 'walk' : f&MP_F.aim? 'aim' : 'idle'; actStep(A,dt);
  }
  for(const o of R.wheels) o.rotation.x+=v/R.wr*st*(o.userData.spinK||1);
  for(const o of R.steer) o.rotation.y=-s[10]*(o.userData.steerK||1);
  for(const o of R.gear) o.visible=!!(f&MP_F.gear);
  for(const [o,ax,w] of R.spin) o.rotation[ax]=(o.rotation[ax]+w*st)%(Math.PI*2);
  if(R.tail){ const on=bigNightOn(); R.tail.emissiveIntensity=f&MP_F.brake && Math.abs(v)>.3? 2.2 : .12+on*.8; }
  if(R.ex){ const e=s[12]; R.ex.visible=!!e && !gone; if(e){ const p=a[12]||e, q=b && b[12]||e; R.ex.position.set(L(0,p,q)+R.sx,L(1,p,q)+R.sy,L(2,p,q)+R.sz); _mpQ.set(p[3],p[4],p[5],p[6]).normalize().slerp(_mpQ2.set(q[3],q[4],q[5],q[6]).normalize(),Math.min(1,k)); R.ex.quaternion.copy(_mpQ); } }
  if(!R.lab) mpLabel(R); const dc=Math.hypot(d,R.y-camera.position.y), on=!gone && dc<(air? 4000 : 350); R.lab.visible=on;
  if(on){ const q=Math.max(.4,dc*.036*Math.tan(camera.fov*Math.PI/360)/.6); R.lab.scale.set(q*R.asp,q,1); R.lab.position.set(R.x,R.y+R.top+q*.6,R.z); R.lab.material.opacity=R.pause? .45 : 1; }
}
// volá loop pred dnUpdate
function mpUpdate(dt){
  const now=performance.now(), want=mpWant(); mprApply(now);
  if(!want){ if(MP.ws) mpDrop(); if(state==='menu' || STO.mode || HIST.on){ if(MP.zim!==null) mpSeason(false); MP.retry=0; MP.retryAt=0; MP.stop=false; } }
  else if(!MP.ws && !MP.stop && now>=MP.retryAt) mpConnect();
  if(MP.ok){
    if(SHD.dn0===undefined) DN.t=((Date.now()+MP.skew)/1000)%DN.T;      // spoločný deň a noc podľa hodín servera (nočný nálet má vlastnú tmu)
    mpSend(now); for(const R of MP.P.values()) mpRemote(R,dt,now); mpnUpdate(dt); mpsUpdate(dt,now); mpdUpdate(dt,now); mprUpdate(dt,now);
  }
  const n=MP.ok? MP.P.size+1 : want? 0 : -1; if(n!==MP.n){ MP.n=n; const r=document.getElementById('mpRow'); if(r){ r.style.display=n<0? 'none' : ''; document.getElementById('mpN').textContent=n>0? n : 'pripájam…'; } }
}
// ostatní hráči na minimape a veľkej mape: šípka v smere jazdy s menom; kto je mimo výrezu, má na okraji ukazovateľ smeru s menom a vzdialenosťou
// B = okraje výrezu od stredu mapy na obrazovke [vľavo, vpravo, hore, dole], k = veľkosť značiek
function mpMapDraw(g, s, rot, B, k){
  if(!MP.ok) return; const cs=Math.cos(rot), sn=Math.sin(rot), used=[], L=[];
  for(const P of MP.P.values()) if(P.has){ const x=(P.x-car.x)*s, z=(P.z-car.z)*s; L.push({ P, x:x*cs-z*sn, y:x*sn+z*cs, d:Math.hypot(P.x-car.x,P.z-car.z) }); }
  L.sort((a,b)=>a.d-b.d); g.save(); g.rotate(-rot); g.lineJoin='round'; g.textAlign='center'; g.textBaseline='middle'; g.font='700 '+Math.round(10*k)+'px Barlow, Segoe UI, sans-serif';
  const T=[]; for(const q of L){ const P=q.P, f=Math.min(1, q.x>0? B[1]/q.x : q.x<0? B[0]/q.x : 1, q.y>0? B[3]/q.y : q.y<0? B[2]/q.y : 1), out=f<1, x=q.x*f, y=q.y*f;
    g.save(); g.translate(x,y); g.scale(k,k); g.rotate(out? Math.atan2(q.y,q.x)+Math.PI/2 : P.h+rot+Math.PI/2); g.globalAlpha=P.pause? .55 : 1; g.fillStyle=P.col; g.strokeStyle='#10161f'; g.lineWidth=1.6; g.beginPath();
    if(out){ g.moveTo(0,-8); g.lineTo(7,3); g.lineTo(-7,3); } else{ g.moveTo(0,-9); g.lineTo(6.5,6.5); g.lineTo(0,3.5); g.lineTo(-6.5,6.5); }
    g.closePath(); g.fill(); g.stroke(); g.restore();
    const t=out? P.name+' · '+(q.d<1000? Math.round(q.d/10)*10+' m' : (q.d/1000).toFixed(1).replace('.',',')+' km') : P.name, w=g.measureText(t).width/2+3, h=6.5*k;
    let tx=Math.max(B[0]+w-6*k,Math.min(B[1]-w+6*k,x)), ty=y+(y-17*k<B[2]? 15*k : -15*k); if(used.some(u=>Math.abs(u[0]-tx)<u[2]+w && Math.abs(u[1]-ty)<h*2)) ty=2*y-ty;      // prekryté meno ide na druhú stranu značky, inak sa vynechá (bližší hráč má prednosť)
    if(ty-h<B[2]-8*k || ty+h>B[3]+8*k || used.some(u=>Math.abs(u[0]-tx)<u[2]+w && Math.abs(u[1]-ty)<h*2)) continue; used.push([tx,ty,w]); T.push([t,tx,ty]); }
  g.lineWidth=3; for(const [t,x,y] of T){ g.strokeStyle='rgba(255,255,255,.9)'; g.strokeText(t,x,y); g.fillStyle='#1d2430'; g.fillText(t,x,y); }
  g.restore();
}
