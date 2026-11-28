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
  if(w.castle && Math.hypot(car.x-w.castle.cx, car.z-w.castle.cz)<55) return '🏰 '+(w.castle.name||'Levický hrad');
  if(w.fountain && Math.hypot(car.x-w.fountain.x, car.z-w.fountain.z)<40) return '⛲ Námestie hrdinov';
  const nr=curRoad;
  if(nr && nr.d<nr.seg.hw+3) return nr.seg.name || 'bezmenná ulica';
  return placeShown;
}
function updatePlace(dt){
  const n=placeName();
  if(n!==placeCand){ placeCand=n; placeT=0; }
  placeT+=dt;
  if(placeCand && placeCand!==placeShown && placeT>.7){
    placeShown=placeCand; elStreet.textContent=placeShown.replace(/^(🏰|⛲) /u,'');
    if(placeShown!=='bezmenná ulica') showPlace(placeShown);
  }
}

// minimapa: otáča sa podľa auta (smer jazdy = hore)
const miniCv=document.getElementById('mini'), mctx=miniCv.getContext('2d');
const MINI_S=.36;   // px na meter (~600 m na šírku)
// minimapa po štvorcoch 800 m (celá mapa okolia by bola obrovské plátno): kreslia sa podľa potreby okolo auta
const MINI_CH=800, MINI_CACHE=new Map();
let miniRoads=null;
function buildMiniMap(){
  miniRoads=WORLD.roads.slice().sort((a,b)=>RANK[b.hw]-RANK[a.hw]);
  MINI_CACHE.clear();
}
function miniChunk(i,j){
  const w=WORLD, s=MINI_S, x0=i*MINI_CH, z0=j*MINI_CH, P=Math.ceil(MINI_CH*s);
  const cv=document.createElement('canvas'); cv.width=cv.height=P;
  const g=cv.getContext('2d');
  const X=x=>(x-x0)*s, Z=z=>(z-z0)*s;
  const T={ x0, z0 }, hit=(o,m)=>{ const bb=bboxOf(o,m||0); return bb[1]>=x0 && bb[0]<=x0+MINI_CH && bb[3]>=z0 && bb[2]<=z0+MINI_CH; };
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((p,i)=> i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z))); if(close) g.closePath(); };
  g.fillStyle='#e9e5d8'; g.fillRect(0,0,P,P);
  if(DEM.ok || RDEM.ok){   // tieňovaný reliéf (výšky po 8 m v meste, inak 12,5 m)
    const N=inCity(x0+MINI_CH/2,z0+MINI_CH/2,MINI_CH/2)? 101 : 65, S=MINI_CH/(N-1), sc=document.createElement('canvas'); sc.width=sc.height=N;
    const sg=sc.getContext('2d'), img=sg.createImageData(N,N), L=[-1,1.4,-1], ll=Math.hypot(...L);
    for(let jj=0;jj<N;jj++) for(let ii=0;ii<N;ii++){
      const x=x0+ii*S, z=z0+jj*S, hx=(groundH(x+S,z)-groundH(x-S,z))/(2*S), hz=(groundH(x,z+S)-groundH(x,z-S))/(2*S);
      const nl=Math.hypot(hx,1,hz), d=(-hx*L[0]/ll+L[1]/ll-hz*L[2]/ll)/nl, v=255*Math.max(.55,Math.min(1,1+(d-L[1]/ll)*2.4)), o=4*(jj*N+ii);
      img.data[o]=img.data[o+1]=img.data[o+2]=v; img.data[o+3]=255; }
    sg.putImageData(img,0,0); const k=P/(N-1);
    g.save(); g.globalCompositeOperation='multiply'; g.drawImage(sc,-k/2,-k/2,P+k,P+k); g.restore(); }
  g.lineCap='round'; g.lineJoin='round';
  // polia, zeleň, lesy, parkoviská
  for(const p of w.parks){ if(/^(residential|industrial|farmyard)$/.test(p.kind) || !hit(p)) continue;   // zastavané plochy = podklad
    g.fillStyle=p.kind==='farmland'?'#e3dcae':p.kind==='vineyard'?'#d6d9a8':'#cfe2b6'; path(p.pts,true); g.fill(); }
  g.fillStyle='#a8c98e'; for(const wd of w.woods){ if(hit(wd)){ path(wd.pts,true); g.fill(); } }
  g.fillStyle='#bfdea7'; for(const sp of w.sports){ if(hit(sp)){ path(sp.pts,true); g.fill(); } }
  g.fillStyle='#d8d5ce'; for(const pv of w.paved){ if(hit(pv)){ path(pv.pts,true); g.fill(); } }
  // budovy
  g.fillStyle='#cfc8b8';
  for(const b of w.buildings){ if(b.noRender || !hit(b)) continue; path(b.pts,true); g.fill(); }
  // voda
  g.fillStyle='#aad3e8'; for(const wa of w.waterAreas||[]){ if(hit(wa)){ path(wa.pts,true); g.fill(); } }
  for(const wtr of w.waters){ if(!hit(wtr,20)) continue; g.strokeStyle='#aad3e8'; g.lineWidth=Math.max(1.5,(WATER_HW[wtr.kind]||4)*2*s); path(wtr.pts); g.stroke(); }
  // železnica
  g.strokeStyle='#8d8780'; g.lineWidth=1.2; g.setLineDash([3,2]);
  for(const r of w.rails){ if(hit(r)){ path(r.pts); g.stroke(); } }
  g.setLineDash([]);
  // cesty
  for(const r of miniRoads){ if(!hit(r,10)) continue;
    g.strokeStyle=r.hw==='track'?'#d9c9a4':RANK[r.hw]<=4?'#e8c25f':'#ffffff'; g.lineWidth=Math.max(r.hw==='track'?1:1.4,(HW_CLASS[r.hw]||3)*2*s);
    path(r.pts); g.stroke(); }
  // hrad, fontána
  const dot=(x,z,c)=>{ g.fillStyle=c; g.strokeStyle='#333'; g.lineWidth=1; g.beginPath(); g.arc(X(x),Z(z),4,0,Math.PI*2); g.fill(); g.stroke(); };
  if(w.castle) dot(w.castle.cx, w.castle.cz, '#b0563a');
  if(w.fountain) dot(w.fountain.x, w.fountain.z, '#5ea3d8');
  return cv;
}
// štvorce v dosahu minimapy; chýbajúci sa dokreslí (najviac jeden za snímku, inak jeho miesto ostane prázdne)
function miniChunksAround(x,z,r,build){
  const out=[]; let made=false;
  for(let j=Math.floor((z-r)/MINI_CH); j<=Math.floor((z+r)/MINI_CH); j++) for(let i=Math.floor((x-r)/MINI_CH); i<=Math.floor((x+r)/MINI_CH); i++){
    const k=i+','+j; let c=MINI_CACHE.get(k);
    if(!c && build && !made){ c=miniChunk(i,j); MINI_CACHE.set(k,c); made=true;
      if(MINI_CACHE.size>40) MINI_CACHE.delete(MINI_CACHE.keys().next().value); }
    if(c){ MINI_CACHE.delete(k); MINI_CACHE.set(k,c); out.push([i,j,c]); }   // naposledy použité na koniec
  }
  return out;
}
function renderMini(){
  const W=216, H=170, cx=108, cy=108, s=MINI_S, w=WORLD;
  mctx.fillStyle='#8fae6e'; mctx.fillRect(0,0,W,H);
  const rot=-Math.PI/2-car.h;
  mctx.save(); mctx.translate(cx,cy); mctx.rotate(rot);
  if(miniRoads) for(const [i,j,c] of miniChunksAround(car.x,car.z,440,true)) mctx.drawImage(c, (i*MINI_CH-car.x)*s, (j*MINI_CH-car.z)*s);
  // autobusy
  mctx.fillStyle='#13a6c6'; mctx.strokeStyle='#0b4f60'; mctx.lineWidth=1;
  for(const B of BUSES){ if(!B.active || B.cx===undefined) continue; const x=(B.cx-car.x)*s, z=(B.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(B.h); mctx.fillRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.strokeRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.restore(); }
  // vlaky (aj odstavené)
  mctx.fillStyle='#c8102e'; mctx.strokeStyle='#5a0714'; mctx.lineWidth=1;
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){ if(!c.mesh.visible || c.cx===undefined) continue;
    const x=(c.cx-car.x)*s, z=(c.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(c.h); mctx.fillRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.strokeRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.restore(); }
  if(POLICE.on) for(const U of POLICE.units){ let x=(U.x-car.x)*s, z=(U.z-car.z)*s; const d=Math.hypot(x,z), R=92; if(d>R){ x*=R/d; z*=R/d; }
    mctx.fillStyle=(performance.now()%500)<250? '#ff2a2a' : '#2a5bff'; mctx.strokeStyle='#fff'; mctx.lineWidth=1.5;
    mctx.beginPath(); mctx.arc(x,z,5,0,Math.PI*2); mctx.fill(); mctx.stroke(); }
  mctx.restore();
  // auto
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
  mctx.fillStyle='#fff'; mctx.font='700 11px Segoe UI, sans-serif'; mctx.textAlign='center'; mctx.textBaseline='middle';
  mctx.fillText('S',sx,sy+.5);
}
