'use strict';
// ================================================================
//  Dopravné značky (tsg*). Skutočné z OSM (data/signs.js, tools/signs.py): daj prednosť, stop, rýchlosti, hmotnosť, obytné zóny, zákazy
//  odbočenia, jednosmerky (data/oneway.js) a priechody. ODVODENÉ z pravidiel, nie z dát: hlavná cesta, prednosť na bočnej ceste bez údaja,
//  prednosť a kruhový objazd na príjazdoch, zákaz vjazdu na konci jednosmerky, výstraha pred priecestím. Presná poloha stĺpikov je odhad
//  (vpravo pri kraji vozovky). Každá dlaždica má všetky značky v jednej sieti s jednou textúrou (jedno volanie kreslenia).
// ================================================================
const TSG={ P:[], grid:null, nodes:null, mat:null, cell:{}, n:{}, C:192, W:8, H:5 };
const TSG_TOP=['stop','give','main','noentry','round','oneway','living','rail','cross'];   // poradie na stĺpiku zhora; ostatné (rýchlosť, hmotnosť, odbočenie) pod nimi
const TSG_MAX=3;   // najviac tabúľ na jednom stĺpiku

/* ---------- tvary a kresby ---------- */
const TSG_SHAPE=(()=>{ const poly=(n,a0,r)=>Array.from({ length:n },(_,i)=>{ const a=a0+i/n*Math.PI*2; return [Math.cos(a)*r,Math.sin(a)*r]; }), h=.45;   // body proti smeru hodín, y hore, tabuľa v štvorci 1×1
  return { tri:[[-.5,-.433],[.5,-.433],[0,.433]], inv:[[0,-.433],[.5,.433],[-.5,.433]], oct:poly(8,Math.PI/8,.5), circ:poly(28,0,.5), dia:poly(4,0,.5), sq:[[-h,-h],[h,-h],[h,h],[-h,h]] }; })();
function tsgKind(k){   // tvar a veľkosť tabule v metroch
  return k==='give'? ['inv',.9] : k==='rail'? ['tri',.9] : k==='stop'? ['oct',.8] : k==='main'? ['dia',.85] : k==='oneway'||k==='cross'? ['sq',.72] : k==='living'? ['sq',.95] : ['circ',.7]; }
function tsgDraw(g,k){   // stred 0,0, jednotka = tabuľa, y dole
  const [sh]=tsgKind(k), S=TSG_SHAPE[sh], path=s=>{ g.beginPath(); S.forEach(([x,y],i)=>g[i? 'lineTo' : 'moveTo'](x*s,-y*s)); g.closePath(); }, fill=(c,s)=>{ g.fillStyle=c; path(s); g.fill(); };
  const R='#c4161c', B='#07408c', W='#f7f7f4', K='#15171a', disc=(c,r)=>{ g.fillStyle=c; g.beginPath(); g.arc(0,0,r,0,7); g.fill(); };
  const text=(t,c,h,mw)=>{ g.fillStyle=c; g.textAlign='center'; g.textBaseline='middle'; let f=h; do{ g.font=`bold ${f}px "DejaVu Sans Condensed", Arial Narrow, Arial, sans-serif`; f*=.95; }while(g.measureText(t).width>mw); g.fillText(t,0,f*.06); };
  const head=(x,y,a,s)=>{ g.save(); g.translate(x,y); g.rotate(a); g.beginPath(); g.moveTo(0,-s); g.lineTo(s*.95,s*.45); g.lineTo(-s*.95,s*.45); g.closePath(); g.fill(); g.restore(); };   // hrot šípky, a=0 hore
  const man=(x,y,s,c)=>{ g.fillStyle=g.strokeStyle=c; g.lineCap='round'; g.beginPath(); g.arc(x,y-s*.42,s*.1,0,7); g.fill(); g.lineWidth=s*.13; const L=(...p)=>{ g.beginPath(); p.forEach((q,i)=>g[i? 'lineTo' : 'moveTo'](x+q[0]*s,y+q[1]*s)); g.stroke(); };
    L([0,-.24],[-.02,.08]); g.lineWidth=s*.085; L([-.02,.06],[.13,.26],[.17,.48]); L([-.02,.06],[-.1,.28],[-.22,.46]); L([0,-.22],[.16,-.06],[.24,.02]); L([0,-.22],[-.13,-.06],[-.2,.06]); };
  const turn=(k,c)=>{ g.fillStyle=g.strokeStyle=c; g.lineWidth=.085; g.lineCap='butt'; g.lineJoin='round'; const s=k==='l'? -1 : 1;
    if(k==='s'){ g.beginPath(); g.moveTo(0,.29); g.lineTo(0,-.1); g.stroke(); head(0,-.17,0,.15); }
    else { g.beginPath(); g.moveTo(-s*.1,.28); g.lineTo(-s*.1,-.02); g.quadraticCurveTo(-s*.1,-.09,-s*.03,-.09); g.lineTo(s*.12,-.09); g.stroke(); head(s*.18,-.09,s*Math.PI/2,.13); } };
  if(k==='give'||k==='rail'){ fill(R,1.12); g.fillStyle=W; g.beginPath(); const c=k==='give'? -.144 : .144; S.forEach(([x,y],i)=>g[i? 'lineTo' : 'moveTo'](x*.68,c+(-y-c)*.68)); g.closePath(); g.fill();   // vnútro podobné okolo ťažiska
    if(k==='rail'){ g.fillStyle=K; for(let i=0;i<4;i++) g.fillRect(-.165+i*.094,.1,.045,.2); g.fillRect(-.19,.14,.38,.035); g.fillRect(-.19,.23,.38,.035); } }
  else if(k==='stop'){ fill(R,1.1); g.strokeStyle=W; g.lineWidth=.03; path(.92); g.stroke(); text('STOP',W,.36,.76); }
  else if(k==='main'){ fill(W,1.1); g.strokeStyle='#444'; g.lineWidth=.012; path(.95); g.stroke(); fill('#f5b800',.7); }
  else if(k==='noentry'){ fill(W,1.1); disc(R,.485); g.fillStyle=W; g.fillRect(-.36,-.085,.72,.17); }
  else if(k==='oneway'){ fill(B,1.1); g.strokeStyle=W; g.lineWidth=.018; path(.93); g.stroke(); g.fillStyle=W; g.fillRect(-.06,-.1,.12,.42); head(0,-.14,0,.2); }
  else if(k==='round'){ fill(B,1.1); g.strokeStyle=g.fillStyle=W; g.lineWidth=.075; for(let i=0;i<3;i++){ const a=i*Math.PI*2/3-.3; g.beginPath(); g.arc(0,0,.27,a-1.25,a); g.stroke(); head(Math.cos(a-1.33)*.27,Math.sin(a-1.33)*.27,a-1.33,.115); } }   // šípky proti smeru hodín
  else if(k==='cross'){ fill(B,1.1); g.fillStyle=W; g.beginPath(); g.moveTo(0,-.37); g.lineTo(.37,.31); g.lineTo(-.37,.31); g.closePath(); g.fill(); man(0,.06,.36,K); g.fillStyle=K; for(let i=0;i<4;i++) g.fillRect(-.22+i*.12,.255,.07,.03); }
  else if(k==='living'){ fill(B,1.1); g.strokeStyle=W; g.lineWidth=.015; path(.94); g.stroke(); g.fillStyle=W; g.fillRect(.06,-.12,.28,.3); g.beginPath(); g.moveTo(.01,-.12); g.lineTo(.2,-.31); g.lineTo(.39,-.12); g.closePath(); g.fill(); g.fillStyle=B; g.fillRect(.12,-.05,.06,.07); g.fillRect(.22,-.05,.07,.23);
    man(-.24,-.04,.42,W); man(-.04,.09,.26,W); g.fillStyle=W; g.fillRect(-.36,.25,.3,.07); g.fillRect(-.3,.2,.17,.06); g.fillStyle=B; for(const x of [-.29,-.13]){ g.beginPath(); g.arc(x,.325,.028,0,7); g.fill(); } }
  else if(k[0]==='o'){ fill(B,1.1); turn(k[1],W); }
  else { fill(R,1.1); disc(W,.385);   // zákazy: červený kruh
    if(k[0]==='n'){ turn(k[1],K); g.save(); g.rotate(k[1]==='l'? Math.PI/4 : -Math.PI/4); g.fillStyle=R; g.fillRect(-.42,-.03,.84,.06); g.restore(); }
    else if(k[0]==='v') text(k.slice(1),K,.46,.6); else text(k.slice(1).replace('.',',')+' t',K,.3,.62); }
}
function tsgMat(kinds){
  const T=TSG, C=T.C, W=T.W*C; T.H=Math.ceil((kinds.length+1)/T.W); const H=T.H*C, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  g.fillStyle='#8d9194'; g.fillRect(0,0,C,C);   // políčko 0: sivý stĺpik a rub
  kinds.forEach((k,i)=>{ i++; const x=i%T.W, y=i/T.W|0; T.cell[k]=[x,y]; g.save(); g.beginPath(); g.rect(x*C,y*C,C,C); g.clip(); g.translate((x+.5)*C,(y+.5)*C); g.scale(C*.9,C*.9); tsgDraw(g,k); g.restore(); });
  const em=document.createElement('canvas'); em.width=W/2; em.height=H/2; const e=em.getContext('2d'); e.drawImage(cv,0,0,W/2,H/2); e.fillStyle='#000'; e.fillRect(0,0,C/2,C/2);   // stĺpik a rub neodrážajú
  const map=new THREE.CanvasTexture(cv), emap=new THREE.CanvasTexture(em); map.anisotropy=8;
  const m=T.mat=new THREE.MeshPhongMaterial({ map, shininess:20, specular:0x222222, emissive:0xffffff, emissiveMap:emap, emissiveIntensity:.3 }); m.userData.shared=true;   // reflexná fólia ako tabule obcí (city-limits.js)
}

/* ---------- cesty: poloha podľa dĺžky a uzly ---------- */
function tsgCum(r){ if(r._tsg) return r._tsg; const c=[0]; for(let i=1;i<r.pts.length;i++) c.push(c[i-1]+Math.hypot(r.pts[i].x-r.pts[i-1].x,r.pts[i].z-r.pts[i-1].z)); return r._tsg=c; }
function tsgAt(r,s,d){   // bod cesty v dĺžke s, smer jazdy d (1 v smere bodov, -1 proti)
  const c=tsgCum(r), n=c.length-1; s=Math.max(0,Math.min(c[n],s)); let i=1; while(i<n && c[i]<s) i++; const a=r.pts[i-1], b=r.pts[i], L=c[i]-c[i-1]||1, t=(s-c[i-1])/L;
  return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, dx:(b.x-a.x)/L*d, dz:(b.z-a.z)/L*d }; }
function tsgOn(x,z,max){   // najbližšia cesta a dĺžka na nej
  let b=null; for(const sg of WORLD.roadGrid.query(x,z,[])){ const r=sg.road; if(!r || r.hw==='track') continue; const c=segClosest(x,z,sg.ax,sg.az,sg.bx,sg.bz); if(c.d<=max && (!b || c.d<b.d-.01)) b={ d:c.d, r, x:c.x, z:c.z }; }
  if(!b) return null; b.s=tsgS(b.r,b.x,b.z); return b; }
function tsgS(r,x,z){ const c=tsgCum(r); let bd=1e9, s=0; for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], q=segClosest(x,z,a.x,a.z,b.x,b.z); if(q.d<bd){ bd=q.d; s=c[i-1]+Math.hypot(q.x-a.x,q.z-a.z); } } return s; }
const tsgKey=p=>Math.round(p.x*5)+','+Math.round(p.z*5), tsgRank=r=>RANK[r.hw]??9;
// uzly všetkých ciest aj s okolím (STREETS.nodes má len mesto); rameno = cesta r z bodu i smerom j
function tsgNodes(){
  const N=TSG.nodes=new Map(); for(const r of WORLD.roads){ if(r.hw==='track') continue; r.pts.forEach((p,i)=>{ const k=tsgKey(p); let A=N.get(k); if(!A) N.set(k,A={ k, p, arms:[] });
    for(const j of [-1,1]){ const q=r.pts[i+j]; if(!q) continue; const L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.05) continue; A.arms.push({ r, i, j, x:(q.x-p.x)/L, z:(q.z-p.z)/L, A }); } }); }
}
const tsgIn=a=>{ const f=busOneway(a.r); return !f || f===-a.j; }, tsgOut=a=>{ const f=busOneway(a.r); return !f || f===a.j; };   // smie sa po ramene do uzla / von z neho
const tsgBig=(A,me)=>A.arms.reduce((m,b)=>b.r===me? m : Math.max(m,roadHW(b.r)||3),0);
// najbližšia križovatka pred vodičom (cesta r, dĺžka s, smer d): vráti rameno, po ktorom do nej príde
function tsgAhead(r,s,d,max){
  let run=0; for(let hop=0;hop<6;hop++){ const c=tsgCum(r), n=c.length; let i=d>0? c.findIndex(v=>v>s-.3) : n-1-c.slice().reverse().findIndex(v=>v<s+.3); if(i<0||i>=n) return null;
    for(;i>=0&&i<n;i+=d){ const l=run+Math.abs(c[i]-s); if(l>max) return null; const A=TSG.nodes.get(tsgKey(r.pts[i])), L=A? A.arms.filter(a=>tsgRank(a.r)<8 || a.r===r) : []; if(L.length>2){ const a=A.arms.find(a=>a.r===r && a.i===i && a.j===-d); return a? { a, l } : null; } }
    const e=d>0? n-1 : 0, A=TSG.nodes.get(tsgKey(r.pts[e])), o=A && A.arms.find(a=>a.r!==r && tsgOut(a)); if(!o) return null; run+=Math.abs(c[e]-s); r=o.r; d=o.j; s=tsgCum(r)[o.i]; }
  return null; }

/* ---------- umiestnenie ---------- */
function tsgFree(x,z){ for(const b of WORLD.bldGrid.query(x,z,[])) if(b.pts && !b.ghost && (pointInPoly(x,z,b.pts) || Math.hypot(b.cx-x,b.cz-z)<(b.type==='barrier'&&b.area<1? .7 : 0))) return false;
  const t=tileAt(x,z); if(!t) return false; for(const l of t.lamps||[]) if(Math.hypot(l.x-x,l.z-z)<.8) return false;
  for(const o of TSG.grid.query(x,z,[])) if(Math.hypot(o.x-x,o.z-z)<1.3) return false; return true; }
// značka na ceste r v dĺžke s pre jazdu smerom d; back = kam uhnúť, keď tam nie je miesto (-1 proti jazde, 1 v smere); left = smie aj vľavo
function tsgPut(r,s,d,k,back,left){
  if(r.bridge || r.deckH || r.ramp) return null; const len=tsgCum(r)[r.pts.length-1], hw=roadHW(r)||3;
  const p0=tsgAt(r,s,d); for(const o of TSG.grid.query(p0.x,p0.z,[])){ if(o.dx*p0.dx+o.dz*p0.dz<.85 || Math.abs((o.x-p0.x)*-p0.dz+(o.z-p0.z)*p0.dx)>hw+5) continue; const al=Math.abs((o.x-p0.x)*p0.dx+(o.z-p0.z)*p0.dz);
    if(al<35 && o.k.includes(k)) return o; if(al<4.5 && o.r===r && o.k.length<TSG_MAX && !(k==='main' && (o.k.includes('give')||o.k.includes('stop')))){ o.k.push(k); TSG.n[k]=(TSG.n[k]||0)+1; return o; } }
  for(const sd of left? [1,-1] : [1]) for(let b=0;b<=14;b+=1.5){ const q=s+b*d*(back||-1); if(q<0||q>len) break; const p=tsgAt(r,q,d), rx=-p.dz*sd, rz=p.dx*sd, o0=hw+.75, c=sigOffRoad(p.x+rx*o0,p.z+rz*o0,rx,rz,2.4); if(c===null) continue;
    const x=p.x+rx*(o0+c), z=p.z+rz*(o0+c); if(!tsgFree(x,z)) continue;
    const S={ x, z, dx:p.dx, dz:p.dz, k:[k], r }; TSG.P.push(S); TSG.grid.add(x,z,S); TSG.n[k]=(TSG.n[k]||0)+1; return S; }
  return null; }

function tsgInit(){
  const D=window.LEVICE_SIGNS; if(!D || TSG.grid || !WORLD.roadGrid) return; stNodesInit(); TSG.grid=makeGrid(40); tsgNodes();
  const ring=new Set(D.round), N=TSG.nodes, done=new Map(), arm=a=>a.A.k+'|'+a.j+'|'+a.i+'|'+(a.r._tsgN||(a.r._tsgN=++TSG.rn)); TSG.rn=0;
  const isRing=r=>ring.has(r.id), len=r=>tsgCum(r)[r.pts.length-1], J=new Set(), sAt=(a,m)=>{ const c=tsgCum(a.r), s=c[a.i]+a.j*Math.min(m,Math.abs((a.j>0? c[c.length-1] : 0)-c[a.i])*.7); return s; };
  // 1. skutočné daj prednosť a stop
  let miss=0; for(const [la,lo,st,dir] of D.yield){ const p=project(la,lo), o=tsgOn(p.x,p.z,2.5); if(!o){ miss++; continue; } const k=st? 'stop' : 'give', f=busOneway(o.r);
    const at=N.get(tsgKey(p)); let h=null;
    if(at && at.arms.length>2){ const w=Math.max(...at.arms.map(a=>tsgRank(a.r))), L=at.arms.filter(a=>tsgRank(a.r)===w && tsgIn(a) && !isRing(a.r)); if(L.length!==1) { miss++; continue; } h={ a:L[0], l:0 }; o.r=L[0].r; o.d=-L[0].j; o.s=sAt(L[0],tsgBig(at,o.r)+2); }   // uzol priamo v križovatke: patrí vedľajšiemu ramenu
    else { const c=(f? [f] : dir? [dir] : [1,-1]).map(d=>({ d, h:tsgAhead(o.r,o.s,d,60) })).filter(e=>e.h || f || dir).sort((a,b)=>(a.h? a.h.l : 1e3)-(b.h? b.h.l : 1e3))[0]; if(!c){ miss++; continue; } o.d=c.d; h=c.h; }
    const S=tsgPut(o.r,o.s,o.d,k,-1); if(h){ done.set(arm(h.a),S); J.add(h.a.A); } }
  TSG.real=D.yield.length-miss;
  // 2. kruhové objazdy: na každom príjazde prednosť a pod ňou kruhový objazd (zo zákona vždy spolu)
  for(const A of N.values()) if(A.arms.some(a=>isRing(a.r))) for(const a of A.arms){ if(isRing(a.r) || !tsgIn(a) || tsgRank(a.r)>7) continue; J.delete(A);
    let S=done.get(arm(a)); if(S===undefined){ S=tsgPut(a.r,sAt(a,tsgBig(A,a.r)+2.5),-a.j,'give',-1); done.set(arm(a),S); } if(S && !S.k.includes('round') && S.k.length<TSG_MAX){ S.k.push('round'); TSG.n.round=(TSG.n.round||0)+1; } }
  // 3. križovatky s cestou aspoň 3. triedy: bočná ulica bez údaja dostane prednosť, hlavná svoju tabuľu (odvodené)
  for(const A of N.values()){ if(A.arms.length<3) continue; const L=A.arms.filter(a=>tsgRank(a.r)<8); if(L.length<3 || L.some(a=>isRing(a.r) || a.r.bridge || /motorway|trunk/.test(a.r.hw))) continue;
    const best=Math.min(...L.map(a=>tsgRank(a.r))), M=L.filter(a=>tsgRank(a.r)===best); if(best>4 && !J.has(A)) continue; const sig=SIG.grid && SIG.grid.query(A.p.x,A.p.z,[]).some(q=>Math.hypot(q.x-A.p.x,q.z-A.p.z)<26);
    if(best<=4 && M.length>1 && !sig) for(const a of L) if(tsgRank(a.r)>best && tsgRank(a.r)<=6 && !/_link/.test(a.r.hw) && tsgIn(a) && !done.has(arm(a))){ const S=tsgPut(a.r,sAt(a,tsgBig(A,a.r)+2.5),-a.j,'give',-1); done.set(arm(a),S); if(S){ J.add(A); TSG.der=(TSG.der||0)+1; } }
    if(best<=4 && J.has(A) && !sig) for(const a of M) if(!/_link/.test(a.r.hw) && tsgIn(a) && !done.has(arm(a))) tsgPut(a.r,sAt(a,tsgBig(A,a.r)+13),-a.j,'main',-1); }
  // 4. jednosmerky: tabuľa na začiatku, zákaz vjazdu na konci; nie na objazdoch, nájazdoch a krátkych spojkách
  for(const r of WORLD.roads){ const f=busOneway(r); if(!f || isRing(r) || r.hw==='track' || /motorway|trunk|_link|busway/.test(r.hw) || len(r)<(r.hw==='service'? 40 : 28)) continue; const e=f>0? r.pts.length-1 : 0, b=r.pts.length-1-e;
    const A=N.get(tsgKey(r.pts[b])), Z=N.get(tsgKey(r.pts[e])), me=(Q,i)=>Q.arms.find(a=>a.r===r && a.i===i); if(!A || !Z) continue; const a=me(A,b), z=me(Z,e); if(!a || !z) continue;
    const cont=(Q,q,ok)=>Q.arms.some(o=>o.r!==r && busOneway(o.r) && ok(o) && o.x*q.x+o.z*q.z<-.5);   // jednosmerka pokračuje ďalšou cestou
    if(tsgRank(r)>3 && A.arms.length>1 && !cont(A,a,tsgIn)) tsgPut(r,sAt(a,tsgBig(A,r)+3),a.j,'oneway',1);
    if(Z.arms.length>1 && !cont(Z,z,tsgOut)) tsgPut(r,sAt(z,tsgBig(Z,r)+3),z.j,'noentry',1,true); }
  // 5. rýchlosť, hmotnosť a obytná zóna: tam, kde sa úsek začína
  const run=(M,mk)=>{ for(const r of WORLD.roads){ const v=M[r.id]; if(v===undefined || v==='p' || r.hw==='track') continue; const n=r.pts.length-1;
      for(const i of [0,n]){ const A=N.get(tsgKey(r.pts[i])), a=A && A.arms.find(q=>q.r===r && q.i===i); if(!a || !tsgOut(a) || A.arms.length<2 || A.arms.some(o=>o.r!==r && M[o.r.id]===v)) continue; tsgPut(r,sAt(a,tsgBig(A,r)+4),a.j,mk(v),1); } } };
  run(D.speed,v=>'v'+v); run(D.weight,v=>'t'+v); run(D.zone,()=>'living');
  // 6. zákazy odbočenia a prikázané smery
  for(const [id,la,lo,k] of D.turn){ const p=project(la,lo); let A=N.get(tsgKey(p)); if(!A) for(const dx of [-1,0,1]) for(const dz of [-1,0,1]) A=A||N.get((Math.round(p.x*5)+dx)+','+(Math.round(p.z*5)+dz));
    const L=A? A.arms.filter(a=>a.r.id===id && tsgIn(a)) : []; if(L.length===1) tsgPut(L[0].r,sAt(L[0],tsgBig(A,L[0].r)+4),-L[0].j,k,-1); }
  // 7. priechody bez semaforov
  for(const X of WORLD.xings||[]){ if(tsgRank(X.road)>5 || sigPedLive(X)) continue; const s=tsgS(X.road,X.x,X.z), f=busOneway(X.road); for(const d of f? [f] : [1,-1]) tsgPut(X.road,Math.max(0,Math.min(len(X.road),s-d*2.6)),d,'cross',-1); }
  // 8. výstraha pred železničným priecestím (závory v hre stoja na každom)
  for(const G of crossingGroups()){ if(tsgRank(G.road)>6) continue; const r=G.road, s=tsgS(r,G.x,G.z), f=busOneway(r), far=tsgRank(r)<=4? 90 : 45; for(const d of f? [f] : [1,-1]){ const room=d>0? s : len(r)-s; if(room>18) tsgPut(r,s-d*Math.min(far,room-3),d,'rail',-1); } }
  // hotové stĺpiky: poradie tabúľ, dlaždice, kolízia
  const kinds=new Set(), rk=k=>{ const i=TSG_TOP.indexOf(k); return i<0? 99 : i; };
  for(const S of TSG.P){ S.k.sort((a,b)=>rk(a)-rk(b)); S.k.forEach(k=>kinds.add(k)); const t=tileAt(S.x,S.z); (t.tsigns||(t.tsigns=[])).push(S);
    WORLD.bldGrid.add(S.x,S.z,{ pts:[0,1,2,3].map(i=>({ x:S.x+Math.cos(i*Math.PI/2)*.1, z:S.z+Math.sin(i*Math.PI/2)*.1 })), cx:S.x, cz:S.z, area:.04, levels:0, type:'barrier', noRender:true, id:'tsg'+Math.round(S.x)+'_'+Math.round(S.z), rad:1, knock:S, knockKind:'sign' }); }
  tsgMat([...kinds]); TSG.nodes=null;   // uzly už netreba (pamäť)
  console.log('Dopravné značky: '+TSG.P.length+' stĺpikov '+JSON.stringify(TSG.n)+', odvodené prednosti '+(TSG.der||0));
}

/* ---------- stavba dlaždice ---------- */
function buildTrafficSignsTile(t){
  const L=t.tsigns, T=TSG; if(!L || !T.mat) return; const pos=[], nor=[], uv=[], idx=[], R=[], g0=[.5/T.W,1-.5/T.H];
  const V=(x,y,z,nx,ny,nz,u,v)=>{ pos.push(x,y,z); nor.push(nx,ny,nz); uv.push(u,v); return pos.length/3-1; };
  for(const S of L){ const v0=pos.length/3, rx=-S.dz, rz=S.dx, y0=surfaceH(S.x,S.z,groundH(S.x,S.z)).h, sz=S.k.map(k=>{ const [sh,s]=tsgKind(k), Q=TSG_SHAPE[sh]; return { k, Q, s, h:s*(Math.max(...Q.map(q=>q[1]))*2) }; });
    let y=y0+2.1+sz.reduce((a,q)=>a+q.h+.05,0); const top=y-.06, px=S.x+S.dx*.045, pz=S.z+S.dz*.045;
    for(let i=0;i<6;i++){ const c0=Math.cos(i*Math.PI/3), s0=Math.sin(i*Math.PI/3), c1=Math.cos((i+1)*Math.PI/3), s1=Math.sin((i+1)*Math.PI/3), r=.032;   // stĺpik za tabuľami
      const a=V(px+c0*r,y0-.15,pz+s0*r,c0,0,s0,...g0), b=V(px+c1*r,y0-.15,pz+s1*r,c1,0,s1,...g0), c=V(px+c1*r,top,pz+s1*r,c1,0,s1,...g0), d=V(px+c0*r,top,pz+s0*r,c0,0,s0,...g0); idx.push(a,c,b,a,d,c); }
    for(const { k, Q, s, h } of sz){ const cy=y-h/2, [cx,cr]=T.cell[k]; y-=h+.05; const f0=pos.length/3, n=Q.length;
      for(const [x,q] of Q) V(S.x+rx*x*s,cy+q*s,S.z+rz*x*s,-S.dx,0,-S.dz,(cx+.5+x*.9)/T.W,1-(cr+.5-q*.9)/T.H);
      for(const [x,q] of Q) V(S.x+rx*x*s+S.dx*.014,cy+q*s,S.z+rz*x*s+S.dz*.014,S.dx,0,S.dz,...g0);
      for(let i=1;i<n-1;i++){ idx.push(f0,f0+i,f0+i+1, f0+n,f0+n+i+1,f0+n+i); } }
    R.push([v0,pos.length/3]); }
  const geo=new THREE.BufferGeometry(), pa=new THREE.Float32BufferAttribute(pos,3); geo.setAttribute('position',pa); geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(pos.length/3>65535? new THREE.Uint32BufferAttribute(idx,1) : new THREE.Uint16BufferAttribute(idx,1)); geo.computeBoundingSphere();
  const o=new THREE.Mesh(geo,T.mat); o.castShadow=true; o.name='znacky'; sceneAdd(o); (t.lod||(t.lod=[])).push(o);
  // zrazenie: spoločná sieť sa tvári ako inštancie (knock.js volá getMatrixAt/setMatrixAt) – posunú sa len vrcholy zrazeného stĺpika
  const v=new THREE.Vector3(), im={ getMatrixAt:(i,m)=>m.identity(), setMatrixAt:(i,m)=>{ for(let q=R[i][0];q<R[i][1];q++){ v.set(pos[q*3],pos[q*3+1],pos[q*3+2]).applyMatrix4(m); pa.setXYZ(q,v.x,v.y,v.z); } }, instanceMatrix:{ set needsUpdate(on){ pa.needsUpdate=on; } } };
  L.forEach((S,i)=>knockRegister(S,'sign',[{ im, i }],{ x:S.x, y:pos[R[i][0]*3+1]+.15, z:S.z }));
}
