'use strict';
// Levice 3D – historický svet: okolie Levíc a Hrona podľa mapy III. vojenského mapovania (reambulované listy 1920–1934)
/* Domy sú vyčítané z mapy strojom (tools/history_map.py → data/history.js): poloha, rozmer a smer sú z nej, výška, farba a strecha sú odhad.
   histEnter(rok) skryje dnešné stavby, premávku a drobnosti (vrstvou kamery – viditeľnosť si ďalej riadia ich moduly), vymení mriežku budov
   a dlaždice postaví nanovo: terén, políčka, dobové cesty (bez diaľnice, sídlisk a značenia), domy, stromy a lesy. Z dnešných stavieb ostávajú
   hrad, kostoly, Kalvária, historické domy pri námestí a kláštor v Beňadiku. histLeave() všetko vráti a hráča postaví tam, kde bol.
   Vlastné misie sú v hist-missions.js, dobové lietadlá vo warbirds.js. */
const HIST={ on:false, year:0, ready:false, L:[], grid:null, hid:[], sv:null, back:null, img:null, kit:null, box:null };
const HIST_KEEP=new Set(['buildCastle','buildNamestie','buildChurches','vmBuild','hbBuild','artBuildTrojnyStlp','artBuildPannaMaria']);   // stavby, ktoré stáli už vtedy (staticBuild, batch.js)
const HIST_NAM=['msu','lev','klein','kalvin','sud','mlyn','silo'];   // z domov okolo námestia tie, čo stáli už pred vojnou (vek súdu je odhad)
const HIST_ROAD={ no:/^(motorway|trunk|service|cycleway|footway|pedestrian|busway|raceway)|_link$/, always:/^(primary|secondary|tertiary|track)$/ };
function histOk(){ return !!window.LEVICE_HISTORY; }
function histRnd(k){ let h=(k*2654435761)>>>0; h^=h>>>15; h=Math.imul(h,2246822519)>>>0; h^=h>>>13; return (h>>>0)/4294967296; }

/* ---------- príprava (raz) ---------- */
function histKeepBld(b){ return !b.ghost && !!b.custom && !/^vm-(cb|atm)/.test(b.custom) && (/^(church|hb-|vm-)/.test(b.custom) || (b.custom.startsWith('nam-') && HIST_NAM.includes(b.custom.slice(4)))); }
// patrí objekt zo stavebnej funkcie do starého sveta? (volá staticBuild) – buildNamestie stavia staré aj nové domy naraz
function histOldPart(fn, o){
  if(!HIST_KEEP.has(fn)) return false; if(fn!=='buildNamestie' && fn!=='vmBuild') return true; o.updateMatrixWorld(true); const B=new THREE.Box3().setFromObject(o); if(B.isEmpty()) return false; const S=B.getBoundingSphere(new THREE.Sphere()), c=S.center;
  if(fn==='vmBuild') return !(VM.cb && Math.hypot(c.x-VM.cb.cx,c.z-VM.cb.cz)<VM.cb.rad*.9) && !(S.radius<3.5 && VM_ATMS.some(q=>{ const p=vmLL(q); return Math.hypot(c.x-p.x,c.z-p.z)<16; }));      // bankomaty a zborový dom sú nové
  return HIST_NAM.some(k=>{ const b=NAM.b[k]; return b && S.radius<b.rad*1.5+8 && (pointInPoly(c.x,c.z,b.pts) || Math.hypot(c.x-b.cx,c.z-b.cz)<b.rad*.8); });
}
function histInit(){
  const D=window.LEVICE_HISTORY, S=HIST; if(S.ready || !D) return; S.ready=true; { const st=document.createElement('style'); st.textContent='body:is(.hist38,.hist45) .nohist{display:none!important}body:is(.hist38,.hist45):not(.touch) .onhist{display:block!important}'+(IS_TOUCH? '' : 'body.hist38 #game{filter:sepia(.36) saturate(.86) contrast(1.06) brightness(1.01)!important}body.hist45 #game{filter:saturate(.62) contrast(1.09) brightness(.97) sepia(.1)!important}'); document.head.appendChild(st); }      // dobové farby
  S.box=[D.x0,D.x0+D.w,D.z0,D.z0+D.h];
  const s=atob(D.houses), u8=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u8[i]=s.charCodeAt(i); const A=new Int16Array(u8.buffer);
  S.img=new Image(); S.img.src=D.map; D.map=null; D.houses=null;
  const W=WORLD, G=S.grid=makeGrid(35), q=[]; for(const b of W.buildings) if(histKeepBld(b)) G.add(b.cx,b.cz,b);
  for(const t of TILES.list) t.hh=[];
  for(let k=0;k<A.length/5;k++){
    let x=D.x0+A[k*5], z=D.z0+A[k*5+1]; const r=histRnd(k+1), an=A[k*5+4]/1000, L=Math.max(7.5,Math.min(18,A[k*5+2]/10*.84)), w=Math.max(5.4,Math.min(10.5,A[k*5+3]/10*.84));
    // cesty hry sú z dnešnej OSM, na mape bývajú o pár metrov inde: dom sa odsunie od osi cesty
    let mv=0, ok=true; for(let n=0;n<2 && ok;n++){ q.length=0; W.roadGrid.query(x,z,q); let best=null, bd=1e9; for(const g of q){ if(g.road && HIST_ROAD.no.test(g.road.hw)) continue; const c=segClosest(x,z,g.ax,g.az,g.bx,g.bz), need=(g.hw||3)+w*.62+.8; if(c.d<need && c.d-need<bd){ bd=c.d-need; best={ g, c, need }; } }
      if(!best) break; const g=best.g, l=Math.hypot(g.bx-g.ax,g.bz-g.az)||1, px=-(g.bz-g.az)/l, pz=(g.bx-g.ax)/l, cx=g.ax+(g.bx-g.ax)*best.c.t, cz=g.az+(g.bz-g.az)*best.c.t, sd=((x-cx)*px+(z-cz)*pz)<0? -1 : 1, mvd=best.need-best.c.d; mv+=mvd; if(mv>9){ ok=false; break; } x+=px*sd*mvd; z+=pz*sd*mvd; }
    if(!ok) continue; q.length=0; G.query(x,z,q); if(q.some(b=>b.hist? Math.hypot(b.cx-x,b.cz-z)<(b.w+w)*.42 : pointInPoly(x,z,b.pts) || Math.hypot(b.cx-x,b.cz-z)<b.rad*.75)) continue; if(waterInStream(x,z)) continue;
    const c=Math.cos(an), n=Math.sin(an), P=(a,b)=>({ x:x+a*c-b*n, z:z+a*n+b*c }), pts=[P(-L/2,-w/2),P(L/2,-w/2),P(L/2,w/2),P(-L/2,w/2)], town=Math.hypot(x-505,z+421)<340, fl=town && r<.62? 2 : 1, gl=Math.min(...pts.map(p=>groundH(p.x,p.z))), H=fl===2? 6.6 : 3.1+r*.6, rh=w*.46;
    const b={ hist:true, pts, cx:x, cz:z, L, w, c, n, r, fl, y0:gl, H, rh, area:L*w, levels:fl, type:'house', id:'hist'+k, rad:Math.hypot(L,w)/2+.3, yT:gl+H+rh*.6 }; G.add(x,z,b); S.L.push(b); tileAt(x,z).hh.push(b); }
  // cesty: hlavné a poľné ostávajú, ulice len tam, kde stáli domy
  for(const r of W.roads){ if(r.tunnel || HIST_ROAD.no.test(r.hw)){ r.hist=0; continue; } if(HIST_ROAD.always.test(r.hw) && !/obchvat/i.test(r.name||'')){ r.hist=1; continue; } let n=0, m=0; const P=r.pts, st=Math.max(1,P.length/12|0); for(let i=0;i<P.length;i+=st){ n++; q.length=0; G.query(P[i].x,P[i].z,q); if(q.some(b=>b.hist && Math.hypot(b.cx-P[i].x,b.cz-P[i].z)<38)) m++; } r.hist=m/n>.4? 1 : 0; }
  console.log('Historická mapa: '+S.L.length+' domov z '+A.length/5);
}

/* ---------- prepnutie sveta ---------- */
function histKeepObj(o){ return o.isLight || o.type==='Object3D' || o.userData.hist || (o.isSprite && o.renderOrder<0) || HORIZON.layers.some(L=>L.o===o) || WATER.meshes.includes(o) || o===ARMS.tr || ARMS.fx.some(F=>F.s===o) || ARMS.sm.some(F=>F.s===o) || FOOT.booms.some(B=>B.g===o) || (STO.mk && STO.mk.g===o); }
function histHide(on){
  const S=HIST; if(!on){ for(const [o,m] of S.hid) o.layers.mask=m; S.hid.length=0; return; }
  const off=o=>o.traverse(c=>{ S.hid.push([c,c.layers.mask|(c.userData._dc||0)]); c.userData._dc=0; c.layers.mask=0; });
  for(const o of scene.children){ if(o.name==='static cell'){ for(const c of o.children) if(!c.userData.hist) off(c); continue; } if(!histKeepObj(o)) off(o); }
}
// prepne do roku year; at = [x, z] stred, okolo ktorého sa hneď postavia dlaždice
// cuts = čistiny { x, z, r } v lese a medzi stromami (príjazdy k mostom), platia do návratu
function histCuts(L){ const S=HIST; if(S.cuts) for(let i=FOREST_CLEAR.length-1;i>=0;i--) if(S.cuts.includes(FOREST_CLEAR[i])) FOREST_CLEAR.splice(i,1); S.cuts=L||null; if(L) FOREST_CLEAR.push(...L); }
async function histEnter(year, at, cuts){
  const S=HIST; histInit(); if(!S.ready) return false; armsInit(); if(!S.on) histCuts(cuts); if(!S.on) S.back={ x:car.x, z:car.z, h:car.h, key:STO.own||carKey, t:DN.t };
  S.year=year; document.body.classList.toggle('hist38',year<1940); document.body.classList.toggle('hist45',year>=1940);
  if(!S.on){ for(const t of TILES.list) tileUnload(t); TILES.forestOn=[]; histHide(true); histSky(true); S.on=true; S.sv={ grid:WORLD.bldGrid, load:TILES.R_LOAD, keep:TILES.R_KEEP, full:TILES.R_FULL }; WORLD.bldGrid=S.grid; const R=IS_TOUCH? 1900 : Math.min(3300,qual().jet); TILES.R_LOAD=R; TILES.R_KEEP=R+300; TILES.R_FULL=IS_TOUCH? 700 : 1250; }
  await histTiles(at[0],at[1],IS_TOUCH? 900 : 1500); return true;
}
// dlaždice okolo miesta od najbližšej, po kúskoch, aby prehliadač medzitým dýchal
// go() po každom kúsku povie, či pokračovať
async function histTiles(x, z, r, go){ const L=TILES.list.filter(t=>tileDist(t,x,z)<r).sort((a,b)=>tileDist(a,x,z)-tileDist(b,x,z)); let t0=performance.now(); for(const t of L){ if(t.state===2) continue; if(t.state===0) t.lite=tileDist(t,x,z)>TILES.R_FULL; if(t.state===0) tileStart(t); TILES.sync=true; try{ while(t.state===1) tileStep(t); }finally{ TILES.sync=false; } if(performance.now()-t0>40){ await new Promise(q=>setTimeout(q,0)); if(go && !go()) return; t0=performance.now(); } } }
// stromy lesa zblízka hneď (strih na záber pri lese; inak sa zapínajú po jednej dlaždici)
function histTrees(x, z, r){ for(const t of TILES.list) if(t.state===2 && !t.ftrees && t.fspots && t.fspots.length && tileDist(t,x,z)<r){ forestTreesOn(t); (TILES.forestOn=TILES.forestOn||[]).push(t); } }
function histLeave(){
  const S=HIST; if(!S.on) return; for(const t of TILES.list) tileUnload(t); TILES.forestOn=[]; histCuts(null); S.on=false; WORLD.bldGrid=S.sv.grid; TILES.R_LOAD=S.sv.load; TILES.R_KEEP=S.sv.keep; TILES.R_FULL=S.sv.full; histHide(false); histSky(false); document.body.classList.remove('hist38','hist45'); qualFogBase(); camera.near=.5; camera.updateProjectionMatrix();
  const B=S.back; S.back=null; if(!B) return; DN.t=B.t; TILES.defer=!S.toMenu;
  try{ stoDrive(CAR_MODELS[B.key] && !CAR_MODELS[B.key].hist && !CAR_MODELS[B.key].npc? B.key : 'p307',B.x,B.z,B.h); }finally{ TILES.defer=false; } if(!S.toMenu) histFill(B);
}
// návrat do dneška: celé okolie sa dostavia pod čiernou obrazovkou – inak hra na pol sekundy zamrzla a prvé sekundy jazdy sa trhali
async function histFill(B){
  if(!STO.el) stoCss(); const e=STO.el.stoFade, n=HIST.fill=(HIST.fill||0)+1, go=()=>n===HIST.fill && !HIST.on && !STO.on && state!=='menu'; e.classList.add('fill');
  try{ await new Promise(q=>requestAnimationFrame(()=>setTimeout(q,0))); if(go()) await tilesFill(B.x,B.z,()=>{ if(go()){ car.x=B.x; car.z=B.z; car.h=B.h; car.vx=car.vz=0; return true; } }); }finally{ if(n===HIST.fill) e.classList.remove('fill'); }
}
// všetko v dohľade od najbližšej dlaždice, na počítači najviac 2,5 s a na mobile 1,2 s (zvyšok sa dostavia počas jazdy)
async function tilesFill(x, z, go){ const end=performance.now()+(IS_TOUCH? 1200 : 2500); await histTiles(x,z,TILES.R_LOAD,()=>performance.now()<end && (!go || go())); }

/* ---------- dlaždica ---------- */
function* histTileJobs(t){
  yield* buildGroundTile(t); yield; if(!t.lite) buildWaterTile(t); histHouses(t); yield;
  if(!t.lite){ if(!t.trees) treesTileOn(t); const cu=(HIST.cuts||[]).filter(q=>q.x>t.x0-q.r && q.x<t.x0+TILE_SIZE+q.r && q.z>t.z0-q.r && q.z<t.z0+TILE_SIZE+q.r); t.trees=t.trees.filter(o=>!histInHouse(o.x,o.z,1.6) && !cu.some(q=>Math.hypot(q.x-o.x,q.z-o.z)<q.r)); histAlley(t); buildTreesTile(t); }
  if(t.woods.length){ yield; yield* buildForestTile(t); }
}
const _hiQ=[];
function histInHouse(x, z, m){ _hiQ.length=0; HIST.grid.query(x,z,_hiQ); for(const b of _hiQ){ if(!b.hist) continue; const dx=x-b.cx, dz=z-b.cz; if(Math.abs(dx*b.c+dz*b.n)<b.L/2+m && Math.abs(-dx*b.n+dz*b.c)<b.w/2+m) return true; } return false; }
// aleje pri hlavných cestách (na mape sú pri nich značky stromov)
function histAlley(t){ for(const r of t.roads){ if(!r.hist || !/^(primary|secondary|tertiary)$/.test(r.hw)) continue; const hw=(roadHW(r)||3)+2.2; let s=0; for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], l=Math.hypot(b.x-a.x,b.z-a.z)||1; for(let d=13-s%13;d<l;d+=13) for(const k of [-1,1]){ const x=a.x+(b.x-a.x)*d/l-(b.z-a.z)/l*hw*k, z=a.z+(b.z-a.z)*d/l+(b.x-a.x)/l*hw*k, e=histRnd((x*7|0)*31+(z*7|0)); if(e<.3 || tileAt(x,z)!==t || histInHouse(x,z,3) || waterInStream(x,z)) continue; t.trees.push({ x, z, type:e<.45? 'poplar' : 'fruit', s:.75+e*.5, r:0, cr:0 }); } s+=l; } } }
// terén (volá groundTileTexture): krok 0 = záhrady, dvory a námestie, krok 1 = cesty (až po vode)
function histGround(g, t, X, Z, ppm, path, step){
  if(step){ histGroundRoads(g,t,X,Z,ppm,path); return; }
  const L=[], m=26; tilesInRect(t.x0-m,t.x0+TILE_SIZE+m,t.z0-m,t.z0+TILE_SIZE+m,q=>{ for(const b of q.hh) if(b.cx>t.x0-m && b.cx<t.x0+TILE_SIZE+m && b.cz>t.z0-m && b.cz<t.z0+TILE_SIZE+m) L.push(b); });
  g.fillStyle='#8fa66a'; g.beginPath(); for(const b of L){ g.moveTo(X(b.cx)+23*ppm,Z(b.cz)); g.arc(X(b.cx),Z(b.cz),23*ppm,0,7); } g.fill();
  for(const b of L){ g.fillStyle=b.r<.33? 'rgba(122,146,84,.75)' : b.r<.66? 'rgba(168,160,108,.6)' : 'rgba(150,172,112,.6)'; g.save(); g.translate(X(b.cx),Z(b.cz)); g.rotate(Math.atan2(b.n,b.c)+Math.PI/2); g.fillRect(b.w*.2*ppm,-b.w*.55*ppm,15*ppm,b.w*1.1*ppm); g.restore(); }
  g.fillStyle='#b8ac90'; g.strokeStyle='#b8ac90'; g.lineWidth=3.4*ppm; g.lineJoin='round'; for(const b of L){ path(b.pts,true); g.fill(); g.stroke(); }
  if(t.x0<580 && t.x0+TILE_SIZE>440 && t.z0<-340 && t.z0+TILE_SIZE>-495){ g.fillStyle='#b9af99'; path([[448,-431],[514,-487],[571,-434],[508,-344]].map(p=>({ x:p[0], z:p[1] })),true); g.fill(); }
}
function histGroundRoads(g, t, X, Z, ppm, path){
  g.lineCap='round'; g.lineJoin='round'; const R=t.roads.filter(r=>r.hist && !r.deckH), W=r=>r.hw==='track'? 3 : /^(primary|secondary)$/.test(r.hw)? 7 : r.hw==='tertiary'? 6 : 5;
  for(const r of R){ if(r.hw==='track') continue; g.strokeStyle='#9c9a72'; g.lineWidth=(W(r)+3)*ppm; path(r.pts); g.stroke(); }
  for(const r of R){ g.strokeStyle=r.hw==='track'? '#a8966f' : /^(primary|secondary)$/.test(r.hw)? '#cbbd9d' : '#bfb08d'; g.lineWidth=Math.max(1.2,W(r)*ppm); path(r.pts); g.stroke(); }
  if(!t.lite) for(const r of R){ g.strokeStyle='rgba(120,104,76,.35)'; g.lineWidth=.7*ppm; const w=W(r); for(const k of [-1,1]){ g.beginPath(); r.pts.forEach((p,i)=>{ const a=r.pts[Math.max(0,i-1)], b=r.pts[Math.min(r.pts.length-1,i+1)], l=Math.hypot(b.x-a.x,b.z-a.z)||1, x=X(p.x-(b.z-a.z)/l*w*.17*k), z=Z(p.z+(b.x-a.x)/l*w*.17*k); if(i) g.lineTo(x,z); else g.moveTo(x,z); }); g.stroke(); } }   // vyjazdené koľaje
}
// omietka s oknami (jedno pole 3 m × jedno podlažie), pálená škridla a slama
function histKit(){
  if(HIST.kit) return HIST.kit; const tex=c=>{ const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; };
  const wall=tex(texCanvas(128,128,(g,W,H)=>{ g.fillStyle='#f4efe2'; g.fillRect(0,0,W,H); const r=artRnd(17); for(let i=0;i<900;i++){ g.fillStyle=r()<.5? 'rgba(90,70,40,.07)' : 'rgba(255,255,255,.12)'; g.fillRect(r()*W,r()*H,3,3); } const q=g.createLinearGradient(0,H*.8,0,H); q.addColorStop(0,'rgba(110,92,66,0)'); q.addColorStop(1,'rgba(110,92,66,.55)'); g.fillStyle=q; g.fillRect(0,H*.8,W,H*.2);
    g.fillStyle='#fbf8f0'; g.fillRect(42,34,46,58); g.fillStyle='#2f3a40'; g.fillRect(47,39,36,48); g.fillStyle='#efe9da'; g.fillRect(63,39,4,48); g.fillRect(47,55,36,3); g.fillStyle='#6f7a4c'; g.fillRect(30,36,12,54); g.fillRect(88,36,12,54); g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(42,92,46,4); }));
  const roof=tex(texCanvas(128,128,(g,W,H)=>{ g.fillStyle='#d9cfc6'; g.fillRect(0,0,W,H); const r=artRnd(23); for(let y=0;y<16;y++) for(let x=0;x<16;x++){ const v=190+r()*50|0; g.fillStyle='rgb('+v+','+(v-6)+','+(v-12)+')'; g.fillRect(x*8+(y%2)*4,y*8,7,7); g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(x*8+(y%2)*4,y*8+6,7,2); } }));
  const M=(map)=>{ const m=new THREE.MeshLambertMaterial({ map, vertexColors:true }); m.userData.shared=true; return m; }; return HIST.kit={ wall:M(wall), roof:M(roof) };
}
const HIST_WALL=[0xffffff,0xfff6e2,0xf7e3b8,0xe9efe6,0xdfe8ef,0xf3d9c4], HIST_ROOF=[0xa8583c,0x96503a,0xb4684a,0x8a5a44,0xb79a63,0xa58a58];   // posledné dve: slama
function histHouses(t){
  if(!t.hh || !t.hh.length) return; const K=histKit(), A={ p:[], n:[], u:[], c:[] }, B={ p:[], n:[], u:[], c:[] }, col=new THREE.Color(), cr=new THREE.Color();
  const quad=(O,a,b,c,d,n,u,v,k)=>{ for(const [p,s,q] of [[a,0,0],[c,u,v],[b,u,0],[a,0,0],[d,0,v],[c,u,v]]){ O.p.push(p[0],p[1],p[2]); O.n.push(n[0],n[1],n[2]); O.u.push(s,q); O.c.push(k.r,k.g,k.b); } };
  for(const b of t.hh){ const c=b.c, n=b.n, hl=b.L/2, hw=b.w/2, y0=b.y0-.6, y1=b.y0+b.H, y2=y1+b.rh, P=(a,d,y)=>[b.cx+a*c-d*n,y,b.cz+a*n+d*c], N=(a,d)=>[a*c-d*n,0,a*n+d*c], v0=-.6/3.2, town=b.fl===2; col.setHex(HIST_WALL[(b.r*97|0)%6]).multiplyScalar(.9+((b.r*991)%1)*.1); cr.setHex(HIST_ROOF[(b.r*53|0)%(town? 4 : 6)]).multiplyScalar(.85+((b.r*577)%1)*.25);
    const nu=Math.max(1,Math.round(b.L/3.1)), nw=Math.max(1,Math.round(b.w/3.4)), v=b.fl;
    quad(A,P(hl,hw,y0),P(-hl,hw,y0),P(-hl,hw,y1),P(hl,hw,y1),N(0,1),-nu,v,col); quad(A,P(-hl,-hw,y0),P(hl,-hw,y0),P(hl,-hw,y1),P(-hl,-hw,y1),N(0,-1),-nu,v,col); quad(A,P(hl,-hw,y0),P(hl,hw,y0),P(hl,hw,y1),P(hl,-hw,y1),N(1,0),-nw,v,col); quad(A,P(-hl,hw,y0),P(-hl,-hw,y0),P(-hl,-hw,y1),P(-hl,hw,y1),N(-1,0),-nw,v,col);
    for(const s of [1,-1]){ const a=P(s*hl,-s*hw,y1), d=P(s*hl,s*hw,y1), e=P(s*hl,0,y2), nn=N(s,0); for(const p of [a,e,d]){ A.p.push(...p); A.n.push(...nn); A.u.push(.02,.96); A.c.push(col.r,col.g,col.b); } }   // štíty bez okna
    const o=.45, sl=Math.hypot(hw,b.rh), ny=hw/sl, nh=b.rh/sl, yo=y1-o*b.rh/hw; for(const s of [1,-1]) quad(B,P(s*(hl+o),s*(hw+o),yo),P(-s*(hl+o),s*(hw+o),yo),P(-s*(hl+o),0,y2+.02),P(s*(hl+o),0,y2+.02),[-n*s*nh,ny,c*s*nh],(b.L+.9)/2.2,(sl+o)/2.2,cr);
    if(!t.lite){ const k=(b.r-.5)*b.L*.5, q=.28, ty=y2+.7; cr.setHex(0x9a6a52); for(const [a,d] of [[1,0],[-1,0],[0,1],[0,-1]]){ const e=d, f=a; quad(B,P(k+a*q+e*q,d*q-f*q,y2-.9),P(k+a*q-e*q,d*q+f*q,y2-.9),P(k+a*q-e*q,d*q+f*q,ty),P(k+a*q+e*q,d*q-f*q,ty),N(a,d),.3,.7,cr); } }
  }
  for(const [O,m] of [[A,K.wall],[B,K.roof]]){ const g=new THREE.BufferGeometry(); for(const [k,a,s] of [['position',O.p,3],['normal',O.n,3],['uv',O.u,2],['color',O.c,3]]) g.setAttribute(k,new THREE.Float32BufferAttribute(a,s)); g.computeBoundingSphere(); const q=new THREE.Mesh(g,m); q.castShadow=!t.lite; q.receiveShadow=!t.lite; sceneAdd(q); }
}

/* ---------- stará mapa v rohu a cez Tab ---------- */
// nakreslí výrez mapy so stredom v hráčovi (sever hore, otočenie už nastavil volajúci); s = px na meter, R = polomer v metroch
function histMapDraw(g, s, R){
  const S=HIST, I=S.img; if(!I || !I.complete || !I.naturalWidth) return; const D=S.box, k=I.naturalWidth/(D[1]-D[0]), x0=Math.max(D[0],car.x-R), x1=Math.min(D[1],car.x+R), z0=Math.max(D[2],car.z-R), z1=Math.min(D[3],car.z+R); if(x1<=x0 || z1<=z0) return;
  g.drawImage(I,(x0-D[0])*k,(z0-D[2])*k,(x1-x0)*k,(z1-z0)*k,(x0-car.x)*s,(z0-car.z)*s,(x1-x0)*s,(z1-z0)*s);
}
function histMini(g){
  const W=216, H=170, cx=108, cy=104, s=.09, rot=-Math.PI/2-car.h; g.fillStyle='#e9e0c6'; g.fillRect(0,0,W,H); g.save(); g.translate(cx,cy); g.rotate(rot); histMapDraw(g,s,150/s); stoMapDraw(g,s,rot,84,false); g.restore();
  g.save(); g.translate(cx,cy); g.fillStyle='#b3261e'; g.strokeStyle='#fff'; g.lineWidth=1.5; g.beginPath(); g.moveTo(0,-8); g.lineTo(5,5); g.lineTo(0,2); g.lineTo(-5,5); g.closePath(); g.fill(); g.stroke(); g.restore();
  const ax=Math.sin(rot), az=-Math.cos(rot), k=Math.min((ax>0? W-12-cx : cx-12)/(Math.abs(ax)||1e-6),(az>0? H-12-cy : cy-12)/(Math.abs(az)||1e-6)); g.fillStyle='rgba(60,40,20,.85)'; g.beginPath(); g.arc(cx+ax*k,cy+az*k,8,0,Math.PI*2); g.fill(); g.fillStyle='#fff'; g.font='700 11px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('S',cx+ax*k,cy+az*k+.5); miniScaleBar(s,H);
}
// každú snímku v historickom svete: hmla podľa výšky
function histUpdate(dt){ histFog(camera.position.y-groundH(camera.position.x,camera.position.z)); }
function histFog(alt){ if(!scene.fog) return; const k=Math.min(1,Math.max(0,(alt-30)/260)), F=TILES.R_LOAD-100; scene.fog.far=Math.min(F,1500+k*(F-1500)); scene.fog.near=300+k*(F*.36-300); }
// obloha: namiesto kreslených obláčikov s úsmevom mäkké oblaky a slnko v opare
function histSky(on){
  const S=HIST; if(!SKY.sun) return; if(!S.sky){ const T=c=>new THREE.CanvasTexture(c), r=seededRnd(1938), puff=()=>texCanvas(512,256,g=>{ for(let k=0;k<90;k++){ const u=r(), x=70+u*372, y=178-Math.sin(u*Math.PI)*92*r(), R=26+r()*44*Math.sin(u*Math.PI), q=g.createRadialGradient(x,y-R*.2,0,x,y,R), v=y>150? '214,218,224' : '252,251,247'; q.addColorStop(0,'rgba('+v+',.42)'); q.addColorStop(.6,'rgba('+v+',.2)'); q.addColorStop(1,'rgba('+v+',0)'); g.fillStyle=q; g.fillRect(x-R,y-R,R*2,R*2); } });
    S.sky={ c:[T(puff()),T(puff()),T(puff())], sun:T(texCanvas(256,256,g=>{ const q=g.createRadialGradient(128,128,0,128,128,128); q.addColorStop(0,'rgba(255,255,246,1)'); q.addColorStop(.16,'rgba(255,250,224,1)'); q.addColorStop(.24,'rgba(255,240,196,.5)'); q.addColorStop(1,'rgba(255,236,190,0)'); g.fillStyle=q; g.fillRect(0,0,256,256); })), old:[SKY.sun.material.map,...SKY.clouds.map(s=>s.material.map)] }; }
  const set=(s,m)=>{ s.material.map=m; s.material.needsUpdate=true; }; set(SKY.sun,on? S.sky.sun : S.sky.old[0]); SKY.clouds.forEach((s,i)=>{ set(s,on? S.sky.c[i%3] : S.sky.old[i+1]); });
}
