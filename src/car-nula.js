'use strict';
// Levice 3D – 4nuly A3: procedurálny model podľa dvoch fotiek od používateľa (3-dverový hatchback koncom 90. rokov),
// čierny lak, červené spätné zrkadlá a strmene bŕzd, 9-lúčové 18" disky, strešný spojler (nálepku zo zadného skla podľa želania používateľa vynechávame).
// Vymyslená značka „4nuly“ – logo sú štyri nuly vedľa seba. Rozmery (dĺžka 4,15 m, šírka 1,735 m, rázvor 2,51 m) podľa
// bežne uvádzaných údajov pre tento typ auta; znížený podvozok a profil karosérie sú odhad z fotiek.
// Súradnice ako pri ostatných autách: +z dopredu, y hore, stred auta v 0, zem y = 0.
const NULA={ zF:2.076, zR:-2.076, wz:[1.20,-1.313], wr:.318, wx:.745, archR:.365, SV:.70, plate:'LV905ET' };
const NULA_P={
  yb: mspline([[-2.076,.36],[-2.04,.30],[-1.95,.255],[-1.75,.22],[-1.2,.20],[1.0,.20],[1.6,.21],[1.9,.23],[2.03,.27],[2.076,.33]]),   // spodok
  yB: mspline([[-2.076,.62],[-2.05,.80],[-2.02,.92],[-1.97,.975],[-1.8,.995],[-1.3,.99],[-.6,.972],[0,.958],[.6,.945],[.85,.935],
               [1.1,.89],[1.5,.83],[1.85,.77],[2.0,.72],[2.05,.66],[2.076,.56]]),                                                     // línia okien / okraj kapoty
  yt: mspline([[-2.076,.63],[-2.058,.85],[-2.035,.97],[-2.0,1.035],[-1.93,1.12],[-1.85,1.21],[-1.77,1.28],[-1.68,1.325],[-1.5,1.36],[-1.0,1.396],
               [-.4,1.408],[-.05,1.39],[.15,1.33],[.5,1.15],[.86,.975],[1.1,.925],[1.5,.865],[1.85,.80],[2.0,.745],[2.05,.69],[2.076,.58]]),   // stred strechy / kapoty
  w:  mspline([[-2.076,.66],[-2.05,.78],[-2.0,.83],[-1.9,.852],[-1.7,.864],[-1.3,.867],[1.1,.867],[1.5,.862],[1.8,.845],[1.95,.815],
               [2.03,.765],[2.076,.65]]),                                                                                               // polovičná šírka
  wr: mspline([[-2.076,.45],[-2.03,.52],[-1.9,.55],[-1.5,.59],[-.5,.61],[.1,.62],[.5,.66],[.86,.72],[1.2,.77],[1.6,.79],[1.9,.765],[2.076,.60]])   // šírka strechy
};
function nulaEndK(z){
  const e=.05;
  if(z>NULA.zF-e) return Math.sqrt(Math.max(0,1-((z-NULA.zF+e)/e)**2));
  if(z<NULA.zR+e) return Math.sqrt(Math.max(0,1-((NULA.zR+e-z)/e)**2));
  return 1;
}
// bod pravej polovice rezu (ako carPt v cars.js, len s profilmi tohto auta)
function nulaPt(z,s,o){
  const P=NULA_P, yb=P.yb(z), yB=P.yB(z), yt=P.yt(z), w=P.w(z), wr=P.wr(z), rb=.10, SV=NULA.SV;
  let x,y;
  if(s<=.18){ const f=s/.18*Math.PI/2; x=w*.96*Math.pow(Math.sin(f),.5); y=yb+rb-rb*Math.pow(Math.cos(f),.5); }
  else if(s<=.5){ const t=(s-.18)/.32; y=yb+rb+t*(yB-yb-rb);
    x=w*(t<.55? 1-.04*((.55-t)/.55)**2 : 1-.06*((t-.55)/.45)**2); }
  else{
    const xb=w*.94, rc=Math.min(.11, Math.max(.004, yt-yB)), yr=yt-rc;
    if(s<=SV){ const t=(s-.5)/(SV-.5); x=xb+(wr-xb)*t; y=yB+(yr-yB)*t; }
    else{ const f=(s-SV)/(1-SV)*Math.PI/2; x=wr*Math.pow(Math.cos(f),2/3); y=yr+rc*Math.pow(Math.sin(f),2/3); }
  }
  const k=nulaEndK(z);
  if(k<1){ const yc=(yb+yt)/2; y=yc+(y-yc)*k; x*=.55+.45*k; }   // plochší predok a zadok ako pri Peugeote
  o.x=x; o.y=y; o.z=z; return o;
}
function nulaArchDist(z,y){ let best=null;
  for(const wz of NULA.wz){ const d=Math.hypot(z-wz,y-NULA.wr); if(!best||d<best.d) best={d,wz}; } return best; }
// karoséria z priečnych rezov; podbehy kolies zapustené (rovnaký postup ako buildCarBody), skupiny: 0 lak, 1 čierne vnútro podbehu
function nulaBody(paint, trim){
  const SV=NULA.SV, S=[];
  for(let i=0;i<=8;i++) S.push(.18*i/8);
  for(let i=1;i<=28;i++) S.push(.18+.32*i/28);
  for(let i=1;i<=6;i++) S.push(.5+(SV-.5)*i/6);
  S.push(SV+.03);
  for(let i=1;i<=12;i++) S.push(SV+(1-SV)*i/12);
  const zs=[]; let z=NULA.zR;
  while(z<NULA.zF){ zs.push(z);
    const nearArch=NULA.wz.some(w=>Math.abs(z-w)<NULA.archR+.04), nearEnd=z<NULA.zR+.12||z>NULA.zF-.15;
    z+= nearEnd? .01 : nearArch? .015 : .05; }
  zs.push(NULA.zF);
  const M=S.length, R=2*M-2, NI=zs.length;
  const pos=new Float32Array(NI*R*3), rec=new Uint8Array(NI*R);
  const P=zs.map((z,i)=>S.map((s,j)=>{ const q=nulaPt(z,s,{}); q.i=i; q.j=j; q.side=q.x>.62 && s<.5; q.ad=nulaArchDist(z,q.y); q.in=q.side && q.ad.d<NULA.archR; return q; }));
  const snap=[];
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j]; if(!q.side) continue;
    let nb=false;
    for(let di=-1;di<=1&&!nb;di++) for(let dj=-1;dj<=1;dj++){ const a=i+di, b=j+dj;
      if((di||dj) && a>=0&&a<NI&&b>=0&&b<M && P[a][b].side && P[a][b].in!==q.in){ nb=true; break; } }
    if(nb) snap.push(q);
  }
  for(const q of snap){ const k=NULA.archR/q.ad.d; q.z=q.ad.wz+(q.z-q.ad.wz)*k; q.y=NULA.wr+(q.y-NULA.wr)*k; }
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j], f=q.in?1:0; if(f) q.x=.60;
    const a=i*R+j; pos[a*3]=q.x; pos[a*3+1]=q.y; pos[a*3+2]=q.z; rec[a]=f;
    if(j>0 && j<M-1){ const b=i*R+(2*M-2-j); pos[b*3]=-q.x; pos[b*3+1]=q.y; pos[b*3+2]=q.z; rec[b]=f; }
  }
  const groups=[[],[]];
  for(let i=0;i<NI-1;i++) for(let k=0;k<R;k++){
    const k1=(k+1)%R, a=i*R+k, b=i*R+k1, c=(i+1)*R+k, d=(i+1)*R+k1;
    groups[(rec[a]||rec[b]||rec[c])?1:0].push(a,b,c);
    groups[(rec[b]||rec[d]||rec[c])?1:0].push(b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const idx=[]; let start=0;
  groups.forEach((g,m)=>{ for(const v of g) idx.push(v); geo.addGroup(start,g.length,m); start+=g.length; });
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // okraj podbehu: normála samotnej karosérie (bez kolmej steny podbehu) → hrana bez svetlých zúbkov
  const N=geo.attributes.normal.array, A=new THREE.Vector3(), Bv=new THREE.Vector3(), C=new THREE.Vector3(), q0={}, q1={}, q2={};
  for(const q of snap){ if(q.in) continue;
    const z=zs[q.i], s=S[q.j]; nulaPt(z,s,q0); nulaPt(z+.01,s,q1); nulaPt(z,s+.006,q2);
    A.set(q1.x-q0.x,q1.y-q0.y,q1.z-q0.z); Bv.set(q2.x-q0.x,q2.y-q0.y,q2.z-q0.z); C.crossVectors(Bv,A).normalize();
    const a=q.i*R+q.j, b=q.i*R+(2*M-2-q.j);
    N[a*3]=C.x; N[a*3+1]=C.y; N[a*3+2]=C.z; N[b*3]=-C.x; N[b*3+1]=C.y; N[b*3+2]=C.z; }
  const mesh=new THREE.Mesh(geo,[paint,trim]); mesh.castShadow=true;
  return mesh;
}
/* --- „nálepky“ premietnuté na karosériu: konvexný mnohouholník v rovine (u,v) bázy B={o,u,v,n} sa rozreže na mriežku,
   každý vrchol sa premietne lúčom proti n na plech a odsadí o `off` (okná, svetlá, lišty, nápisy). Trojuholníky
   karosérie sa najprv roztriedia do buniek podľa polohy v rovine, aby lúčov nebolo treba skúšať proti všetkým. */
function nulaRound(pts, r, seg){
  seg=seg||4; const out=[], n=pts.length;
  for(let i=0;i<n;i++){ const p=pts[i], a=pts[(i+n-1)%n], b=pts[(i+1)%n];
    const da=Math.hypot(a[0]-p[0],a[1]-p[1]), db=Math.hypot(b[0]-p[0],b[1]-p[1]), rr=Math.min(r,da*.45,db*.45);
    const A=[p[0]+(a[0]-p[0])/da*rr, p[1]+(a[1]-p[1])/da*rr], B=[p[0]+(b[0]-p[0])/db*rr, p[1]+(b[1]-p[1])/db*rr];
    for(let k=0;k<=seg;k++){ const t=k/seg, u=1-t; out.push([u*u*A[0]+2*u*t*p[0]+t*t*B[0], u*u*A[1]+2*u*t*p[1]+t*t*B[1]]); } }
  return out;
}
const nulaRect=(u0,u1,v0,v1,r)=>nulaRound([[u0,v0],[u1,v0],[u1,v1],[u0,v1]], r||0.0001, r? 4 : 1);
const nulaEllipse=(cu,cv,ru,rv,n)=>{ n=n||20; const o=[]; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; o.push([cu+Math.cos(a)*ru, cv+Math.sin(a)*rv]); } return o; };
function nulaClip(cell, poly, sg){
  let out=cell;
  for(let i=0;i<poly.length && out.length;i++){
    const A=poly[i], B=poly[(i+1)%poly.length], inp=out; out=[];
    const side=p=>sg*((B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0]));
    for(let k=0;k<inp.length;k++){ const p=inp[k], q=inp[(k+1)%inp.length], sp=side(p), sq=side(q);
      if(sp>=0) out.push(p);
      if((sp>=0)!==(sq>=0)){ const t=sp/(sp-sq); out.push([p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t]); } }
  }
  return out;
}
// lúč z (u,v) proti n – najbližší zásah na karosérii (alebo null); cand = zoznam indexov trojuholníkov
function nulaRayHit(T, B, u, v, cand){
  const P=T.P, I=T.I;
  const ox=B.o.x+B.u.x*u+B.v.x*v+B.n.x*4, oy=B.o.y+B.u.y*u+B.v.y*v+B.n.y*4, oz=B.o.z+B.u.z*u+B.v.z*v+B.n.z*4;
  const dx=-B.n.x, dy=-B.n.y, dz=-B.n.z;
  let best=1e9;
  const test=t=>{
    const a=I[t]*3, b=I[t+1]*3, c=I[t+2]*3;
    const e1x=P[b]-P[a], e1y=P[b+1]-P[a+1], e1z=P[b+2]-P[a+2], e2x=P[c]-P[a], e2y=P[c+1]-P[a+1], e2z=P[c+2]-P[a+2];
    const px=dy*e2z-dz*e2y, py=dz*e2x-dx*e2z, pz=dx*e2y-dy*e2x, det=e1x*px+e1y*py+e1z*pz;
    if(Math.abs(det)<1e-12) return;
    const inv=1/det, sx=ox-P[a], sy=oy-P[a+1], sz=oz-P[a+2], uu=(sx*px+sy*py+sz*pz)*inv;
    if(uu<-1e-6||uu>1+1e-6) return;
    const qx=sy*e1z-sz*e1y, qy=sz*e1x-sx*e1z, qz=sx*e1y-sy*e1x, vv=(dx*qx+dy*qy+dz*qz)*inv;
    if(vv<-1e-6||uu+vv>1+1e-6) return;
    const tt=(e2x*qx+e2y*qy+e2z*qz)*inv; if(tt>0 && tt<best) best=tt; };
  if(cand) for(const t of cand) test(t); else for(let t=0;t<I.length;t+=3) test(t);
  return best<1e9? new THREE.Vector3(ox+dx*best, oy+dy*best, oz+dz*best) : null;
}
function nulaDecal(T, mat, poly, B, off, h){
  h=h||.02;
  let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
  for(const [a,b] of poly){ u0=Math.min(u0,a); u1=Math.max(u1,a); v0=Math.min(v0,b); v1=Math.max(v1,b); }
  let ar=0; for(let i=0;i<poly.length;i++){ const p=poly[i], q=poly[(i+1)%poly.length]; ar+=p[0]*q[1]-q[0]*p[1]; }
  const sg=Math.sign(ar)||1;
  // triedenie trojuholníkov karosérie do buniek
  const G=14, cu=(u1-u0)/G+1e-9, cv=(v1-v0)/G+1e-9, cells=Array.from({length:G*G},()=>[]), P=T.P, I=T.I, U=B.u, V=B.v, O=B.o;
  for(let t=0;t<I.length;t+=3){
    let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
    for(let k=0;k<3;k++){ const j=I[t+k]*3, x=P[j]-O.x, y=P[j+1]-O.y, z=P[j+2]-O.z, tu=x*U.x+y*U.y+z*U.z, tv=x*V.x+y*V.y+z*V.z;
      if(tu<a0)a0=tu; if(tu>a1)a1=tu; if(tv<b0)b0=tv; if(tv>b1)b1=tv; }
    if(a1<u0||a0>u1||b1<v0||b0>v1) continue;
    const i0=Math.max(0,Math.floor((a0-u0)/cu)), i1=Math.min(G-1,Math.floor((a1-u0)/cu)), j0=Math.max(0,Math.floor((b0-v0)/cv)), j1=Math.min(G-1,Math.floor((b1-v0)/cv));
    for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++) cells[j*G+i].push(t);
  }
  const pos=[], uv=[], idx=[], cache=new Map();
  const vert=(u,v)=>{ const key=u.toFixed(5)+','+v.toFixed(5); let k=cache.get(key); if(k!==undefined) return k;
    const ci=Math.min(G-1,Math.max(0,Math.floor((u-u0)/cu))), cj=Math.min(G-1,Math.max(0,Math.floor((v-v0)/cv)));
    const p=nulaRayHit(T, B, u, v, cells[cj*G+ci]);
    if(!p){ cache.set(key,-1); return -1; }
    const o=typeof off==='function'? off(u,v) : off;
    pos.push(p.x+B.n.x*o, p.y+B.n.y*o, p.z+B.n.z*o); uv.push((u-u0)/(u1-u0), (v-v0)/(v1-v0));
    k=pos.length/3-1; cache.set(key,k); return k; };
  const flip=new THREE.Vector3().crossVectors(U,V).dot(B.n)<0;
  const nu=Math.max(1,Math.ceil((u1-u0)/h)), nv=Math.max(1,Math.ceil((v1-v0)/h)), hu=(u1-u0)/nu, hv=(v1-v0)/nv;
  for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){
    const a=u0+i*hu, b=v0+j*hv, cp=nulaClip([[a,b],[a+hu,b],[a+hu,b+hv],[a,b+hv]], poly, sg);
    if(cp.length<3) continue;
    const ids=cp.map(p=>vert(p[0],p[1]));
    for(let k=1;k<cp.length-1;k++){ const A=ids[0], Bk=ids[k], C=ids[k+1]; if(A<0||Bk<0||C<0) continue;
      if(flip) idx.push(A,C,Bk); else idx.push(A,Bk,C); }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
// bázy premietania
const nulaV3=(x,y,z)=>new THREE.Vector3(x,y,z);
function nulaBasis(o,u,v,n){ return { o, u:u.normalize(), v:v.normalize(), n:n.normalize() }; }
const NULA_B={
  side:sx=>nulaBasis(nulaV3(0,0,0), nulaV3(0,0,1), nulaV3(0,1,0), nulaV3(sx,0,0)),   // (u,v) = (z,y)
  front:()=>nulaBasis(nulaV3(0,0,0), nulaV3(1,0,0), nulaV3(0,1,0), nulaV3(0,0,1)),     // (u,v) = (x,y)
  rear:()=>nulaBasis(nulaV3(0,0,0), nulaV3(1,0,0), nulaV3(0,1,0), nulaV3(0,0,-1)),
  wind:()=>nulaBasis(nulaV3(0,.975,.84), nulaV3(1,0,0), nulaV3(0,.395,-.74), nulaV3(0,.74,.395)),       // čelné sklo: v od spodnej hrany
  back:()=>nulaBasis(nulaV3(0,1.03,-2.0), nulaV3(1,0,0), nulaV3(0,.26,.25), nulaV3(0,.25,-.26))          // zadné sklo piatych dverí
};
const nulaMirrorPoly=poly=>poly.map(([a,b])=>[-a,b]).reverse();
// logo 4nuly: štyri chrómové oválne nuly vedľa seba (nedotýkajú sa)
function nulaLogo(chrome, s){
  const g=new THREE.Group(), geo=new THREE.TorusGeometry(.024,.0055,8,28);
  for(let k=0;k<4;k++){ const m=new THREE.Mesh(geo, chrome); m.scale.set(1,1.3,1.4); m.position.x=(k-1.5)*.062; g.add(m); }
  g.scale.setScalar(s||1); return g;
}
// kryt spätného zrkadla: zaoblený obdĺžnik (šírka von × výška), vytiahnutý dopredu so zúžením
let NULA_MIRROR_GEO=null;
function nulaMirrorGeo(){
  if(NULA_MIRROR_GEO) return NULA_MIRROR_GEO;
  const sh=new THREE.Shape(), w=.085, h=.05, r=.035;
  sh.moveTo(-w+r,-h); sh.lineTo(w-r,-h); sh.quadraticCurveTo(w,-h,w,-h+r); sh.lineTo(w,h-r); sh.quadraticCurveTo(w,h,w-r,h);
  sh.lineTo(-w+r,h); sh.quadraticCurveTo(-w,h,-w,h-r); sh.lineTo(-w,-h+r); sh.quadraticCurveTo(-w,-h,-w+r,-h);
  const g=new THREE.ExtrudeGeometry(sh,{ depth:.04, bevelEnabled:true, bevelThickness:.03, bevelSize:.012, bevelSegments:4, curveSegments:6 });
  g.translate(0,0,-.03);
  const p=g.attributes.position; for(let i=0;i<p.count;i++){ const z=p.getZ(i), k=1-Math.max(0,z)/.06*.25; p.setX(i,p.getX(i)*k); p.setY(i,p.getY(i)*k); }   // vpredu užší
  g.computeVertexNormals(); return NULA_MIRROR_GEO=g;
}
// koleso: pneumatika 225/40 R18, 9-lúčový disk (vypuklý stred dozadu), kotúč a červený strmeň (strmeň sa netočí)
function nulaWheel(side, front, M){
  const steer=new THREE.Group(), spin=new THREE.Group(); steer.add(spin);
  const R=NULA.wr, Wh=.112, rr=.028, rin=.205;
  const prof=[], arc=(cx,cy,a0,a1)=>{ for(let i=0;i<=5;i++){ const a=a0+(a1-a0)*i/5; prof.push(new THREE.Vector2(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr)); } };
  prof.push(new THREE.Vector2(rin,-Wh*.95)); arc(R-rr,-Wh+rr,-Math.PI/2,0); arc(R-rr,Wh-rr,0,Math.PI/2); prof.push(new THREE.Vector2(rin,Wh*.95));
  if(!M.tyreGeo){ M.tyreGeo=new THREE.LatheGeometry(prof,36); M.tyreGeo.rotateZ(Math.PI/2); }
  const tyre=new THREE.Mesh(M.tyreGeo, M.tyre); tyre.castShadow=true; spin.add(tyre);
  if(!M.rimGeo){
    const Rr=.212, sh=new THREE.Shape(); sh.absarc(0,0,Rr,0,Math.PI*2,false);
    const N=9, ro=.188, ri=.074;
    for(let i=0;i<N;i++){
      const a0=i/N*Math.PI*2, a1=(i+1)/N*Math.PI*2, wo=.016, wi=.012;
      const oa0=a0+wo/ro, oa1=a1-wo/ro, ia0=a0+wi/ri, ia1=a1-wi/ri, h=new THREE.Path();
      h.moveTo(Math.cos(ia0)*ri, Math.sin(ia0)*ri); h.lineTo(Math.cos(oa0)*ro, Math.sin(oa0)*ro);
      h.absarc(0,0,ro,oa0,oa1,false); h.lineTo(Math.cos(ia1)*ri, Math.sin(ia1)*ri); h.absarc(0,0,ri,ia1,ia0,true);
      sh.holes.push(h);
    }
    const g=new THREE.ExtrudeGeometry(sh,{ depth:.016, bevelEnabled:true, bevelThickness:.006, bevelSize:.005, bevelSegments:2, curveSegments:28 });
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){ const r=Math.hypot(p.getX(i),p.getY(i)); p.setZ(i, p.getZ(i)-(1-r/Rr)*.032); }   // lúče sa zbiehajú do hlbšieho stredu
    g.computeVertexNormals(); M.rimGeo=g;
  }
  const rim=new THREE.Mesh(M.rimGeo, M.silver); rim.rotation.y=side*Math.PI/2; rim.position.x=side*.068; spin.add(rim);
  const lip=new THREE.Mesh(new THREE.TorusGeometry(.212,.01,6,40), M.silver); lip.rotation.y=Math.PI/2; lip.position.x=side*.086; spin.add(lip);
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.214,.214,.17,32,1,true), M.barrel); barrel.rotation.z=Math.PI/2; barrel.position.x=-side*.01; spin.add(barrel);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.03,.034,.014,20), M.silver); cap.rotation.z=Math.PI/2; cap.position.x=side*.062; spin.add(cap);
  const capLogo=nulaLogo(M.dark,.28); capLogo.rotation.y=side*Math.PI/2; capLogo.position.x=side*.0695; spin.add(capLogo);
  for(let k=0;k<5;k++){ const a=k/5*Math.PI*2, n=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.012,6), M.silver);
    n.rotation.z=Math.PI/2; n.position.set(side*.058, Math.cos(a)*.05, Math.sin(a)*.05); spin.add(n); }
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(.165,.165,.026,28), M.disc); disc.rotation.z=Math.PI/2; disc.position.x=-side*.005; spin.add(disc);
  const cal=new THREE.Group(); cal.rotation.x=-.7; steer.add(cal);   // strmeň hore vzadu za kotúčom
  const cb=new THREE.Mesh(new THREE.BoxGeometry(.05,.055,.13), M.caliper); cb.position.set(side*.012,.15,0); cal.add(cb);
  steer.position.set(side*NULA.wx, R, front? NULA.wz[0] : NULA.wz[1]);
  return { steer, spin };
}
function nulaCarKit(){
  if(!CAR.env) CAR.env=carEnvMap();
  const env=CAR.pmrem || (()=>{ const pm=new THREE.PMREMGenerator(renderer), t=pm.fromCubemap(CAR.env).texture; pm.dispose(); return CAR.pmrem=t; })();
  const std=(o,name)=>{ const m=new THREE.MeshStandardMaterial(Object.assign({ envMap:env }, o)); m.name=name; return m; };
  const M={
    paint:new THREE.MeshPhysicalMaterial({ color:0x030304, metalness:.1, roughness:.22, clearcoat:1, clearcoatRoughness:.05, envMap:env, envMapIntensity:1.15 }),
    mirror:new THREE.MeshPhysicalMaterial({ color:0xd8161c, metalness:.05, roughness:.35, clearcoat:1, clearcoatRoughness:.05, envMap:env }),   // červené kryty zrkadiel
    trim:std({ color:0x131415, roughness:.8, envMapIntensity:.3 },'trim'),
    seam:std({ color:0x030303, roughness:1, envMapIntensity:0 },'seam'),
    glass:std({ color:0x06080b, metalness:.7, roughness:.06, envMapIntensity:1.2 },'glass'),
    chrome:std({ color:0xe2e6ec, metalness:1, roughness:.14 },'chrome'),
    headReflector:std({ color:0xa8b0ba, metalness:.92, roughness:.2, emissive:0xfff4dc, emissiveIntensity:0 },'headReflector'),
    headLens:std({ color:0xf4f8ff, metalness:0, roughness:.02, transparent:true, opacity:.22, depthWrite:false },'headLens'),
    tail:std({ color:0x9c0c16, metalness:.1, roughness:.25, emissive:0xff1010, emissiveIntensity:.12 },'tail'),
    tailWhite:std({ color:0xd6dade, metalness:.5, roughness:.2 },'tailWhite'),
    amber:std({ color:0xd8dfe6, metalness:.5, roughness:.2, emissive:0xff8a00, emissiveIntensity:.05 },'amber'),
    silver:std({ color:0xc8cdd3, metalness:.85, roughness:.28 },'silver'),
    barrel:std({ color:0x7d8288, metalness:.8, roughness:.45, side:THREE.DoubleSide },'barrel'),
    dark:std({ color:0x222428, metalness:.6, roughness:.4 },'dark'),
    disc:std({ color:0x5a5d61, metalness:.8, roughness:.5 },'disc'),
    caliper:std({ color:0xc8141c, metalness:.2, roughness:.4 },'caliper'),
    tyre:new THREE.MeshLambertMaterial({ color:0x1b1c1e, side:THREE.DoubleSide })
  };
  M.paint.name='paint'; M.mirror.name='mirror';
  const group=new THREE.Group(); group.name='nula';
  const bodyP=new THREE.Group(); bodyP.position.y=.55; group.add(bodyP);
  const body=new THREE.Group(); body.position.y=-.55; bodyP.add(body);
  const shell=nulaBody(M.paint, M.trim); body.add(shell);
  const T={ P:shell.geometry.attributes.position.array, I:shell.geometry.index.array };
  const add=(mat, poly, B, off, h)=>{ const m=nulaDecal(T, mat, poly, B, off, h); body.add(m); return m; };
  const both=(fn)=>{ fn(1); fn(-1); };
  // --- okná: čierny rám, na ňom tónované sklo; B-stĺpik ostane čierny medzi sklami ---
  both(sx=>{ const B=NULA_B.side(sx);   // v rovine (z,y) sú tvary pre ľavú aj pravú stranu rovnaké
    add(M.trim, nulaRound([[.82,.932],[.17,1.322],[-1.02,1.30],[-1.46,.982]],.03), B, .002, .03);
    add(M.glass, nulaRound(([[.795,.948],[.165,1.305],[-.495,1.312],[-.495,.966]]),.025), B, .005, .03);
    add(M.glass, nulaRound(([[-.60,.972],[-.60,1.295],[-1.00,1.285],[-1.40,.99]]),.025), B, .005, .03);
    // lišta na dverách a zadnom blatníku (čierna s chrómovou linkou), kľučka, škáry dverí, smerovka, (vpravo) uzáver nádrže
    add(M.trim, nulaRect(-.93,.82,.522,.566,.012), B, .006, .03);
    add(M.chrome, nulaRect(-.92,.81,.540,.547), B, .0085, .03);
    add(M.trim, nulaRect(-.43,-.30,.815,.847,.012), B, .009, .02);
    add(M.seam, nulaRect(.873,.879,.30,.925), B, .0015, .03);
    add(M.seam, nulaRect(-.503,-.497,.29,.962), B, .0015, .03);
    add(M.amber, nulaEllipse(.98,.70,.025,.013,16), B, .005, .01);
    if(sx>0){ add(M.seam, nulaEllipse(-1.66,.82,.072,.072,24), B, .0015, .02); add(M.paint, nulaEllipse(-1.66,.82,.066,.066,24), B, .003, .02); }
  });
  const WB=NULA_B.wind(), BB=NULA_B.back();
  add(M.trim, nulaRound([[-.69,0],[.69,0],[.585,.815],[-.585,.815]],.06), WB, .002, .04);
  add(M.glass, nulaRound([[-.665,.022],[.665,.022],[.565,.795],[-.565,.795]],.05), WB, .005, .04);
  add(M.trim, nulaRound([[-.50,0],[.50,0],[.46,.36],[-.46,.36]],.05), BB, .002, .03);
  add(M.glass, nulaRound([[-.48,.02],[.48,.02],[.445,.345],[-.445,.345]],.04), BB, .005, .03);
  // --- predok: svetlomety (reflektor + číre sklo), maska s chrómovým rámom a lamelami, logo, nárazník ---
  const FB=NULA_B.front(), RB=NULA_B.rear();
  const headR=nulaRound([[.315,.728],[.77,.712],[.80,.67],[.76,.59],[.32,.562]],.02);
  for(const P of [headR, nulaMirrorPoly(headR)]){
    add(M.trim, P, FB, .002, .02);
    add(M.headReflector, nulaRound(P.map(([a,b])=>[a*.97+Math.sign(a)*.01,(b-.65)*.86+.65]),.01), FB, .004, .02);
    add(M.headLens, P, FB, .012, .02);
  }
  for(const sx of [1,-1]){   // projektor svetlometu pri maske
    const pr=nulaRayHit(T, FB, sx*.40, .655); if(!pr) continue;
    const c=new THREE.Mesh(new THREE.CylinderGeometry(.034,.036,.02,20), M.chrome); c.rotation.x=Math.PI/2; c.position.copy(pr).add(nulaV3(0,0,.004)); body.add(c);
    const l=new THREE.Mesh(new THREE.SphereGeometry(.026,16,10), M.headReflector); l.scale.z=.5; l.position.copy(pr).add(nulaV3(0,0,.012)); body.add(l);
  }
  const grille=nulaRound([[-.30,.712],[.30,.712],[.275,.515],[-.275,.515]],.035);
  add(M.chrome, grille, FB, .004, .02);
  add(M.trim, nulaRound([[-.282,.697],[.282,.697],[.258,.53],[-.258,.53]],.025), FB, .006, .02);
  for(const y of [.552,.585,.618,.651,.684]) add(M.dark, nulaRect(-.255,.255,y,y+.012), FB, .009, .02);
  const lp=nulaRayHit(T, FB, 0, .615);
  if(lp){ const L=nulaLogo(M.chrome,1); L.position.copy(lp).add(nulaV3(0,0,.014)); body.add(L); }
  add(M.trim, nulaRound([[-.40,.352],[.40,.352],[.36,.29],[-.36,.29]],.02), FB, .004, .02);   // spodný otvor
  for(const sx of [1,-1]) add(M.trim, nulaRect(sx>0? .50 : -.70, sx>0? .70 : -.50, .31,.375,.025), FB, .004, .02);   // bočné otvory
  add(M.trim, nulaRect(-.80,.80,.18,.27,.02), FB, .004, .03);   // spojler pod nárazníkom
  // --- zadok: svetlá (červené s čírym pásom), zalomené na bok, ŠPZ v strede piatych dverí, logo, spodok nárazníka ---
  const tailR=nulaRound([[.31,.95],[.79,.935],[.83,.86],[.80,.77],[.38,.77],[.31,.82]],.02);
  for(const P of [tailR, nulaMirrorPoly(tailR)]){
    add(M.tail, P, RB, .005, .02);
    const sx=Math.sign(P[0][0]), band=nulaRect(.36,.80,.81,.845,.008);
    add(M.tailWhite, sx>0? band : nulaMirrorPoly(band), RB, .007, .02);
  }
  both(sx=>add(M.tail, nulaRound([[-2.06,.775],[-1.965,.79],[-1.95,.86],[-1.975,.935],[-2.06,.935]],.015), NULA_B.side(sx), .005, .015));
  add(M.trim, nulaRect(-.30,.30,.725,.855,.02), RB, .003, .02);   // zapustené miesto pre ŠPZ
  add(M.chrome, nulaRect(-.10,.10,.712,.72,.004), RB, .006, .02);   // lišta s madlom pod ŠPZ
  const rl=nulaRayHit(T, RB, 0, .91);
  if(rl){ const L=nulaLogo(M.chrome,.9); L.rotation.y=Math.PI; L.position.copy(rl).add(nulaV3(0,0,-.012)); body.add(L); }
  add(M.trim, nulaRound([[-.82,.38],[.82,.38],[.78,.27],[-.78,.27]],.03), RB, .004, .03);
  // ŠPZ: rovné tabuľky na mieste zásahu lúča
  const plateMat=new THREE.MeshLambertMaterial({ map:plateTexture(NULA.plate) });
  for(const [B,y,o] of [[FB,.43,.016],[RB,.79,.012]]){ const p=nulaRayHit(T, B, 0, y); if(!p) continue;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), plateMat); m.position.copy(p).addScaledVector(B.n,o);
    if(B.n.z<0) m.rotation.y=Math.PI; body.add(m);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.535,.122,.012), M.trim); bk.position.copy(p).addScaledVector(B.n,o-.007); bk.rotation.y=m.rotation.y; body.add(bk); }
  // --- spätné zrkadlá (červené kryty) ---
  for(const sx of [1,-1]){
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.09,.035,.06), M.trim); arm.position.set(sx*.835,.985,.77); body.add(arm);
    const h=new THREE.Mesh(nulaMirrorGeo(), M.mirror); h.position.set(sx*.905,1.0,.735); h.rotation.y=-sx*.08; h.castShadow=true; body.add(h);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(.15,.085), M.glass); gl.rotation.y=Math.PI-sx*.08; gl.position.set(sx*.905,1.0,.735-.043); body.add(gl);
  }
  // --- strešný spojler s tretím brzdovým svetlom, anténa, stierač ---
  const yt=NULA_P.yt, ye=yt(-1.79), sp=new THREE.Shape();   // profil sedí na streche, odtoková hrana presahuje nad zadné sklo
  const pr=[[-1.58,yt(-1.58)+.004],[-1.68,yt(-1.68)+.026],[-1.79,ye+.034],[-1.90,ye+.012],[-1.905,ye-.004],[-1.80,ye-.004],[-1.70,yt(-1.70)-.01],[-1.58,yt(-1.58)-.01]];
  pr.forEach(([z,y],i)=>i? sp.lineTo(-z,y) : sp.moveTo(-z,y));
  const sg=new THREE.ExtrudeGeometry(sp,{ depth:1.0, bevelEnabled:true, bevelThickness:.012, bevelSize:.006, bevelSegments:2 });
  sg.rotateY(Math.PI/2); sg.translate(-.5,0,0);
  { const q=sg.attributes.position; for(let i=0;i<q.count;i++){ const ax=Math.abs(q.getX(i))/.51; q.setY(i, q.getY(i)-.075*ax*ax*ax); } sg.computeVertexNormals(); }   // konce kopírujú zaoblenie strechy
  const spoiler=new THREE.Mesh(sg, M.paint); spoiler.castShadow=true; body.add(spoiler);
  const b3=new THREE.Mesh(new THREE.BoxGeometry(.32,.012,.01), M.tail); b3.position.set(0,ye-.008,-1.90); body.add(b3);
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.004,.008,.30,6), M.trim); ant.position.set(0,1.49,-1.45); ant.rotation.x=-.75; body.add(ant);
  const wiper=new THREE.Mesh(new THREE.BoxGeometry(.34,.012,.012), M.trim); wiper.position.set(-.12,1.07,-1.985); wiper.rotation.set(-.73,0,.35); body.add(wiper);
  const ex=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.09,14,1,true), M.chrome); ex.rotation.x=Math.PI/2; ex.position.set(-.45,.25,-1.99); body.add(ex);   // jedna koncovka vľavo pod nárazníkom (nie je vidno na fotke – odhad)
  body.traverse(o=>{ if(o.isMesh && o!==shell && o!==spoiler) o.castShadow=false; });
  // --- kolesá: predné ľavé, pravé, zadné ľavé, pravé ---
  const wheels=[], steer=[];
  for(const front of [true,false]) for(const side of [1,-1]){ const w=nulaWheel(side, front, M); group.add(w.steer); wheels.push(w.spin); if(front) steer.push(w.steer); }
  const flame=carNitroFlame(bodyP, [[-.45,.25,-2.08]], -.55);
  const glow=carBrakeGlow(bodyP, M.tail);
  const lights=brake=>{
    const on=typeof DN!=='undefined'? Math.round(Math.max(0,Math.min(1,(DN.N-.25)/.4))*20)/20 : 0;
    if(lights.last===brake+on) return; lights.last=brake+on;
    M.headReflector.emissiveIntensity=on*2.6;
    M.tail.emissiveIntensity=brake? 2.2 : .12+on*.8;
    glow(brake,on);
  };
  lights(false);
  group.visible=false; scene.add(group);
  return { group, body:bodyP, wheels, steer, mats:M, flame, modelFlame:null, pops:null, lights,
           wr:NULA.wr, wx:NULA.wx, wz:NULA.wz.slice(), hl:NULA.zF, hw:.87 };
}
