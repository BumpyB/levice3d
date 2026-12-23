'use strict';
// Levice 3D – inverzná kinematika kostry (IK): kroky, členky, panva, dlane (hráč pešo a postavy príbehu)
/* Dav (prsFlush) chodí ďalej jednoducho, uhly mu stačia. Postavy z actors.js majú základnú pózu z uhlov (actTarget) a tento súbor ju opraví:
   1) nohy: chodidlo sa položí na miesto vo svete a drží ho, kým telo prejde ponad neho (nešmýka sa), v kroku letí na ďalšie miesto podľa rýchlosti;
      výšku a sklon povrchu si overí pod sebou (svah, obrubník, schody), panva klesne, aby obe nohy dočiahli;
   2) celé telo: dlaň má cieľ (zbraň, škatuľa, súper), ruka sa k nemu dopočíta a keď nedočiahne, pomôže trup – predklonom a vytočením.
   A.ik: w = váha IK (0 = len uhly), cyc = fáza kroku (ľavá noha stojí od 0 po β, pravá o pol kroku neskôr), p = posun panvy, td = počet dostúpení, f = chodidlá ľavé a pravé.
   A.hand[0|1] = { x,y,z, k, pole } cieľ ľavej / pravej dlane v sústave postavy (počiatok pri nohách, predok +z, ľavá strana +x). */
const IK={ ANK:.37, SOLE:.07, BALL:.115, HEEL:-.075, NEAR:48, REACH:.59 };
const IK_STAND=/^(idle|walk|point|aim|phone|cross|hips|handsup|cuffed|smoke|carry|give|wave)$/;
const _ikH=new THREE.Vector3(), _ikT=new THREE.Vector3(), _ikN=new THREE.Vector3(), _ikP=new THREE.Vector3(), _ikK=new THREE.Vector3(), _ikX=new THREE.Vector3(), _ikY=new THREE.Vector3(), _ikZ=new THREE.Vector3(), _ikD=new THREE.Vector3(), _ikA=new THREE.Matrix4(), _ikB=new THREE.Matrix4();
const ikSm=(a,b,t)=>{ t=Math.max(0,Math.min(1,(t-a)/(b-a))); return t*t*(3-2*t); };
const ikWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

/* ---------- povrch pod chodidlom ---------- */
// y = výška, na ktorej postava stojí; väčší rozdiel (hrana mosta, vymyslená podlaha) sa neberie, noha ostane v jej rovine
function ikGround(x, z, y){
  const S=surfaceH(x,z,y-ROAD_Y); let h=S.h+ROAD_Y; const R=S.pad&&S.pad.ft;
  if(R) h=R(x,z); else if(!S.seg && !S.pad && !STP.in) h+=stKerbAt(x,z,.06).h;
  return Math.abs(h-y)>(R? .8 : .42)? y : h;
}
// výška a sklon pod chodidlom: rozdiel do 10 cm je svah, väčší hrana schodu (chodidlo ostane vodorovne na vyššom)
function ikProbe(o, x, z, yaw, y, s){
  const c=Math.cos(yaw), n=Math.sin(yaw), a=.13*s, b=.05*s, k=.045*s, m=ikGround(x+c*k,z+n*k,y), t=ikGround(x+c*a,z+n*a,y), e=ikGround(x-c*b,z-n*b,y), l=ikGround(x+c*k+n*b,z+n*k-c*b,y), r=ikGround(x+c*k-n*b,z+n*k+c*b,y);
  const d=e-t, q=l-r; if(Math.abs(d)>.1*s || Math.abs(q)>.07*s){ o.y=Math.max(m,Math.min(t,e)); o.sl=o.ro=0; return; }
  o.y=e+(t-e)*b/(a+b); o.sl=Math.atan2(d,a+b); o.ro=Math.atan2(q,2*b);
}

// o koľko posunúť chodidlo na stupni, aby špička nešla do ďalšieho schodu (len plochy s výškou stupňov ft, bridges.js SURF_PADS)
function ikTread(b, y, s){
  const c=Math.cos(b.yaw), n=Math.sin(b.yaw), P=SURF_PADS.length && surfPadAt(b.x,b.z); if(!P || !P.ft) return 0;
  const g=k=>ikGround(b.x+c*k*s,b.z+n*k*s,y); for(const d of [0,-.05,-.1,-.15]) if(g(d+.17)-g(d+.03)<.1) return d*s; return -.1*s;
}

/* ---------- kroky ---------- */
const ikFoot=()=>({ x:0,y:0,z:0, yaw:0, sl:0, ro:0, th:0, st:true, u:0, pu:-1, H:.05, a:{ x:0,y:0,z:0,yaw:0,sl:0,ro:0,th:0 }, b:{ x:0,y:0,z:0,yaw:0,sl:0,ro:0 } });
// kde má chodidlo stáť v pokoji (i 0 = ľavé); pri mierení ľavá noha vpredu, pravá vzadu
function ikRest(A, i, o){
  const e=i? -1 : 1, aim=A.mode==='aim' || A.aimK>.3, f=aim? e*.13 : e*.022, w=(aim? .125 : .1)*e, s=A.sc, c=Math.cos(A.h), n=Math.sin(A.h), W=s*(A.wd||1);
  o.x=A.x+c*f*s+n*w*W; o.z=A.z+n*f*s-c*w*W; o.yaw=A.h-e*(aim && i? .55 : .13); return o;      // špičky mierne von
}
function ikReset(A){
  const I=A.ik; I.on=true; I.lx=A.x; I.lz=A.z; I.ly=A.y; I.lh=A.h; I.vx=I.vz=I.v=0; I.go=false; I.p=-.005; I.sx=0;
  I.f.forEach((f,i)=>{ ikRest(A,i,f); ikProbe(f,f.x,f.z,f.yaw,A.y,A.sc); f.st=true; f.th=0; });
}
function ikLift(f, H){ const a=f.a; a.x=f.x; a.y=f.y; a.z=f.z; a.yaw=f.yaw; a.sl=f.sl; a.ro=f.ro; a.th=f.th; f.st=false; f.u=0; f.pu=-1; f.H=H; }
// let chodidla: u 0–1 medzi miestom odrazu (a) a dostúpenia (b); na schod hore sa dvíha hneď, dole klesá až na konci; th = natočenie okolo špičky (+) alebo päty (−)
function ikSwing(A, f, u, heel){
  const a=f.a, b=f.b; if(u-f.pu>.2 || f.pu<0){ f.sh=ikTread(b,A.y,A.sc); } if(f.sh){ b.x+=Math.cos(b.yaw)*f.sh; b.z+=Math.sin(b.yaw)*f.sh; } if(u-f.pu>.2 || f.pu<0){ ikProbe(b,b.x,b.z,b.yaw,A.y,A.sc); f.pu=u; } f.u=u;
  const e=u*u*(3-2*u), d=b.y-a.y, q=d>0? ikSm(0,.62,u) : ikSm(.35,1,u);
  f.x=a.x+(b.x-a.x)*e; f.z=a.z+(b.z-a.z)*e; f.y=a.y+d*q+f.H*A.sc*Math.sin(Math.PI*Math.pow(u,.8)); f.yaw=a.yaw+ikWrap(b.yaw-a.yaw)*e; f.sl=a.sl+(b.sl-a.sl)*e; f.ro=a.ro+(b.ro-a.ro)*e;
  f.th=a.th*(1-ikSm(0,.6,u))-heel*ikSm(.55,1,u);
}
function ikStep(A, dt){
  const I=A.ik||(A.ik={ on:false, w:0, cyc:0, p:0, v:0, om:0, r:0, b:.6, sx:0, td:0, land:0, f:[ikFoot(),ikFoot()] }), s=A.sc, O=A.over;
  const want=IK_STAND.test(A.mode) && !A.ride && !A.fk && !(O && (O.lL!==undefined || O.kL!==undefined)) && Math.abs(A.tilt)<.3;
  I.w+=((want?1:0)-I.w)*(1-Math.exp(-dt*(want? 11 : 16))); if(want && I.w>.995) I.w=1; if(!want){ if(I.w<.02) I.w=0; I.on=false; I.lx=A.x; I.lz=A.z; I.v=0; if(!I.w) return; }
  if(want && !I.on) ikReset(A); if(!want || dt<1e-5) return;
  const dx=A.x-I.lx, dz=A.z-I.lz, dy=A.y-I.ly; if(Math.hypot(dx,dz)>Math.max(1.2,14*dt)){ ikReset(A); return; } I.lx=A.x; I.lz=A.z; I.ly=A.y;
  const kv=1-Math.exp(-dt*14); I.vx+=(dx/dt-I.vx)*kv; I.vz+=(dz/dt-I.vz)*kv; const V=I.v=Math.hypot(I.vx,I.vz), v=V/s, walk=A.mode==='walk' && v>.28;
  if(A.mode!=='walk' && !A.self){ if(dx||dz||dy) for(const f of I.f) for(const q of [f,f.a,f.b]){ q.x+=dx; q.z+=dz; q.y+=dy; } }      // kto stojí a pritom sa hýbe, toho niečo vezie – chodidlá idú s ním
  const c=Math.cos(A.h), n=Math.sin(A.h); let P=A.mode==='aim' || A.aimK>.3? -.03 : -.005, sx=.01*Math.sin(A.t*.43), rate=16;
  if(walk){
    const ux=I.vx/V, uz=I.vz/V, lat=Math.abs(ux*n-uz*c), r=I.r=ikSm(2.2,4.6,v), C0=((.6+.45*v)*(1-r)+(1.1+.36*v)*r)*(1-.3*lat), D0=Math.min(.6*C0,.72+.1*r), B=I.b=D0/C0;      // dĺžka cyklu a dráha tela ponad stojaté chodidlo
    if(I.go && ux*I.ux+uz*I.uz<.2) I.go=false; I.ux=ux; I.uz=uz;
    const gr=(ikGround(A.x+ux*.4*s,A.z+uz*.4*s,A.y)-ikGround(A.x-ux*.4*s,A.z-uz*.4*s,A.y))/(.8*s); I.gr=(I.gr||0)+(gr-(I.gr||0))*Math.min(1,dt*8); const sk=ikSm(.3,.75,Math.abs(I.gr)), C=C0*(1-.42*sk), D=D0*(1-.42*sk);      // do schodov a prudkého svahu kratší krok
    if(!I.go){ I.go=true; const q=I.f.map(f=>(f.x-A.x)*ux+(f.z-A.z)*uz), k=!I.f[0].st? 0 : !I.f[1].st? 1 : q[0]<=q[1]? 0 : 1; I.cyc=B+.001-(k? .5 : 0)+1; for(const f of I.f) if(!f.st) ikLift(f,f.H); }      // vykročí noha, ktorá je vzadu
    I.cyc+=v*dt/C; I.om=2*Math.PI*v/C; const heel=.3*Math.min(1,v/1.4)*(1-r)*(1-lat)*Math.max(0,ux*c+uz*n), toe=(.62+.35*r)*Math.min(1,v/1.3)*(ux*c+uz*n>-.3? 1 : .3);
    I.f.forEach((f,i)=>{ const g=((I.cyc+i*.5)%1+1)%1, e=i? -1 : 1;
      if(g<B){ if(!f.st){ if(f.u>.45 || f.u===0){ const b=f.b; f.x=b.x; f.z=b.z; f.yaw=b.yaw; ikProbe(f,f.x,f.z,f.yaw,A.y,s); } else ikProbe(f,f.x,f.z,f.yaw,A.y,s); f.st=true; I.td++; } const q=g/B; f.th= q<.18? -heel*(1-q/.18) : toe*Math.pow(Math.max(0,(q-.55)/.45),1.6); }
      else{ const u=(g-B)/(1-B), T=(1-B)*(1-u)*C/v, F=D*(.47-.1*r)*s, w=(.085-.03*r)*e*s, b=f.b; if(f.st) ikLift(f,(.045+.2*r)*(1-.3*lat)+.07*sk);
        b.x=A.x+I.vx*T+ux*F+n*w; b.z=A.z+I.vz*T+uz*F-c*w; b.yaw=A.h-e*.07*(1-r); ikSwing(A,f,u,heel); } });
    const m=Math.cos(4*Math.PI*(I.cyc-B/2)); P=-.02-(.045+.035*m)*r; sx=.02*Math.cos(2*Math.PI*(I.cyc-B/2))*(1-r); rate=22;      // beh: panva najnižšie uprostred opory
  }else{
    if(I.go){ I.go=false; for(const f of I.f) if(!f.st) ikLift(f,.04); } I.r*=Math.max(0,1-dt*6);
    let far=-1, bd=1; I.f.forEach((f,i)=>{ ikRest(A,i,_ikR); const d=Math.max(Math.hypot(f.x-_ikR.x,f.z-_ikR.z)/(.085*s),Math.abs(ikWrap(f.yaw-_ikR.yaw))/.42); if(f.st){ if(d>bd){ bd=d; far=i; } f.th*=Math.max(0,1-dt*14); } });
    if(far>=0 && I.f[1-far].st) ikLift(I.f[far],.05);                          // prešliapne: naraz len jednou nohou
    I.f.forEach((f,i)=>{ if(f.st) return; const u=Math.min(1,f.u+dt/.27); ikRest(A,i,f.b); ikSwing(A,f,u,0); if(u>=1){ f.st=true; f.th=0; ikProbe(f,f.x,f.z,f.yaw,A.y,s); I.td++; } });
  }
  // panva: stred výšok stojacich chodidiel (schody, obrubník), najviac tak vysoko, aby stojaca noha dočiahla
  let h=0, k=0, top=9; for(const f of I.f) if(f.st){ h+=(f.y-A.y)/s; k++; if(f.th<.12){ const d=Math.hypot(f.x-A.x,f.z-A.z)/s, L=PRS.THIGH+IK.ANK-.004, q=Math.max(0,d-.05); top=Math.min(top,(f.y-A.y)/s+IK.SOLE+Math.sqrt(Math.max(.2,L*L-q*q))-PRS.HIP); } }
  I.land*=Math.max(0,1-dt*7); P+=(k? Math.max(-.34,Math.min(.34,h/k)) : I.hy||0)-I.land; if(k) I.hy=h/k; if(top<9) P=Math.min(P,top); P=Math.max(-.42,P);
  I.p+=(P-I.p)*(1-Math.exp(-dt*rate)); I.sx+=(sx-I.sx)*(1-Math.exp(-dt*10));
}
const _ikR={ x:0, z:0, yaw:0 };

/* ---------- riešenie končatín ---------- */
// dvojdielna končatina v priestore: kĺb H → cieľ T, kam má ukazovať koleno alebo lakeť (pole); arm = lakeť sa ohýba opačne než koleno. Zapíše matice dielov, ktorých os −y vedie k ďalšiemu kĺbu
function ikLimb(U, L, H, T, l1, l2, pole, arm){
  const n=_ikN.subVectors(T,H); let d=n.length(); if(d<1e-4){ n.set(0,-1,0); d=1e-4; } n.divideScalar(d); const D=Math.max(Math.abs(l1-l2)+.12,Math.min(l1+l2-.0015,d));
  const p=_ikP.copy(pole).addScaledVector(n,-pole.dot(n)); if(p.lengthSq()<1e-6) p.set(0,n.z>0? 1 : -1,.01).addScaledVector(n,-p.dot(n)); p.normalize();
  const c=Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D))), K=_ikK.copy(H).addScaledVector(n,l1*c).addScaledVector(p,l1*Math.sqrt(1-c*c)), X=_ikX.crossVectors(p,n); if(arm) X.negate();
  T.copy(H).addScaledVector(n,D); const put=(M,a,b)=>{ const y=_ikY.subVectors(a,b).normalize(); M.makeBasis(X,y,_ikZ.crossVectors(X,y)); M.setPosition(a.x,a.y,a.z); }; put(U,H,K); put(L,K,T);
}
// pootočenie hornej polovice tela okolo bedier: rx predklon, ry vytočenie (+ = pravé plece dopredu); hlava si polovicu vráti
function ikTorso(M, y, rx, ry, head){
  _ikA.makeRotationFromEuler(_pE.set(rx,ry,0)); _ikB.makeTranslation(0,-y,0); _ikA.multiply(_ikB); _ikB.makeTranslation(0,y,0); _ikA.premultiply(_ikB);
  M[0].premultiply(_ikA); M[1].premultiply(_ikA); for(let i=6;i<10;i++) M[i].premultiply(_ikA); if(head){ _ikB.makeRotationFromEuler(_pE.set(-rx*head,-ry*head,0)); M[1].multiply(_ikB); }
}
const _ikPole=new THREE.Vector3(), _ikDir=new THREE.Vector3(), _ikDn=new THREE.Vector3(0,-1,0);
// rameno i (0 ľavé, 1 pravé) k cieľu T s váhou k; pole = kam ukazuje lakeť
function ikArm(M, i, T, k, px, py, pz){
  const U=M[6+i], F=M[8+i]; _ikH.setFromMatrixPosition(U); if(k<1){ _ikD.set(0,-PRS.HANDL,0).applyMatrix4(F); T.lerpVectors(_ikD,T,k);
    _ikD.setFromMatrixPosition(F).sub(_ikH); const e=_ikD.dot(_ikX.subVectors(T,_ikH).normalize()); _ikD.addScaledVector(_ikX,-e).normalize(); _ikPole.set(px,py,pz).normalize().lerp(_ikD,1-k); } else _ikPole.set(px,py,pz);      // pri polovičnej váhe lakeť medzi oboma pózami
  ikLimb(U,F,_ikH,T,PRS.UPARM,PRS.HANDL,_ikPole,true);
}
/* celé telo k cieľom dlaní: čo ruka nedočiahne, pridá trup. aim: { d: odchýlka od smeru tela, p: uhol hore, two: 'smg'|'pistol', rec } s váhou A.aimK */
function ikHands(A, y){
  const M=A.M, H=A.hand, G=A.aim, kg=A.aimK||0;
  if(H && (H[0]&&H[0].k>.004 || H[1]&&H[1].k>.004)) for(let n=0;n<5;n++){ let rx=0, ry=0; for(let i=0;i<2;i++){ const t=H[i]; if(!t || t.k<=.004) continue;
      _ikH.setFromMatrixPosition(M[6+i]); _ikD.set(t.x,t.y,t.z).sub(_ikH); const d=_ikD.length(), o=d-IK.REACH; if(o<=0) continue; _ikD.multiplyScalar(o/d*t.k); const a=_ikH.y-y, z=_ikH.z, x=_ikH.x;
      rx+=(a*_ikD.z-z*_ikD.y)/(a*a+z*z); ry+=(z*_ikD.x-x*_ikD.z)/(x*x+z*z+.03); }
    if(Math.abs(rx)+Math.abs(ry)<.002) break; ikTorso(M,y,Math.max(-.22,Math.min(.22,rx*.7)),Math.max(-.16,Math.min(.16,ry*.5)),.6); }
  if(kg>.004 && G){ const smg=G.two==='smg', cp=Math.cos(G.p), dir=_ikDir.set(-Math.sin(G.d)*cp,Math.sin(G.p),Math.cos(G.d)*cp), one=G.two==='one';
    ikTorso(M,y,.05*kg,((smg? .42 : one? .3 : .2)-G.d*.5)*kg,1); _ikH.setFromMatrixPosition(M[7]);
    _ikT.copy(dir).multiplyScalar(smg? .74 : .95).addScaledVector(_ikDn,smg? .67 : .3).normalize().multiplyScalar(PRS.UPARM).add(_ikH).addScaledVector(dir,PRS.HANDL-.06*G.rec);                      // predlaktie leží v smere hlavne
    ikArm(M,1,_ikT,kg,0,-1,0);
    if(!one){ const F=M[9]; if(smg) _ikT.set(.012,-PRS.HANDL-.17,-.03); else _ikT.set(.035,-PRS.HANDL+.015,-.05); _ikT.applyMatrix4(F); ikArm(M,0,_ikT,kg,.75,-1,-.1); } }      // ľavá drží predpažbie alebo podopiera pravú
  if(H) for(let i=0;i<2;i++){ const t=H[i]; if(!t || t.k<=.004) continue; _ikT.set(t.x,t.y,t.z); const p=t.pole; ikArm(M,i,_ikT,t.k,p? p[0] : i? -.6 : .6,p? p[1] : -1,p? p[2] : -.35); }
}
// opraví matice základnej pózy; volá actPose
function ikApply(A){
  const I=A.ik, w=I? I.w : 0, M=A.M, q=A.q, O=A.over, s=A.sc; let y=PRS.HIP;
  if(w>0){ const p=I.p*w, sx=I.sx*w; y+=p;
    if(O) for(let i=0;i<2;i++) if(O[i? 'aR' : 'aL']!==undefined){ const h=A.hand||(A.hand=[null,null]); if(!h[i] || h[i].fk){ _ikT.set(0,-PRS.HANDL,0).applyMatrix4(M[8+i]); const e=_ikH.setFromMatrixPosition(M[8+i]).sub(_ikD.setFromMatrixPosition(M[6+i])); h[i]={ x:_ikT.x, y:_ikT.y, z:_ikT.z, k:w, fk:1, pole:[e.x-(_ikT.x-_ikD.x)*.45,e.y-(_ikT.y-_ikD.y)*.45,e.z-(_ikT.z-_ikD.z)*.45] }; } }      // ruky zadané uhlami (držia gauč, facka) ostanú na mieste, aj keď panva klesne
    for(let i=0;i<11;i++) if(i!==4 && i!==5){ const e=M[i].elements; e[12]+=sx; e[13]+=p; } }
  ikHands(A,y); if(A.hand) for(let i=0;i<2;i++) if(A.hand[i] && A.hand[i].fk) A.hand[i]=null;
  if(w>0){ const c=Math.cos(A.h), n=Math.sin(A.h), oy=A.y+A.dy*s, W=A.wd||1;
    for(let i=0;i<2;i++){ const f=I.f[i], U=M[2+i], L=M[4+i], fk=i? 'R' : 'L', e=i? -1 : 1, H=_ikH.setFromMatrixPosition(U);
      _ikD.set(0,-IK.ANK,0).applyMatrix4(L);                                                        // členok základnej pózy (predkolenie ešte bez posunu panvy)
      const dx=f.x-A.x, dz=f.z-A.z, gx=(dx*n-dz*c)/(s*W), gz=(dx*c+dz*n)/s, gy=(f.y-oy)/s, yl=ikWrap(A.h-f.yaw), cy=Math.cos(yl), sy=Math.sin(yl), Lm=PRS.THIGH+IK.ANK-.004;
      const at=th=>{ const b=th>0? IK.BALL : IK.HEEL, C=Math.cos(th), S=Math.sin(th), up=IK.SOLE*C+b*S, fw=b+IK.SOLE*S-b*C, t=f.sl; return _ikT.set(gx+sy*fw,gy+up-fw*Math.sin(t),gz+cy*fw); };      // členok pri odvíjaní chodidla cez pätu (−) alebo špičku (+)
      let th=f.th; if(f.st && at(th).distanceTo(H)>Lm){ let a=Math.max(0,th), b=1.15; for(let k=0;k<9;k++){ const m=(a+b)/2; if(at(m).distanceTo(H)>Lm) a=m; else b=m; } th=b; }      // noha nedočiahne: odlepí sa päta
      at(th); const T=_ikT; if(w<1) T.lerpVectors(_ikD,T,w); _ikPole.set(Math.sin(yl*.5)+e*.05,0,Math.cos(yl*.5)); ikLimb(U,L,H,T,PRS.THIGH,IK.ANK,_ikPole);
      const F=M[11+i]; F.makeRotationFromEuler(_pE.set((th+f.sl)*w+(q['l'+fk]+q['k'+fk])*(1-w),yl*w,f.ro*w)); F.setPosition(T.x,T.y,T.z); F.multiply(_ikB.makeTranslation(0,IK.ANK,0)); }
    if(A.L.skirt){ const a=_ikH.setFromMatrixPosition(M[4]).sub(_ikD.setFromMatrixPosition(M[2])), z0=Math.atan2(-a.z,-a.y), b=_ikH.setFromMatrixPosition(M[5]).sub(_ikD.setFromMatrixPosition(M[3])), z1=Math.atan2(-b.z,-b.y);
      M[10].makeRotationX((z0+z1)*.5); M[10].setPosition(I.sx*w,y,0); M[10].scale(_ikD.set(1,1,1+Math.min(1,Math.abs(z0-z1))*.75)); } }
}
// plynulá váha cieľa dlane: i 0 = ľavá, 1 = pravá; T = [x,y,z] v sústave postavy alebo null (pustiť)
function ikHold(A, i, T, dt, rate, pole){
  const H=A.hand||(A.hand=[null,null]); let h=H[i]; if(!h || h.fk){ if(!T) return; h=H[i]={ x:T[0], y:T[1], z:T[2], k:0 }; }
  if(T){ h.x=T[0]; h.y=T[1]; h.z=T[2]; h.pole=pole; } h.k+=((T?1:0)-h.k)*(1-Math.exp(-dt*(rate||12))); if(!T && h.k<.01) H[i]=null;
}
// bod sveta v sústave postavy (pre ciele dlaní)
function ikLocal(A, x, y, z){ const c=Math.cos(A.h), n=Math.sin(A.h), dx=x-A.x, dz=z-A.z, s=A.sc; return [(dx*n-dz*c)/(s*(A.wd||1)),(y-A.y)/s-A.dy,(dx*c+dz*n)/s]; }
