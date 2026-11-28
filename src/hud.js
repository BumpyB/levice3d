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
let miniBase=null;
function buildMiniMap(){
  const w=WORLD, s=MINI_S;
  miniBase=document.createElement('canvas');
  miniBase.width=Math.ceil((w.maxX-w.minX)*s); miniBase.height=Math.ceil((w.maxZ-w.minZ)*s);
  const g=miniBase.getContext('2d');
  g.fillStyle='#e9e5d8'; g.fillRect(0,0,miniBase.width,miniBase.height);
  if(DEM.ok){ g.save(); g.globalCompositeOperation='multiply'; g.drawImage(demShade(2.4),0,0,miniBase.width,miniBase.height); g.restore(); }
  const X=x=>(x-w.minX)*s, Z=z=>(z-w.minZ)*s;
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((p,i)=> i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z))); if(close) g.closePath(); };
  g.lineCap='round'; g.lineJoin='round';
  // zeleň, lesíky, parkoviská
  for(const p of w.parks){ g.fillStyle=p.kind==='farmland'?'#e3dcae':'#cfe2b6'; path(p.pts,true); g.fill(); }
  g.fillStyle='#a8c98e'; for(const wd of w.woods){ path(wd.pts,true); g.fill(); }
  g.fillStyle='#bfdea7'; for(const sp of w.sports){ path(sp.pts,true); g.fill(); }
  g.fillStyle='#d8d5ce'; for(const pv of w.paved){ path(pv.pts,true); g.fill(); }
  // budovy
  g.fillStyle='#cfc8b8';
  for(const b of w.buildings){ if(b.noRender) continue; path(b.pts,true); g.fill(); }
  // voda
  for(const wtr of w.waters){ g.strokeStyle='#aad3e8'; g.lineWidth=Math.max(1.5,(WATER_HW[wtr.kind]||4)*2*s); path(wtr.pts); g.stroke(); }
  // železnica
  g.strokeStyle='#8d8780'; g.lineWidth=1.2; g.setLineDash([3,2]);
  for(const r of w.rails){ path(r.pts); g.stroke(); }
  g.setLineDash([]);
  // cesty
  const order=w.roads.slice().sort((a,b)=>RANK[b.hw]-RANK[a.hw]);
  for(const r of order){
    g.strokeStyle=RANK[r.hw]<=4?'#e8c25f':'#ffffff'; g.lineWidth=Math.max(1.4,(HW_CLASS[r.hw]||3)*2*s);
    path(r.pts); g.stroke();
  }
  // hrad, fontána
  const dot=(x,z,c)=>{ g.fillStyle=c; g.strokeStyle='#333'; g.lineWidth=1; g.beginPath(); g.arc(X(x),Z(z),4,0,Math.PI*2); g.fill(); g.stroke(); };
  if(w.castle) dot(w.castle.cx, w.castle.cz, '#b0563a');
  if(w.fountain) dot(w.fountain.x, w.fountain.z, '#5ea3d8');
}
function renderMini(){
  const W=216, H=170, cx=108, cy=108, s=MINI_S, w=WORLD;
  mctx.fillStyle='#8fae6e'; mctx.fillRect(0,0,W,H);
  const rot=-Math.PI/2-car.h;
  mctx.save(); mctx.translate(cx,cy); mctx.rotate(rot);
  if(miniBase) mctx.drawImage(miniBase, -(car.x-w.minX)*s, -(car.z-w.minZ)*s);
  // chodci
  mctx.fillStyle='#2f6fb5';
  for(const p of PEDS){ if(!p.active) continue;
    const x=(p.x-car.x)*s, z=(p.z-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.fillRect(x-1.2,z-1.2,2.4,2.4); }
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
