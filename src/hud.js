'use strict';
// Levice 3D – HUD a minimapa
/* ---------------- 8. HUD / minimapa ---------------- */
const elKm=document.getElementById('kmh'), elStreet=document.getElementById('hudStreet'),
      elOdo=document.getElementById('odo'), elDrvT=document.getElementById('drvT'), elAlt=document.getElementById('alt'),
      elMsg=document.getElementById('topmsg'), elBig=document.getElementById('street');
let msgTimer=null, bigTimer=null;
function showMsg(t,ms){ elMsg.textContent=t; elMsg.classList.add('show');
  clearTimeout(msgTimer); msgTimer=setTimeout(()=>elMsg.classList.remove('show'), ms||2000); }
function showPlace(t){ elBig.textContent=t; elBig.classList.add('show');
  clearTimeout(bigTimer); bigTimer=setTimeout(()=>elBig.classList.remove('show'), 2600); }

// názov ulice / miesta pod autom (s oneskorením, aby neblikal na križovatkách)
let placeShown=null, placeCand=null, placeT=0;
function placeName(){
  const w=WORLD;
  if(w.castle && Math.hypot(car.x-w.castle.cx, car.z-w.castle.cz)<55) return (w.castle.name||'Levický hrad');
  if(w.fountain && Math.hypot(car.x-w.fountain.x, car.z-w.fountain.z)<40) return 'Námestie hrdinov';
  const nr=curRoad;
  if(nr && nr.d<nr.seg.hw+3) return nr.seg.name || 'bezmenná ulica';
  return placeShown;
}
function updatePlace(dt){
  const n=placeName();
  if(n!==placeCand){ placeCand=n; placeT=0; }
  placeT+=dt;
  if(placeCand && placeCand!==placeShown && placeT>.7){
    placeShown=placeCand; elStreet.textContent=placeShown;
    if(placeShown!=='bezmenná ulica') showPlace(placeShown);
  }
}

// minimapa: otáča sa podľa auta (smer jazdy = hore)
const miniCv=document.getElementById('mini'), mctx=miniCv.getContext('2d');
const MINI_S=.36;   // px na meter (~600 m na šírku)
// minimapa po štvorcoch 800 m (celá mapa okolia by bola obrovské plátno): kreslia sa podľa potreby okolo auta
const MINI_CH=800, MINI_CACHE=new Map();
// vzdialená vrstva pre stíhačku: ~6 km na šírku, štvorce 3 km bez budov (zastavané plochy sú podklad – obce vidno podľa ciest)
const MINI_FAR={ s:.036, ch:3000, cache:new Map(), far:true, max:160 }, MINI_NEAR={ s:MINI_S, ch:MINI_CH, cache:MINI_CACHE, far:false };
let miniRoads=null;
function buildMiniMap(){
  miniRoads=WORLD.roads.slice().sort((a,b)=>RANK[b.hw]-RANK[a.hw]);
  MINI_CACHE.clear(); MINI_FAR.cache.clear();
}
// generátor: každé yield = kúsok práce (celý štvorec naraz stál 6–9 ms – viditeľné seknutie pri jazde)
function miniChunk(i,j,LY){ const G=miniChunkJobs(i,j,LY); let r; do r=G.next(); while(!r.done); return r.value; }   // naraz (veľká mapa)
function* miniChunkJobs(i,j,LY){
  LY=LY||MINI_NEAR; const MINI_CH=LY.ch, far=LY.far;
  const w=WORLD, s=LY.s, x0=i*MINI_CH, z0=j*MINI_CH, P=Math.ceil(MINI_CH*s);
  const cv=document.createElement('canvas'); cv.width=cv.height=P;
  const g=cv.getContext('2d');
  const X=x=>(x-x0)*s, Z=z=>(z-z0)*s;
  const T={ x0, z0 }, hit=(o,m)=>{ const bb=bboxOf(o,m||0); return bb[1]>=x0 && bb[0]<=x0+MINI_CH && bb[3]>=z0 && bb[2]<=z0+MINI_CH; };
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((p,i)=> i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z))); if(close) g.closePath(); };
  g.fillStyle='#e9e5d8'; g.fillRect(0,0,P,P);
  if(DEM.ok || RDEM.ok){   // tieňovaný reliéf (výšky po 8 m v meste, inak 12,5 m)
    const N=inCity(x0+MINI_CH/2,z0+MINI_CH/2,MINI_CH/2)? 101 : 65, S=MINI_CH/(N-1), sc=document.createElement('canvas'); sc.width=sc.height=N;
    const sg=sc.getContext('2d'), img=sg.createImageData(N,N), L=[-1,1.4,-1], ll=Math.hypot(...L);
    for(let jj=0;jj<N;jj++){ if(jj%10===9) yield; for(let ii=0;ii<N;ii++){
      const x=x0+ii*S, z=z0+jj*S, hx=(groundH(x+S,z)-groundH(x-S,z))/(2*S), hz=(groundH(x,z+S)-groundH(x,z-S))/(2*S);
      const nl=Math.hypot(hx,1,hz), d=(-hx*L[0]/ll+L[1]/ll-hz*L[2]/ll)/nl, v=255*Math.max(.55,Math.min(1,1+(d-L[1]/ll)*2.4)), o=4*(jj*N+ii);
      img.data[o]=img.data[o+1]=img.data[o+2]=v; img.data[o+3]=255; } }
    sg.putImageData(img,0,0); const k=P/(N-1);
    g.save(); g.globalCompositeOperation='multiply'; g.drawImage(sc,-k/2,-k/2,P+k,P+k); g.restore(); }
  yield;
  g.lineCap='round'; g.lineJoin='round'; let nq=0;   // nq = počítadlo prejdených objektov medzi yield
  // polia, zeleň, lesy, parkoviská
  for(const p of w.parks){ if(/^(residential|industrial|farmyard)$/.test(p.kind) || !hit(p)) continue;   // zastavané plochy = podklad
    g.fillStyle=p.kind==='farmland'?'#e3dcae':p.kind==='vineyard'?'#d6d9a8':'#cfe2b6'; path(p.pts,true); g.fill(); }
  yield;
  g.fillStyle='#a8c98e'; for(const wd of w.woods){ if(hit(wd)){ path(wd.pts,true); g.fill(); } }
  g.fillStyle='#bfdea7'; for(const sp of w.sports){ if(hit(sp)){ path(sp.pts,true); g.fill(); } }
  g.fillStyle='#d8d5ce'; for(const pv of w.paved){ if(hit(pv)){ path(pv.pts,true); g.fill(); } }
  // budovy
  g.fillStyle='#cfc8b8';
  yield;
  if(!far) for(const b of w.buildings){ if(++nq%6000===0) yield; if(b.noRender || !hit(b)) continue; path(b.pts,true); g.fill(); }
  yield;
  // voda
  g.fillStyle='#aad3e8'; for(const wa of w.waterAreas||[]){ if(hit(wa)){ path(wa.pts,true); for(const h of wa.holes||[]){ h.forEach((p,i)=> i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z))); g.closePath(); } g.fill('evenodd'); } }   // ostrovy = diery
  for(const wtr of w.waters){ if(!hit(wtr,20)) continue; g.strokeStyle='#aad3e8'; g.lineWidth=Math.max(1.5,waterHW(wtr)*2*s); path(wtr.pts); g.stroke(); }
  yield;
  // železnica
  g.strokeStyle='#8d8780'; g.lineWidth=1.2; g.setLineDash([3,2]);
  for(const r of w.rails){ if(hit(r)){ path(r.pts); g.stroke(); } }
  g.setLineDash([]);
  // cesty
  yield;
  for(const r of miniRoads){ if(++nq%3000===0) yield; if(!hit(r,10) || (far && (r.hw==='track' || r.hw==='service'))) continue;
    g.strokeStyle=r.hw==='track'?'#d9c9a4':RANK[r.hw]<=4?'#e8c25f':'#ffffff'; g.lineWidth=far? (RANK[r.hw]<=4? 1.6 : .9) : Math.max(r.hw==='track'?1:1.4,(roadHW(r)||3)*2*s);
    path(r.pts); g.stroke(); }
  // hrad, fontána
  const dot=(x,z,c)=>{ g.fillStyle=c; g.strokeStyle='#333'; g.lineWidth=1; g.beginPath(); g.arc(X(x),Z(z),4,0,Math.PI*2); g.fill(); g.stroke(); };
  if(w.castle) dot(w.castle.cx, w.castle.cz, '#b0563a');
  if(w.fountain) dot(w.fountain.x, w.fountain.z, '#5ea3d8');
  return cv;
}
// štvorce v dosahu minimapy; chýbajúci sa dokreslí (najviac jeden za snímku, inak jeho miesto ostane prázdne)
function miniChunksAround(x,z,r,build,LY,rz){
  LY=LY||MINI_NEAR; rz=rz||r; const CH=LY.ch, CA=LY.cache, out=[]; let made=0;
  // limit pamäte nikdy pod počet práve viditeľných štvorcov – inak by sa na veľkej obrazovke navzájom vyhadzovali (preblikávanie)
  const need=(Math.floor((z+rz)/CH)-Math.floor((z-rz)/CH)+1)*(Math.floor((x+r)/CH)-Math.floor((x-r)/CH)+1), lim=Math.max(LY.max||40, need+12);
  for(let j=Math.floor((z-rz)/CH); j<=Math.floor((z+rz)/CH); j++) for(let i=Math.floor((x-r)/CH); i<=Math.floor((x+r)/CH); i++){
    const k=i+','+j; let c=CA.get(k);
    if(!c && made<(build|0)){ c=miniChunk(i,j,LY); CA.set(k,c); made++;
      if(CA.size>lim) CA.delete(CA.keys().next().value); }
    if(c){ CA.delete(k); CA.set(k,c); out.push([i,j,c]); }   // naposledy použité na koniec
  }
  return out;
}
// chýbajúce štvorce minimapy sa kreslia vopred (pás 200 m za okrajom) po kúskoch, najviac ~1 ms za snímku
const MINI_JOB={ key:'', LY:null, g:null };
function miniPrefetch(x,z,r,LY){
  const J=MINI_JOB, CH=LY.ch, CA=LY.cache;
  if(!J.g || J.LY!==LY){ J.g=null; let best=null, bd=1e9;
    for(let j=Math.floor((z-r)/CH); j<=Math.floor((z+r)/CH); j++) for(let i=Math.floor((x-r)/CH); i<=Math.floor((x+r)/CH); i++){ if(CA.has(i+','+j)) continue;
      const d=Math.hypot((i+.5)*CH-x,(j+.5)*CH-z); if(d<bd){ bd=d; best=[i,j]; } }
    if(!best) return; J.key=best[0]+','+best[1]; J.LY=LY; J.g=miniChunkJobs(best[0],best[1],LY); }
  const t0=performance.now();
  do{ const q=J.g.next(); if(q.done){ J.g=null; if(!CA.has(J.key)) CA.set(J.key,q.value); while(CA.size>(LY.max||40)) CA.delete(CA.keys().next().value); return; } }while(performance.now()-t0<1);
}
function renderMini(){
  if(HIST.on){ histMini(mctx); return; }   // historická misia: stará mapa (history.js)
  const jet=typeof JET!=='undefined' && JET.on, LY=jet? MINI_FAR : MINI_NEAR;
  const W=216, H=170, cx=108, cy=jet? 92 : 108, s=LY.s, w=WORLD;
  mctx.fillStyle='#8fae6e'; mctx.fillRect(0,0,W,H);
  const rot=-Math.PI/2-car.h;
  mctx.save(); mctx.translate(cx,cy); mctx.rotate(rot);
  if(miniRoads) miniPrefetch(car.x,car.z,160/s+(jet?600:200),LY);
  if(miniRoads) for(const [i,j,c] of miniChunksAround(car.x,car.z,160/s,0,LY)) mctx.drawImage(c, (i*LY.ch-car.x)*s, (j*LY.ch-car.z)*s);
  if(jet && typeof samMapDraw==='function') samMapDraw(mctx, s, rot);   // zakázaný priestor LZP1, rakety PVO
  if(jet) miniFarMarks(mctx, s, rot, 170);
  if(jet) alnMapDraw(mctx, s, rot, 72, false);   // dopravné lietadlá (airliners.js)
  if(jet) misMapDraw(mctx, s, rot, 72);   // ciele misie (missions.js)
  if(!jet) raceMapDraw(mctx, s, false);   // trasa pretekov (race.js)
  if(!jet){ jumpMapDraw(mctx, s, rot, 150); stoMapDraw(mctx, s, rot, 84, false); prvMapDraw(mctx, s, rot, 84); }   // skokové výzvy (jumps.js), príbeh (story.js)
  mpMapDraw(mctx, s, rot, 84);   // ostatní hráči (multiplayer.js)
  // autobusy
  mctx.fillStyle='#13a6c6'; mctx.strokeStyle='#0b4f60'; mctx.lineWidth=1;
  for(const B of BUSES){ if(!B.active || B.cx===undefined) continue; const x=(B.cx-car.x)*s, z=(B.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(B.h); mctx.fillRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.strokeRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.restore(); }
  // NPC autá (farbou laku) a poľnohospodárske stroje – na minimape zväčšené, aby boli vidieť
  const miniVeh=(x0,z0,h,L,Wd,fill,stroke)=>{ const x=(x0-car.x)*s, z=(z0-car.z)*s; if(x*x+z*z>150*150) return;
    const l=Math.max(L*s,7), w=Math.max(Wd*s,4);
    mctx.save(); mctx.translate(x,z); mctx.rotate(h); mctx.fillStyle=fill; mctx.strokeStyle=stroke; mctx.lineWidth=1;
    mctx.fillRect(-l/2,-w/2,l,w); mctx.strokeRect(-l/2,-w/2,l,w); mctx.fillStyle='rgba(255,255,255,.75)'; mctx.fillRect(l/2-1.6,-w/2+.6,1.2,w-1.2); mctx.restore(); };
  if(!jet && typeof TRAFFIC!=='undefined') for(const C of TRAFFIC.cars){ if(!C.active || C.pkd || !C.g.visible) continue;
    miniVeh(C.x,C.z,C.h,C.hl*2,C.hw*2, C.paint? '#'+C.paint.color.getHexString() : '#ddd', 'rgba(20,20,20,.85)'); }
  if(typeof FARM!=='undefined' && FARM.ok){
    for(const K of FARM.combines) if(K.active) miniVeh(K.x+Math.cos(K.h)*-.4,K.z+Math.sin(K.h)*-.4,K.h,9.8,4.2,'#b5d12c','#3c4a0c');
    for(const T of FARM.tractors){ if(!T.active) continue;
      if(T.trailer && T.hB!==undefined) miniVeh(T.tF.x+Math.cos(T.hB)*-1.75,T.tF.z+Math.sin(T.hB)*-1.75,T.hB,5.5,2.4,'#4f8a55','#1d3a20');
      miniVeh(T.x+Math.cos(T.h)*.95,T.z+Math.sin(T.h)*.95,T.h,4,2,'#d81f15','#4a0905'); } }
  // kamióny s návesom (trucks.js) – náves aj ťahač
  if(typeof TRUCKS!=='undefined' && TRUCKS.ok) for(const T of TRUCKS.list){ if(!T.active) continue;
    miniVeh(T.mx,T.mz,T.hT,13.4,2.7,'#c9ccd1','#3a3f45');
    miniVeh(T.x+Math.cos(T.h)*1.2,T.z+Math.sin(T.h)*1.2,T.h,6.8,2.6, T.M? '#'+T.M.M.paintHex.toString(16).padStart(6,'0') : '#dad7cf','#2a2d31'); }
  rescueMapDraw(miniVeh);   // sanitka a hasiči (rescue.js)
  // vlaky (aj odstavené)
  mctx.fillStyle='#c8102e'; mctx.strokeStyle='#5a0714'; mctx.lineWidth=1;
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){ if(!c.mesh.visible || c.cx===undefined) continue;
    const x=(c.cx-car.x)*s, z=(c.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(c.h); mctx.fillRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.strokeRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.restore(); }
  if(POLICE.on && !jet) safeMapDraw(mctx, s, rot, 84, false);   // garáže, v ktorých sa dá ukryť (safehouses.js)
  if(POLICE.on) for(const U of POLICE.units){ let x=(U.x-car.x)*s, z=(U.z-car.z)*s; const d=Math.hypot(x,z), R=92; if(d>R){ x*=R/d; z*=R/d; }
    mctx.fillStyle=(performance.now()%500)<250? '#ff2a2a' : '#2a5bff'; mctx.strokeStyle='#fff'; mctx.lineWidth=1.5;
    mctx.beginPath(); mctx.arc(x,z,5,0,Math.PI*2); mctx.fill(); mctx.stroke(); }
  mctx.restore();
  // auto / stíhačka
  mctx.save(); mctx.translate(cx,cy);
  mctx.fillStyle='#ff4d4d'; mctx.beginPath();
  mctx.moveTo(0,-7); mctx.lineTo(5,5); mctx.lineTo(-5,5); mctx.closePath(); mctx.fill();
  mctx.strokeStyle='#fff'; mctx.lineWidth=1.5; mctx.stroke();
  mctx.restore();
  // sever
  const ax=Math.sin(rot), az=-Math.cos(rot);           // smer (0,-1) po otočení
  const k=Math.min((ax>0?(W-12-cx):(cx-12))/(Math.abs(ax)||1e-6), (az>0?(H-12-cy):(cy-12))/(Math.abs(az)||1e-6));
  const sx=cx+ax*k, sy=cy+az*k;
  mctx.fillStyle='rgba(20,26,36,.85)'; mctx.beginPath(); mctx.arc(sx,sy,8,0,Math.PI*2); mctx.fill();
  mctx.fillStyle='#fff'; mctx.font='700 11px Barlow, Segoe UI, sans-serif'; mctx.textAlign='center'; mctx.textBaseline='middle';
  mctx.fillText('S',sx,sy+.5);
  miniScaleBar(s, H);
}
// minimapa stačí 30× (mobil 20×) za sekundu, veľká mapa každý snímok
function renderMiniStep(){
  const now=performance.now(), gap=IS_TOUCH? 48 : 31;
  if(!(now-renderMiniStep.t<gap)){ renderMiniStep.t=now; renderMini(); }
  renderBigMap();
}
// mierka vľavo dole: najväčšia „okrúhla“ dĺžka do ~70 px
function miniScaleBar(s, H, ctx, maxPx){
  const mctx=ctx||miniCv.getContext('2d');
  let m=0; for(const v of [50,100,200,250,500,1000,2000,2500,5000,10000]) if(v*s<=(maxPx||70)) m=v;
  const L=m*s, x=10, y=H-12;
  mctx.fillStyle='rgba(20,26,36,.75)'; mctx.fillRect(x-4,y-15,L+8+34,21);
  mctx.strokeStyle='#fff'; mctx.lineWidth=2; mctx.beginPath(); mctx.moveTo(x,y-4); mctx.lineTo(x,y); mctx.lineTo(x+L,y); mctx.lineTo(x+L,y-4); mctx.stroke();
  mctx.fillStyle='#fff'; mctx.font='700 10px Barlow, Segoe UI, sans-serif'; mctx.textAlign='left'; mctx.textBaseline='middle';
  mctx.fillText(m>=1000? (m/1000)+' km' : m+' m', x+L+5, y-3);
}
// pri stíhačke: názvy obcí (vodorovne, nezávisle od otočenia mapy), letisko a Mochovce
function miniFarMarks(mctx, s, rot, R){
  if(typeof VILLAGE_FLY!=='undefined' && !VILLAGE_FLY.list && typeof villageFlyInit==='function') villageFlyInit();
  const pts=[]; for(const P of (typeof VILLAGE_FLY!=='undefined' && VILLAGE_FLY.list)||[]) if(P.kind==='village'||P.kind==='town') pts.push([P.x,P.z,P.name,P.kind==='town']);
  if(typeof LZT!=='undefined' && LZT.built){ const R=lztLL(LZT_RWY); pts.push([(R[0].x+R[1].x)/2,(R[0].z+R[1].z)/2,'Letisko',true]); }
  if(typeof MOCH!=='undefined' && MOCH.towers.length) pts.push([MOCH.towers[0].x,MOCH.towers[0].z,'Mochovce',true]);
  for(const [x,z,name,big] of pts){ const dx=(x-car.x)*s, dz=(z-car.z)*s; if(dx*dx+dz*dz>R*R) continue;
    mctx.save(); mctx.translate(dx,dz); mctx.rotate(-rot);
    mctx.fillStyle='#333'; mctx.beginPath(); mctx.arc(0,0,big? 2.6 : 2,0,Math.PI*2); mctx.fill();
    mctx.font=(big?'700 10px':'600 9px')+' Barlow, Segoe UI, sans-serif'; mctx.textAlign='center'; mctx.textBaseline='bottom';
    mctx.lineWidth=3; mctx.strokeStyle='rgba(255,255,255,.85)'; mctx.strokeText(name,0,-3); mctx.fillStyle='#1d2430'; mctx.fillText(name,0,-3);
    mctx.restore(); }
}

// veľká mapa: kým je stlačený Tab (na dotyku ťuknutie na minimapu), cez celú obrazovku, sever hore, stred = auto
// auto: stredná vrstva (~0,12 px/m, štvorce 2 km s budovami), stíhačka: vzdialená vrstva
const BIGMAP={ cv:null, g:null, touchOn:false };
const MINI_MID={ s:.12, ch:2000, cache:new Map(), far:false, max:70 };
function bigMapOpen(){ return (state==='drive'||state==='paused') && (keys['Tab'] || BIGMAP.touchOn); }
// Rýchlosť a nitro sa držia vpravo vedľa vozidla: stred vozidla premietnutý na obrazovku + polovica jeho viditeľnej šírky.
// V lietadle a na dotyku má ukazovateľ pevné miesto (CSS). Tu sa prepína aj panel so štatistikami pri veľkej mape.
const GAUGE={ el:document.getElementById('gauge'), info:document.getElementById('gInfo'), v:new THREE.Vector3(), off:0, tf:'', map:false, w:0, h:0, n:0 };
function gaugePlace(){
  const G=GAUGE, map=!!bigMapOpen(); if(map!==G.map) document.body.classList.toggle('mapOn',G.map=map);
  if(FOOT.on || (state!=='drive' && state!=='paused')) return;
  hudText(G.info, CAR.train && !JET.on? TRD.info||'' : '');   // vlak: najbližšia zastávka a vzdialenosť
  let tf='';
  if(!JET.on && !IS_TOUCH && carGroup){
    if(G.n--<=0){ G.n=30; G.w=G.el.offsetWidth; G.h=G.el.offsetHeight; }   // rozmery stačí zmerať občas (vynucujú prepočet rozloženia)
    const p=carGroup.position, W=innerWidth, H=innerHeight, c=camera.position, dx=p.x-c.x, dz=p.z-c.z, d=Math.hypot(dx,p.y-c.y,dz)||1, a=Math.atan2(dz,dx)-car.h;
    const half=Math.abs(Math.sin(a))*CAR_HL+Math.abs(Math.cos(a))*CAR_HW, f=H/2/Math.tan(camera.fov*Math.PI/360);
    G.v.set(p.x,p.y+.7,p.z).project(camera);
    const o=Math.min(W*.3,half*f/d)+24; G.off= Math.abs(o-G.off)>160? o : G.off+(o-G.off)*.12;   // šírka sa v zákrute mení plynulo
    const front=G.v.z<1, x= front? (G.v.x+1)/2*W+G.off : 16, y= front? (1-G.v.y)/2*H-G.h/2 : H-G.h-16;
    tf='translate('+Math.round(Math.max(16,Math.min(W-G.w-16,x)))+'px,'+Math.round(Math.max(16,Math.min(H-G.h-16,y)))+'px)';
  }
  if(tf!==G.tf) G.el.style.transform=G.tf=tf;
}
function renderBigMap(){
  const open=bigMapOpen();
  if(!BIGMAP.cv){ if(!open) return;
    const cv=document.createElement('canvas'); cv.id='bigMap';
    cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none;display:none';
    document.body.appendChild(cv); BIGMAP.cv=cv; BIGMAP.g=cv.getContext('2d'); }
  const cv=BIGMAP.cv;
  if(!open){ if(cv.style.display!=='none') cv.style.display='none'; return; }
  if(cv.style.display!=='block') cv.style.display='block';
  const dpr=Math.min(window.devicePixelRatio||1,2), VW=innerWidth, VH=innerHeight;
  if(cv.width!==Math.round(VW*dpr) || cv.height!==Math.round(VH*dpr)){ cv.width=Math.round(VW*dpr); cv.height=Math.round(VH*dpr); }
  const g=BIGMAP.g; g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,VW,VH);
  g.fillStyle='rgba(6,10,16,.55)'; g.fillRect(0,0,VW,VH);
  const jet=typeof JET!=='undefined' && JET.on, LY=jet? MINI_FAR : MINI_MID, old=HIST.on, s=old? .2 : LY.s;
  const m=Math.round(Math.min(VW,VH)*.05), X0=m, Y0=m, W=VW-2*m, H=VH-2*m, cx=X0+W/2, cy=Y0+H/2;
  g.save(); g.beginPath(); g.roundRect? g.roundRect(X0,Y0,W,H,14) : g.rect(X0,Y0,W,H); g.clip();
  g.fillStyle='#8fae6e'; g.fillRect(X0,Y0,W,H);
  g.save(); g.translate(cx,cy);
  if(old) histMapDraw(g,s,W/2/s);
  else if(miniRoads) for(const [i,j,c] of miniChunksAround(car.x,car.z,W/2/s,3,LY,H/2/s)) g.drawImage(c,Math.floor((i*LY.ch-car.x)*s),Math.floor((j*LY.ch-car.z)*s),c.width+1,c.height+1);   // +1 px – bez švov medzi štvorcami
  // hranica mapy
  const B=WORLD.bounds; if(B && B.length>2){ g.strokeStyle='rgba(200,30,30,.75)'; g.lineWidth=2; g.setLineDash([8,6]); g.beginPath();
    B.forEach((p,i)=> i? g.lineTo((p.x-car.x)*s,(p.z-car.z)*s) : g.moveTo((p.x-car.x)*s,(p.z-car.z)*s)); g.closePath(); g.stroke(); g.setLineDash([]); }
  if(jet && typeof samMapDraw==='function') samMapDraw(g, s, 0);
  if(!old) miniFarMarks(g, s, 0, Math.hypot(W,H)/2);
  if(!old) alnMapDraw(g, s, 0, Math.hypot(W,H)/2, true);   // dopravné lietadlá aj pre vodiča (airliners.js)
  if(jet) misMapDraw(g, s, 0, Math.min(W,H)/2-14);
  raceMapDraw(g, s, true);   // trasa pretekov a súperi (race.js)
  if(!old && !jet) safeMapDraw(g, s, 0, Math.hypot(W,H)/2, true);   // garáže – úkryty (safehouses.js); pred misiami, aby ich značky neprekryli
  if(!jet){ if(!old) jumpMapDraw(g, s, 0, Math.hypot(W,H)/2); stoMapDraw(g, s, 0, Math.min(W,H)/2-14, true); prvMapDraw(g, s, 0, Math.hypot(W,H)/2); }   // skokové výzvy (jumps.js), príbeh (story.js)
  // hliadky
  if(POLICE.on){
    for(const U of POLICE.units){ g.fillStyle=(performance.now()%500)<250? '#ff2a2a' : '#2a5bff'; g.strokeStyle='#fff';
      g.beginPath(); g.arc((U.x-car.x)*s,(U.z-car.z)*s,5,0,Math.PI*2); g.fill(); g.stroke(); }
  }
  mpMapDraw(g, s, 0, Math.min(W,H)/2-14);   // ostatní hráči (multiplayer.js)
  // hráč (šípka v smere jazdy)
  g.rotate(car.h+Math.PI/2); g.fillStyle='#ff4d4d'; g.strokeStyle='#fff'; g.lineWidth=2;
  g.beginPath(); g.moveTo(0,-11); g.lineTo(8,8); g.lineTo(0,4); g.lineTo(-8,8); g.closePath(); g.fill(); g.stroke();
  g.restore(); g.restore();
  g.strokeStyle='rgba(255,255,255,.35)'; g.lineWidth=1.5; g.beginPath(); g.roundRect? g.roundRect(X0,Y0,W,H,14) : g.rect(X0,Y0,W,H); g.stroke();
  // popisky: sever, mierka, nápoveda
  g.fillStyle='rgba(20,26,36,.85)'; g.beginPath(); g.arc(cx,Y0+18,11,0,Math.PI*2); g.fill();
  g.fillStyle='#fff'; g.font='700 13px Barlow, Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('S',cx,Y0+18.5);
  g.save(); g.translate(X0+6,Y0); miniScaleBar(s, H-4, g, 120); g.restore();
  g.font='600 12px Barlow, Segoe UI, sans-serif'; g.textAlign='right'; g.textBaseline='bottom';
  const tip=IS_TOUCH? 'ťukni na minimapu – zavrieť' : 'pusti Tab – zavrieť';
  const tw=g.measureText(tip).width; g.fillStyle='rgba(20,26,36,.75)'; g.fillRect(X0+W-tw-22,Y0+H-28,tw+14,21);
  g.fillStyle='#e6edf5'; g.fillText(tip,X0+W-14,Y0+H-11);
}
