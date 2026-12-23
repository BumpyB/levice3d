'use strict';
// Levice 3D – historické letecké misie: november 1938 (Avia B-534 nad kolónami) a marec 1945 (Bf 109 nad mostami cez Hron)
/* Rámec je dedovo rozprávanie: oba lety sú vymyslené a na konci sa ukáže, ako to bolo naozaj (hsmCard, zdroje v notes.md).
   Pechota nie je cieľ – po zásahu auta alebo nízkom prelete sa rozuteká do poľa a ľahne si. Svet starej mapy robí history.js,
   lietadlá warbirds.js, strely arms.js, priebeh misie story.js. Vozidlá idú po dráhe (hsmPath) v kolóne s rozostupmi a vraky obchádzajú;
   dym vrakov a prach za kolónou kreslí jeden oblak bodov (hsmSmoke). Vzhľad techniky je zjednodušený podľa dobových typov. */
const HSM={ on:false, U:[], men:[], src:[], br:[], paths:[], post:null, geo:{}, inf:null, smk:null, cr:null, G:null, bm:[], fly:null, t:0, kills:0, passed:0, bail:0, burnt:null };
// mg = účinok guľometu (kanón a bomby pôsobia naplno), gap = rozostup v kolóne, men = koľko vojakov z auta vyskočí
const HSM_KIND={
  truck:{ hp:13, v:5, hl:2.8, hw:1.1, ht:2.7, gap:15, men:4, name:'nákladné auto' }, mgcar:{ hp:13, v:5, hl:2.8, hw:1.1, ht:2.4, gap:15, men:2, name:'auto s guľometom', mkc:'#ff7a5a', fl:{ r:760, v:760, rate:.09, n:8, pause:1.7, err:.034, car:2.6, spr:.02, col:0xffc0a0, up:2.4, snd:'mg' } },
  tankette:{ hp:24, v:5, hl:1.6, hw:.8, ht:1.4, gap:13, mg:.8, name:'tančík' }, t34:{ hp:34, v:4.6, hl:3.1, hw:1.55, ht:2.6, gap:17, mg:.16, name:'T-34' },
  six:{ hp:14, v:4.6, hl:3.1, hw:1.1, ht:2.7, gap:16, men:4, name:'nákladné auto' },
  aa:{ hp:12, v:0, hl:1.7, hw:1.7, ht:2, gap:0, name:'protilietadlový kanón', mkc:'#ff7a5a', fl:{ r:1750, v:800, rate:.44, n:4, pause:1.9, err:.033, dmg:5, blast:8, spr:.004, col:0xffd0a0, up:2.4, snd:'cannon' } } };
const HSM_SPAN=8.6, HSM_CUT=3;      // dĺžka jedného poľa pontónového mosta (m) a koľko polí treba rozbiť

/* ---------- modely (predok +z, y = 0 zem) ---------- */
function hsmSide(B, x0, x1, P, col){ wbdLoft(B,[P.map(([z,y])=>[x0,y,z]),P.map(([z,y])=>[x1,y,z])],()=>col,false); }   // obrys [z, y] vytiahnutý do šírky
function hsmStack(B, S, col, n){ n=n||8; wbdLoft(B,S.map(([y,w,d,x,z])=>{ const r=[]; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; r.push([(x||0)+Math.cos(a)*w,y,(z||0)+Math.sin(a)*d]); } return r; }),()=>col,true); }   // telo z vodorovných rezov [y, polšírka, polhĺbka]
function hsmMan(B, x, y, z, k, coat, hel, gun){
  for(const s of [-1,1]){ wbdRod(B,.085,[x+s*.1,y+.86,z],[x+s*.11,y+.06,z+s*k*.3],0x57533f,6); wbdBox(B,.12,.09,.27,x+s*.11,y+.045,z+s*k*.3+.04,0x1d1a17); wbdRod(B,.06,[x+s*.22,y+1.4,z],[x+s*.26,y+.92,z-s*k*.2+.06],coat,6); }
  hsmStack(B,[[y+.74,.2,.14,x,z],[y+.95,.18,.13,x,z],[y+1.3,.23,.15,x,z],[y+1.45,.17,.12,x,z],[y+1.5,.07,.07,x,z]],coat); hsmStack(B,[[y+1.48,.06,.06,x,z],[y+1.56,.1,.11,x,z],[y+1.68,.1,.11,x,z]],0xc79a78); hsmStack(B,[[y+1.63,.155,.17,x,z],[y+1.72,.135,.15,x,z],[y+1.8,.06,.07,x,z]],hel);
  wbdBox(B,.3,.34,.15,x,y+1.2,z-.2,0x5a5140); if(gun) wbdRod(B,.022,[x+.2,y+1.0,z+.1],[x+.17,y+2.0,z-.22],0x2b211a,5);
}
function hsmTruck(B, c, can, six, mg){
  const f=()=>c, dk=0x24251f, gl=0x1e282d; for(const s of [-.4,.4]) wbdBox(B,.1,.16,5.4,s,.7,-.25,dk);
  wbdHull(B,[[2.62,1.1,.4,.34,6],[2.5,1.14,.47,.42,6],[1.3,1.24,.62,.5,6]],f,16); wbdBox(B,.62,.56,.06,0,1.1,2.64,0x3a3b33); for(const s of [-1,1]){ wbdBox(B,.38,.06,1.3,s*.8,.99,1.85,c); wbdBox(B,.34,.05,1.1,s*.82,.6,.72,dk); wbdBox(B,.16,.16,.1,s*.62,1.16,2.6,0xc9c6b4); }
  wbdHull(B,[[1.34,1.62,.84,.62,9],[1.24,1.64,.92,.69,9],[.28,1.64,.94,.69,9]],f,16); wbdBox(B,1.42,.38,.05,0,1.97,1.36,gl); for(const s of [-1,1]) wbdBox(B,.05,.36,.62,s*.93,1.95,.76,gl);
  wbdBox(B,1.96,.12,3.1,0,1.06,-1.4,0x6a5c42); for(const s of [-1,1]) wbdBox(B,.06,.46,3.1,s*.96,1.34,-1.4,c); for(const z of [-2.93,.13]) wbdBox(B,1.96,.46,.06,0,1.34,z,c);
  if(can) wbdLoft(B,[.1,-.65,-1.4,-2.15,-2.9].map((z,i)=>{ const k=i&1? .972 : 1; return [[-.97,1.5],[-.96,2.25],[-.68,2.66],[0,2.8],[.68,2.66],[.96,2.25],[.97,1.5]].map(([x,y])=>[x*k,1.5+(y-1.5)*k,z]); }),()=>can,false);
  for(const [z,w] of six? [[1.85,.2],[-1.35,.36],[-2.4,.36]] : [[1.85,.2],[-1.7,.36]]) for(const s of [-1,1]) wbdWheel(B,s*.82,.44,z,.44,w);
  if(mg){ wbdRod(B,.05,[0,1.1,-1.5],[0,2,-1.5],dk,6); wbdRod(B,.045,[0,2,-1.7],[0,2.8,-.5],dk,6); wbdBox(B,.9,.5,.05,0,2,-1.22,c); hsmMan(B,0,1.12,-2.15,.2,0x6a6548,0x4c5140); hsmMan(B,-.6,1.12,-1.7,.1,0x6a6548,0x4c5140); }
}
const HSM_MODEL={
  truck:B=>hsmTruck(B,0x5b6043,0x827c5c), mgcar:B=>hsmTruck(B,0x565b40,0,false,true), six:B=>hsmTruck(B,0x46522f,0x646a46,true),
  tankette(B){ const c=(x,y,z)=>Math.sin(x*3+z*2.3)+Math.sin(z*3.7-x*2)>.5? 0x7d6d48 : 0x59603f; for(const s of [-1,1]){ hsmSide(B,s*.42,s*.72,[[1.45,.66],[1.2,.24],[.75,.05],[-1,.05],[-1.45,.34],[-1.4,.6],[-.9,.74],[1.2,.8]],0x2b2a25); for(const z of [.65,.2,-.25,-.7]) wbdWheel(B,s*.72,.2,z,.17,.08); }
    wbdBox(B,.9,.42,2.5,0,.55,-.05,0x4d5337); wbdHull(B,[[1.12,.82,.5,.16,7],[.55,1.02,.64,.3,7],[0,1.03,.65,.32,7],[-.5,1.04,.64,.32,7],[-1.25,.86,.56,.2,7]],c,16); wbdBox(B,.5,.09,.05,.12,1.14,.62,0x15170f); for(const x of [-.42,-.3]) wbdRod(B,.035,[x,1,.6],[x,1,1.35],0x1d1f1c,6); },
  t34(B){ const f=()=>0x3f4c30, u=0x3f4c30; for(const s of [-1,1]){ hsmSide(B,s*.98,s*1.5,[[2.95,.95],[3,.68],[2.35,.06],[-2.25,.06],[-2.95,.6],[-2.9,.95],[-2.4,1.06],[2.4,1.06]],0x2a2923); for(const z of [1.95,1.02,.08,-.88,-1.82]) wbdWheel(B,s*1.46,.46,z,.42,.16); wbdRod(B,.17,[s*1.3,1.5,-.55],[s*1.3,1.5,-1.4],0x36422a,8); }
    const R=(z,a,b,p,q)=>[[-p,a,z],[p,a,z],[q,b,z],[-q,b,z]]; wbdBox(B,1.94,.6,5.6,0,.75,0,u); wbdLoft(B,[R(3,.95,1.05,1.46,1.42),R(1.72,1.05,1.76,1.5,1.12),R(-1.95,1.05,1.76,1.5,1.12),R(-2.98,.95,1.14,1.46,1.34)],f,false);
    wbdHull(B,[[1.2,2.08,.5,.26,4],[.8,2.12,.86,.37,4],[0,2.15,.98,.41,4],[-.75,2.13,.86,.38,4],[-1.35,2.1,.6,.3,4]],f,16); hsmStack(B,[[2.45,.3,.3,-.35,-.25],[2.72,.28,.28,-.35,-.25]],0x36422a,10); wbdBox(B,.6,.42,.3,0,2.12,1.25,0x364229); wbdRod(B,.085,[0,2.14,1.3],[0,2.17,4.7],0x2d3524,8); },
  aa(B){ const c=0x45502f; for(const [x,z] of [[0,1],[1,0]]) wbdBox(B,x? 3.2 : .2,.16,x? .2 : 3.6,0,.34,0,c); for(const s of [-1,1]) for(const z of [-1.5,1.5]) wbdWheel(B,s*.8,.36,z,.36,.16); hsmStack(B,[[.4,.5,.5],[.75,.42,.42]],0x39432a,10); for(const [x,z,k] of [[-1.7,-.6,.1],[1.6,-.9,.1],[-.9,-2,.15]]) hsmMan(B,x,0,z,k,0x776a47,0x47523a); wbdBox(B,.5,.34,.9,2.1,.17,.5,0x4d5a34); wbdBox(B,.5,.34,.9,2.3,.17,-.6,0x4d5a34); },
  aatop(B){ const c=0x45502f; wbdBox(B,1.1,.1,1.4,0,.8,-.1,c); wbdBox(B,.34,.44,.9,0,1.25,-.15,0x39432a); wbdRod(B,.07,[0,1.35,.2],[0,3.1,2.2],0x2c3126,8); wbdRod(B,.12,[0,2.9,1.97],[0,3.14,2.24],0x2c3126,8); for(const s of [-1,1]){ wbdBox(B,.5,.7,.05,s*.42,1.3,.42,c); hsmStack(B,[[.86,.2,.16,s*.55,-.45],[1.2,.23,.16,s*.55,-.45],[1.42,.16,.12,s*.55,-.45]],0x776a47); hsmStack(B,[[1.42,.1,.1,s*.55,-.45],[1.6,.15,.16,s*.55,-.45],[1.74,.06,.06,s*.55,-.45]],0x47523a); } },
  gun(B){ const c=0x4d5a3c; for(const s of [-1,1]){ wbdWheel(B,s*.62,.42,0,.42,.14); wbdRod(B,.05,[s*.14,.5,-.1],[s*.75,.1,-2.2],c,6); wbdBox(B,.52,.72,.05,s*.34,.86,.24,c); } wbdBox(B,.26,.26,.9,0,.86,-.15,0x3a452e); wbdRod(B,.05,[0,.9,.2],[0,.96,1.8],0x2b3024,8); },
  bags(B){ for(let l=0;l<2;l++) for(let i=0;i<13;i++){ const a=(i+(l? .5 : 0))/12*Math.PI*1.15-Math.PI*.075, r=2.7; if(l && i>11) continue; const x=Math.cos(a)*r, z=Math.sin(a)*r; hsmStack(B,[[l*.24,.3,.22,x,z],[l*.24+.12,.36,.27,x,z],[l*.24+.24,.28,.2,x,z]],(i+l)%3? 0x9a8c68 : 0x8a7c5a,7); } },
  span(B){ const L=HSM_SPAN; for(const z of [-2.2,2.2]) wbdLoft(B,[-3.5,-2.95,-1.8,1.8,2.95,3.5].map((x,i)=>{ const k=[.25,.7,1,1,.7,.25][i]; return [[x,.78,z-.9*k],[x,.78,z+.9*k],[x,.08+.4*(1-k),z+.62*k],[x,.08+.4*(1-k),z-.62*k]]; }),()=>0x39442f,false); for(let i=0;i<14;i++) wbdBox(B,3.5,.12,L/14-.05,0,.98,-L/2+(i+.5)*L/14,i&1? 0x8d7a56 : 0x7a6848); for(const s of [-1,1]) wbdBox(B,.16,.2,L,s*1.67,1.12,0,0x665638); } };
function hsmGeo(k){ if(!HSM.geo[k]){ const B={ p:[], n:[], c:[] }; HSM_MODEL[k](B); const g=wbdGeo(new THREE.BufferGeometry(),B); g.userData.shared=true; HSM.geo[k]=g; } return HSM.geo[k]; }
function hsmBurnt(){ return HSM.burnt||(HSM.burnt=Object.assign(new THREE.MeshLambertMaterial({ vertexColors:true, color:0x3a332d }),{ userData:{ shared:true } })); }
function hsmMesh(k, x, y, z, h){ const m=new THREE.Mesh(hsmGeo(k),wbdSkin()); m.userData.hist=true; m.castShadow=!IS_TOUCH; m.position.set(x,y,z); m.rotation.set(0,Math.PI/2-h,0,'YXZ'); scene.add(m); return m; }

/* ---------- dráhy ---------- */
function hsmPath(P){ const L=[]; let s=0; for(const p of P){ const l=L[L.length-1]; if(l){ const d=Math.hypot(p.x-l.x,p.z-l.z); if(d<.5) continue; s+=d; } L.push({ x:p.x, z:p.z, s }); } const o={ L, len:s, U:[], br:null, b0:0, b1:0, stop:s }; HSM.paths.push(o); return o; }
function hsmPt(P, s, o){ const L=P.L; let a=0, b=L.length-1; if(s<=0) b=1; else if(s>=P.len) a=b-1; else while(b-a>1){ const m=(a+b)>>1; if(L[m].s<=s) a=m; else b=m; } const A=L[a], B=L[b], k=(s-A.s)/((B.s-A.s)||1); o.x=A.x+(B.x-A.x)*k; o.z=A.z+(B.z-A.z)*k; return o; }
const _hsA={ x:0, z:0 }, _hsB={ x:0, z:0 }, _hsC={ x:0, z:0, h:0 }, _hsV=new THREE.Vector3(), _hsM=new THREE.Matrix4(), _hsQ=new THREE.Quaternion(), _hsE=new THREE.Euler(), _hsS=new THREE.Vector3(1,1,1), _hsK=new THREE.Color();
function hsmAt(P, s){ hsmPt(P,s-2.4,_hsA); hsmPt(P,s+2.4,_hsB); hsmPt(P,s,_hsC); _hsC.h=Math.atan2(_hsB.z-_hsA.z,_hsB.x-_hsA.x); return _hsC; }
// výška na dráhe: na moste mostovka, pri brehoch nábeh
function hsmY(P, s, x, z){ const g=groundH(x,z)+ROAD_Y, B=P && P.br; if(!B || s<P.b0-10 || s>P.b1+10) return g; if(s>=P.b0 && s<=P.b1) return B.y; const k=(s<P.b0? P.b0-s : s-P.b1)/10; return Math.max(g,B.y+(g-B.y)*k); }
// trasa po cestách starej mapy cez dané body
function hsmRoad(P){ const G=HSM.G||(HSM.G=buildRoadGraph(r=>r.hist===1 && r.hw!=='track')), O=[]; for(let i=1;i<P.length;i++){ const R=roadRoute(P[i-1],P[i],G); if(R) for(const n of R.n) O.push({ x:G.X[n], z:G.Z[n] }); } return O.length>1? O : P; }

/* ---------- vozidlá ---------- */
function hsmUnit(kind, P, s, o){
  o=o||{}; const K=HSM_KIND[kind], U={ kind, K, P, s:s||0, o0:o.o||0, o:o.o||0, hp:K.hp, dead:false, men:K.men||0, cd:1+Math.random()*2, F:K.fl? { cd:1+Math.random()*2, n:0, ex:0, ey:0, ez:0 } : null, x:o.x||0, z:o.z||0, y:0, h:o.h||0, tilt:0, sink:0, mv:false, on:o.on||null };
  U.g=hsmMesh(kind,0,0,0,0); if(kind==='aa'){ U.top=hsmMesh('aatop',0,0,0,0); }
  U.T={ x:0, y:0, z:0, h:0, hl:K.hl, hw:K.hw, ht:K.ht, side:'enemy', mk:'gnd', mkc:K.mkc, name:K.name, hit:(dmg,at,dir,R)=>{ if(U.dead) return; U.hp-=dmg*(dmg<3 && !(R && R.kind==='bomb') && K.mg? K.mg : 1); if(U.men && !P.br) hsmBail(U); if(U.hp<=0) hsmKill(U); } }; ARMS.targets.add(U.T); HSM.U.push(U); if(P) P.U.push(U); hsmPose(U); return U;
}
function hsmColumn(P, L, s0, o){ let s=s0; return L.map((k,i)=>{ const U=hsmUnit(k,P,s,o); s-=HSM_KIND[k].gap+3; return U; }); }
function hsmPose(U){
  const P=U.P; if(P){ const q=hsmAt(P,U.s), c=Math.cos(q.h), n=Math.sin(q.h); U.x=q.x-n*U.o; U.z=q.z+c*U.o; U.h=q.h; } const c=Math.cos(U.h), n=Math.sin(U.h), l=U.K.hl*.8; U.y=P? hsmY(P,U.s,U.x,U.z) : groundH(U.x,U.z);
  const yf=P? hsmY(P,U.s+l,U.x+c*l,U.z+n*l) : U.y, yb=P? hsmY(P,U.s-l,U.x-c*l,U.z-n*l) : U.y; U.g.position.set(U.x,Math.max(U.y,(yf+yb)/2)-U.sink,U.z); U.g.rotation.set(Math.atan2(yb-yf,2*l),Math.PI/2-U.h,U.tilt,'YXZ'); if(U.top && !U.dead){ U.top.position.set(U.x,U.y,U.z); } const v=U.mv? U.K.v : 0; Object.assign(U.T,{ x:U.x, y:U.y-.1, z:U.z, h:U.h, vx:c*v, vz:n*v });
}
function hsmUnitStep(U, dt){
  const K=U.K, P=U.P; if(U.dead){ if(U.sinks && U.sink<2.6){ U.sink+=dt*.9; U.tilt+=dt*.12; hsmPose(U); } return; } U.mv=false;
  if(P){ let lim=P.br? P.len+5 : P.stop; for(const W of P.U) if(W!==U && !W.dead && !W.gone && W.s>U.s && W.s-K.gap<lim) lim=W.s-K.gap; if(P.br) for(const Q of P.br.spans) if(Q.dead){ const g=P.b0+(Q.i*HSM_SPAN)-K.hl-1; if(U.s<=g+1 && g<lim) lim= U.s>P.b0-K.hl-3? g : Math.min(g,P.b0-K.hl-6); }
    let to=U.o0; if(!P.br) for(const W of P.U) if(W.dead){ const d=W.s-U.s; if(d>-5 && d<20 && Math.abs(W.o-U.o0)<2.6) to=W.o+(W.o>.2? -4 : 4); } U.o+=Math.max(-2.4*dt,Math.min(2.4*dt,to-U.o));
    if(lim-U.s>.05){ U.s+=Math.min(K.v*dt,lim-U.s); U.mv=lim-U.s>.3; } hsmPose(U); if(P.br && U.s>=P.len-1){ HSM.passed++; hsmFree(U); return; } if(HSM.post && P.post===HSM.post && !U.mv && U.s>P.stop-90) hsmAttack(U,dt); }
  if(U.F) hsmFlak(U,dt);
}
// kolóna na dostrel strieľa po obrane pri ceste
function hsmAttack(U, dt){ if(state!=='drive' || U.F) return; U.cd-=dt; if(U.cd>0) return; U.cd=1.3+Math.random()*.8; const A=HSM.post, y=U.y+1.3; _hsV.set(A.x+(Math.random()-.5)*9-U.x,A.y+.9-y,A.z+(Math.random()-.5)*9-U.z).normalize(); armsFire({ x:U.x, y, z:U.z, d:_hsV, v:560, g:0, dmg:1.1, own:'enemy', spr:.006, life:1.4, col:0xffb090, len:12, who:U.K.name, car:4 }); armsFlash(U.x+Math.cos(U.h)*2,y,U.z+Math.sin(U.h)*2,.9,.05); armsSound('mg',U.x,U.z,.9); }
function hsmFlak(U, dt){
  const F=U.F, C=U.K.fl; if(!wbdOn() || state!=='drive') return; const px=car.x, py=car.y+WBD.P.gear, pz=car.z, x0=U.x, y0=U.y+C.up, z0=U.z, D=Math.hypot(px-x0,py-y0,pz-z0); if(U.top) U.top.rotation.set(0,Math.atan2(px-x0,pz-z0),0); F.cd-=dt; if(D>C.r || WBD.gnd || F.cd>0) return;
  if(F.n<=0){ F.n=C.n; F.cd=C.pause*(.7+Math.random()*.7); const e=C.err*D; F.ex=(Math.random()-.5)*2*e; F.ey=(Math.random()-.5)*2*e; F.ez=(Math.random()-.5)*2*e; return; } F.n--; F.cd=C.rate;
  const t=D/C.v; _hsV.set(px+WBD.vd.x*WBD.V*t+F.ex-x0,py+WBD.vd.y*WBD.V*t+F.ey-y0,pz+WBD.vd.z*WBD.V*t+F.ez-z0); const L=_hsV.length(); _hsV.divideScalar(L||1); armsFire({ x:x0, y:y0, z:z0, d:_hsV, v:C.v, g:0, own:'enemy', dmg:C.dmg||1, car:C.car, blast:C.blast||0, kind:C.blast? 'flak' : 'gun', spr:C.spr, life:C.blast? Math.max(.25,L/C.v*(.95+Math.random()*.1)) : 1.2, col:C.col, len:12, who:U.K.name }); armsFlash(x0+_hsV.x*2,y0+_hsV.y*2,z0+_hsV.z*2,C.blast? 1.5 : .8,.05); armsSound(C.snd,x0,z0,C.blast? .7 : .8);
}
function hsmKill(U){
  if(U.dead) return; U.dead=true; U.mv=false; HSM.kills++; ARMS.targets.delete(U.T); _hsV.set(U.x,U.y+1,U.z); footBoomFx(_hsV.clone(),U.kind==='t34'? 1.4 : 1); U.g.material=hsmBurnt(); if(U.top){ U.top.material=hsmBurnt(); U.top.rotation.x=.5; } U.tilt=(Math.random()-.5)*.16; if(U.P && U.P.br && U.s>U.P.b0-1.5 && U.s<U.P.b1+1.5){ U.sinks=true; hsmSplash(U.x,U.P.br.y-.7,U.z); } else hsmFire(U.x,U.y+U.K.ht*.6,U.z,U.kind==='t34'? 1.25 : 1);
  if(U.men && !(U.P && U.P.br)) hsmBail(U); hsmPose(U); hsmScare(U.x,U.z,60); if(U.on) U.on(U); if(HSM.onKill) HSM.onKill(U);
}
function hsmFree(U){ U.gone=true; ARMS.targets.delete(U.T); for(const m of [U.g,U.top]) if(m && m.parent) m.parent.remove(m); const i=HSM.U.indexOf(U); if(i>=0) HSM.U.splice(i,1); if(U.P){ const k=U.P.U.indexOf(U); if(k>=0) U.P.U.splice(k,1); } }
function hsmLeft(P){ let n=0; for(const U of P? P.U : HSM.U) if(!U.dead) n++; return n; }

/* ---------- obrana pri ceste (1938) ---------- */
function hsmPost(x, z, h){
  const c=Math.cos(h), n=Math.sin(h), at=(f,s)=>({ x:x+c*f-n*s, z:z+n*f+c*s }), A={ x, z, h, y:groundH(x,z), hp:100, guns:[], ms:[] };
  for(const [f,s] of [[0,-7],[1.5,8]]){ const p=at(f,s), y=groundH(p.x,p.z); A.ms.push(hsmMesh('bags',p.x,y,p.z,h),hsmMesh('gun',p.x,y,p.z,h)); A.guns.push({ x:p.x, y, z:p.z, g:A.ms[A.ms.length-1], cd:1+Math.random()*3 }); for(const q of [[-1.2,-.9],[-1.5,.8],[-3.4,1.9]]){ const m=at(f+q[0],s+q[1]); hsmSoldier({ x:m.x, z:m.z, h, st:'stand', c:0x6d6446 }); } }
  for(const [f,s] of [[-1,-14],[-1.5,-16],[-2,15],[-1,17],[-7,-2],[-8,3]]){ const m=at(f,s); hsmSoldier({ x:m.x, z:m.z, h, st:'stand', c:0x6d6446 }); }
  // vlajka ČSR
  const p=at(-9,-9), y=groundH(p.x,p.z), g=new THREE.Group(); const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,6.4,8),new THREE.MeshLambertMaterial({ color:0x8a7a5a })); pole.position.y=3.2; g.add(pole); const t=new THREE.CanvasTexture(texCanvas(192,128,(q,w,H)=>{ q.fillStyle='#f4f1e8'; q.fillRect(0,0,w,H/2); q.fillStyle='#b8242c'; q.fillRect(0,H/2,w,H/2); q.fillStyle='#24407c'; q.beginPath(); q.moveTo(0,0); q.lineTo(w/2,H/2); q.lineTo(0,H); q.closePath(); q.fill(); })); const fl=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.6,12,1),new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide })); fl.position.set(1.24,5.5,0); g.add(fl); g.position.set(p.x,y,p.z); g.rotation.y=.6; g.userData.hist=true; scene.add(g); A.ms.push(g); A.flag=fl;
  A.T={ x, y:A.y, z, h, hl:3, hw:11, ht:1.8, side:'friend', mk:'gnd', name:'naša čata', hit:dmg=>{ A.hp-=dmg; } }; ARMS.targets.add(A.T); HSM.post=A; return A;
}
function hsmPostStep(A, dt){
  const p=A.flag.geometry.attributes.position, t=HSM.t; for(let i=0;i<p.count;i++){ const u=(p.getX(i)+1.2)/2.4; p.setZ(i,Math.sin(u*7-t*5)*.16*u); } p.needsUpdate=true; if(state!=='drive' || A.hp<=0) return;
  for(const G of A.guns){ G.cd-=dt; if(G.cd>0) continue; let b=null, bd=620; for(const U of HSM.U){ if(U.dead || U.kind==='aa') continue; const d=Math.hypot(U.x-G.x,U.z-G.z); if(d<bd){ bd=d; b=U; } } if(!b){ G.cd=1; continue; } G.cd=3+Math.random()*2.2; const y=G.y+.95, a=Math.atan2(b.z-G.z,b.x-G.x); G.g.rotation.y=Math.PI/2-a; _hsV.set(b.x-G.x,b.y+.9-y,b.z-G.z).normalize(); const x=G.x+Math.cos(a)*2, z=G.z+Math.sin(a)*2; armsFire({ x, y, z, d:_hsV, v:720, g:0, own:'friend', dmg:4.5, spr:.012, life:1.6, col:0xfff0b0, len:14 }); armsFlash(x,y,z,1.4,.06); armsPuff(x,y,z,0xb8b0a0,.6,2.6,.9,.5,.5); armsSound('cannon',G.x,G.z,.8); }
}

/* ---------- pontónový most (1945) ---------- */
// x,z = bod nad riekou, (dx,dz) smer prechodu; dĺžka sa zmeria podľa hladiny
function hsmBridgeAt(x, z, dx, dz){ const wet=s=>waterLevelAt(x+dx*s,z+dz*s)!==null; let c=0; for(let k=0;k<=50;k+=2){ if(wet(k)){ c=k; break; } if(wet(-k)){ c=-k; break; } } let a=c, b=c; while(a>-90 && wet(a-2)) a-=2; while(b<90 && wet(b+2)) b+=2; const m=(a+b)/2, n=Math.ceil((b-a+5)/HSM_SPAN), lv=waterLevelAt(x+dx*c,z+dz*c); return { x:x+dx*m, z:z+dz*m, dx, dz, h:Math.atan2(dz,dx), n, L:n*HSM_SPAN, lv:lv===null? groundH(x,z) : lv }; }
function hsmBridge(Q){
  const B=Object.assign({ spans:[], cut:false, y:Q.lv+.74+ROAD_Y },Q); for(let i=0;i<B.n;i++){ const s=-B.L/2+(i+.5)*HSM_SPAN, x=B.x+B.dx*s, z=B.z+B.dz*s, g=hsmMesh('span',x,B.lv-.3,z,B.h), S={ i, x, z, hp:34, g, dead:false, t:0 }; S.T={ x, y:B.lv-.2, z, h:B.h, hl:HSM_SPAN/2, hw:2.8, ht:1.4, side:'enemy', mk:null, hit:(dmg,at,dir,R)=>{ if(S.dead) return; S.hp-= R && R.kind==='bomb'? dmg : dmg*.05; if(S.hp<=0) hsmSpanDown(B,S); } }; ARMS.targets.add(S.T); B.spans.push(S); }
  B.T={ x:B.x, y:B.lv, z:B.z, h:B.h, hl:.1, hw:.1, ht:.1, side:'enemy', mk:'gnd', mkc:'#ff5a3a', name:'pontónový most', pri:true, hit(){} }; ARMS.targets.add(B.T); HSM.br.push(B); return B;
}
function hsmSpanDown(B, S){
  S.dead=true; ARMS.targets.delete(S.T); hsmSplash(S.x,B.lv,S.z); hsmSplash(S.x+B.dz*3,B.lv,S.z-B.dx*3); for(const U of HSM.U) if(!U.dead && U.P && U.P.br===B && U.s>U.P.b0+S.i*HSM_SPAN-2.5 && U.s<U.P.b0+(S.i+1)*HSM_SPAN+2.5) hsmKill(U);
  if(!B.cut && B.spans.filter(s=>s.dead).length>=HSM_CUT){ B.cut=true; ARMS.targets.delete(B.T); if(B.on) B.on(B); }
}
function hsmSplash(x, y, z){ for(let i=0;i<5;i++) armsPuff(x+(Math.random()-.5)*4,y+1+i*1.6,z+(Math.random()-.5)*4,0xdfe9ec,1.4,5+i,1.1+i*.12,5-i*.4,.75); }
function hsmBridgeStep(B, dt){ for(const S of B.spans) if(S.dead && S.t<1){ S.t=Math.min(1,S.t+dt*.55); const k=S.i&1? 1 : -1; S.g.position.y=B.lv-.3-S.t*.95; S.g.rotation.set(k*S.t*.16,Math.PI/2-B.h+k*S.t*.2,k*S.t*.3,'YXZ'); } }

/* ---------- vojaci ---------- */
function hsmMenInit(){
  if(HSM.inf) return; const mk=k=>{ const B={ p:[], n:[], c:[] }; hsmMan(B,0,0,0,k,0xffffff,0x545a45,true);
    // farba uniformy vojaka (instanceColor) násobí celý model – tvár, nohy a prilba sa ňou vopred vydelia, inak by boli čierne
    for(let i=0;i<B.c.length;i+=3) if(B.c[i]<.999){ B.c[i]/=.416; B.c[i+1]/=.396; B.c[i+2]/=.282; }
    const m=new THREE.InstancedMesh(wbdGeo(new THREE.BufferGeometry(),B),new THREE.MeshLambertMaterial({ vertexColors:true }),150); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(450),3).setUsage(THREE.DynamicDrawUsage); m.count=0; m.frustumCulled=false; m.userData.hist=true; scene.add(m); return m; }; HSM.inf=[mk(1),mk(-1)];
}
// o: { x, z, h, st:'stand' } alebo { P, s, o, st:'march' }
function hsmSoldier(o){ hsmMenInit(); if(HSM.men.length>=150) return null; const M=Object.assign({ P:null, s:0, o:0, o0:0, to:0, x:0, y:0, z:0, h:0, st:'march', t:0, ph:Math.random()*6.28, c:0x6a6548, ly:0 },o); M.o0=M.to=M.o; HSM.men.push(M); return M; }
function hsmPlatoon(P, s, n, c){ for(let i=0;i<n;i++) hsmSoldier({ P, s:s-(i>>1)*1.7, o:(i&1? 1 : -1)*(2.7+Math.random()*.3), c }); }
// z auta vyskočí pechota a uteká do poľa
function hsmBail(U){ const n=U.men; U.men=0; if(!U.P) return; for(let i=0;i<n;i++){ const s=(i&1? 1 : -1), M=hsmSoldier({ P:U.P, s:U.s-1.5+Math.random()*2-(i>>1), o:U.o+s*1.4, st:'run', c:0x6a6548 }); if(M){ M.o0=M.to=s*(16+Math.random()*20); M.t=26+Math.random()*10; } } if(!HSM.bail++ && HSM.onBail) HSM.onBail(); }
function hsmScare(x, z, r){ for(const M of HSM.men) if(M.P && M.st!=='run' && Math.hypot(M.x-x,M.z-z)<r){ M.st='run'; M.t=14+Math.random()*8; const s=M.o0>=0? 1 : -1; M.to=s*Math.max(Math.abs(M.o0),11+Math.random()*14); } }
function hsmMenStep(dt){
  const N=[0,0]; if(HSM.men.length) hsmMenInit(); if(!HSM.inf) return; const live=state==='drive' || state==='cine', V=5;
  for(const M of HSM.men){ let sp=0; if(live && M.P){ if(M.st==='run'){ const d=M.to-M.o; if(Math.abs(d)>.3){ M.o+=Math.sign(d)*Math.min(Math.abs(d),V*dt); M.h=hsmAt(M.P,M.s).h+Math.sign(d)*1.35; sp=2.6; } else { M.st='lie'; } } else if(M.st==='lie'){ M.t-=dt; if(M.t<=0 && Math.abs(M.o0)<8){ M.st='back'; M.to=M.o0; } } else if(M.st==='back'){ const d=M.to-M.o; if(Math.abs(d)>.2){ M.o+=Math.sign(d)*Math.min(Math.abs(d),1.6*dt); M.h=hsmAt(M.P,M.s).h+Math.sign(d)*1.2; sp=1.2; } else M.st='march'; } else if(M.st==='march'){ if(M.s<M.P.stop+40){ M.s+=1.45*dt; sp=1.15; } M.h=hsmAt(M.P,M.s).h; } const q=hsmAt(M.P,M.s); M.x=q.x-Math.sin(q.h)*M.o; M.z=q.z+Math.cos(q.h)*M.o; }
    M.ph+=dt*sp*4.6; const lie=M.st==='lie'; M.ly+=((lie? 1 : 0)-M.ly)*Math.min(1,dt*7); const g=groundH(M.x,M.z), k=Math.sin(M.ph)>0? 0 : 1, m=HSM.inf[k], i=N[k]++; _hsQ.setFromEuler(_hsE.set(M.ly*1.5,Math.PI/2-M.h,0,'YXZ')); m.setMatrixAt(i,_hsM.compose(_hsV.set(M.x,g+M.ly*.16+Math.abs(Math.cos(M.ph))*.04*(sp? 1 : 0),M.z),_hsQ,_hsS)); m.setColorAt(i,_hsK.setHex(M.c)); }
  for(let k=0;k<2;k++){ const m=HSM.inf[k]; m.count=N[k]; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; }
}

/* ---------- dym, prach a krátery ---------- */
const HSM_PTS=520;
function hsmFire(x, y, z, k){ HSM.src.push({ x, y, z, k, t:0, a:Math.random()*6 }); if(HSM.src.length>18) HSM.src.shift(); }
function hsmSmoke(dt){
  if(!HSM.smk){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(HSM_PTS*3),3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(HSM_PTS*3),3).setUsage(THREE.DynamicDrawUsage));
    const m=new THREE.ShaderMaterial({ uniforms:{ map:{ value:jetPuffTex() }, k:{ value:1 }, fc:{ value:new THREE.Color() }, fn:{ value:1 }, ff:{ value:2 } }, transparent:true, depthWrite:false,
      vertexShader:'attribute vec3 aS; varying vec2 vS; varying float vD; uniform float k; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(700.,aS.x*k/max(1.,-p.z)); vS=aS.yz; vD=-p.z; }',
      fragmentShader:'uniform sampler2D map; uniform vec3 fc; uniform float fn,ff; varying vec2 vS; varying float vD; void main(){ float a=texture2D(map,gl_PointCoord).a*vS.x; if(a<.008) discard; float f=smoothstep(fn,ff,vD); vec3 c= vS.y<.6? vec3(vS.y)*vec3(1.,.96,.92) : vec3(vS.y)*vec3(1.,.93,.8); gl_FragColor=vec4(mix(c,fc,f),a*(1.-f*.55)); }' }); m.userData.glow=true; m.userData.shared=true;
    const P=HSM.smk=new THREE.Points(g,m); P.frustumCulled=false; P.renderOrder=7; P.userData.hist=true; scene.add(P); }
  const P=HSM.smk, p=P.geometry.attributes.position.array, a=P.geometry.attributes.aS.array, U=P.material.uniforms; let n=0; const put=(x,y,z,s,al,sh)=>{ if(n>=HSM_PTS) return; const i=n*3; p[i]=x; p[i+1]=y; p[i+2]=z; a[i]=s; a[i+1]=al; a[i+2]=sh; n++; };
  for(const S of HSM.src){ S.t+=dt; const N=20, L=9.5, on=Math.min(1,S.t/2.5), low=S.t>150? Math.max(.25,1-(S.t-150)/60) : 1; for(let i=0;i<N;i++){ const b=S.t/L+i/N, u=b-Math.floor(b), born=S.t-u*L; if(born<0) continue; const w=S.a+Math.floor(b)*2.4+i*1.7; put(S.x+Math.cos(w)*u*2.4+WATER_WIND[0]*u*u*34*S.k,S.y+Math.pow(u,.8)*44*S.k*low,S.z+Math.sin(w)*u*2.4+WATER_WIND[1]*u*u*34*S.k,(2.2+u*15)*S.k,Math.min(1,u*9)*Math.pow(1-u,1.15)*.66*on*low,.07+.26*u); } if(S.t<26 && state==='drive' && (S.f=(S.f||0)-dt)<=0){ S.f=.14; armsPuff(S.x+(Math.random()-.5)*1.4,S.y-.2,S.z+(Math.random()-.5)*1.4,0xff9238,.8,1.9,.32,1.6,.85); } }
  for(const V of HSM.U){ if(!V.mv || !V.P) continue; for(let i=0;i<4;i++){ const u=((HSM.t*.55+i/4+V.K.gap*.13)%1), s=V.s-V.K.hl-u*9; if(s<0 || V.P.br && s>V.P.b0-12 && s<V.P.b1+8) continue; const q=hsmPt(V.P,s,_hsA); put(q.x,groundH(q.x,q.z)+.7+u*2.2,q.z,2+u*5.5,.34*Math.min(1,u*5)*(1-u),.78); } }
  P.geometry.setDrawRange(0,n); P.geometry.attributes.position.needsUpdate=true; P.geometry.attributes.aS.needsUpdate=true; P.visible=n>0; U.k.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360)); if(scene.fog){ U.fc.value.copy(scene.fog.color); U.fn.value=scene.fog.near; U.ff.value=scene.fog.far; }
}
function hsmCrater(x, z){
  if(!HSM.cr){ HSM.cr={ i:0, L:[] }; const g=new THREE.PlaneGeometry(1,1); g.rotateX(-Math.PI/2); const m=new THREE.MeshBasicMaterial({ map:jetPuffTex(), color:0x1d1712, transparent:true, opacity:.85, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }); m.userData.glow=true; for(let i=0;i<24;i++){ const c=new THREE.Mesh(g,m); c.visible=false; c.renderOrder=4; c.userData.hist=true; scene.add(c); HSM.cr.L.push(c); } }
  if(waterLevelAt(x,z)!==null) return; const c=HSM.cr.L[HSM.cr.i++%24], e=2.5, hx=groundH(x+e,z)-groundH(x-e,z), hz=groundH(x,z+e)-groundH(x,z-e), s=7+Math.random()*3; c.position.set(x,groundH(x,z)+.16,z); c.scale.set(s,1,s); c.rotation.set(Math.atan2(hz,2*e),0,-Math.atan2(hx,2*e)); c.visible=true;
}

/* ---------- lietadlo do filmovej scény ---------- */
function hsmFly(key, x, y, z, h, n){ const L=[]; for(let i=0;i<(n||1);i++){ const M=wbdModel(key); M.g.userData.hist=true; if(M.gear) M.gear.visible=false; scene.add(M.g); L.push({ M, f:-i*13, s:i? (i&1? 13 : -13) : 0, u:i? -2 : 0 }); } return HSM.fly={ L, x, y, z, h, v:62, t:0, cam:[13,9,1.5] }; }
function hsmFlyStep(F, dt){ F.t+=dt; F.x+=Math.cos(F.h)*F.v*dt; F.z+=Math.sin(F.h)*F.v*dt; const c=Math.cos(F.h), n=Math.sin(F.h); for(const A of F.L){ const g=A.M.g, b=Math.sin(F.t*.9+A.f)*.05; g.position.set(F.x+c*A.f-n*A.s,F.y+A.u+Math.sin(F.t*1.1+A.f)*.35,F.z+n*A.f+c*A.s); g.rotation.set(-.02,Math.PI/2-F.h,b,'YXZ'); wbdPropStep(A.M,40,dt,(F.t*37)%6.283); } const K=STO.cine; if(K && K.cam && F.on){ const q=F.cam, f=q[0]-F.t*1.1, s=q[1]; K.cam.p.set(F.x+c*f-n*s,F.y+q[2]+F.t*.12,F.z+n*f+c*s); K.cam.p2=null; K.cam.q.set(F.x-c*2,F.y+.2,F.z-n*2); K.cam.q2=null; } }
function hsmFlyOff(){ const F=HSM.fly; HSM.fly=null; if(F) for(const A of F.L) if(A.M.g.parent) A.M.g.parent.remove(A.M.g); }

/* ---------- krok, mapa, upratanie ---------- */
function hsmUpdate(dt){
  if(!HSM.on) return; const live=state==='drive' || state==='cine'; if(live){ HSM.t+=dt; for(const U of HSM.U.slice()) hsmUnitStep(U,dt); if(HSM.post) hsmPostStep(HSM.post,dt); for(const B of HSM.br) hsmBridgeStep(B,dt); if(HSM.fly) hsmFlyStep(HSM.fly,dt); }
  for(const R of ARMS.R) if(R.kind==='bomb' && !HSM.bm.includes(R)) HSM.bm.push(R); for(const R of HSM.bm.slice()) if(R.dead || R.t>R.life){ HSM.bm.splice(HSM.bm.indexOf(R),1); if(R.p.y<groundH(R.p.x,R.p.z)+3) hsmCrater(R.p.x,R.p.z); hsmScare(R.p.x,R.p.z,55); }
  if(live && WBD.fire && WBD.agl<260 && (HSM.sc=(HSM.sc||0)-dt)<=0){ HSM.sc=.25; hsmScare(car.x+WBD.vd.x*170,car.z+WBD.vd.z*170,75); } hsmMenStep(live? dt : 0); hsmSmoke(live? dt : 0);
}
function hsmMapDraw(dot, big){ if(!HSM.on) return; const r=big? 4 : 3.4; for(const B of HSM.br) dot(B.x,B.z,B.cut? '#6a6a6a' : '#ff8a1a',r+2.5,!B.cut); if(HSM.post) dot(HSM.post.x,HSM.post.z,'#2f7fd0',r+2.5,true); for(const U of HSM.U) dot(U.x,U.z,U.dead? '#5a5048' : '#d8261c',U.dead? r-1 : r); for(const E of WBD.foes) if(!E.dead) dot(E.x,E.z,'#ff2ad0',r+1,true); }
function hsmClear(){
  if(!HSM.on) return; HSM.on=false; hsmFlyOff(); for(const U of HSM.U.slice()) hsmFree(U); if(HSM.post){ for(const m of HSM.post.ms) if(m.parent) m.parent.remove(m); HSM.post=null; } for(const p of HSM.posts||[]) for(const m of p.ms) if(m.parent) m.parent.remove(m); HSM.posts=null; for(const B of HSM.br) for(const S of B.spans) if(S.g.parent) S.g.parent.remove(S.g);
  HSM.br.length=HSM.men.length=HSM.src.length=HSM.paths.length=HSM.bm.length=0; HSM.onKill=HSM.onBail=null; HSM.kills=HSM.passed=HSM.bail=0; if(HSM.inf) for(const m of HSM.inf) m.count=0; if(HSM.smk) HSM.smk.visible=false; if(HSM.cr) for(const c of HSM.cr.L) c.visible=false; if(HSM.card) HSM.card.classList.remove('on');
}
function hsmStart(){ hsmClear(); HSM.on=true; HSM.t=0; HSM.kills=HSM.passed=HSM.bail=0; }

/* ---------- karta „ako to bolo naozaj“ ---------- */
async function hsmCard(C, txt){
  let e=HSM.card; if(!e){ const st=document.createElement('style'); st.textContent='#hsmCard{position:fixed;inset:0;z-index:61;display:none;align-items:center;justify-content:center;background:#17130d;color:#e8dcc0;text-align:center;padding:6vh 8vw;box-sizing:border-box}#hsmCard.on{display:flex}#hsmCard div{max-width:720px}#hsmCard h2{font:italic 700 34px/1.2 Georgia,serif;margin:0 0 18px;color:#f0c96a}#hsmCard p{font:400 20px/1.6 Georgia,serif;margin:0 0 20px}#hsmCard small{font:500 13px/1.5 system-ui,sans-serif;color:#a99a78}body.touch #hsmCard h2{font-size:22px;margin-bottom:8px}body.touch #hsmCard p{font-size:15px;margin-bottom:10px}'; document.head.appendChild(st); e=HSM.card=document.createElement('div'); e.id='hsmCard'; document.body.appendChild(e); }
  await C.fade(true); e.innerHTML='<div><h2>Ako to bolo naozaj</h2><p>'+txt+'</p><small>Mapa: reambulované III. vojenské mapovanie (1920 – 1934), ZBGIS · '+(IS_TOUCH? 'ťukni – ďalej' : 'Enter – ďalej')+'</small></div>'; e.classList.add('on'); C.K.next=false; let t=0; try{ await C.until(dt=>(t+=dt)>22 || C.K.next); }finally{ e.classList.remove('on'); }
}

/* ================= 1938 ================= */
const HSM_38={ A:{ post:[-395,2712,.635], road:[{ x:2350,z:5900 },{ x:1720,z:4640 },{ x:400,z:3430 },{ x:-385,z:2705 }] }, B:{ post:[2850,440,.53], road:[{ x:4480,z:1808 },{ x:4020,z:1705 },{ x:3350,z:740 },{ x:2850,z:440 }] } };
function hsm38Column(S, D, kinds, s0){ const A=hsmPost(...D.post), P=hsmPath(hsmRoad(D.road)); P.post=A; P.stop=Math.max(200,P.len-235); hsmColumn(P,kinds,s0,{ o:.9 }); hsmPlatoon(P,s0+34,12,0x6a6548); return P; }
// chráni obranu: vráti true, keď je kolóna zničená
async function hsm38Fight(S, P, txt){
  const A=P.post, n0=hsmLeft(P); S.obj(txt,IS_TOUCH? 'Joystick riadi · STREĽBA guľomety · BOMBA bomby' : 'W/S výškovka · A/D krídelká · Q/E smerovka · ľavé tlačidlo guľomety · pravé alebo B bomba'); let tip=0;
  const off=S.step(dt=>{ const n=hsmLeft(P); tip+=dt; S.bar('Naša čata pri ceste',A.hp/100); if(tip>14) S.sub('Zničené: '+(n0-n)+' z '+n0); }); const ko=S.failIf(()=>A.hp<=0,'Kolóna prerazila obranu');
  await S.until(()=>hsmLeft(P)===0); off(); ko(); S.bar(); S.sub('');
}
async function hsm38In(x, z, h, alt){ await histEnter(1938,[x,z]); hsmStart(); DN.t=60; stoDrive('b534',x,z,h); wbdAir(alt||340); }
STO_MIS.push({ id:'rok38', name:'Rozkaz som nepočul', act:'NOVEMBER 1938', a:5, ic:'🛩️', mk:'D', wn:'Dedo', pl:'lavička pred panelákom', spot:()=>stiTalkSpot(), hist:1938, own:true, need:['kurier'], info:'Dvojplošník Avia B-534 proti kolónam, ktoré postupujú na Levice. Na mape z tridsiatych rokov.', ph:[
  { at:async S=>{ await histEnter(1938,[505,-421]); await histTiles(1500,4400,800); await hsm38In(900,1300,1.2); S.d.P=hsm38Column(S,HSM_38.A,['truck','tankette','truck','mgcar','truck','tankette','truck','truck'],1500); },
    run:async S=>{ const P=S.d.P; await S.scene(async C=>{ C.K.hideCar=true;
        C.at(505,-421,0).shot([-230,250,78],[10,-30,4],{ p2:[-120,300,58], q2:[20,-60,8], t:15, fov:44 }); await C.say('dedo','Písal sa november tridsaťosem. Levice mali jedno námestie, jeden hrad a toľko áut, že si ich zrátal na prstoch.',{ vo:true }); await C.say('hero','Dedo, to mi rozprávaš zakaždým, keď opravujem prevodovku.',{ vo:true });
        const U=P.U[0]; C.at(U.x,U.z,U.h).shot([96,-13,3.2],[14,0,1.6],{ p2:[92,-11,2.8], q2:[22,0,1.6], t:14, fov:21, fov2:17 }); await C.say('dedo','Po Viedenskej arbitráži mala mesto obsadiť maďarská armáda. Naši dostali rozkaz stiahnuť sa.',{ vo:true });
        const A=P.post; C.at(A.x,A.z,A.h).shot([-25,-15,4.6],[8,0,2.4],{ p2:[-22,-5,5], q2:[14,1,2.2], t:11, fov:46 }); await C.say('dedo','Lenže pri ceste ostala jedna čata s dvoma kanónmi. Rozkaz vraj nepočuli.',{ vo:true });
        const F=hsmFly('b534',300,430,1500,-.9,3); F.on=true; C.at(300,1500,-.9).shot([13,9,400],[0,0,400],{ t:14, fov:46 }); await C.say('dedo','Ani ja som ho nepočul. Mal som už naštartovaný motor.',{ vo:true }); await C.say('hero','Dedo, veď ty si bol mechanik.',{ vo:true }); await C.say('dedo','Mechanik s lietadlom je predsa pilot.',{ vo:true }); await C.fade(true); hsmFlyOff(); }); stoFade(false);
      S.call('dedo','Išli po ceste od juhu. Nákladné autá, tančíky, všetko pekne v rade.',{ fx:null }); HSM.onBail=()=>S.call('dedo','Na vojakov som nestrieľal. Keď počuli motor, rozutekali sa do poľa sami.',{ fx:null });
      let half=false; const n=hsmLeft(P), off=S.step(()=>{ if(!half && hsmLeft(P)<=n/2){ half=true; S.call('hero','A koľko ich bolo?',{ fx:null }); S.call('dedo','Desať. Možno dvadsať. Bol prach.',{ fx:null }); } }); await hsm38Fight(S,P,'Zastav kolónu na južnej ceste'); off(); await S.wait(1.5); } },
  { at:async S=>{ await hsm38In(1500,500,.2); }, run:async S=>{ HSM.onBail=null; if(HSM.post) (HSM.posts=HSM.posts||[]).push(HSM.post); const P=hsm38Column(S,HSM_38.B,['tankette','truck','mgcar','tankette','truck','mgcar','truck','tankette','truck'],620);
      S.call('dedo','A vtedy prišla druhá kolóna, od východu.',{ fx:null }); S.call('hero','Pred chvíľou bola len jedna!',{ fx:null }); S.call('dedo','Pred chvíľou si ma ešte počúval.',{ fx:null }); await hsm38Fight(S,P,'Zastav kolónu na východnej ceste'); await S.wait(1.5); } },
  { at:async S=>{ await hsm38In(1300,300,.9,420); }, run:async S=>{ S.obj('Priprav sa','Letí sem niečo od juhu'); S.call('dedo','Potom prileteli tri fiaty.',{ fx:null }); S.call('hero','Autá?',{ fx:null }); await S.call('dedo','Dvojplošníky, ty autičkár.',{ fx:null });
      const a=Math.atan2(car.z+400,car.x-505)||0; let dn=0; for(let i=0;i<3;i++) wbdFoe({ key:'cr32', x:car.x+Math.cos(a+.5)*1500+i*60, y:groundH(car.x,car.z)+430+i*45, z:car.z+Math.sin(a+.5)*1500+i*70, h:a+.5+Math.PI, hp:11, skill:.18+i*.11, dmg:2, name:'CR.32', on:{ down:()=>{ if(++dn===1){ S.call('dedo','Jeden išiel dole. Pilot vyskočil a zakýval mi.',{ fx:null }); S.call('hero','Zakýval?',{ fx:null }); S.call('dedo','Možno päsťou.',{ fx:null }); } } } });
      S.obj('Zostreľ tri stíhačky CR.32','Mier na červenú bodku pred lietadlom'); const off=S.step(()=>S.sub('Zostrelené: '+dn+' z 3 · mier na červenú bodku pred lietadlom')); await S.until(()=>dn>=3); off(); S.obj('Letisko volá, nepočuješ'); await S.wait(3.2);
      await S.scene(async C=>{ C.K.hideCar=true; const F=hsmFly('b534',1250,330,900,Math.atan2(-1321,-745),1); F.on=true; F.cam=[-15,6,3]; C.at(1250,900,0).shot([0,0,300],[1,0,300],{ t:16, fov:50 }); await C.say('dedo','A tak sme ich zastavili.',{ vo:true }); await C.say('hero','Dedo, v učebnici je, že desiateho novembra Levice obsadili.',{ vo:true }); await C.say('dedo','V učebnici áno. Ja som letel deviateho.',{ vo:true });
        await hsmCard(C,'Po Viedenskej arbitráži z 2. novembra 1938 sa československá armáda z prideleného územia stiahla. Maďarská armáda vstúpila do Levíc 10. novembra 1938. Let, ktorý si práve odlietal, sa nikdy nestal.'); hsmFlyOff(); }); } } ] });

/* ================= 1945 ================= */
// prechody: bod na Hrone, smer z ľavého (východného) brehu na pravý, príjazd a odjazd tankov
const HSM_45=[ { b:[-3890,4011,-.64,.77], in:[[-3370,3300],[-3560,3545],[-3745,3800]], out:[[-3985,4165],[-4130,4340],[-4260,4430]], aa:[[-3660,3870],[-3930,3780]] },
  { b:[-3366,5185,-.53,.85], in:[[-2790,4420],[-3010,4700],[-3215,4940]], out:[[-3440,5330],[-3540,5500],[-3620,5640]], aa:[[-3130,5010],[-3330,4830]] },
  { b:[-2964,5444,-.84,.54], in:[[-2110,4900],[-2400,5060],[-2720,5270]], out:[[-3110,5540],[-3260,5640],[-3400,5760]], aa:[[-2700,5400],[-2830,5180]] } ];
function hsm45Pts(D){ const [x,z,a,b]=D.b, l=Math.hypot(a,b), B=hsmBridgeAt(x,z,a/l,b/l), p=s=>({ x:B.x+B.dx*s, z:B.z+B.dz*s }), V=q=>({ x:q[0], z:q[1] }); return { B, P:[...D.in.map(V),p(-B.L/2-26),p(-B.L/2),p(B.L/2),p(B.L/2+26),...D.out.map(V)] }; }
// prieseky v lužnom lese pre príjazdy (musia platiť skôr, než sa dlaždice postavia)
function hsm45Cuts(){ const O=[]; for(const D of HSM_45){ const Q=hsm45Pts(D).P; for(let i=1;i<Q.length;i++){ const a=Q[i-1], b=Q[i], l=Math.hypot(b.x-a.x,b.z-a.z), n=Math.ceil(l/9); for(let k=0;k<=n;k++) O.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n, r:Math.abs(i-4)<2? 17 : 13 }); } for(const [x,z] of D.aa) O.push({ x, z, r:16 }); } return O; }
// back = koľko metrov pred mostom je čelo kolóny
function hsm45Site(k, n, back){
  const D=HSM_45[k], Q=hsm45Pts(D), B=hsmBridge(Q.B), P=hsmPath(Q.P); P.br=B; let s=0, e=-1; for(let i=1;i<P.L.length;i++) if(Math.hypot(P.L[i].x-(B.x-B.dx*B.L/2),P.L[i].z-(B.z-B.dz*B.L/2))<.6) e=i; s=P.L[e].s; P.b0=s; P.b1=s+B.L; const K=[]; for(let i=0;i<n;i++) K.push(i%4===3? 'six' : 't34'); hsmColumn(P,K,P.b0-back,{ o:0 }); for(const [x,z] of D.aa) hsmUnit('aa',null,0,{ x, z, h:2.6 }); return { B, P };
}
async function hsm45In(x, z, h, alt){ await histEnter(1945,[x,z],hsm45Cuts()); hsmStart(); stoDrive('bf109',x,z,h); wbdAir(alt||380); }
const HSM_45MAX=5;       // toľko vozidiel na druhom brehu už znamená neúspech
async function hsm45Bridge(S, k, n, back, txt){
  const Q=hsm45Site(k,n,back); let tip=0; S.obj(txt,'Zhadzuj bomby na mostovku – treba rozbiť '+HSM_CUT+' polia'); const off=S.step(dt=>{ tip+=dt; S.bar('Na pravom brehu: '+HSM.passed+' z '+HSM_45MAX,1-HSM.passed/HSM_45MAX,HSM.passed>2? '#ff5d4f' : '#ffb53a'); if(tip>16) S.sub('Rozbité polia mosta: '+Q.B.spans.filter(s=>s.dead).length+' z '+HSM_CUT); }), ko=S.failIf(()=>HSM.passed>=HSM_45MAX,'Cez Hron prešlo priveľa tankov');
  await S.until(()=>Q.B.cut); off(); ko(); S.bar(); S.sub('');
}
STO_MIS.push({ id:'rok45', name:'Štvrtý most', act:'MAREC 1945', a:5, ic:'🌉', mk:'D', wn:'Dedo', pl:'lavička pred panelákom', spot:()=>stiTalkSpot(), hist:1945, own:true, need:['rok38'], info:'Bf 109 slovenských vzdušných zbraní nad pontónovými mostami cez Hron. Tanky, protilietadlové kanóny, jaky a benzín na osem minút.', ph:[
  { dark:true, at:async S=>{ await histEnter(1945,[-3700,4400],hsm45Cuts()); DN.t=DN.T*.985; await hsm45In(-5700,4350,.02); S.d.fuel=480; },
    run:async S=>{ const I=[hsm45Site(0,7,60),hsm45Site(1,4,30)], X=[car.x,car.z], near=B=>{ car.x=B.x; car.z=B.z; histTrees(B.x,B.z,260); }; await S.scene(async C=>{ C.K.hideCar=true; let B=I[1].B; near(B);      // stromy zblízka sa kreslia okolo hráča, preto sa na čas scény presunie
        C.at(B.x,B.z,B.h).shot([-12,-104,42],[2,0,2],{ p2:[-8,-66,27], q2:[4,10,2], t:17, fov:44 }); await C.fade(false); await C.say('dedo','Marec štyridsaťpäť. Na ľavom brehu Hrona stála Červená armáda a stavala mosty.',{ vo:true }); await C.say('hero','A na ktorej strane si bol ty?',{ vo:true });
        B=I[0].B; near(B); C.at(B.x,B.z,B.h).shot([-36,-15,6],[-78,-5,4],{ p2:[-31,-11,6.4], q2:[-66,-3,4], t:14, fov:38 }); await C.say('dedo','Na strane benzínu. Mal som ho na osem minút.',{ vo:true }); await C.say('hero','Dedo, to bola tá nesprávna strana.',{ vo:true }); await C.say('dedo','Bola. Preto som ti túto časť doteraz nerozprával.',{ vo:true });
        car.x=X[0]; car.z=X[1]; const F=hsmFly('bf109',-5600,430,4700,-.05,2); F.on=true; F.v=95; F.cam=[-9,-12,3.4]; C.at(-5600,4700,-.05).shot([13,9,400],[0,0,400],{ t:14, fov:46 }); await C.say('dedo','Rozkaz znel rozbiť mosty. Nikto nepovedal, koľko ich bude.',{ vo:true }); await C.fade(true); hsmFlyOff(); car.x=X[0]; car.z=X[1]; }); car.x=X[0]; car.z=X[1]; stoFade(false);
      I.forEach(hsmClearSite); S.timer(S.d.fuel,'Došiel ti benzín'); S.call('dedo','Most bol z lodiek a dosiek. Dve dobré bomby a plával do Želiezoviec.',{ fx:null }); await hsm45Bridge(S,0,8,390,'Rozbi prvý most cez Hron'); } },
  { at:async S=>{ await hsm45In(-5000,4900,.1); DN.t=DN.T*.985; S.timer(330,'Došiel ti benzín'); }, run:async S=>{ HSM.passed=0; S.call('dedo','Prvý bol dole. Lenže o kilometer nižšie už stavali druhý.',{ fx:null }); S.call('hero','A čo si robil?',{ fx:null }); S.call('dedo','To isté. Len s menším benzínom.',{ fx:null }); await hsm45Bridge(S,1,8,330,'Rozbi druhý most'); } },
  { at:async S=>{ await hsm45In(-4700,5300,.1); DN.t=DN.T*.985; S.timer(270,'Došiel ti benzín'); }, run:async S=>{ HSM.passed=0; if(STO.timer && STO.timer.t<150) STO.timer.t=150; let yk=0; for(let i=0;i<2;i++) wbdFoe({ key:'yak9', x:-1700+i*90, y:groundH(-1700,3900)+520+i*60, z:3700+i*120, h:Math.atan2(car.z-3700,car.x+1700), hp:20, skill:.42+i*.14, dmg:2.4, name:'Jak-9', on:{ down:()=>{ yk++; } } });
      S.call('dedo','Tretí most. A s ním prileteli dva jaky.',{ fx:null }); S.call('hero','Nie tri?',{ fx:null }); S.call('dedo','Tri boli fiaty. Dávaj pozor.',{ fx:null }); await hsm45Bridge(S,2,8,330,'Rozbi tretí most');
      S.call('dedo','Benzín bol skoro na nule. Otočil som to na západ.',{ fx:null }); const G={ x:-6900, y:groundH(-6900,4600), z:4600, h:0, hl:.1, hw:.1, ht:.1, side:'enemy', mk:'gnd', mkc:'#7fe08a', name:'domov', pri:true, hit(){} }; ARMS.targets.add(G); S.obj('Uleť na západ alebo zostreľ jaky','Drž sa zelenej značky'); await S.until(()=>yk>=2 || Math.hypot(car.x-G.x,car.z-G.z)<700 || car.x<-6600); ARMS.targets.delete(G); S.timer(0); S.obj('Domov'); await S.wait(1.5);
      await S.scene(async C=>{ C.K.hideCar=true; wbdFoesClear(); const F=hsmFly('bf109',-4300,390,4700,Math.PI*.97,1); F.on=true; F.v=80; F.cam=[17,8,2.4]; C.at(-4300,4700,Math.PI).shot([0,0,300],[1,0,300],{ t:17, fov:50 }); await C.say('dedo','Tri mosty sme im rozbili. Do rána postavili štvrtý.',{ vo:true }); await C.say('hero','Takže to bolo celé zbytočné.',{ vo:true }); await C.say('dedo','Celé. A to je na tom to jediné, čo si treba zapamätať.',{ vo:true });
        await hsmCard(C,'V noci na 25. marca 1945 prekročili sovietske vojská Hron medzi Levicami a Želiezovcami a začali postup na Bratislavu. Doklad o slovenských stíhačkách nad týmto úsekom nepoznáme – let, ktorý si práve odlietal, je vymyslený.'); hsmFlyOff(); }); } } ] });
// odprace jednotky z úvodného záberu (misia ich postaví znova na východiskovom mieste)
function hsmClearSite(Q){ for(const U of HSM.U.slice()) hsmFree(U); for(const S of Q.B.spans){ ARMS.targets.delete(S.T); if(S.g.parent) S.g.parent.remove(S.g); } ARMS.targets.delete(Q.B.T); const i=HSM.br.indexOf(Q.B); if(i>=0) HSM.br.splice(i,1); }
