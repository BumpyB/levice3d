'use strict';
// ================================================================
//  Semafory: miesta sú skutočné (data/signals.js – uzly highway=traffic_signals a crossing=traffic_signals z OSM, tools/signals.py).
//  Blízke uzly tvoria jednu križovatku. Pre každé rameno s uzlom sa spraví stĺp so semaforom pri pravom kraji vozovky, na širokých
//  cestách aj výložník nad pruhmi; riadené priechody majú semafor pre chodcov. Odhad (OSM neuvádza): dĺžky cyklu, vzhľad a poloha stĺpov.
//  NPC vozidlá sa pýtajú sigLimit(), chodci sigPedRed(). Hráč nie je nijako obmedzený.
// ================================================================
const SIG={ J:[], A:[], grid:null, t:0, lamps:null, group:null, xing:new Map() };
const SIG_G=[15,11], SIG_Y=3, SIG_ALL=2, SIG_RY=1.5, SIG_T=SIG_G[0]+SIG_G[1]+2*(SIG_Y+SIG_ALL);   // zelená hlavnej a vedľajšej osi, žltá, všetci stoja, červená+žltá
const SIG_COL={ r:0xff2a1a, y:0xffb400, g:0x2bff6a, off:0x15171a };
// stav osi g križovatky J: 'g' | 'y' | 'r' | 'ry'; do = koľko sekúnd ešte potrvá červená
function sigState(J,g){
  const T=SIG_T, u=(SIG.t+J.off)%T, s=g? SIG_G[0]+SIG_Y+SIG_ALL : 0, k=(u-s+T)%T;
  sigState.left=T-k; return k<SIG_G[g]? 'g' : k<SIG_G[g]+SIG_Y? 'y' : T-k<SIG_RY? 'ry' : 'r';
}
function sigPlan(){   // aj z prvej dlaždice ciest (stopčiary)
  const D=window.LEVICE_SIGNALS; if(!D || SIG.grid) return; stNodesInit(); SIG.grid=makeGrid(50);
  const N=D.map(([la,lo,k])=>({ ...project(la,lo), k })), left=new Set(N);
  while(left.size){ const q=[left.values().next().value], C=[]; left.delete(q[0]); while(q.length){ const a=q.pop(); C.push(a); for(const b of left) if(Math.hypot(a.x-b.x,a.z-b.z)<34){ left.delete(b); q.push(b); } }
    sigJunction(C); }
}
function sigInit(){ sigPlan(); if(SIG.grid && !SIG.group) sigBuild(); }
function sigStopLines(marks,inT){ for(const a of SIG.A) if(inT(a.x,a.z)){ const l=a.ow? -a.hw+.3 : .15, r=a.hw-.35, o=(l+r)/2; addQuad(marks,a.x-a.dz*o,a.z+a.dx*o,a.dx,a.dz,.22,(r-l)/2,ROAD_Y,xcH); } }
function sigJunction(C){
  const J={ id:SIG.J.length, x:C.reduce((s,n)=>s+n.x,0)/C.length, z:C.reduce((s,n)=>s+n.z,0)/C.length, A:[], X:[], off:SIG.J.length*7.3 };
  const cand=[]; const near=(x,z)=>WORLD.roadGrid.query(x,z,[]);
  for(const n of C) for(const sg of near(n.x,n.z)){ const r=sg.road; if(!r || (RANK[r.hw]??9)>6 || r.bridge) continue; const c=segClosest(n.x,n.z,sg.ax,sg.az,sg.bx,sg.bz); if(c.d>1) continue;
    const L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1, ux=(sg.bx-sg.ax)/L, uz=(sg.bz-sg.az)/L, ow=busOneway(r), mid=Math.hypot(n.x-sg.ax,n.z-sg.az)>.7 && Math.hypot(n.x-sg.bx,n.z-sg.bz)>.7;
    for(const s of [1,-1]){ if(ow && ow!==s) continue; const dx=ux*s, dz=uz*s;
      const end=s>0? Math.hypot(n.x-sg.ax,n.z-sg.az) : Math.hypot(n.x-sg.bx,n.z-sg.bz); if(!mid && end<1) continue;      // úsek, ktorý z uzla vychádza
      const cx=J.x-n.x, cz=J.z-n.z, cl=Math.hypot(cx,cz); if(cl>5 && (cx*dx+cz*dz)/cl<-.15 && (stArms(n)<3 || C.some(o=>{ const b=(n.x-o.x)*dx+(n.z-o.z)*dz; return o!==n && b>3 && b<34 && Math.abs((n.x-o.x)*-dz+(n.z-o.z)*dx)<6; }))) continue;   // smer von z križovatky (semafor tohto smeru je už pred ňou)
      const arms=stArms(n), zeb=WORLD.xingGrid.query(n.x,n.z,[]).some(X=>Math.hypot(X.x-n.x,X.z-n.z)<3), back= arms>2? sigCross(n,r)+(zeb? 4.6 : 2) : zeb? 3.4 : 1;
      cand.push({ J, r, x:n.x-dx*back, z:n.z-dz*back, dx, dz, hw:sg.hw, ow:!!ow, d:(n.x-J.x)*-dx+(n.z-J.z)*-dz, k:n.k }); } }
  cand.sort((a,b)=>b.d-a.d);                                                                 // najvzdialenejšia stopčiara ramena vyhráva
  for(const a of cand){ if(J.A.some(b=>a.dx*b.dx+a.dz*b.dz>.8 && Math.abs((a.x-b.x)*-b.dz+(a.z-b.z)*b.dx)<Math.max(a.hw,b.hw)+1)) continue; J.A.push(a); }
  if(!J.A.length) return;
  J.dead=Math.hypot(J.x+123,J.z+119)<40;      // križovatka na ulici M. R. Štefánika pri mostoch cez potok: semafory tam v skutočnosti stoja, ale sú vypnuté – nesvietia a nikto sa nimi neriadi
  const m=J.A.reduce((p,q)=>(RANK[q.r.hw]??9)<(RANK[p.r.hw]??9)? q : p), g=(dx,dz)=>Math.abs(dx*m.dx+dz*m.dz)>.707? 0 : 1;
  for(const a of J.A){ a.g=g(a.dx,a.dz); SIG.A.push(a); SIG.grid.add(a.x,a.z,a); }
  for(const n of C) if(n.k) for(const X of WORLD.xingGrid.query(n.x,n.z,[])) if(!SIG.xing.has(X) && Math.hypot(X.x-n.x,X.z-n.z)<4){ const x={ X, J, g:g(X.dx,X.dz) }; SIG.xing.set(X,x); J.X.push(x); }
  SIG.J.push(J);
}
// polovica šírky cesty, ktorá v uzle križuje cestu r
function sigCross(n,r){ let w=3; for(const s of WORLD.roadGrid.query(n.x,n.z,[])) if(s.road && s.road!==r && (RANK[s.road.hw]??9)<=6 && pointSegDist(n.x,n.z,s.ax,s.az,s.bx,s.bz)<1) w=Math.max(w,s.hw); return w; }

// o koľko posunúť stĺp von (smer nx,nz), aby nestál vo vozovke inej cesty (rozšírenie, spojenie pásov) ani na zaoblenom nároží; null = do `max` m nie je kam
function sigOffRoad(x, z, nx, nz, max){
  for(let k=0;k<=max;k+=.4){ const px=x+nx*k, pz=z+nz*k; let on=false; for(const s of WORLD.roadGrid.query(px,pz,[])) if(s.road && s.road.hw!=='track' && pointSegDist(px,pz,s.ax,s.az,s.bx,s.bz)<(s.hw||3)+.3){ on=true; break; } if(!on && !(STREETS.fil && stInFillet(px,pz))) return k; }
  return null;
}
/* ---------- model: valce, kvádre a svetlá v troch inštančných sieťach ---------- */
function sigBuild(){
  const cyl=[], box=[], lamp=[], q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), M=(x,y,z,yaw,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q.setFromAxisAngle(up,yaw),new THREE.Vector3(sx,sy,sz));
  const posts=[], pole=(x,y,z,h,r)=>{ const S={ x, y, z, c:cyl.length, b:box.length, l:lamp.length }; posts.push(S); cyl.push(M(x,y+h/2,z,0,r,h,r)); WORLD.bldGrid.add(x,z,{ pts:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>({ x:x+a*.09, z:z+b*.09 })), cx:x, cz:z, rad:.2, area:.03, levels:0, type:'barrier', noRender:true, id:'sig'+(cyl.length), knock:S, knockKind:'lamp' }); };
  // hlava otočená proti jazde (dx,dz = smer jazdy); L = svetlá zhora nadol
  const head=(x,y,z,dx,dz,cols,ref,s)=>{ const yaw=Math.atan2(-dx,-dz), n=cols.length; box.push(M(x,y,z,yaw,.3*s,.3*s*n+.06,.2*s));
    cols.forEach((c,i)=>{ const ly=y+(n-1)*.15*s-i*.3*s; lamp.push({ m:M(x-dx*(.1*s+.012),ly,z-dz*(.1*s+.012),yaw,.105*s,.105*s,1), c, ...ref }); box.push(M(x-dx*(.1*s+.06),ly+.125*s,z-dz*(.1*s+.06),yaw,.25*s,.02,.13)); }); };
  for(const a of SIG.A){ const rx=-a.dz, rz=a.dx, o0=a.hw+.75; let bk=0, k=null; for(;bk<=14 && k===null;bk+=2) k=sigOffRoad(a.x+rx*o0-a.dx*bk,a.z+rz*o0-a.dz*bk,rx,rz,3); bk= k===null? 0 : bk-2;   // pri šikmej odbočke stojí stĺp o kus pred križovatkou
    const o=o0+(k||0), x=a.x+rx*o-a.dx*bk, z=a.z+rz*o-a.dz*bk, y=surfaceH(x,z,groundH(x,z)).h+ROAD_Y, big=a.hw>4.8 || a.ow&&a.hw>3.4, ref={ J:a.J, g:a.g };
    pole(x,y,z,big? 5.9 : 3.5,big? .1 : .06); head(x-a.dx*.18,y+2.75,z-a.dz*.18,a.dx,a.dz,['r','y','g'],ref,1);
    if(big){ const lane= a.ow? 0 : a.hw*.45, len=o-lane; box.push(M(x-rx*len/2,y+5.75,z-rz*len/2,Math.atan2(rx,rz),.1,.1,len)); head(x-rx*(len-.2)-a.dx*.12,y+5.35,z-rz*(len-.2)-a.dz*.12,a.dx,a.dz,['r','y','g'],ref,1.1); } }
  for(const { X, J, g } of SIG.xing.values()) for(const s of [1,-1]){ const nx=-X.dz*s, nz=X.dx*s, o0=X.hw+.6, k=sigOffRoad(X.x+nx*o0+X.dx*2.3,X.z+nz*o0+X.dz*2.3,nx,nz,14); if(k===null) continue; const o=o0+k, x=X.x+nx*o+X.dx*2.3, z=X.z+nz*o+X.dz*2.3, y=surfaceH(x,z,groundH(x,z)).h+ROAD_Y;
    pole(x,y,z,2.7,.05); head(x-nx*.02,y+2.3,z-nz*.02,nx,nz,['r','g'],{ J, g, ped:true },.8); }
  const steel=new THREE.MeshLambertMaterial({ color:0x8b9094 }), dark=new THREE.MeshLambertMaterial({ color:0x1b1d20 }), lm=new THREE.MeshBasicMaterial({ color:0xffffff }); lm.userData.glow=true;
  const G=SIG.group=new THREE.Group(); G.name='semafory';
  const im=(geo,mat,L)=>{ const m=new THREE.InstancedMesh(geo,mat,L.length); L.forEach((e,i)=>m.setMatrixAt(i,e.m||e)); m.frustumCulled=false; G.add(m); return m; };
  const IC=im(new THREE.CylinderGeometry(1,1,1,8),steel,cyl), IB=im(new THREE.BoxGeometry(1,1,1),dark,box); const I=im(new THREE.CircleGeometry(1,14),lm,lamp);
  const c=new THREE.Color(SIG_COL.off); for(let i=0;i<lamp.length;i++) I.setColorAt(i,c); SIG.lamps={ I, L:lamp }; SIG.posts=posts;
  // zraziteľný stĺp (knock.js): padá aj s hlavami a výložníkom – všetko, čo pribudlo po ňom až po ďalší stĺp; zrazený nesvieti
  const off={ hide:(k,on)=>{ const a=posts[k], b=posts[k+1]; for(let i=a.l;i<(b? b.l : lamp.length);i++) lamp[i].down=on; if(SIG.group) sigPaint(); } };
  posts.forEach((S,k)=>{ const e=posts[k+1]||{ b:box.length, l:lamp.length }, parts=[{ im:IC, i:S.c }]; for(let i=S.b;i<e.b;i++) parts.push({ im:IB, i }); for(let i=S.l;i<e.l;i++) parts.push({ im:I, i }); knockRegister(S,'lamp',parts,S,[{ o:off, i:k }]); });
  scene.add(G); sigPaint();
}
const _sigC=new THREE.Color();
function sigPaint(){
  const { I, L }=SIG.lamps; let ch=false;
  L.forEach((l,i)=>{ let on; if(l.J.dead || l.down) on=false; else if(l.ped) on=(l.c==='g')===!sigRedFor(l.J,l.g); else { const s=sigState(l.J,l.g); on= s==='ry'? l.c!=='g' : s===l.c; }
    if(l.on===on) return; l.on=on; ch=true; I.setColorAt(i,_sigC.setHex(on? SIG_COL[l.c] : SIG_COL.off)); });
  if(ch) I.instanceColor.needsUpdate=true;
}
function sigUpdate(dt){
  if(!SIG.lamps) return; SIG.t+=dt; const p=camera.position; let near=false;
  for(const J of SIG.J) if(Math.abs(J.x-p.x)<650 && Math.abs(J.z-p.z)<650){ near=true; break; }
  SIG.group.visible=near; if(near && (SIG.pt=(SIG.pt||0)+dt)>.1){ SIG.pt=0; sigPaint(); }
}
/* ---------- pravidlá pre NPC ---------- */
// chodci cez cestu osi g: zelená, len keď autá majú červenú a ostáva dosť času prejsť
function sigRedFor(J,g){ const s=sigState(J,g); return s!=='r' || sigState.left<6; }
function sigPedLive(X){ const x=SIG.xing.get(X); return !!x && !x.J.dead; }      // priechod so zapnutým semaforom
function sigPedRed(X){ const x=SIG.xing.get(X); return !!x && !x.J.dead && sigRedFor(x.J,x.g); }
// najvyššia rýchlosť vozidla pred červenou (1e9 = nič); x,z = stred, hl = polovica dĺžky
function sigLimit(x,z,h,hl,v){
  if(!SIG.grid || !SIG.A.length) return 1e9; const fx=Math.cos(h), fz=Math.sin(h); let lim=1e9;
  for(const a of SIG.grid.query(x,z,_sigQ)){ if(a.J.dead || fx*a.dx+fz*a.dz<.75) continue;
    const ox=a.x-x, oz=a.z-z, d=ox*a.dx+oz*a.dz-hl-.6; if(d<-1.6 || d>45) continue; const c=ox*-a.dz+oz*a.dx; if(Math.abs(c)>a.hw+.6 || !a.ow && c>.6) continue;   // protismer cesty
    const s=sigState(a.J,a.g); if(s==='g' || s==='y' && d<v*v/8) continue;                 // na žltú zastaví, len ak to stihne bez prudkého brzdenia
    lim=Math.min(lim,Math.sqrt(5*Math.max(0,d))); }
  return lim;
}
const _sigQ=[];
