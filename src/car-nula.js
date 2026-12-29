'use strict';
// Levice 3D – 4nuly A3: procedurálny model podľa dvoch fotiek od používateľa (3-dverový hatchback koncom 90. rokov),
// čierny lak, červené spätné zrkadlá a strmene bŕzd, 9-lúčové 18" disky, strešný spojler, modré sedadlá (nálepku zo zadného skla podľa želania používateľa vynechávame).
// Vymyslená značka „4nuly“ – logo sú štyri nuly vedľa seba. Rozmery (dĺžka 4,15 m, šírka 1,735 m, rázvor 2,51 m) podľa
// bežne uvádzaných údajov pre tento typ auta; znížený podvozok, presné krivky a palubná doska sú odhad z fotiek.
// Súradnice ako pri ostatných autách: +z dopredu, +x ľavá strana, y hore, stred auta v 0, zem y = 0.
const NULA={ zF:2.076, zR:-2.076, wz:[1.20,-1.313], wr:.318, wx:.752, archR:.352, plate:'LV905ET' };
// priečny rez v mieste z; predok a zadok sa potom ešte ohnú (nulaWarp), preto sú tu konce hranatejšie
const NULA_P={
  yb: mspline([[-2.076,.27],[-1.95,.235],[-1.7,.21],[-1.2,.20],[1.0,.20],[1.6,.195],[1.95,.19],[2.076,.20]]),                         // spodok
  yB: mspline([[-2.076,.915],[-2.0,.95],[-1.85,.972],[-1.6,.985],[-1.2,.975],[-.6,.955],[0,.938],[.6,.92],[.95,.895],[1.3,.842],
               [1.7,.765],[1.9,.718],[2.0,.692],[2.076,.665]]),                                                                         // línia okien / hrana blatníka
  yt: mspline([[-2.076,.955],[-2.03,.985],[-1.97,1.02],[-1.5,1.312],[-1.42,1.338],[-1.2,1.368],[-.9,1.39],[-.5,1.40],[-.2,1.39],[0,1.366],
               [.15,1.325],[.5,1.165],[.88,.975],[.97,.95],[1.3,.905],[1.7,.835],[1.9,.788],[2.0,.76],[2.076,.735]]),                  // stred strechy a kapoty
  w:  mspline([[-2.076,.74],[-2.05,.79],[-2.0,.825],[-1.9,.848],[-1.7,.862],[-1.3,.8675],[1.2,.8675],[1.6,.858],[1.8,.842],[1.95,.812],
               [2.04,.77],[2.076,.72]]),                                                                                                // polovičná šírka
  wr: mspline([[-2.076,.69],[-1.97,.655],[-1.5,.575],[-1.2,.575],[-.5,.585],[.1,.592],[.5,.655],[.9,.735],[1.3,.735],[1.8,.70],[2.076,.62]]),   // hrana strechy a kapoty
  cr: mspline([[-2.076,.03],[-1.5,.035],[-.5,.038],[.1,.045],[.9,.05],[1.6,.045],[2.076,.035]]),                                          // vypuklosť strechy a kapoty
  rB: mspline([[-2.076,.05],[-1.8,.03],[-1.3,.018],[.7,.018],[1.0,.05],[1.4,.085],[2.076,.075]]),                                         // zaoblenie na línii okien / blatníka
  rR: mspline([[-2.076,.05],[-1.5,.075],[.1,.075],[.8,.06],[1.2,.09],[2.076,.09]]),                                                       // zaoblenie hrany strechy
  sd: mspline([[.18,.935],[.26,.955],[.34,.97],[.50,.992],[.62,1],[.74,.993],[.86,.972],[1.0,.94]]),                                      // bok dverí podľa výšky: najširší v páse líšt
  ff: mspline([[.18,.075],[.24,.035],[.32,.012],[.40,0],[.54,0],[.575,.012],[.605,.04],[.70,.065],[.76,.085],[1,.09]]),                   // predok podľa výšky: nárazník pred maskou
  fr: mspline([[.22,.09],[.30,.03],[.38,.004],[.46,0],[.58,.004],[.615,.02],[.645,.062],[.80,.072],[.93,.10],[1,.115]])                   // zadok: hrana nárazníka, zvislé piate dvere
};
const nulaSmooth=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
// ohnutie koncov: predok je v pôdoryse oblúk, nárazníky vystupujú pred kapotu a piate dvere
function nulaWarp(p){
  const x=Math.abs(p.x)/.86;
  if(p.z>1.3) p.z-=nulaSmooth(1.3,2.0,p.z)*(.235*Math.pow(x,2.5)+NULA_P.ff(p.y));
  else if(p.z<-1.45) p.z+=nulaSmooth(-1.45,-2.02,p.z)*(.15*Math.pow(x,2.6)+NULA_P.fr(p.y));
  return p;
}
// pravá polovica rezu od stredu podlahy po stred strechy; počet bodov je v každom reze rovnaký
function nulaSection(z){
  const P=NULA_P, yb=P.yb(z), yB=P.yB(z), yt=P.yt(z), w=P.w(z), wr=Math.min(P.wr(z),w*.92), rB=P.rB(z), o=[], put=(x,y)=>o.push([x,y]);
  const bez=(a,b,c,n)=>{ for(let i=1;i<=n;i++){ const t=i/n, u=1-t; put(u*u*a[0]+2*u*t*b[0]+t*t*c[0], u*u*a[1]+2*u*t*b[1]+t*t*c[1]); } };
  const to=(a,b,d)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, k=Math.min(d/l,.45); return [a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k]; };
  const crown=x=>yt-P.cr(z)*(x/wr)**2, sx=y=>w*P.sd(y);
  for(let i=0;i<=5;i++) put(w*.88*i/5, yb);
  const y0=yb+.055; bez([w*.88,yb],[sx(y0)-.004,yb],[sx(y0),y0],4);
  const y1=yB-rB; for(let i=1;i<=22;i++){ const y=y0+(y1-y0)*i/22; put(sx(y),y); }
  const B=[sx(yB),yB], R=[wr,Math.max(yB+.004,crown(wr))], Ba=to(B,R,rB), rR=P.rR(z), Ra=to(R,B,rR), xc=wr-Math.min(rR,wr*.4), Rb=[xc,crown(xc)];
  bez([sx(y1),y1],B,Ba,5);
  for(let i=1;i<=8;i++) put(Ba[0]+(Ra[0]-Ba[0])*i/8, Ba[1]+(Ra[1]-Ba[1])*i/8);
  bez(Ra,R,Rb,6);
  for(let i=1;i<=10;i++){ const x=xc*(1-i/10); put(x,crown(x)); }
  return o;
}
// uzavretá karoséria bez otvorov: rezy, zaoblené konce a čelá zo zmenšujúcich sa prstencov
function nulaShell(){
  const e=.045, st=[];   // [z, zmenšenie v metroch, podiel prstenca]
  for(let k=16;k>=1;k--) st.push([NULA.zR,e,1-k/16]);
  for(let i=0;i<=5;i++){ const a=i/5*Math.PI/2; st.push([NULA.zR+e-e*Math.cos(a), e*(1-Math.sin(a)), 1]); }
  for(let z=NULA.zR+e;;){ z+= z<-1.4||z>1.25? .028 : z>-.05&&z<1? .04 : .06; if(z>NULA.zF-e-.012) break; st.push([z,0,1]); }
  for(let i=0;i<=5;i++){ const a=(1-i/5)*Math.PI/2; st.push([NULA.zF-e+e*Math.cos(a), e*(1-Math.sin(a)), 1]); }
  for(let k=1;k<=16;k++) st.push([NULA.zF,e,1-k/16]);
  const pos=[], nor=[], idx=[]; let R=0; const v=new THREE.Vector3();
  st.forEach(([z,d,q])=>{ const H=nulaSection(z), M=H.length, yc=(H[0][1]+H[M-1][1])/2, hy=(H[M-1][1]-H[0][1])/2, w=NULA_P.w(z); R=2*M-2;
    for(let k=0;k<R;k++){ const s=k<M? 1 : -1, h=H[k<M? k : R-k]; v.set(s*h[0]*(1-d/w)*q, yc+(h[1]-yc)*(1-d/hy)*q, z); nulaWarp(v); pos.push(v.x,v.y,v.z); } });
  for(let i=0;i<st.length-1;i++) for(let k=0;k<R;k++){ const k1=(k+1)%R, a=i*R+k, b=i*R+k1, c=a+R, d=b+R; idx.push(a,b,c,b,d,c); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  return { P:g.attributes.position.array, N:g.attributes.normal.array, I:g.index.array };
}
/* Vyreže do plechu otvory: trojuholník sa pri každej hrane vypuklého otvoru rozdelí a časti mimo ostanú. Hrana je tak presná aj pri redšej
   sieti a normály sa preberú z celej karosérie, takže pri okraji nevznikne zlom v odleskoch. hole = { poly, a, b (osi roviny), ok(ťažisko) } */
function nulaCut(T, holes){
  const P=Array.from(T.P), N=Array.from(T.N), I=[];
  const mid=(i,j,t)=>{ for(let k=0;k<3;k++){ P.push(P[i*3+k]+(P[j*3+k]-P[i*3+k])*t); N.push(N[i*3+k]+(N[j*3+k]-N[i*3+k])*t); } return P.length/3-1; };
  for(const h of holes){ let ar=0; const q=h.poly; for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length]; ar+=a[0]*b[1]-b[0]*a[1]; } h.sg=Math.sign(ar);
    h.b0=[Math.min(...q.map(p=>p[0])),Math.max(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[1]))]; }
  const carve=(F, from)=>{
    for(let n=from;n<holes.length;n++){ const h=holes[n]; let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9, c=[0,0,0];
      for(const i of F){ const a=P[i*3+h.a], b=P[i*3+h.b]; a0=Math.min(a0,a); a1=Math.max(a1,a); b0=Math.min(b0,b); b1=Math.max(b1,b); for(let k=0;k<3;k++) c[k]+=P[i*3+k]/F.length; }
      if(a1<=h.b0[0]||a0>=h.b0[1]||b1<=h.b0[2]||b0>=h.b0[3]||!h.ok(c)) continue;
      let rest=F; const out=[];
      for(let e=0;e<h.poly.length && rest.length>2;e++){
        const A=h.poly[e], B=h.poly[(e+1)%h.poly.length], side=i=>h.sg*((B[0]-A[0])*(P[i*3+h.b]-A[1])-(B[1]-A[1])*(P[i*3+h.a]-A[0])), inn=[], ex=[];
        const D=rest.map(side);
        if(D.every(d=>d>=-1e-9)) continue;
        for(let k=0;k<rest.length;k++){ const j=(k+1)%rest.length, p=D[k], q=D[j]; (p>=0? inn : ex).push(rest[k]);
          if((p>=0)!==(q>=0)){ const m=mid(rest[k],rest[j],p/(p-q)); inn.push(m); ex.push(m); } }
        if(ex.length>2) out.push(ex); rest=inn;
      }
      if(rest.length<3){ continue; }   // otvor trojuholník minul: ostáva celý
      for(const f of out) carve(f,n+1); return;
    }
    for(let k=1;k<F.length-1;k++) I.push(F[0],F[k],F[k+1]);
  };
  for(let t=0;t<T.I.length;t+=3) carve([T.I[t],T.I[t+1],T.I[t+2]],0);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setIndex(I); return g;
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
    const tt=(e2x*qx+e2y*qy+e2z*qz)*inv; if(tt>0 && tt<best){ best=tt; T.hit=t; } };
  if(cand) for(const t of cand) test(t); else for(let t=0;t<I.length;t+=3) test(t);
  return best<1e9? new THREE.Vector3(ox+dx*best, oy+dy*best, oz+dz*best) : null;
}
// trojuholníky, ktoré v rovine bázy zasahujú do obdĺžnika (aby sa lúče neskúšali proti celému autu)
function nulaNear(T, B, u0, u1, v0, v1){
  const P=T.P, I=T.I, U=B.u, V=B.v, n=B.n, L=[];
  for(let t=0;t<I.length;t+=3){ let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for(let k=0;k<3;k++){ const j=I[t+k]*3, u=P[j]*U.x+P[j+1]*U.y+P[j+2]*U.z, v=P[j]*V.x+P[j+1]*V.y+P[j+2]*V.z; if(u<a0)a0=u; if(u>a1)a1=u; if(v<b0)b0=v; if(v>b1)b1=v; }
    if(a1<u0||a0>u1||b1<v0||b0>v1) continue; const j=I[t]*3; if(T.N[j]*n.x+T.N[j+1]*n.y+T.N[j+2]*n.z>-.3) L.push(t); }
  return L;
}
function nulaDecal(T, mat, poly, B, off, h, flipU){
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
    pos.push(p.x+B.n.x*o, p.y+B.n.y*o, p.z+B.n.z*o); uv.push(flipU? (u1-u)/(u1-u0) : (u-u0)/(u1-u0), (v-v0)/(v1-v0));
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
  top:()=>nulaBasis(nulaV3(0,0,0), nulaV3(1,0,0), nulaV3(0,0,1), nulaV3(0,1,0)),       // (u,v) = (x,z)
  diag:(sx,f)=>nulaBasis(nulaV3(0,0,0), nulaV3(f,0,-sx), nulaV3(0,1,0), nulaV3(sx,0,f))   // roh auta: svetlo zalomené na bok sa premietne bez natiahnutia
};
// pásik na karosérii pozdĺž lomenej čiary (škáry, tesnenia, lemy): body sa zahustia a premietnu na plech
function nulaStrip(T, mat, pts, B, wd, off, close){
  const L=close? [...pts,pts[0]] : pts, D=[]; for(let i=0;i<L.length-1;i++){ const a=L[i], b=L[i+1], n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.035)); for(let k=0;k<n;k++) D.push([a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n]); }
  if(!close) D.push(L[L.length-1]);
  const n=D.length, pos=[], nor=[], idx=[], ok=[], us=D.map(p=>p[0]), vs=D.map(p=>p[1]), C=nulaNear(T,B,Math.min(...us)-wd,Math.max(...us)+wd,Math.min(...vs)-wd,Math.max(...vs)+wd);
  for(let i=0;i<n;i++){ const a=D[close? (i+n-1)%n : Math.max(0,i-1)], b=D[close? (i+1)%n : Math.min(n-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/l*wd/2, ny=(b[0]-a[0])/l*wd/2;
    let good=true; for(const s of [1,-1]){ const h=nulaRayHit(T,B,D[i][0]+nx*s,D[i][1]+ny*s,C); if(!h){ good=false; pos.push(0,0,0); } else { h.addScaledVector(B.n,off); pos.push(h.x,h.y,h.z); } const q=T.I[T.hit]*3; if(h||pos.length>3) nor.push(T.N[q],T.N[q+1],T.N[q+2]); else nor.push(0,1,0); } ok.push(good); }
  const flip=new THREE.Vector3().crossVectors(B.u,B.v).dot(B.n)<0;
  for(let i=0;i<(close? n : n-1);i++){ const j=(i+1)%n; if(!ok[i]||!ok[j]) continue; const a=i*2, b=a+1, c=j*2, d=c+1; if(flip) idx.push(a,c,b,b,c,d); else idx.push(a,b,c,b,d,c); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(n*4),2)); g.setIndex(idx);
  return new THREE.Mesh(g,mat);
}
// lem podbehu: jemne vytiahnutý plech a za ním tmavá dutina
function nulaArch(T, sx, wz, M, add){
  const B=NULA_B.side(sx), n=44, P=[], W=[], I=[], J=[], R=NULA.archR, xi=.56, C=nulaNear(T,B,wz-.42,wz+.42,.15,.75);
  for(let i=0;i<=n;i++){ const a=(-13+206*i/n)*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const row=[[R+.042,0],[R+.024,.010],[R+.008,.015],[R,.011]].map(([r,o])=>{ const h=nulaRayHit(T,B,wz+c*r,Math.max(.215,NULA.wr+s*r),C)||nulaV3(sx*.8,.215,wz+c*r); h.x+=sx*(o+.0005); return h; });
    row.push(nulaV3(row[3].x-sx*.03,NULA.wr+s*R,wz+c*R)); for(const p of row) P.push(p.x,p.y,p.z);
    W.push(row[4].x,row[4].y,row[4].z, sx*xi,NULA.wr+s*R,wz+c*R, sx*xi,NULA.wr,wz); }
  const quad=(L,m,k)=>{ for(let i=0;i<n;i++) for(let j=0;j<k;j++){ const a=i*m+j, b=a+1, c=a+m, d=c+1; if(sx>0) L.push(a,b,c,b,d,c); else L.push(a,c,b,b,c,d); } };
  quad(I,5,4); quad(J,3,2);
  for(const [pos,ix,mat] of [[P,I,M.paint],[W,J,M.well]]){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(ix); g.computeVertexNormals(); add(new THREE.Mesh(g,mat)); }
}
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
  const R=NULA.wr, Wh=.112, rr=.026, rin=.226;
  const prof=[], arc=(cx,cy,a0,a1)=>{ for(let i=0;i<=5;i++){ const a=a0+(a1-a0)*i/5; prof.push(new THREE.Vector2(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr)); } };
  prof.push(new THREE.Vector2(rin,-Wh*.95)); arc(R-rr,-Wh+rr,-Math.PI/2,0); arc(R-rr,Wh-rr,0,Math.PI/2); prof.push(new THREE.Vector2(rin,Wh*.95));
  if(!M.tyreGeo){ M.tyreGeo=new THREE.LatheGeometry(prof,40); M.tyreGeo.rotateZ(Math.PI/2); }
  const tyre=new THREE.Mesh(M.tyreGeo, M.tyre); tyre.castShadow=true; spin.add(tyre);
  if(!M.rimGeo){   // deväť širokých lúčov, ktoré sa k ráfiku rozširujú a v strede prechádzajú do veľkého taniera ako na fotke
    const Rr=.231, sh=new THREE.Shape(); sh.absarc(0,0,Rr,0,Math.PI*2,false);
    const N=9, ro=.210, ri=.084;
    for(let i=0;i<N;i++){
      const a0=i/N*Math.PI*2, a1=(i+1)/N*Math.PI*2, oa0=a0+.021/ro, oa1=a1-.021/ro, ia0=a0+.0145/ri, ia1=a1-.0145/ri, h=new THREE.Path(), am=(a0+a1)/2, P=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
      h.moveTo(...P(ia0,ri+.008)); h.lineTo(...P(oa0,ro-.014)); h.quadraticCurveTo(...P(oa0,ro),...P(oa0+.05,ro)); h.absarc(0,0,ro,oa0+.05,oa1-.05,false);
      h.quadraticCurveTo(...P(oa1,ro),...P(oa1,ro-.014)); h.lineTo(...P(ia1,ri+.008)); h.quadraticCurveTo(...P(am,ri-.006),...P(ia0,ri+.008)); sh.holes.push(h);
    }
    const g=new THREE.ExtrudeGeometry(sh,{ depth:.014, bevelEnabled:true, bevelThickness:.008, bevelSize:.006, bevelSegments:1, curveSegments:9 }), p=g.attributes.position;
    for(let i=0;i<p.count;i++){ const r=Math.hypot(p.getX(i),p.getY(i)); p.setZ(i, p.getZ(i)-.030*Math.sqrt(Math.max(0,1-(r/Rr)**2))); }   // lúče sa zbiehajú do hlbšieho stredu
    g.computeVertexNormals(); M.rimGeo=g;
    const pr=[[.0,.022],[.026,.022],[.030,.019],[.058,.017],[.072,.010],[.078,0]].map(([r,x])=>new THREE.Vector2(r,x)); M.hubGeo=new THREE.LatheGeometry(pr.reverse(),28); M.hubGeo.rotateZ(-Math.PI/2);
  }
  const rim=new THREE.Mesh(M.rimGeo, M.silver); rim.rotation.y=side*Math.PI/2; rim.position.x=side*.072; spin.add(rim);
  const lip=new THREE.Mesh(M.lipGeo||(M.lipGeo=new THREE.TorusGeometry(.231,.009,6,44)), M.silver); lip.rotation.y=Math.PI/2; lip.position.x=side*.092; spin.add(lip);
  const barrel=new THREE.Mesh(M.barGeo||(M.barGeo=new THREE.CylinderGeometry(.229,.222,.17,32,1,true)), M.barrel); barrel.rotation.z=Math.PI/2; barrel.position.x=side*.008; spin.add(barrel);
  const hub=new THREE.Mesh(M.hubGeo, M.silver); hub.rotation.y=side>0? 0 : Math.PI; hub.position.x=side*.050; spin.add(hub);
  const cap=new THREE.Mesh(M.capGeo||(M.capGeo=new THREE.CylinderGeometry(.024,.024,.003,20)), M.dark); cap.rotation.z=Math.PI/2; cap.position.x=side*.0732; spin.add(cap);
  const capLogo=nulaLogo(M.silver,.17); capLogo.rotation.y=side*Math.PI/2; capLogo.position.x=side*.0755; spin.add(capLogo);
  for(let k=0;k<10;k++){ const a=k/10*Math.PI*2, n=new THREE.Mesh(M.boltGeo||(M.boltGeo=new THREE.SphereGeometry(.0042,6,4)), M.barrel); n.position.set(side*.0665, Math.cos(a)*.062, Math.sin(a)*.062); spin.add(n); }
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(.172,.172,.022,30), M.disc); disc.rotation.z=Math.PI/2; disc.position.x=-side*.012; spin.add(disc);
  const cal=new THREE.Group(); cal.rotation.x=-.7; steer.add(cal);   // strmeň hore vzadu za kotúčom
  const cb=new THREE.Mesh(new THREE.BoxGeometry(.058,.062,.17), M.caliper); cb.position.set(side*.002,.158,0); cal.add(cb);
  steer.position.set(side*NULA.wx, R, front? NULA.wz[0] : NULA.wz[1]);
  return { steer, spin };
}
// okolie pre odlesky na čiernom laku: obloha, svetlý obzor s tmavou siluetou domov a stromov, tmavá zem (spoločné carEnvMap má obzor biely a bok auta by zosvetlel)
let NULA_ENV=null;
function nulaEnv(){
  if(NULA_ENV) return NULA_ENV;
  const face=(k,seed)=>{ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); let q=g.createLinearGradient(0,0,0,128);
    if(k==='up'){ g.fillStyle='#7fb0dc'; g.fillRect(0,0,128,128); return c; } if(k==='down'){ g.fillStyle='#2b2d29'; g.fillRect(0,0,128,128); return c; }
    q.addColorStop(0,'#7fb0dc'); q.addColorStop(.42,'#c9dcea'); q.addColorStop(.5,'#dfe6ea'); q.addColorStop(.501,'#4a4c44'); q.addColorStop(.62,'#33352f'); q.addColorStop(1,'#2b2d29'); g.fillStyle=q; g.fillRect(0,0,128,128);
    for(let x=0,i=seed;x<128;i++){ const a=Math.abs(Math.sin(i*12.9898)*43758.5)%1, w=8+a*18, h=5+((a*7.3)%1)*13; g.fillStyle=i%3? '#2c3a26' : '#77705f'; if(i%3){ g.beginPath(); g.ellipse(x+w/2,66,w*.7,h,0,0,7); g.fill(); } else g.fillRect(x,66-h,w,h); x+=w; }
    return c; };
  const t=new THREE.CubeTexture([face('s',1),face('s',9),face('up'),face('down'),face('s',17),face('s',25)]); t.needsUpdate=true;
  const pm=new THREE.PMREMGenerator(renderer); NULA_ENV=pm.fromCubemap(t).texture; pm.dispose(); t.dispose(); return NULA_ENV;
}
// kreslená optika svetiel: reflektor s ryhovaným sklom a smerovkou, zadné svetlo s čírym pásom (ako na fotkách)
function nulaLampTex(kind){
  const W=384, H=192, mk=()=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; return [c,c.getContext('2d')]; }, [cv,g]=mk(), [ce,e]=mk(); e.fillStyle='#000'; e.fillRect(0,0,W,H);
  if(kind==='head'){   // u = 0 pri maske, 1 na boku
    let q=g.createLinearGradient(0,0,0,H); q.addColorStop(0,'#8f989f'); q.addColorStop(.35,'#eef2f4'); q.addColorStop(.62,'#aab3b9'); q.addColorStop(1,'#dfe5e8'); g.fillStyle=q; g.fillRect(0,0,W,H);
    for(const [x,r] of [[88,70],[182,62]]){ q=g.createRadialGradient(x,H*.5,4,x,H*.5,r); q.addColorStop(0,'#ffffff'); q.addColorStop(.16,'#6d767d'); q.addColorStop(.3,'#dfe5e9'); q.addColorStop(.8,'#bcc5cb'); q.addColorStop(1,'rgba(120,130,138,0)'); g.fillStyle=q; g.fillRect(x-r,0,r*2,H);
      q=e.createRadialGradient(x,H*.5,3,x,H*.5,r); q.addColorStop(0,'#fff'); q.addColorStop(.5,'#8a8574'); q.addColorStop(1,'rgba(0,0,0,0)'); e.fillStyle=q; e.fillRect(x-r,0,r*2,H); }
    g.fillStyle='rgba(255,255,255,.28)'; for(let x=8;x<238;x+=13) g.fillRect(x,10,4,H-20); g.fillStyle='rgba(50,60,68,.22)'; for(let x=14;x<238;x+=13) g.fillRect(x,10,3,H-20);
    g.fillStyle='#e6e4dd'; g.beginPath(); g.moveTo(250,0); g.lineTo(W,0); g.lineTo(W,H); g.lineTo(236,H); g.fill();   // číra smerovka
    q=g.createRadialGradient(306,H*.52,4,306,H*.52,62); q.addColorStop(0,'#e79a3c'); q.addColorStop(.25,'#f1d6ac'); q.addColorStop(1,'rgba(235,235,230,0)'); g.fillStyle=q; g.fillRect(244,0,140,H);
    g.strokeStyle='rgba(90,100,108,.35)'; g.lineWidth=2; for(let y=14;y<H;y+=16){ g.beginPath(); g.moveTo(246,y); g.lineTo(W,y); g.stroke(); }
    g.strokeStyle='#4a5258'; g.lineWidth=5; g.beginPath(); g.moveTo(250,0); g.lineTo(236,H); g.stroke();
  } else {   // u = 0 pri ŠPZ, 1 na boku; plátno má y zhora
    let q=g.createLinearGradient(0,0,0,H); q.addColorStop(0,'#a00812'); q.addColorStop(.5,'#c40d18'); q.addColorStop(1,'#8c0610'); g.fillStyle=q; g.fillRect(0,0,W,H); e.fillStyle='#ff2a20'; e.fillRect(0,0,W,H);
    g.fillStyle='rgba(255,90,80,.22)'; for(let y=6;y<H;y+=9) for(let x=(y/9&1)*4;x<W;x+=9) g.fillRect(x,y,3,3);
    q=g.createLinearGradient(0,62,0,122); q.addColorStop(0,'#aeb9c6'); q.addColorStop(.45,'#f3f6f9'); q.addColorStop(1,'#b9c4cf'); g.fillStyle=q; g.fillRect(0,62,262,60);
    g.fillStyle='rgba(70,84,100,.35)'; for(let y=66;y<120;y+=8) g.fillRect(0,y,262,2); g.fillRect(150,62,3,60);
    e.fillStyle='#200404'; e.fillRect(0,62,262,60); g.fillStyle='rgba(60,0,6,.5)'; g.fillRect(0,122,W,3); g.fillRect(0,59,W,3);
  }
  const t=new THREE.CanvasTexture(cv), te=new THREE.CanvasTexture(ce); t.anisotropy=te.anisotropy=4; return [t,te];
}
// sedadlo z bočného obrysu [z, y], so skosenými hranami; stred v x
function nulaPad(mat, pts, x, w, r){
  const sh=new THREE.Shape(); nulaRound(pts,r||.05,4).forEach(([z,y],i)=>i? sh.lineTo(-z,y) : sh.moveTo(-z,y));
  const g=new THREE.ExtrudeGeometry(sh,{ depth:w-.05, bevelEnabled:true, bevelThickness:.025, bevelSize:.02, bevelSegments:2, curveSegments:4 }); g.rotateY(Math.PI/2); g.translate(x-w/2+.025,0,0);
  return new THREE.Mesh(g,mat);
}
function nulaInterior(M, add){
  for(const x of [.36,-.36]){   // predné sedadlá: na fotke modré poťahy
    add(nulaPad(M.seat,[[.38,.36],[.40,.50],[-.12,.45],[-.14,.33]],x,.50)); add(nulaPad(M.seat,[[-.06,.44],[-.17,.46],[-.42,.98],[-.30,1.03]],x,.48)); add(nulaPad(M.seat,[[-.315,1.03],[-.42,1.02],[-.44,1.17],[-.34,1.18]],x,.26,.035)); }
  add(nulaPad(M.seat,[[-.62,.38],[-.60,.52],[-1.08,.47],[-1.10,.36]],0,1.22)); add(nulaPad(M.seat,[[-1.04,.46],[-1.16,.46],[-1.42,.93],[-1.31,.97]],0,1.22));
  for(const x of [.34,-.34]) add(nulaPad(M.seat,[[-1.32,.95],[-1.41,.94],[-1.43,1.05],[-1.34,1.06]],x,.26,.03));
  add(nulaPad(M.dash,[[.98,.50],[.98,.90],[.80,.935],[.62,.90],[.56,.80],[.62,.52]],0,1.42,.05)); add(nulaPad(M.dash,[[.62,.915],[.60,.955],[.72,.965],[.80,.93]],.36,.40,.02));   // palubná doska a štít nad prístrojmi (odhad)
  add(nulaPad(M.dash,[[.60,.36],[.60,.62],[.10,.50],[-.35,.52],[-.35,.36]],0,.18,.03));
  const sw=new THREE.Group(); sw.position.set(.36,.86,.44); sw.rotation.x=.42; add(sw);   // volant vľavo, sklonený k vodičovi
  sw.add(new THREE.Mesh(new THREE.TorusGeometry(.175,.015,8,30),M.dash)); const hub=new THREE.Mesh(new THREE.CylinderGeometry(.06,.065,.03,16),M.dash); hub.rotation.x=Math.PI/2; sw.add(hub);
  for(const a of [0,Math.PI,-Math.PI/2]){ const s=new THREE.Mesh(new THREE.BoxGeometry(.13,.035,.014),M.dash); s.position.set(Math.cos(a)*.11,Math.sin(a)*.11,0); s.rotation.z=a; sw.add(s); }
  const shelf=new THREE.Mesh(new THREE.BoxGeometry(1.2,.02,.36),M.dash); shelf.position.set(0,.94,-1.62); add(shelf);
}
// spojí pevné diely s rovnakým materiálom do jednej siete (inak by auto malo vyše sto vykresľovaní)
function nulaMerge(body){
  body.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(body.matrixWorld).invert(), by=new Map(), v=new THREE.Vector3(), m=new THREE.Matrix4(), n=new THREE.Matrix3();
  body.traverse(o=>{ if(o.isMesh){ let L=by.get(o.material); if(!L) by.set(o.material,L=[]); L.push(o); } });
  const out=[]; for(const [mat,L] of by){ const P=[], N=[], U=[], I=[];
    for(const o of L){ const g=o.geometry, p=g.attributes.position, q=g.attributes.normal, t=g.attributes.uv; m.multiplyMatrices(inv,o.matrixWorld); n.getNormalMatrix(m); const at=new Int32Array(p.count).fill(-1);
      const use=i=>{ if(at[i]>=0) return at[i]; v.fromBufferAttribute(p,i).applyMatrix4(m); P.push(v.x,v.y,v.z); v.fromBufferAttribute(q,i).applyMatrix3(n).normalize(); N.push(v.x,v.y,v.z); U.push(t? t.getX(i) : 0,t? t.getY(i) : 0); return at[i]=P.length/3-1; };   // len použité vrcholy
      if(g.index) for(let i=0;i<g.index.count;i++) I.push(use(g.index.getX(i))); else for(let i=0;i<p.count;i++) I.push(use(i)); }
    const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); G.setIndex(I);
    const o=new THREE.Mesh(G,mat); o.name='nula-'+mat.name; out.push(o); }
  while(body.children.length) body.remove(body.children[0]); for(const o of out) body.add(o); return out;
}
// koleso má veľa drobných dielov: spojené po materiáloch
function nulaMergeWheel(spin, side, M){
  const C=M.wheelGeo||(M.wheelGeo={}); if(!C[side]) C[side]=nulaMerge(spin); else { while(spin.children.length) spin.remove(spin.children[0]); for(const o of C[side]) spin.add(o.clone()); }   // zadné koleso má spoločnú geometriu s predným
  for(const o of spin.children) o.castShadow=o.material===M.tyre;
}
function nulaCarKit(){
  const env=nulaEnv();
  const std=(o,name)=>{ const m=new THREE.MeshStandardMaterial(Object.assign({ envMap:env }, o)); m.name=name; return m; };
  const [hT,hE]=nulaLampTex('head'), [tT,tE]=nulaLampTex('tail');
  const M={
    paint:new THREE.MeshPhysicalMaterial({ color:0x020203, metalness:0, roughness:.45, clearcoat:1, clearcoatRoughness:.03, envMap:env, envMapIntensity:2.0 }),
    mirror:new THREE.MeshPhysicalMaterial({ color:0xd8161c, metalness:.05, roughness:.35, clearcoat:1, clearcoatRoughness:.05, envMap:env }),   // červené kryty zrkadiel
    trim:std({ color:0x131415, roughness:.8, envMapIntensity:.3 },'trim'),
    seam:std({ color:0x000000, roughness:1, envMapIntensity:0 },'seam'),
    lining:std({ color:0x1d1f22, roughness:1, envMapIntensity:.25, side:THREE.BackSide },'lining'),       // vnútro karosérie: cez okná nesmie byť vidno von
    well:std({ color:0x070708, roughness:1, envMapIntensity:0, side:THREE.DoubleSide },'well'),
    seat:std({ color:0x0c1742, roughness:.95, envMapIntensity:.4 },'seat'),
    dash:std({ color:0x17181a, roughness:.85, envMapIntensity:.4 },'dash'),
    glass:std({ color:0x0c1412, metalness:.1, roughness:.04, envMapIntensity:1.6, transparent:true, opacity:.36, depthWrite:false },'glass'),
    glassDark:std({ color:0x04060a, metalness:.3, roughness:.05, envMapIntensity:1.5, transparent:true, opacity:.84, depthWrite:false },'glass'),   // vzadu fólia
    chrome:std({ color:0xe2e6ec, metalness:1, roughness:.14 },'chrome'),
    headReflector:std({ color:0x8f9498, map:hT, metalness:.3, roughness:.3, envMapIntensity:.7, emissive:0xfff4dc, emissiveMap:hE, emissiveIntensity:0 },'headReflector'),
    headLens:std({ color:0xf4f8ff, metalness:0, roughness:.02, transparent:true, opacity:.10, depthWrite:false },'headLens'),
    tail:std({ color:0xdcdcdc, map:tT, metalness:.05, roughness:.2, envMapIntensity:.7, emissive:0xffffff, emissiveMap:tE, emissiveIntensity:.12 },'tail'),
    amber:std({ color:0xe4e6e4, metalness:.3, roughness:.2, emissive:0xff8a00, emissiveIntensity:.05 },'amber'),
    red:std({ color:0x7c0a12, roughness:.3 },'red'),
    sill:std({ color:0x54585c, metalness:.3, roughness:.55 },'sill'),
    silver:std({ color:0xc8cdd3, metalness:.7, roughness:.32 },'silver'),
    barrel:std({ color:0x6d7278, metalness:.8, roughness:.45, side:THREE.DoubleSide },'barrel'),
    dark:std({ color:0x18191c, metalness:.4, roughness:.45 },'dark'),
    disc:std({ color:0x5a5d61, metalness:.8, roughness:.5 },'disc'),
    caliper:std({ color:0xc8141c, metalness:.2, roughness:.4 },'caliper'),
    tyre:new THREE.MeshLambertMaterial({ color:0x1b1c1e, side:THREE.DoubleSide })
  };
  M.paint.name='paint'; M.mirror.name='mirror';
  const group=new THREE.Group(); group.name='nula';
  const bodyP=new THREE.Group(); bodyP.position.y=.55; group.add(bodyP);
  const body=new THREE.Group(); body.position.y=-.55; bodyP.add(body);
  const T=nulaShell(), put=o=>{ body.add(o); return o; };
  const add=(mat, poly, B, off, h, fl)=>put(nulaDecal(T, mat, poly, B, off, h, fl)), line=(mat, pts, B, w, off, cl)=>put(nulaStrip(T, mat, pts, B, w, off, cl));
  const both=fn=>{ fn(1); fn(-1); }, FB=NULA_B.front(), RB=NULA_B.rear(), TB=NULA_B.top();
  // --- okná: horný okraj kopíruje strechu, zadné bočné sa vzadu skláňa ---
  const P=NULA_P, roof=z=>P.yt(z)-P.cr(z)-.047, span=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  const wF=nulaRound([[.70,.945],...span(.60,-.475,12).map(z=>[z,roof(z)]),[-.475,.968]],.03,3), wR=nulaRound([[-.575,.972],...span(-.575,-1.20,7).map(z=>[z,roof(z)]),[-1.30,1.18],[-1.43,1.0]],.035,3);
  const wW=nulaRound([[-.685,.80],[-.40,.865],[0,.885],[.40,.865],[.685,.80],[.535,.155],[.25,.085],[0,.07],[-.25,.085],[-.535,.155]],.03,3), wB=nulaRound([[-.52,-1.52],[.52,-1.52],[.595,-1.775],[.30,-1.835],[0,-1.848],[-.30,-1.835],[-.595,-1.775]],.04,3);
  const arc=wz=>Array.from({length:48},(_,i)=>{ const a=i/48*Math.PI*2; return [wz+Math.cos(a)*NULA.archR, NULA.wr+Math.sin(a)*NULA.archR]; });
  const up=c=>c[1]>.92&&Math.abs(c[0])>.3;
  const shellG=nulaCut(T,[{ poly:wF, a:2, b:1, ok:up },{ poly:wR, a:2, b:1, ok:up },{ poly:wW, a:0, b:2, ok:c=>c[1]>.9 },{ poly:wB, a:0, b:2, ok:c=>c[1]>.93 },
    ...NULA.wz.map(z=>({ poly:arc(z), a:2, b:1, ok:c=>Math.abs(c[0])>.55&&c[1]<.8 }))]);
  put(new THREE.Mesh(shellG,M.paint));
  { const Q=shellG.attributes.position, I=shellG.index.array, L=[]; for(let i=0;i<I.length;i+=3){ const a=I[i], y=Math.max(Q.getY(a),Q.getY(I[i+1])), z=Q.getZ(a); if(y>.19&&z>-1.95&&z<1.06) L.push(a,I[i+1],I[i+2]); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',Q); g.setAttribute('normal',shellG.attributes.normal); g.setIndex(L); put(new THREE.Mesh(g,M.lining)); }
  both(sx=>{ const B=NULA_B.side(sx); for(const z of NULA.wz) nulaArch(T,sx,z,M,put);
    add(M.glass,wF,B,-.006,.05); add(M.glassDark,wR,B,-.004,.05);
    line(M.trim,wF,B,.022,.002,true); line(M.trim,wR,B,.020,.002,true);
    add(M.trim,[[-.472,.955],[-.472,roof(-.475)+.004],[-.578,roof(-.575)+.004],[-.578,.96]],B,.0015,.05);   // čierny stĺpik medzi oknami
    add(M.trim,[[.80,.925],[.60,.935],[.62,1.02]],B,.004,.03);                                              // päta zrkadla
    // škáry: dvere, blatník s kapotou, nárazníky, prah
    line(M.seam,[[.80,.918],[.80,.62],[.775,.40],[.755,.285],[-.40,.285],[-.485,.36],[-.52,.60],[-.525,.95]],B,.006,.0012);
    line(M.seam,[[1.565,.60],[1.70,.602],[1.83,.605]],B,.007,.0012); line(M.seam,[[-1.665,.625],[-1.80,.632],[-1.93,.64]],B,.007,.0012);
    add(M.trim,nulaRect(-.95,.835,.205,.262,.006),B,.006,.05); add(M.sill,nulaRect(-.94,.825,.262,.272),B,.007,.05);
    // ochranná lišta s chrómovou linkou, kľučka v priehlbine, bočná smerovka
    for(const [a,b] of [[-.905,-.53],[-.515,.735]]){ add(M.trim,nulaRect(a,b,.555,.592,.010),B,.007,.05); add(M.chrome,nulaRect(a+.01,b-.01,.571,.577),B,.0085,.05); }
    add(M.seam,nulaRect(-.465,-.325,.775,.845,.022),B,.0015,.02); add(M.paint,nulaRect(-.455,-.335,.805,.838,.012),B,.014,.02); add(M.dark,nulaEllipse(-.443,.79,.009,.009,12),B,.004,.02);
    add(M.amber,nulaRect(.935,.985,.695,.728,.013),B,.007,.02);
    if(sx<0) line(M.seam,nulaRect(-1.70,-1.545,.755,.905,.045),B,.006,.0012,true); });   // viečko nádrže je na pravej strane (obe fotky)
  add(M.glass,wW,TB,-.004,.06); add(M.glassDark,wB,TB,-.003,.05);
  line(M.trim,wW,TB,.030,.002,true); line(M.trim,wB,TB,.030,.002,true);
  // --- kapota: obvod a dva pozdĺžne prelisy, pod sklom čierna mriežka so stieračmi ---
  add(M.trim,[[-.62,.875],[.62,.875],[.5,.93],[-.5,.93]],TB,.002,.05);
  both(sx=>line(M.seam,[[sx*.715,.86],[sx*.74,1.05],[sx*.725,1.40],[sx*.685,1.66],[sx*.62,1.79]],TB,.006,.0012));
  // --- predok ---
  const hit=(k,a,b)=>nulaRayHit(T, k==='f'? FB : k==='r'? RB : NULA_B.side(k==='l'? 1 : -1), a, b);
  const corner=(sx,f,L)=>{ const B=NULA_B.diag(sx,f); return [B,L.map(([k,a,b])=>{ const p=hit(k==='s'? (sx>0? 'l' : 'p') : k, k==='s'? a : sx*a, b); return p? [p.dot(B.u),p.y] : null; }).filter(Boolean)]; };
  both(sx=>{
    const [B,q]=corner(sx,1,[['f',.335,.592],['f',.60,.588],['s',1.80,.60],['s',1.735,.625],['s',1.725,.672],['f',.76,.705],['f',.60,.722],['f',.395,.728]]), R=nulaRound(q,.018,3), fl=q[0][0]>q[3][0];
    add(M.headReflector,R,B,.003,.025,fl); add(M.headLens,R,B,.009,.03); line(M.seam,R,B,.010,.004,true); });
  const gr=nulaRound([[-.315,.700],[.315,.700],[.262,.505],[-.262,.505]],.045), gi=nulaRound([[-.297,.686],[.297,.686],[.248,.519],[-.248,.519]],.034);
  add(M.chrome,gr,FB,.004,.03); add(M.seam,gi,FB,.006,.03);
  for(const y of [.545,.573,.601,.629,.657]) add(M.dark,nulaRect(-.252-(y-.545)*.28,.252+(y-.545)*.28,y-.0075,y+.0075),FB,.010,.03);
  add(M.dark,nulaRect(-.006,.006,.522,.684),FB,.0095,.03);
  { const p=hit('f',0,.603); const L=nulaLogo(M.chrome,1.15); L.position.copy(p).add(nulaV3(0,0,.020)); put(L); }
  add(M.trim,nulaRect(-.74,.74,.21,.292),FB,.004,.035); both(sx=>{ add(M.trim,nulaRect(1.553,1.822,.21,.292),NULA_B.side(sx),.004,.035); add(M.trim,nulaRect(-1.965,-1.664,.24,.375),NULA_B.side(sx),.004,.035); });                               // spodná časť nárazníka z čierneho plastu
  add(M.seam,nulaRound([[-.36,.355],[.36,.355],[.33,.305],[-.33,.305]],.015),FB,.002,.03);
  both(sx=>add(M.seam,nulaRect(sx>0? .44 : -.68, sx>0? .68 : -.44,.225,.278,.018),FB,.006,.03));
  // --- zadok: svetlá zalomené na bok, výrez pre ŠPZ, škáry piatych dverí, čierny spodok so snímačmi ---
  both(sx=>{
    const [B,q]=corner(sx,-1,[['r',.455,.662],['r',.445,.80],['r',.50,.868],['r',.60,.918],['r',.70,.940],['s',-1.80,.940],['s',-1.765,.80],['s',-1.745,.662]]), R=nulaRound(q,.02,3), fl=q[0][0]>q[6][0];
    add(M.tail,R,B,.005,.025,fl); line(M.seam,R,B,.009,.0045,true);
    line(M.seam,[[sx*.445,.80],[sx*.445,.648]],RB,.006,.0012); });
  line(M.seam,[[-.70,.642],[.70,.642]],RB,.007,.0012);
  line(M.seam,nulaRect(-.335,.335,.688,.872,.03),RB,.008,.0015,true); add(M.trim,nulaRect(-.275,.275,.712,.838,.012),RB,.002,.03);
  { const p=hit('r',0,.912), L=nulaLogo(M.chrome,.8); L.rotation.y=Math.PI; L.position.copy(p).add(nulaV3(0,0,-.012)); put(L); }
  add(M.trim,nulaRect(-.74,.74,.24,.375),RB,.004,.035);
  for(const x of [-.55,-.19,.19,.55]) add(M.dark,nulaEllipse(x,.335,.011,.011,12),RB,.007,.02);
  // ŠPZ: rovné tabuľky na mieste zásahu lúča
  const plateMat=new THREE.MeshLambertMaterial({ map:plateTexture(NULA.plate) }); plateMat.name='plate';
  for(const [B,y,o] of [[FB,.425,.016],[RB,.775,.012]]){ const p=nulaRayHit(T, B, 0, y);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), plateMat); m.position.copy(p).addScaledVector(B.n,o);
    if(B.n.z<0) m.rotation.y=Math.PI; put(m);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.535,.122,.012), M.trim); bk.position.copy(p).addScaledVector(B.n,o-.007); bk.rotation.y=m.rotation.y; put(bk); }
  // --- spätné zrkadlá (červené kryty) ---
  for(const sx of [1,-1]){
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.10,.035,.06), M.trim); arm.position.set(sx*.83,.965,.70); put(arm);
    const h=new THREE.Mesh(nulaMirrorGeo().clone(), M.mirror); h.position.set(sx*.925,1.0,.67); h.rotation.y=sx*.16; h.scale.set(1.12,1.1,1.15); put(h);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(.165,.092), M.chrome); gl.rotation.y=Math.PI+sx*.16; gl.position.set(sx*.918,1.0,.622); put(gl);
  }
  // --- strešný spojler cez celú šírku zadného skla, konce sa skláňajú; tretie brzdové svetlo pod ním ---
  { const n=20, V=[], I=[], C=nulaNear(T,TB,-.6,.6,-1.6,-1.3), top=(x,z)=>{ const p=nulaRayHit(T,TB,x,z,C); return p? p.y : 1.3; };
    for(let i=0;i<=n;i++){ const x=-.555+1.11*i/n, k=Math.pow(Math.abs(x)/.555,5), te=-1.665+.085*k, yr=top(x*.985,-1.44), ye=yr-.020-.012*k;
      for(const [z,y] of [[-1.34,top(x*.985,-1.34)-.003],[-1.42,yr+.016-.012*k],[-1.52,yr+.010-.012*k],[te+.012,ye+.006],[te,ye-.006],[te+.02,ye-.016],[-1.50,top(x*.985,-1.50)-.004]]) V.push(x,y,z); }
    for(let i=0;i<n;i++) for(let j=0;j<6;j++){ const a=i*7+j, b=a+1, c=a+7, d=c+1; I.push(a,b,c,b,d,c); }
    for(const [o,f] of [[0,1],[n*7,0]]) for(let j=1;j<6;j++) I.push(...(f? [o,o+j+1,o+j] : [o,o+j,o+j+1]));
    let g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(V,3)); g.setIndex(I); g.computeVertexNormals(); put(new THREE.Mesh(g,M.paint));
    const b3=new THREE.Mesh(new THREE.BoxGeometry(.30,.012,.012),M.red); b3.position.set(0,top(0,-1.44)-.040,-1.640); put(b3); }
  { const sh=new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(.085,0); sh.lineTo(.115,.062); sh.lineTo(.10,.064); const g=new THREE.ExtrudeGeometry(sh,{ depth:.012, bevelEnabled:true, bevelThickness:.006, bevelSize:.004, bevelSegments:1 });   // krátka anténa vzadu na streche
    g.rotateY(Math.PI/2); g.translate(-.006,P.yt(-1.18)-.006,-1.12); put(new THREE.Mesh(g,M.trim)); }
  // stierače: rameno a guma na skle; zadný má na fotke len čap
  for(const [x0,z0,x1,z1] of [[.50,.875,-.02,.80],[-.10,.90,-.60,.775]]){ const a=nulaRayHit(T,TB,x0,z0), b=nulaRayHit(T,TB,x1,z1), d=b.clone().sub(a), m=new THREE.Mesh(new THREE.BoxGeometry(.014,.014,d.length()),M.trim); m.position.copy(a).add(b).multiplyScalar(.5); m.position.y+=.022; m.quaternion.setFromUnitVectors(nulaV3(0,0,1),d.normalize()); put(m); }
  { const p=nulaRayHit(T,TB,0,-1.80), c=new THREE.Mesh(new THREE.CylinderGeometry(.014,.017,.03,12),M.trim); c.position.copy(p); c.position.y+=.008; c.rotation.x=-.7; put(c); }
  const ex=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.12,16,1,true), M.barrel); ex.rotation.x=Math.PI/2; ex.position.set(.42,.225,-1.90); put(ex);   // koncovka vľavo pod nárazníkom (na fotke ju takmer nevidno – odhad)
  nulaInterior(M,put);
  for(const o of nulaMerge(body)) o.castShadow=o.material===M.paint;
  // --- kolesá: predné ľavé, pravé, zadné ľavé, pravé ---
  const wheels=[], steer=[];
  for(const front of [true,false]) for(const side of [1,-1]){ const w=nulaWheel(side, front, M); nulaMergeWheel(w.spin, side, M); group.add(w.steer); wheels.push(w.spin); if(front) steer.push(w.steer); }
  const flame=carNitroFlame(bodyP, [[.42,.225,-2.04]], -.55);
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
