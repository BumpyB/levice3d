'use strict';
// Levice 3D – modely áut (Peugeot 307, BMW M5, polícia), prepínanie
/* --- auto: Peugeot 307 (5-dverový hatchback) – hladká karoséria z priečnych rezov ---
   Rozmery podľa skutočného auta: dĺžka 4,20 m · šírka 1,75 m · výška 1,51 m · rázvor 2,61 m ·
   pneumatiky 195/65 R15. Lokálne súradnice: +z = dopredu, y = hore, stred auta v 0. */
const BACKFIRE={ gear:-1, t:0, cd:0 };   // stav plameňov pri podraďovaní (updateBackfire)
const CAR={ zF:2.13, zR:-2.13, wz:[1.22,-1.39], wr:.315, wx:.755, archR:.385, color:0xb8bec6 };   // strieborná metalíza
let steerWheels=[], nitroFlame=null;
// monotónny kubický spline (Fritsch–Carlson) – hladké profily bez prekmitov
function mspline(pts){
  const n=pts.length, X=pts.map(p=>p[0]), Y=pts.map(p=>p[1]), d=[], m=new Array(n);
  for(let i=0;i<n-1;i++) d.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
  m[0]=d[0]; m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++) m[i]= d[i-1]*d[i]<=0 ? 0 : (d[i-1]+d[i])/2;
  for(let i=0;i<n-1;i++){
    if(d[i]===0){ m[i]=m[i+1]=0; continue; }
    const a=m[i]/d[i], b=m[i+1]/d[i], s=a*a+b*b;
    if(s>9){ const t=3/Math.sqrt(s); m[i]=t*a*d[i]; m[i+1]=t*b*d[i]; }
  }
  return x=>{
    if(x<=X[0]) return Y[0]; if(x>=X[n-1]) return Y[n-1];
    let i=0; while(x>X[i+1]) i++;
    const h=X[i+1]-X[i], t=(x-X[i])/h, t2=t*t, t3=t2*t;
    return (2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*Y[i+1]+(t3-t2)*h*m[i+1];
  };
}
// profily karosérie v závislosti od z (zozadu dopredu)
const CP={
  yb: mspline([[-2.13,.40],[-2.08,.33],[-2.0,.29],[-1.75,.23],[-1.2,.2],[1.0,.2],[1.6,.22],[1.95,.25],[2.06,.28],[2.13,.33]]),   // spodok
  yB: mspline([[-2.13,.86],[-2.08,.97],[-2.03,1.04],[-1.9,1.07],[-1.5,1.055],[-.8,1.02],[0,.995],[.5,.98],[1.0,.965],[1.3,.92],
               [1.6,.86],[1.9,.785],[2.03,.73],[2.13,.6]]),                                                                         // línia okien / kapota
  yt: mspline([[-2.13,.88],[-2.08,1.0],[-2.04,1.07],[-1.98,1.165],[-1.92,1.255],[-1.86,1.33],[-1.8,1.375],[-1.65,1.42],[-1.4,1.455],[-.9,1.5],
               [-.45,1.51],[-.1,1.48],[.2,1.36],[.6,1.17],[.98,1.0],[1.3,.95],[1.6,.885],[1.9,.81],[2.03,.76],[2.13,.62]]),        // strecha / kapota v strede
  w:  mspline([[-2.13,.55],[-2.09,.72],[-2.04,.80],[-1.95,.845],[-1.8,.866],[-1.4,.873],[1.2,.873],[1.6,.862],[1.85,.83],
               [1.97,.78],[2.05,.70],[2.13,.52]]),                                                                                    // polovičná šírka
  wr: mspline([[-2.13,.42],[-2.0,.55],[-1.86,.575],[-1.2,.605],[-.1,.605],[.5,.665],[.98,.715],[1.6,.73],[1.95,.68],[2.13,.45]])   // šírka strechy
};
const CAR_SV=.70;   // parameter s: 0 = stred spodku, .5 = línia okien, .70 = horná hrana bočných okien, 1 = stred strechy
function carEndK(z){
  if(z>2.07) return Math.sqrt(Math.max(0,1-((z-2.07)/.06)**2));
  if(z<-2.07) return Math.sqrt(Math.max(0,1-((-2.07-z)/.06)**2));
  return 1;
}
// bod pravej polovice rezu v polohe z, parameter s∈[0,1]
function carPt(z,s,o){
  const yb=CP.yb(z), yB=CP.yB(z), yt=CP.yt(z), w=CP.w(z), wr=CP.wr(z), rb=.12;
  let x,y;
  if(s<=.18){ const f=s/.18*Math.PI/2; x=w*.96*Math.pow(Math.sin(f),.5); y=yb+rb-rb*Math.pow(Math.cos(f),.5); }
  else if(s<=.5){ const t=(s-.18)/.32; y=yb+rb+t*(yB-yb-rb);
    x=w*(t<.55? 1-.04*((.55-t)/.55)**2 : 1-.06*((t-.55)/.45)**2); }
  else{
    const xb=w*.94, rc=Math.min(.11, Math.max(.004, yt-yB)), yr=yt-rc;
    if(s<=CAR_SV){ const t=(s-.5)/(CAR_SV-.5); x=xb+(wr-xb)*t; y=yB+(yr-yB)*t; }
    else{ const f=(s-CAR_SV)/(1-CAR_SV)*Math.PI/2; x=wr*Math.pow(Math.cos(f),2/3); y=yr+rc*Math.pow(Math.sin(f),2/3); }
  }
  const k=carEndK(z);
  if(k<1){ const yc=(yb+yt)/2; y=yc+(y-yc)*k; x*=.35+.65*k; }
  o.x=x; o.y=y; o.z=z; return o;
}
// podbehy kolies: body bočnice vnútri kružnice sa zapustia dovnútra, okrajové body sa posunú presne na kružnicu
function archDist(z,y){ let best=null;
  for(const wz of CAR.wz){ const d=Math.hypot(z-wz,y-CAR.wr); if(!best||d<best.d) best={d,wz}; } return best; }
const CAR_S=(()=>{ const S=[];
  for(let i=0;i<=8;i++) S.push(.18*i/8);
  for(let i=1;i<=28;i++) S.push(.18+.32*i/28);
  S.push(.2312,.2504);                                   // ochranná lišta na dverách
  for(let i=1;i<=6;i++) S.push(.5+(CAR_SV-.5)*i/6);
  S.push(CAR_SV+.03);                                    // A-stĺpik / rám strechy
  for(let i=1;i<=12;i++) S.push(CAR_SV+(1-CAR_SV)*i/12);
  S.sort((a,b)=>a-b); return S.filter((v,i)=>!i||v-S[i-1]>1e-4); })();
function carStations(){
  const zs=[]; let z=CAR.zR;
  while(z<CAR.zF){ zs.push(z);
    const nearArch=CAR.wz.some(w=>Math.abs(z-w)<CAR.archR+.04), nearEnd=z<-1.95||z>1.9;
    z+= nearEnd? .012 : nearArch? .016 : .06; }
  zs.push(CAR.zF);
  // hrany okien, stĺpikov, škár dverí a lišty
  zs.push(.975,-.08,-1.83,-2.03,-1.58,-.20,-.30,-1.17,-1.21,.60,.625,.881,.889,-.246,-.254,-1.186,-1.194,-1.05,.82,-1.86);
  zs.sort((a,b)=>a-b); return zs.filter((v,i)=>!i||v-zs[i-1]>.004);
}
const PAINT=0, GLASS=1, TRIM=2;
function carFaceMat(zc,sc,rec){
  if(rec>.5) return TRIM;                                            // vnútro podbehu
  if(sc>.5){
    if(sc<CAR_SV){                                                   // bočné okná
      if(zc<.975 && zc>-1.58){
        if((zc>-.30&&zc<-.20)||(zc>-1.21&&zc<-1.17)||(zc>.60&&zc<.625)) return TRIM;   // B-stĺpik, rám zadných dverí, trojuholníkové okienko
        return GLASS; }
      return PAINT;
    }
    if(sc>CAR_SV+.03){
      if(zc<.975 && zc>-.08) return GLASS;                           // čelné sklo
      if(zc<-1.83 && zc>-2.03) return GLASS;                         // zadné sklo
    }
    return PAINT;
  }
  if(sc>.2 && (Math.abs(zc-.885)<.004 || Math.abs(zc+.25)<.004 || Math.abs(zc+1.19)<.004)) return TRIM;   // škáry dverí
  if(sc>.2312 && sc<.2504 && zc>-1.05 && zc<.82) return TRIM;        // ochranná lišta
  return PAINT;
}
function buildCarBody(mats){
  const zs=carStations(), S=CAR_S, M=S.length, R=2*M-2;
  const pos=new Float32Array(zs.length*R*3), rec=new Float32Array(zs.length*R), sOf=[];
  for(let k=0;k<R;k++) sOf.push(k<M? S[k] : S[2*M-2-k]);
  // pravá polovica: body + vzdialenosť od stredu podbehu
  const P=zs.map((z,i)=>S.map((s,j)=>{ const q=carPt(z,s,{}); q.i=i; q.j=j; const a=archDist(z,q.y); q.side=q.x>.62 && s<.5; q.ad=a; q.in=q.side && a.d<CAR.archR; return q; }));
  const NI=zs.length;
  // okrajové body (vonkajšie aj vnútorné) presne na kružnicu → stena podbehu je hladký valec
  const snap=[];
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j]; if(!q.side) continue;
    let nb=false;
    for(let di=-1;di<=1&&!nb;di++) for(let dj=-1;dj<=1;dj++){ const a=i+di, b=j+dj;
      if((di||dj) && a>=0&&a<NI&&b>=0&&b<M && P[a][b].side && P[a][b].in!==q.in){ nb=true; break; } }
    if(nb) snap.push(q);
  }
  for(const q of snap){ const k=CAR.archR/q.ad.d; q.z=q.ad.wz+(q.z-q.ad.wz)*k; q.y=CAR.wr+(q.y-CAR.wr)*k; }
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j], f=q.in?1:0; if(f) q.x=.60;
    const a=i*R+j; pos[a*3]=q.x; pos[a*3+1]=q.y; pos[a*3+2]=q.z; rec[a]=f;
    if(j>0 && j<M-1){ const b=i*R+(2*M-2-j); pos[b*3]=-q.x; pos[b*3+1]=q.y; pos[b*3+2]=q.z; rec[b]=f; }
  }
  const groups=[[],[],[]];
  for(let i=0;i<zs.length-1;i++) for(let k=0;k<R;k++){
    const k1=(k+1)%R, a=i*R+k, b=i*R+k1, c=(i+1)*R+k, d=(i+1)*R+k1;
    const zc=(zs[i]+zs[i+1])/2, sc=(sOf[k]+sOf[k1])/2, m=carFaceMat(zc,sc,0);
    // prstenec ide dookola → toto poradie smeruje von na celom obvode; čo sa dotýka vnútra podbehu, je čierne
    groups[(rec[a]||rec[b]||rec[c])?TRIM:m].push(a,b,c);
    groups[(rec[b]||rec[d]||rec[c])?TRIM:m].push(b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const idx=[]; let start=0;
  groups.forEach((g,m)=>{ for(const v of g) idx.push(v); geo.addGroup(start,g.length,m); start+=g.length; });
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // okraj podbehu: normála samotnej karosérie (bez vplyvu kolmej steny) → čistá hrana bez zúbkov
  const N=geo.attributes.normal.array;
  for(const q of snap){ if(q.in) continue;
    const n=carFrame(zs[q.i],S[q.j],false).n, a=q.i*R+q.j, b=q.i*R+(2*M-2-q.j);
    N[a*3]=n.x; N[a*3+1]=n.y; N[a*3+2]=n.z; N[b*3]=-n.x; N[b*3+1]=n.y; N[b*3+2]=n.z; }
  for(const m of mats) m.shadowSide=THREE.FrontSide;   // tieň z prednej strany (karoséria sama tiene neprijíma)
  const mesh=new THREE.Mesh(geo,mats); mesh.castShadow=true;
  return mesh;
}
// lokálny rám na povrchu (bod, normála, dotyčnice) – pre svetlá, zrkadlá, kľučky
function carFrame(z,s,mirror){
  const p=carPt(z,s,{}), a=carPt(z+.01,s,{}), b=carPt(z,s+.006,{});
  const V=(q)=>new THREE.Vector3(mirror?-q.x:q.x,q.y,q.z);
  const P=V(p), tz=V(a).sub(P).normalize(), ts=V(b).sub(P).normalize();
  const n=mirror? new THREE.Vector3().crossVectors(tz,ts).normalize() : new THREE.Vector3().crossVectors(ts,tz).normalize();
  return { p:P, n, tz, ts };
}
// bod na prednej (front=true) / zadnej ploche so zadaným x,y + normála
function carEndFrame(x,y,front){
  const inside=(x,y,z)=>{ let prev=carPt(z,CAR_S[0],{}), xm=-1; const q={};
    for(const s of CAR_S){ carPt(z,s,q); if(q.y!==prev.y && (q.y-y)*(prev.y-y)<=0){ const t=(y-prev.y)/(q.y-prev.y); xm=Math.max(xm, prev.x+(q.x-prev.x)*t); }
      prev={x:q.x,y:q.y}; }
    return Math.abs(x)<xm; };
  const zAt=(x,y)=>{ let lo=front?1.6:CAR.zR, hi=front?CAR.zF:-1.6;
    for(let i=0;i<24;i++){ const mid=(lo+hi)/2, ins=inside(x,y,mid); if(front===ins) lo=mid; else hi=mid; }
    return front?lo:hi; };
  const z0=zAt(x,y), zx=zAt(x+.01,y), zy=zAt(x,y+.01);
  const n= front? new THREE.Vector3(-(zx-z0)/.01, -(zy-z0)/.01, 1) : new THREE.Vector3((zx-z0)/.01, (zy-z0)/.01, -1);
  return { p:new THREE.Vector3(x,y,z0), n:n.normalize() };
}
// elipsoid zapustený do karosérie – z povrchu vytŕča len o `out` (svetlá, maska, logo…)
const _blobGeo={};
function carBlob(mat, fr, along, ra, rb, rc, out, seg){
  seg=seg||20; const geo=_blobGeo[seg]||(_blobGeo[seg]=new THREE.SphereGeometry(1,seg,Math.round(seg*.6)));
  const n=fr.n, t=along.clone().addScaledVector(n,-along.dot(n)).normalize(), b=new THREE.Vector3().crossVectors(n,t);
  const m=new THREE.Mesh(geo,mat);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t,b,n));
  m.scale.set(ra,rb,rc);
  m.position.copy(fr.p).addScaledVector(n, out-rc);
  return m;
}
// „nálepka" priamo na povrchu karosérie: tvar v súradniciach (u,v), map(u,v) → [z,s], off(f) = výška nad plechom (f: 0 stred … 1 okraj)
function carDecal(mat, map, boundary, off, mirror, N){
  N=N||40; const K=5, pos=[], idx=[];
  const put=(u,v,f)=>{ const [z,s]=map(u,v), fr=carFrame(z,s,mirror), o=off(f);
    pos.push(fr.p.x+fr.n.x*o, fr.p.y+fr.n.y*o, fr.p.z+fr.n.z*o); return fr.n; };
  const n0=put(0,0,0);
  for(let k=1;k<=K;k++){ const f=k/K; for(let i=0;i<N;i++){ const [u,v]=boundary(i/N); put(u*f,v*f,f); } }
  for(let i=0;i<N;i++) idx.push(0,1+i,1+(i+1)%N);
  for(let k=1;k<K;k++) for(let i=0;i<N;i++){ const a=1+(k-1)*N+i, b=1+(k-1)*N+(i+1)%N, c=1+k*N+i, d=1+k*N+(i+1)%N; idx.push(a,c,b, b,c,d); }
  // poradie vrcholov tak, aby plocha smerovala von z karosérie
  const P=i=>new THREE.Vector3(pos[3*i],pos[3*i+1],pos[3*i+2]);
  const t=new THREE.Vector3().crossVectors(P(idx[1]).sub(P(0)), P(idx[2]).sub(P(0)));
  if(t.dot(n0)<0) for(let i=0;i<idx.length;i+=3){ const x=idx[i+1]; idx[i+1]=idx[i+2]; idx[i+2]=x; }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g,mat);
}
const teardrop=(head,tail)=>t=>{ const a=t*Math.PI*2, u=Math.cos(a); return [u, Math.sin(a)*(tail+(head-tail)*Math.pow((1-u)/2,.8))]; };
const ellipse=t=>[Math.cos(t*Math.PI*2), Math.sin(t*Math.PI*2)];
const roundRect=(p)=>t=>{ const a=t*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
  return [Math.sign(c)*Math.pow(Math.abs(c),2/p), Math.sign(s)*Math.pow(Math.abs(s),2/p)]; };
function carEnvMap(){
  const face=(a,b,c)=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,64); gr.addColorStop(0,a); gr.addColorStop(.5,b); gr.addColorStop(1,c);
    g.fillStyle=gr; g.fillRect(0,0,64,64); return cv; };
  const side=face('#8fbde3','#eef3f6','#6d7766');
  const t=new THREE.CubeTexture([side,side,face('#86b6e0','#9cc6e8','#b4d4ec'),face('#56604f','#56604f','#56604f'),side,side]);
  t.needsUpdate=true; return t;
}
// text slovenskej ŠPZ do obdĺžnika (cx,cy = stred textovej časti, h = výška tabuľky): LV + znak + 336GH
// podľa predlohy: vysoké úzke písmo (veľké písmená ~73 % výšky tabuľky) s rozostupmi, znak s bielym lemom medzi okresom a číslom
function drawPlateText(g, cx, cy, h, maxW, text){
  const a=text.slice(0,2), b=text.slice(2), fs=h*1.02, sw=h*.4, gap=h*.12, sp=h*.06;
  g.font='600 '+fs+'px "DIN Condensed", "Arial Narrow", "Liberation Sans Narrow", "Roboto Condensed", Arial, sans-serif';
  g.textBaseline='alphabetic'; g.textAlign='left';
  const wid=t=>{ let w=0; for(const c of t) w+=g.measureText(c).width+sp; return w-sp; };
  const wa=wid(a), wb=wid(b), tot=wa+wb+sw+2*gap, k=Math.min(.82,maxW/tot);   // písmo stlačené do šírky ako na tabuľke
  const base=fs*.36;   // účiaria tak, aby veľké písmená boli v strede
  const pos=[], run=(t,x)=>{ for(const c of t){ const w=g.measureText(c).width; g.fillText(c,x,base); pos.push([cx+x*k, cx+(x+w)*k]); x+=w+sp; } return x-sp; };
  g.save(); g.translate(cx,cy); g.scale(k,1); let x=-tot/2;
  g.fillStyle='#161616'; x=run(a,x)+gap;
  // štátny znak: biely lem, červený štít, biely dvojkríž na modrom trojvrší (znak sa nestláča)
  const sh=h*.5, y0=-sh/2-h*.02, sx=x;
  g.save(); g.translate(sx+sw/2,0); g.scale(1/k,1); g.translate(-sw/2*k,0);
  // štít podľa predlohy: rovný vrch, zvislé boky do polovice, oblúky do hrotu; dvojkríž s rozšírenými koncami ramien
  // stojí na strednom vrchu modrého trojvršia (kríž sa kreslí pod vrchy)
  const W=sw*k, shield=i=>{ g.beginPath(); g.moveTo(i,y0+i); g.lineTo(W-i,y0+i); g.lineTo(W-i,y0+sh*.5);
    g.bezierCurveTo(W-i,y0+sh*.8,W*.68,y0+sh*.92-i*.4,W/2,y0+sh-i*1.3); g.bezierCurveTo(W*.32,y0+sh*.92-i*.4,i,y0+sh*.8,i,y0+sh*.5); g.closePath(); };
  shield(0); g.fillStyle='#fff'; g.fill(); g.strokeStyle='#8a8a8a'; g.lineWidth=h*.007; g.stroke();
  const L=h*.02; shield(L); g.fillStyle='#d52b1e'; g.fill();
  g.save(); g.clip();
  // rameno kríža: pás dĺžky 2l a hrúbky t, konce sa vydutými oblúkmi rozširujú na 1,8 t
  const arm=(cx,cy,l,t,rot)=>{ const f=t*.9, e=t*1.15; g.save(); g.translate(cx,cy); g.rotate(rot); g.beginPath();
    g.moveTo(-l,-f); g.quadraticCurveTo(-l+e*.35,-t/2,-l+e,-t/2); g.lineTo(l-e,-t/2); g.quadraticCurveTo(l-e*.35,-t/2,l,-f);
    g.lineTo(l,f); g.quadraticCurveTo(l-e*.35,t/2,l-e,t/2); g.lineTo(-l+e,t/2); g.quadraticCurveTo(-l+e*.35,t/2,-l,f); g.closePath(); g.fill(); g.restore(); };
  const c=W/2, t=W*.115; g.fillStyle='#fff';
  arm(c,y0+sh*.4,sh*.3,t,Math.PI/2);   // zvislé rameno od vrchu po stredný vrch
  arm(c,y0+sh*.27,W*.2,t*.92,0);          // horné (kratšie) priečne rameno
  arm(c,y0+sh*.47,W*.32,t,0);              // dolné priečne rameno
  g.fillStyle='#0b4ea2'; g.beginPath();
  for(const [dx,dy,r] of [[.5,.64,.22],[.17,.72,.22],[.83,.72,.22]]){ g.moveTo(W*dx+W*r,y0+sh*dy+W*r); g.arc(W*dx,y0+sh*dy+W*r,W*r,0,Math.PI*2); }
  g.fill(); g.fillRect(0,y0+sh*.86,W,sh*.2);
  g.restore();
  g.restore();
  x+=sw+gap; g.fillStyle='#161616'; run(b,x);
  g.restore();
  return pos;   // [x0,x1] každého znaku na plátne
}
function plateTexture(text, ties){
  const Wc=1040, Hc=224, cv=document.createElement('canvas'); cv.width=Wc; cv.height=Hc; const g=cv.getContext('2d');
  const rr=(x,y,w,h,r)=>{ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); };
  g.fillStyle='#8d8f8c'; g.fillRect(0,0,Wc,Hc);   // hliníkový okraj
  rr(4,4,Wc-8,Hc-8,14); g.fillStyle='#f6f7f4'; g.fill();
  rr(10,10,Wc-20,Hc-20,10); g.strokeStyle='#2a2a2a'; g.lineWidth=5; g.stroke();   // čierny rámik
  // pás EÚ: modrý, kruh 12 hviezd, SK
  g.save(); rr(12,12,Wc-24,Hc-24,8); g.clip(); g.fillStyle='#1f4fb4'; g.fillRect(12,12,104,Hc-24); g.restore();
  g.fillStyle='#ffd400';
  for(let k=0;k<12;k++){ const a=k/12*Math.PI*2, px=64+Math.cos(a)*31, py=76+Math.sin(a)*31;
    g.beginPath(); for(let j=0;j<10;j++){ const r=j%2? 2.6 : 6.4, b=-Math.PI/2+j*Math.PI/5; g.lineTo(px+Math.cos(b)*r, py+Math.sin(b)*r); } g.closePath(); g.fill(); }
  g.fillStyle='#fff'; g.font='600 44px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='alphabetic'; g.fillText('SK',64,182);
  const pos=drawPlateText(g, 578, 112, Hc, 880, text);
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=8;
  if(ties){   // biele sťahovacie pásky: medzi modrým pásom a 1. znakom, medzi znakmi ties-1 a ties (poradie s medzerou bez znaku)
    const tx=[(116+pos[0][0])/2, (pos[ties-1][1]+pos[ties][0])/2];
    for(const x of tx){ const gr=g.createLinearGradient(x-9,0,x+9,0); gr.addColorStop(0,'#cfd2d0'); gr.addColorStop(.5,'#fbfcfa'); gr.addColorStop(1,'#c4c7c5');
      g.fillStyle=gr; g.fillRect(x-9,0,18,Hc);
      g.fillStyle='rgba(0,0,0,.18)'; for(let y=6;y<Hc;y+=7) g.fillRect(x-8,y,16,2); }   // rebrovanie pásky
    tex.plateTies=tx.map(x=>(x/Wc-.5));   // poloha na tabuľke (podiel šírky)
  }
  return tex;
}
function buildWheel(side, front){
  const steer=new THREE.Group(), spin=new THREE.Group(); steer.add(spin);
  const R=CAR.wr, W=.098, rr=.045, rin=.19;
  // pneumatika: zaoblený profil otočený okolo osi
  const prof=[], arc=(cx,cy,a0,a1)=>{ for(let i=0;i<=5;i++){ const a=a0+(a1-a0)*i/5; prof.push(new THREE.Vector2(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr)); } };
  prof.push(new THREE.Vector2(rin,-W*.92));
  arc(R-rr,-W+rr,-Math.PI/2,0); arc(R-rr,W-rr,0,Math.PI/2);
  prof.push(new THREE.Vector2(rin,W*.92));
  const tg=new THREE.LatheGeometry(prof,28); tg.rotateZ(Math.PI/2);
  const tyre=new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ color:0x1d1e20, side:THREE.DoubleSide }));
  tyre.castShadow=true; spin.add(tyre);
  const silver=new THREE.MeshPhongMaterial({ color:0xc9cdd2, specular:0xffffff, shininess:90, envMap:CAR.env, reflectivity:.35, combine:THREE.MixOperation });
  const dark=new THREE.MeshLambertMaterial({ color:0x2b2d31 });
  const ox=side*(W-.035);
  const back=new THREE.Mesh(new THREE.CylinderGeometry(.188,.188,.02,24), dark); back.rotation.z=Math.PI/2; back.position.x=side*(W-.09); spin.add(back);
  const lip=new THREE.Mesh(new THREE.TorusGeometry(.178,.016,6,32), silver); lip.rotation.y=Math.PI/2; lip.position.x=ox; spin.add(lip);
  for(let k=0;k<5;k++){   // 5-lúčový disk
    const sp=new THREE.Mesh(new THREE.BoxGeometry(.03,.15,.052), silver);
    const a=k/5*Math.PI*2; sp.position.set(ox, Math.cos(a)*.1, Math.sin(a)*.1); sp.rotation.x=a; spin.add(sp);
  }
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.035,16), silver); cap.rotation.z=Math.PI/2; cap.position.x=ox+side*.005; spin.add(cap);
  steer.position.set(side*CAR.wx, R, front?CAR.wz[0]:CAR.wz[1]);
  wheels.push(spin); if(front) steerWheels.push(steer);
  return steer;
}
/* --- autá: modely Peugeot 307 a BMW M5 (glTF, vložené v súbore ako gzip/base64), výber v menu ---
   Model: metre, y hore, predok +z, kolesá ako uzly wheel_* (natáčanie) → spin_* (otáčanie).
   Jazdné parametre podľa testovacej plochy: výkon (m/s² pri štarte) a maximálka (m/s).
   Ak sa model nedá načítať (starý prehliadač bez DecompressionStream), použije sa procedurálne auto. */
const CAR_MODELS={
  p307:{ name:'Levica 307', label:'Levica 307', b64:()=>window.LEVICE_CAR_GLB, maxSpeed:52, power:4.0, nitro:4.5,
         rpmMax:4600, engine:'diesel', paintEnv:.85, plate:'LV543BO', exhausts:[[.52,.33,-2.0]], info:'1.6 HDi diesel · 80 kW · max. 187 km/h',
         // znaky Peugeot (chróm): lev vpredu, lev a nápis vzadu [x0,x1,y0,y1,z0,z1, náhrada]; levy na stredoch kolies (polomer)
         debadge:{ body:[[-.2,.2,0,9,1.6,9,'emblem'],[-.2,.2,.8,9,-9,-1.6,'emblem'],[.25,.65,.8,9,-9,-1.6,'text']], capR:.042 } },
  m5:  { name:'EBND M5', label:'EBND M5', b64:()=>window.LEVICE_CAR_GLB_M5, maxSpeed:85, power:7.5, nitro:6,
         rpmMax:8250, engine:'v10', paintEnv:1, backfire:true, plate:'LV826EM',
         gears:[19.5,29.4,43,56,67,80,115],   // SMG7 (m/s pri 8250 ot.); 7. predĺžený, nech na maximálke netočí cez ~6100
         plates:[[0,.243,-2.326, 0,.447,-.894],[0,-.062,2.43, 0,0,1]],   // ŠPZ: stred a normála (model má len 3D text)
         exhausts:[[.44,.28,-2.2],[.555,.28,-2.2],[-.44,.28,-2.2],[-.555,.28,-2.2]], info:'V10 5.0 · 373 kW · max. 306 km/h',
         debadge:{ wheelHide:['logoWhite','logoBlue','lensDark'] } },   // logo na stredoch kolies → kríž (carDebadge)
  // to isté BMW s maskáčovou fóliou (podľa fotky: khaki, piesková, tmavoolivová), ŠPZ z fotky
  m5camo:{ name:'EBND M5 Camo', label:'EBND M5 Camo', b64:()=>window.LEVICE_CAR_GLB_M5, maxSpeed:85, power:7.5, nitro:6,
         rpmMax:8250, engine:'v10', paintEnv:.3, backfire:true, plate:'LV002EO', camo:true,
         gears:[19.5,29.4,43,56,67,80,115],
         plates:[[0,.243,-2.326, 0,.447,-.894],[0,-.062,2.43, 0,0,1]],
         exhausts:[[.44,.28,-2.2],[.555,.28,-2.2],[-.44,.28,-2.2],[-.555,.28,-2.2]], info:'maskáčová fólia · V10 5.0 · 373 kW',
         debadge:{ wheelHide:['logoWhite','logoBlue','lensDark'] } },
  // BMW M3 E46 (tuning model zo SketchUpu, tools/e46_dae.py), červená, ŠPZ od používateľa; zvuk radového šesťvalca odvodený z nahrávky M5 (engine-voices.js)
  e46:{ name:'EBND M3 E46', label:'EBND M3 E46', b64:()=>window.LEVICE_CAR_GLB_E46, maxSpeed:72, power:6.4, nitro:5.5,
         rpmMax:8000, engine:'r6', paintEnv:1, backfire:true, plate:'LV090DA', plateTies:6, e46Extras:true,   // pásky: pri L a medzi D a A
         gears:[17.5,29.3,44.3,60.2,74,96],   // SMG II, 6 st. (m/s pri 8000 ot.); 6. predĺžený ako pri M5
         plates:[[0,-.15,2.142, 0,0,1],[0,.22,-2.253, 0,.18,-.98]],   // ŠPZ: stred a normála v pivote karosérie (y − 0,55); zadná na veku kufra medzi svetlami
         exhausts:[[.2825,.30,-2.30],[-.2825,.30,-2.30]], flameS:1.35, info:'R6 3.2 · 252 kW · max. 250 km/h' },   // plamene: len 2 veľké (jeden na dvojicu koncoviek), podľa želania používateľa
  // 4nuly A3 (procedurálny model podľa fotiek od používateľa, car-nula.js), čierne, ŠPZ z fotky; motor 1.8 turbo je odhad, zvuk odvodený z nahrávky M5 (engine-voices.js)
  nula:{ name:'4nuly A3', label:'4nuly A3', kitFn:()=>nulaCarKit(), maxSpeed:60, power:5.2, nitro:5,
         rpmMax:6500, engine:'t4', info:'1.8 20V turbo · 110 kW · max. 216 km/h',
         gears:[15.3,26.4,38.9,51.4,70] },   // 5 st. (m/s pri 6500 ot.); 5. predĺžený ako pri BMW
  // policajná Škoda Felicia (naháňa hráča po 5 zrazených chodcoch) – nie je na výber
  police:{ name:'Smola Patrícia – polícia', label:'Polícia', b64:()=>window.LEVICE_CAR_GLB_POLICE, npc:true, maxSpeed:46, power:6, nitro:0,
         rpmMax:5800, engine:'diesel', paintEnv:.55, plate:'LV112PZ', plates:[[0,-.09,1.906, 0,-.3,.95],[0,.125,-1.936, 0,0,-1]],
         exhausts:[[-.45,.3,-1.95]], info:'' },
  // civilná Felicia (kópia modelu policajnej bez majáka a polepu) a traktor Zetor 7245 (model z farm.js)
  felicia:{ name:'Smola Patrícia', label:'Smola Patrícia', kitFn:()=>feliciaCarKit(), maxSpeed:43, power:3.4, nitro:4,
         rpmMax:4500, engine:'felicia', paintEnv:.55, info:'1.3 MPI · 50 kW · max. 155 km/h' },
  zetor:{ name:'Traktor 7245', label:'Traktor 7245', tag:'Traktor', kitFn:()=>zetorCarKit(), maxSpeed:11.5, power:2.3, nitro:2.5,
         rpmMax:2300, engine:'zetor', info:'4-valec diesel · 50 kW · max. 40 km/h' },
  // veľké stroje z NPC premávky (farm.js, trucks.js, buses.js) – rýchlosti a výkony sú herné odhady, nie údaje výrobcu
  combine:{ name:'Kombajn Klas Medion 310', label:'Kombajn Klas', tag:'Kombajn', kitFn:()=>combineCarKit(), maxSpeed:7, power:3.2, nitro:2, grassK:.1, mass:6,
         rpmMax:2300, engine:'k6', info:'Medion 310 · lišta C 390 · max. 25 km/h' },
  truck:{ name:'Kamión s návesom', label:'Kamión', tag:'Kamión', kitFn:()=>truckCarKit(), maxSpeed:25, power:2.3, mass:10, nitro:2.5,
         rpmMax:2200, engine:'d6', info:'ťahač s plachtovým návesom · max. 90 km/h' },
  bus:{ name:'Autobus Arriva', label:'Autobus Arriva', tag:'Autobus', kitFn:()=>busCarKit(), maxSpeed:23, power:2.4, mass:8, nitro:2.5,
         rpmMax:2300, engine:'d6b', info:'prímestský autobus · 12,1 m · max. 80 km/h' }
};
let carKey='p307';
async function gunzipB64(b64){
  const bin=atob(b64), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  const st=new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(st).arrayBuffer();
}
let carLights=null;
// vlastné ŠPZ (okres Levice): Peugeot má textúru s dvomi tabuľkami (prekreslí sa text),
// BMW má číslo ako 3D text – skryje sa a na jeho miesto príde tabuľka s textúrou
function setCarPlates(M, body, bodyP, mats){
  const pm=mats.plate;
  if(pm && pm.map && pm.map.image){
    const im=pm.map.image, cv=document.createElement('canvas'); cv.width=im.width; cv.height=im.height;
    const g=cv.getContext('2d'); g.drawImage(im,0,0);
    const W=cv.width, H=cv.height, bg=g.getImageData(W*.5|0, H*.06|0, 1, 1).data;
    // obrázok je uložený hore nohami: dve tabuľky pod sebou, text v bielej časti napravo od modrého pásu
    for(const [y0,y1] of [[.035,.37],[.545,.88]]){
      const x0=W*.1, x1=W*.978, ya=H*y0, yb=H*y1;
      g.fillStyle='rgb('+bg[0]+','+bg[1]+','+bg[2]+')'; g.fillRect(x0,ya,x1-x0,yb-ya);
      g.save(); g.translate(0,ya+yb); g.scale(1,-1);
      drawPlateText(g, (x0+x1)/2, (ya+yb)/2, (yb-ya)*1.06, (x1-x0)*.92, M.plate); g.restore();
    }
    const t=new THREE.CanvasTexture(cv); t.flipY=pm.map.flipY; t.encoding=pm.map.encoding; t.anisotropy=4;
    pm.map=t; pm.needsUpdate=true;
  }
  if(M.plates){
    if(mats.plateWhite) body.traverse(o=>{ if(o.isMesh && o.material===mats.plateWhite) o.visible=false; });
    const tex=plateTexture(M.plate, M.plateTies), mat=new THREE.MeshLambertMaterial({ map:tex }), up=new THREE.Vector3(0,1,0);
    const tieMat=tex.plateTies && new THREE.MeshLambertMaterial({ color:0xffffff, emissive:0x262626 });
    for(const q of M.plates){
      const z=new THREE.Vector3(q[3],q[4],q[5]).normalize(), x=new THREE.Vector3().crossVectors(up,z).normalize(), y=new THREE.Vector3().crossVectors(z,x);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), mat);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      m.position.set(q[0],q[1],q[2]).addScaledVector(z,.004); bodyP.add(m);
      if(tieMat) for(const u of tex.plateTies){   // páska obopína tabuľku, hore zámok
        const t=new THREE.Mesh(new THREE.BoxGeometry(.011,.124,.008), tieMat); t.position.set(u*.52,0,0); m.add(t);
        const h=new THREE.Mesh(new THREE.BoxGeometry(.016,.015,.012), tieMat); h.position.set(u*.52,.066,.002); m.add(h);
      }
    }
  }
}
// erb mesta Levice (zjednodušený podľa obrázka od používateľa): štít so žltým (vľavo) a zeleným (vpravo) lemom,
// modré pole, žltý korunovaný lev s červenou ružou v labe, vľavo dole zelené plamene; súradnice v pixeloch predlohy 1280×1507
function carLeviceErb(g, W, H){
  const s=Math.min(W,H)/1507, ox=(W-1280*s)/2, oy=(H-1507*s)/2;
  g.save(); g.translate(ox,oy); g.scale(s,s); g.lineJoin='round'; g.lineCap='round';
  const shieldPath=(x0,x1,y0,ys,yb)=>{ const c=(x0+x1)/2; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y0); g.lineTo(x1,ys);
    g.bezierCurveTo(x1,ys+(yb-ys)*.55,c+(x1-c)*.45,yb,c,yb); g.bezierCurveTo(c-(c-x0)*.45,yb,x0,ys+(yb-ys)*.55,x0,ys); g.closePath(); };
  const poly=(pts,fill)=>{ g.beginPath(); for(let k=0;k<pts.length;k+=2) g.lineTo(pts[k],pts[k+1]); g.closePath(); g.fillStyle=fill; g.fill(); g.stroke(); };
  g.strokeStyle='#26261e'; g.lineWidth=18;
  shieldPath(10,1270,10,950,1500); g.save(); g.clip();
  g.fillStyle='#e5e43c'; g.fillRect(0,0,640,1507); g.fillStyle='#4caf3f'; g.fillRect(640,0,640,1507); g.restore(); g.stroke();
  shieldPath(155,1125,155,880,1340); g.fillStyle='#146aa8'; g.fill(); g.stroke(); g.save(); g.clip();
  g.lineWidth=14;
  for(const [x,y,h] of [[225,720,520],[315,850,440],[405,985,330]])   // plamene
    poly([x-55,y+h*.35, x,y, x+20,y+h*.25, x+60,y+h*.6, x+50,y+h, x-20,y+h*1.05, x-70,y+h*.75],'#4caf3f');
  g.lineWidth=40; g.strokeStyle='#26261e'; g.beginPath(); g.moveTo(840,830); g.bezierCurveTo(1060,760,980,560,850,540); g.bezierCurveTo(1080,470,1030,330,960,240); g.stroke();   // chvost
  g.lineWidth=22; g.strokeStyle='#e5e840'; g.stroke(); g.strokeStyle='#26261e'; g.lineWidth=14;
  poly([565,320, 640,280, 760,290, 800,380, 810,480, 790,560, 760,650, 790,760, 840,900, 900,960, 940,1100, 940,1180, 780,1230, 760,1130, 830,1110,
        800,1000, 740,960, 700,900, 650,940, 680,1010, 620,1110, 620,1200, 450,1190, 450,1100, 540,1080, 560,980, 470,850, 520,820, 640,800,
        560,700, 470,740, 380,820, 320,790, 330,740, 420,720, 500,640, 480,590, 350,590, 300,620, 260,570, 270,510, 340,520, 480,490,
        540,450, 590,420, 560,380],'#e5e840');   // lev
  poly([580,215, 620,250, 665,185, 715,250, 765,210, 745,275, 600,280],'#e5e840');   // koruna
  g.lineWidth=16; g.strokeStyle='#efe4d0'; g.beginPath(); g.moveTo(640,375); g.quadraticCurveTo(520,395,500,355); g.stroke(); g.strokeStyle='#26261e'; g.lineWidth=14;   // jazyk
  g.lineWidth=26; g.strokeStyle='#3d9a3a'; g.beginPath(); g.moveTo(310,400); g.lineTo(312,540); g.stroke(); g.strokeStyle='#26261e'; g.lineWidth=14;   // stonka
  poly([305,470, 200,410, 250,470],'#4caf3f'); poly([318,470, 430,410, 380,470],'#4caf3f');   // listy
  g.beginPath(); g.arc(305,310,85,0,Math.PI*2); g.fillStyle='#d4322c'; g.fill(); g.stroke();   // ruža
  g.beginPath(); g.arc(305,312,16,0,Math.PI*2); g.fillStyle='#e5e840'; g.fill();
  g.restore(); g.restore();
}
// vymyslená značka Levica: erb Levíc a nápis LEVICA (plátno, priehľadné pozadie)
function carLevicaTex(kind){
  const W=kind==='text'? 512 : 256, H=kind==='text'? 64 : 256, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const g=cv.getContext('2d'), gr=g.createLinearGradient(0,0,0,H);
  gr.addColorStop(0,'#f4f6f8'); gr.addColorStop(.45,'#aab1b8'); gr.addColorStop(.55,'#8d949b'); gr.addColorStop(1,'#e2e6ea');
  g.fillStyle=gr; g.strokeStyle=gr;
  if(kind==='text'){
    g.fillStyle='#fff'; g.font='900 60px "Arial Black", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';   // biela – odtieň a lesk dá chróm
    if('letterSpacing' in g) g.letterSpacing='4px';
    g.fillText('LEVICA',W/2,H/2+2);
  }else{
    carLeviceErb(g, W, H);
  }
  if(kind==='cross'){   // okrúhly odznak s krížom Luftwaffe (Balkenkreuz: čierny kríž s bielym lemom) namiesto loga BMW
    g.clearRect(0,0,W,H); const c=W/2;
    g.beginPath(); g.arc(c,c,c*.98,0,Math.PI*2); g.fillStyle='#1b1c1e'; g.fill();   // tmavý okraj
    g.beginPath(); g.arc(c,c,c*.86,0,Math.PI*2); g.fillStyle=gr; g.fill();          // strieborné pole
    const bar=(a,b)=>{ g.fillRect(c-a,c-b,2*a,2*b); g.fillRect(c-b,c-a,2*b,2*a); };
    g.fillStyle='#fff'; bar(c*.66,c*.23);
    g.fillStyle='#111'; bar(c*.6,c*.13);
  }
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return t;
}
// odstráni trojuholníky materiálu mat s ťažiskom vyhovujúcim test(c) a vráti ich vrcholy (stred, normála, rozmer)
function carCutTris(mesh, test){
  const g=mesh.geometry, P=g.attributes.position, idx=g.index? g.index.array : null, n=idx? idx.length : P.count;
  const keep=[], a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3(), m=new THREE.Vector3(), nrm=new THREE.Vector3(), box=new THREE.Box3();
  for(let i=0;i<n;i+=3){
    const ia=idx?idx[i]:i, ib=idx?idx[i+1]:i+1, ic=idx?idx[i+2]:i+2;
    a.fromBufferAttribute(P,ia); b.fromBufferAttribute(P,ib); c.fromBufferAttribute(P,ic); m.copy(a).add(b).add(c).divideScalar(3);
    if(test(m)){ box.expandByPoint(a); box.expandByPoint(b); box.expandByPoint(c);
      nrm.add(new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a))); }
    else keep.push(ia,ib,ic);
  }
  if(box.isEmpty()) return null;
  g.setIndex(keep);
  return { box, n:nrm };
}
// plocha so znakom: stred, smer von (out), šírka a výška; leží tesne pred vyrezanou plochou
function carBadgePlane(parent, mat, center, out, w, h){
  const z=out.clone().normalize(), up=Math.abs(z.y)>.9? new THREE.Vector3(0,0,1) : new THREE.Vector3(0,1,0);
  const x=new THREE.Vector3().crossVectors(up,z).normalize(), y=new THREE.Vector3().crossVectors(z,x);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h), mat);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)); m.position.copy(center); parent.add(m); return m;
}
// logo BMW na stredoch kolies (materiály D.wheelHide) → skryť a na jeho miesto okrúhly odznak s krížom
function carWheelCross(D, wheels, chrome){
  const m=chrome.clone(); m.map=carLevicaTex('cross'); m.alphaTest=.35; m.metalness=.6; m.name='crossBadge'; m.needsUpdate=true;
  for(const sp of wheels){
    const box=new THREE.Box3(), hid=[];
    sp.traverse(o=>{ if(o.isMesh && D.wheelHide.includes(o.material.name)){ o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); hid.push(o); } });
    if(box.isEmpty()) continue;
    for(const o of hid) o.visible=false;
    const sgn=Math.sign(box.max.x+box.min.x)||1, r=Math.max(box.max.y-box.min.y, box.max.z-box.min.z)/2;
    carBadgePlane(sp, m, new THREE.Vector3(sgn>0? box.max.x+.002 : box.min.x-.002, (box.max.y+box.min.y)/2, (box.max.z+box.min.z)/2), new THREE.Vector3(sgn,0,0), r*2.05, r*2.05);
  }
}
// výmena znakov značky za Levicu (M.debadge): chróm karosérie podľa kvádrov, stredy kolies podľa polomeru od osi
function carDebadge(M, body, wheels, mats){
  const D=M.debadge, chrome=mats.chrome; if(!D || !chrome) return;
  if(D.wheelHide) carWheelCross(D, wheels, chrome);
  if(!D.body && !D.capR) return;
  const meshes=[]; body.traverse(o=>{ if(o.isMesh && o.material===chrome) meshes.push(o); });
  // chróm modelu s textúrou znaku (lesk a odrazy ako pôvodné znaky), priehľadné okolie cez alphaTest
  const bm=t=>{ const m=chrome.clone(); m.map=t; m.alphaTest=.35; m.name='levicaBadge'; m.needsUpdate=true; return m; };
  const texE=bm(carLevicaTex('emblem')), texT=bm(carLevicaTex('text'));
  texE.metalness=.15; texE.roughness=.35; if(texE.color) texE.color.setRGB(1,1,1);   // erb vo farbách, nie tónovaný chrómom
  for(const [x0,x1,y0,y1,z0,z1,kind] of D.body||[]){
    for(const o of meshes){
      const r=carCutTris(o, c=>c.x>x0 && c.x<x1 && c.y>y0 && c.y<y1 && c.z>z0 && c.z<z1); if(!r) continue;
      const out=new THREE.Vector3(0,0,Math.sign(r.box.max.z+r.box.min.z)), sz=r.box.getSize(new THREE.Vector3()), cen=r.box.getCenter(new THREE.Vector3());
      cen.z= out.z>0? r.box.max.z+.003 : r.box.min.z-.003;   // pred najvyšším bodom pôvodného reliéfu
      if(kind==='text') carBadgePlane(o.parent, texT, cen, out, sz.x*1.08, sz.x*1.08/8);
      else carBadgePlane(o.parent, texE, cen, out, Math.max(sz.x,sz.y*.8)*1.05, Math.max(sz.x,sz.y*.8)*1.05);
    }
  }
  if(D.capR) for(const sp of wheels) sp.traverse(o=>{
    if(!o.isMesh || o.material!==chrome) return;
    const r=carCutTris(o, c=>Math.hypot(c.y,c.z)<D.capR); if(!r) return;
    const sgn=Math.sign(r.box.max.x+r.box.min.x)||1, cen=new THREE.Vector3(sgn>0? r.box.max.x+.002 : r.box.min.x-.002, 0, 0);
    const cap=new THREE.Mesh(new THREE.CircleGeometry(D.capR*.95,28), chrome); cap.position.copy(cen).x-=sgn*.004; cap.rotation.y=sgn*Math.PI/2; o.parent.add(cap);   // hladká krytka
    carBadgePlane(o.parent, texE, cen, new THREE.Vector3(sgn,0,0), D.capR*1.1, D.capR*1.1);
  });
}
// zlúčenie geometrií (každá s maticou) do jednej siete – menej kreslení pre disky a rebrá
function carMergeGeos(list){
  const pos=[], nrm=[];
  for(const [geo, mtx] of list){
    const g=(geo.index? geo.toNonIndexed() : geo).applyMatrix4(mtx);
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm,3));
  return out;
}
// tyč (kváder) z bodu a do bodu b: šírka w v rovine kolesa (kolmo na os x), hrúbka t
function carBarMtx(a, b, w, t){
  const u=new THREE.Vector3().subVectors(b,a), L=u.length(); u.normalize();
  const X=new THREE.Vector3().crossVectors(new THREE.Vector3(1,0,0),u).normalize(), Z=new THREE.Vector3().crossVectors(X,u);
  const m=new THREE.Matrix4().makeBasis(X,u,Z).setPosition(a.clone().add(b).multiplyScalar(.5));
  return [new THREE.BoxGeometry(w,L,t), m];
}
// E46 (M.e46Extras): 5 delených lúčov namiesto plného disku modelu (podľa fotky od používateľa) a zvislé rebrá v ladvinkách
function carE46Extras(M, body, wheels, W, mats){
  const rimMat=mats.rimSilver, black=mats.plastic;
  const spokeMat=rimMat && rimMat.clone(); if(spokeMat){ spokeMat.color.multiplyScalar(.72); spokeMat.roughness=.35; spokeMat.name='rimSpokes'; }   // tmavšie strieborné ako na fotke
  if(rimMat) wheels.forEach((sp,i)=>{
    const sg=Math.sign(W[['frontLeft','frontRight','rearLeft','rearRight'][i]].position.x)||1;   // vonkajšia strana kolesa
    sp.traverse(o=>{ if(o.isMesh && o.material===rimMat) o.visible=false; });
    const L=[], I=new THREE.Matrix4(), P=(x,r,a)=>new THREE.Vector3(sg*x, Math.cos(a)*r, Math.sin(a)*r);
    const barrel=new THREE.CylinderGeometry(.286,.286,.25,36,1,true); barrel.rotateZ(Math.PI/2); L.push([barrel,I]);   // vnútro ráfika
    const lip=new THREE.TorusGeometry(.287,.013,6,40); lip.rotateY(Math.PI/2); L.push([lip,new THREE.Matrix4().makeTranslation(sg*.128,0,0)]);
    const hub=new THREE.CylinderGeometry(.068,.075,.034,20); hub.rotateZ(Math.PI/2); L.push([hub,new THREE.Matrix4().makeTranslation(sg*.096,0,0)]);
    for(let k=0;k<5;k++){
      const a=k/5*Math.PI*2, root=P(.098,.06,a), fork=P(.106,.115,a);
      L.push(carBarMtx(root, fork, .052, .03));                                               // spoločný koreň lúča
      for(const d of [-1,1]) L.push(carBarMtx(P(.104,.1,a+d*.04), P(.12,.284,a+d*.13), .03, .026));   // dve ramená k ráfiku (rozchod ~15°)
      const nut=new THREE.CylinderGeometry(.011,.011,.022,6); nut.rotateZ(Math.PI/2);
      L.push([nut,new THREE.Matrix4().makeTranslation(sg*.114, Math.cos(a+Math.PI/5)*.045, Math.sin(a+Math.PI/5)*.045)]);   // skrutky medzi lúčmi
    }
    const cap=new THREE.CylinderGeometry(.03,.032,.02,18); cap.rotateZ(Math.PI/2); L.push([cap,new THREE.Matrix4().makeTranslation(sg*.116,0,0)]);
    const m=new THREE.Mesh(carMergeGeos(L), spokeMat); m.castShadow=true; sp.add(m);
  });
  if(!black) return;
  // ladvinky: vnútorný obrys rámu (zmerané z modelu), predná plocha sa smerom von stáča dozadu
  const L=[], zF=xa=>2.072-.11*Math.max(0,xa-.06), y0=.537, y1=.659, x0=.03, x1=.272;
  const yr=xa=>{ let lo=y0, hi=y1;
    const c=(cx,R)=>{ const d=Math.abs(xa-cx); if(d>0){ const e=R-Math.sqrt(Math.max(0,R*R-d*d)); lo+=e; hi-=e; } };
    if(xa>x1-.045) c(x1-.045,.045); if(xa<x0+.015) c(x0+.015,.015); return [lo,hi]; };
  for(const s of [1,-1]){
    for(let xa=.044; xa<x1-.004; xa+=.02){
      const [lo,hi]=yr(xa), b=new THREE.BoxGeometry(.006,hi-lo,.03);
      L.push([b,new THREE.Matrix4().makeTranslation(s*xa,(lo+hi)/2,zF(xa)-.02)]);
    }
    // tmavé pozadie za rebrami (zakryje červený nárazník v otvore)
    const sh=new THREE.Shape(), r=.04, a0=x0-.004, a1=x1+.004, b0=y0-.006, b1=y1+.006;
    sh.moveTo(a0+.012,b0); sh.lineTo(a1-r,b0); sh.quadraticCurveTo(a1,b0,a1,b0+r); sh.lineTo(a1,b1-r); sh.quadraticCurveTo(a1,b1,a1-r,b1);
    sh.lineTo(a0+.012,b1); sh.quadraticCurveTo(a0,b1,a0,b1-.012); sh.lineTo(a0,b0+.012); sh.quadraticCurveTo(a0,b0,a0+.012,b0);
    const bg=new THREE.ShapeGeometry(sh); if(s<0) bg.scale(-1,1,1);
    L.push([bg,new THREE.Matrix4().makeTranslation(0,0,2.035)]);
  }
  const m=new THREE.Mesh(carMergeGeos(L), black); body.add(m);
}
// BMW má materiál reflektora aj na kľučkách, lište strechy a kufra → v noci svietili; trojuholníky mimo
// prednej časti dostanú vlastný nesvietiaci chróm (samostatná sieť, rovnaká poloha)
function splitCarChrome(group, refl){
  const meshes=[]; group.traverse(o=>{ if(o.isMesh && o.material===refl) meshes.push(o); });
  for(const o of meshes){
    const g=o.geometry, P=g.attributes.position; g.computeBoundingBox();
    const zMin=g.boundingBox.max.z-.7, idx=g.index? g.index.array : null, n=idx? idx.length : P.count;
    const front=[], rest=[];
    for(let i=0;i<n;i+=3){
      const a=idx?idx[i]:i, b=idx?idx[i+1]:i+1, c=idx?idx[i+2]:i+2;
      const cz=(P.getZ(a)+P.getZ(b)+P.getZ(c))/3, cy=(P.getY(a)+P.getY(b)+P.getY(c))/3;
      (cz>zMin && cy<1? front : rest).push(a,b,c);
    }
    if(!rest.length) continue;
    const g2=g.clone(); g2.setIndex(rest); g.setIndex(front);
    const chrome=refl.clone(); chrome.name='chromeTrim'; chrome.emissive.setRGB(0,0,0);
    const m2=new THREE.Mesh(g2, chrome); m2.castShadow=o.castShadow;
    m2.position.copy(o.position); m2.quaternion.copy(o.quaternion); m2.scale.copy(o.scale); o.parent.add(m2);
  }
}
/* ---------- plamene z výfuku ---------- */
/* Prúd mäkkých chumáčov (THREE.Points, jedno volanie na koncovku), pohyb aj farbu počíta shader. Kužele mali ostrý okraj a zozadu, odkiaľ sa
   hráč pozerá najčastejšie, z nich bolo vidno len krúžok. uKind 0 = nitro: stály prúd, pri ústí bielomodrý, na konci sa trhá do oranžova.
   uKind 1 = výšľah pri radení: každý výstrel má vlastný vek uAge – ohnivá guľa vyletí, roztrhá sa a ostane po nej kúdol dymu.
   Miešanie je prednásobené (nie čisto aditívne), aby plameň nezmizol na snehu a svetlej ceste. */
const CAR_FLAME={ uT:{ value:0 }, uH:{ value:800 }, nitro:null, size:new THREE.Vector2(), at:0 };
const CAR_FLAME_VS=`attribute vec4 aS; uniform float uT, uH, uKind, uAge, uSeed; varying vec4 vC; varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float a=aS.y*6.2832, sz, al; vec3 p, c; vec2 d=vec2(cos(a),sin(a));
  float s=length(modelMatrix[0].xyz), z=length(modelMatrix[2].xyz)/max(s,1e-4);
  if(uKind<.5){
    float q=fract(aS.x+uT*(4.2+2.4*aS.z)), fl=.82+.18*sin(uT*47.+aS.w*3.)*sin(uT*31.);
    float w=sin(uT*23.-q*7.)*.035*q*q;
    p=vec3(d*(.012+.05*q*aS.w)+vec2(w,w*.6), -.02-q*(.78+.42*aS.z)*fl*z);
    sz=mix(.10,.21,smoothstep(0.,.35,q))*(1.-.55*smoothstep(.5,1.,q));
    c=mix(vec3(.80,.92,1.),vec3(.20,.46,1.),smoothstep(.04,.30,q)); c=mix(c,vec3(.42,.26,.95),smoothstep(.35,.62,q)); c=mix(c,vec3(1.,.45,.12),smoothstep(.62,.9,q));
    al=smoothstep(0.,.05,q)*pow(1.-q,1.05)*.85; vC=vec4(c*1.25,al*.45);
    if(aS.x<0.){ p=vec3(0.,0.,-.16); sz=.85; al=.13*fl; vC=vec4(.30,.52,1.,0.); }
  } else {
    float r=fract(aS.w*7.3+uSeed), g=1.-exp(-uAge*(11.+9.*aS.z)), k=uAge/.24;
    p=vec3(d*(.015+.17*g*r), -.03-g*(.18+.78*fract(aS.x+uSeed))*z); p.y+=uAge*uAge*1.6;
    sz=(.10+.24*g)*(.7+.6*r);
    float h=k*(.65+.7*r)+.35*fract(aS.x+uSeed);
    c=mix(vec3(1.,.93,.72),vec3(1.,.62,.16),smoothstep(.1,.4,h)); c=mix(c,vec3(.95,.24,.04),smoothstep(.4,.85,h));
    float sm=smoothstep(.8,1.25,h); c=mix(c,vec3(.16,.15,.15),sm);
    al=smoothstep(0.,.012,uAge)*mix(.75*(1.-.45*h),.20*max(0.,1.-(h-1.)/1.6),sm); vC=vec4(c*mix(1.3,1.,sm),al*mix(.55,1.,sm));
    if(aS.x<0.){ p=vec3(0.,0.,-.3); sz=1.5; al=.30*exp(-uAge*16.); vC=vec4(1.,.55,.18,0.); }
  }
  vC.rgb*=al; vN=vec3(aS.zw*19.,uT*3.+aS.y*9.); if(aS.x<0.) vN.z=-1.;
  vec4 mv=modelViewMatrix*vec4(p.xy,p.z/max(z,1e-4),1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(sz*s*projectionMatrix[1][1]*uH*.5/max(-mv.z,.1),500.);
  #include <logdepthbuf_vertex>
}`;
const CAR_FLAME_FS=`varying vec4 vC; varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec2 u=gl_PointCoord*2.-1.; float r=dot(u,u); if(r>1.) discard; float f=(1.-r)*(1.-r);
  if(vN.z>=0.){ vec2 q=u*2.3+vN.xy; f*=smoothstep(-.75,.55,sin(q.x*1.7+sin(q.y*2.1+vN.z))*.6+sin(q.y*2.9+sin(q.x*2.3-vN.z*1.4))*.5); }   // potrhané okraje
  gl_FragColor=vC*f;
}`;
function carFlameMat(kind){
  return new THREE.ShaderMaterial({ uniforms:{ uT:CAR_FLAME.uT, uH:CAR_FLAME.uH, uKind:{ value:kind }, uAge:{ value:9 }, uSeed:{ value:0 } }, vertexShader:CAR_FLAME_VS, fragmentShader:CAR_FLAME_FS,
    transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendEquation:THREE.AddEquation, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor });
}
function carFlamePoints(n, mat){
  const g=new THREE.BufferGeometry(), S=new Float32Array(n*4); for(let i=0;i<n;i++) S.set([i? (i-1)/(n-1) : -1,Math.random(),Math.random(),Math.random()],i*4);      // prvý bod = žiara okolo ústia
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('aS',new THREE.BufferAttribute(S,4)); g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,-.5),1.6);
  const o=new THREE.Points(g,mat); o.renderOrder=3; return o;
}
// koncovky výfuku [x, y, z, (smer hore)]; pri 4 koncovkách užšie. pop = výšľahy pri radení (každá koncovka má vlastný materiál kvôli veku výstrelu)
function carFlameJets(parent, exhausts, dy, sc, pop){
  const flame=new THREE.Group(); flame.visible=false; parent.add(flame); flame.userData.jets=[];
  for(const e of exhausts){
    const jet=new THREE.Group(); jet.position.set(e[0], e[1]+dy, e[2]); jet.userData.s=sc||(exhausts.length>2? .7 : 1); flame.add(jet); flame.userData.jets.push(jet);
    if(e[3]) jet.rotation.x=Math.PI/2;   // zvislý výfuk (traktor)
    jet.add(carFlamePoints(pop? 30 : 46, pop? carFlameMat(1) : CAR_FLAME.nitro||(CAR_FLAME.nitro=carFlameMat(0))));
  }
  return flame;
}
function carNitroFlame(parent, exhausts, dy, sc){ return carFlameJets(parent,exhausts,dy,sc,false); }
// nitro: rýchly nábeh a dohasnutie, jemné chvenie dĺžky (hráč aj súperi v pretekoch); čas shadera beží podľa hodín, volá sa raz za snímku na auto
function carNitroStep(flame, jets, on, dt){
  const U=flame.userData, k=U.k=Math.max(0,Math.min(1,(U.k||0)+(on? dt*9 : -dt*7))); flame.visible=k>0; if(k<=0) return; carFlameTime();
  const t=CAR_FLAME.uT.value; jets.forEach((j,i)=>{ const s=j.userData.s||1, f=1+.10*Math.sin(t*37+i*2.1)+.06*Math.sin(t*61+i*4.3); j.scale.set(s*(.55+.45*k),s*(.55+.45*k),s*Math.max(.05,k)*f*1.15); });
}
function carFlameTime(){ const F=CAR_FLAME; F.uT.value=(performance.now()/1000)%600; F.uH.value=renderer.getDrawingBufferSize(F.size).y; }
// brzdové svetlá: cez deň je zadné svetlo osvetlené slnkom a samotné emissive takmer nevidno → pri brzdení červená žiara
// (sprity pri každom zadnom svetle, v strede zadnej plochy materiálu tail) a nezabrzdené svetlo cez deň trochu tmavšie
let CAR_BRAKE_TEX=null;
function carBrakeGlow(bodyP, tail){
  if(!tail) return ()=>{};
  if(!CAR_BRAKE_TEX){ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,90,70,1)'); gr.addColorStop(.25,'rgba(255,30,20,.55)'); gr.addColorStop(1,'rgba(255,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
    CAR_BRAKE_TEX=new THREE.CanvasTexture(cv); }
  bodyP.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(bodyP.matrixWorld).invert(), v=new THREE.Vector3(), side={ '-1':new THREE.Box3(), '1':new THREE.Box3() };
  bodyP.traverse(o=>{ if(!o.isMesh || o.material!==tail) return;
    const P=o.geometry.attributes.position, m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(m); side[v.x<0? -1 : 1].expandByPoint(v); } });
  const sm=new THREE.SpriteMaterial({ map:CAR_BRAKE_TEX, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0 }); sm.userData.glow=true;
  const spr=[];
  for(const k of ['-1','1']){ const b=side[k]; if(b.isEmpty()) continue;
    const c=b.getCenter(new THREE.Vector3()); c.z=b.min.z-.04;
    const sz=Math.max(.35, Math.min(.7, (b.max.x-b.min.x)*1.6));
    const sp=new THREE.Sprite(sm); sp.scale.set(sz,sz*.75,1); sp.position.copy(c); sp.visible=false; bodyP.add(sp); spr.push(sp); }
  const base=tail.color.clone();
  return (brake,on)=>{ sm.opacity=brake? .9 : 0; for(const sp of spr) sp.visible=!!brake;
    tail.color.copy(base).multiplyScalar(brake||on>.5? 1 : .62); };
}
// hrateľná civilná Felicia: kópia súpravy policajnej Felicie (spoločné geometrie), vlastný lak, svetlá, bez majáka
const FELICIA_COLOR=0x2f6b4f;
function feliciaCarKit(){
  const K=CAR_MODELS.police.kit; if(!K) throw new Error('chýba model policajnej Patrície');
  const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
  const map=new Map(A.map((o,k)=>[o,B[k]]));
  for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);
  const mats={};
  for(const nm of ['paint','tail','headReflector','brake3','amber']) if(K.mats[nm]){ mats[nm]=K.mats[nm].clone(); }
  if(mats.paint){ mats.paint.map=null; mats.paint.color.setHex(FELICIA_COLOR); mats.paint.name='felPaint'; }
  g.traverse(o=>{ if(!o.isMesh) return;
    if(TRAFFIC_HIDE.has(o.material.name) || TRAFFIC_HIDE.has(o.name)){ o.visible=false; return; }
    for(const nm in mats) if(o.material===K.mats[nm]) o.material=mats[nm]; });
  g.name='felicia'; g.visible=false; scene.add(g);
  const flame=map.get(K.flame);
  flame.userData.jets=(K.flame.userData.jets||[]).map(j=>map.get(j));   // clone() kopíruje userData cez JSON – odkazy na plamene treba premapovať
  const glow=carBrakeGlow(map.get(K.body), mats.tail);
  const lights=brake=>{
    const on=typeof DN!=='undefined'? Math.round(Math.max(0,Math.min(1,(DN.N-.25)/.4))*20)/20 : 0;
    if(lights.last===brake+on) return; lights.last=brake+on;
    if(mats.headReflector) mats.headReflector.emissiveIntensity=on*2.6;
    if(mats.tail) mats.tail.emissiveIntensity=brake? 2.2 : .12+on*.8;
    if(mats.brake3) mats.brake3.emissiveIntensity=brake? 3 : .05;
    glow(brake,on);
  };
  return { group:g, body:map.get(K.body), wheels:K.wheels.map(w=>map.get(w)), steer:K.steer.map(w=>map.get(w)), mats, flame, modelFlame:null, pops:null, lights,
           wr:K.wr, wx:K.wx, wz:K.wz.slice(), hl:K.hl, hw:K.hw };
}
// hrateľný Zetor 7245: model z farm.js (počiatok = zadná náprava) posunutý tak, aby stred bol medzi nápravami
function zetorCarKit(){
  if(!FARM.glowTex) throw new Error('farm.js ešte nie je pripravený');
  const Z=buildZetorModel(), group=new THREE.Group(), bodyP=new THREE.Group(), cz=1.1;
  group.name='zetor'; bodyP.position.y=.9; Z.g.position.set(0,-.9,-cz); bodyP.add(Z.g); group.add(bodyP);
  Z.g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  // poradie kolies ako pri autách: predné ľavé, pravé, zadné ľavé, pravé; predné menšie → točia sa rýchlejšie
  const wheels=[Z.wheels[2],Z.wheels[3],Z.wheels[0],Z.wheels[1]];
  Z.wheels[2].userData.spinK=Z.wheels[3].userData.spinK=.74/.5;
  const flame=carNitroFlame(Z.g, [[-.42,2.98,.85,1]], 0);
  const lights=brake=>{
    const on=typeof DN!=='undefined'? Math.round(Math.max(0,Math.min(1,(DN.N-.25)/.4))*20)/20 : 0, fl=(performance.now()/450|0)%2;
    const key=brake+on*2+fl*10; if(lights.last===key) return; lights.last=key;
    Z.lamp.emissive.setRGB(on,on*.95,on*.85);
    for(const sp of Z.lights) sp.material.opacity= sp.userData.tail? (brake? 1 : on*.8) : on;
    Z.beacon.material.emissive.setRGB(fl*.9,fl*.4,0); Z.bGlow.material.opacity=fl*(.35+.65*on);   // maják bliká
  };
  group.visible=false; scene.add(group);
  return { group, body:bodyP, wheels, steer:Z.steer, mats:{}, flame, modelFlame:null, pops:null, lights, smoke:zetorSmoke(Z.g), wheelie:true,
           wr:.74, wx:.82, wz:[2.2-cz, -cz], hl:2.15, hw:1.08 };
}
// spoločné svetlá veľkých strojov: 0…1 podľa tmy
function bigNightOn(){ return typeof DN!=='undefined'? Math.round(Math.max(0,Math.min(1,(DN.N-.25)/.4))*20)/20 : 0; }
// hrateľný kombajn CLAAS: model z farm.js (počiatok = predná náprava), stred súpravy v strede dĺžky (lišta vpredu, drvič vzadu).
// Riadi zadná náprava (otáča sa opačne – steerK −1), prihrabovač sa točí, keď stroj ide.
function combineCarKit(){
  if(!FARM.glowTex) throw new Error('farm.js ešte nie je pripravený');
  const C=buildCombineModel(), group=new THREE.Group(), bodyP=new THREE.Group(), sh=-.25;
  group.name='combine'; bodyP.position.y=1.2; C.g.position.set(0,-1.2,sh); bodyP.add(C.g); group.add(bodyP);
  C.g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  C.wheels[2].userData.spinK=C.wheels[3].userData.spinK=.82/.56;
  for(const s of C.steer) s.userData.steerK=-1;
  const flame=carNitroFlame(C.g, [[.6,3.45,-3.7,1]], 0);
  const lights=brake=>{
    const on=bigNightOn(), fl=(performance.now()/450|0)%2, key=brake+on*2+fl*10; if(lights.last===key) return; lights.last=key;
    for(const sp of C.lights) sp.material.opacity= sp.userData.tail? (brake? 1 : on*.8) : on;
    C.beacon.material.emissive.setRGB(fl*.9,fl*.4,0); C.bGlow.material.opacity=fl*(.35+.65*on);   // maják bliká
  };
  const blood=combineBlood(C);
  const tick=dt=>{ C.reel.rotation.x-=(Math.max(0,car.fwd||0)*.9+blood.spin())*dt; blood.update(dt); };
  group.visible=false; scene.add(group);
  return { group, body:bodyP, wheels:C.wheels.slice(), steer:C.steer, mats:{}, flame, modelFlame:null, pops:null, lights, tick, grind:blood.grind,
           wr:.82, wx:1.42, wz:[sh, sh-3.6], hl:5.3, hw:2.1, cam:1.55, colR:1.6, colOffs:[-3.6,-1.2,1.2,3.6] };
}
// kombajn a chodec pred lištou (peds.js → CAR.grind): chodca to vtiahne do lišty, prihrabovač sa roztočí
// a z konca vyprázdňovacieho šneka strieka krv (častice s gravitáciou, ~2,5 s na každého)
function combineBlood(C){
  const cv=document.createElement('canvas'); cv.width=cv.height=32; const g=cv.getContext('2d'), gr=g.createRadialGradient(16,16,0,16,16,16);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.6,'rgba(255,255,255,.8)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32);
  const tex=new THREE.CanvasTexture(cv), pool=[];
  for(let i=0;i<140;i++){ const m=new THREE.SpriteMaterial({ map:tex, color:i%3? 0x8c0606 : 0xb3120e, transparent:true, depthWrite:false, opacity:0 });
    const sp=new THREE.Sprite(m); sp.visible=false; sp.userData={ t:9, life:1, vx:0, vy:0, vz:0, s:.2 }; scene.add(sp); pool.push(sp); }
  const tip=new THREE.Vector3(), aim=new THREE.Vector3(), hdr=new THREE.Vector3();
  let left=0, burst=0, acc=0, k=0, reelK=0, augA=0;
  const emit=(p,dir,spd,spread,life,size)=>{ const s=pool[k++%pool.length], u=s.userData;
    s.position.copy(p); s.visible=true; s.material.opacity=.92;
    Object.assign(u,{ t:0, life, s:size, vx:dir.x*spd+(Math.random()-.5)*spread+car.vx, vy:dir.y*spd+(Math.random()-.5)*spread, vz:dir.z*spd+(Math.random()-.5)*spread+car.vz }); };
  return {
    grind(){ left=Math.min(7,left+3); burst=.35; reelK=6; thud(.7); },
    spin(){ return reelK; },
    update(dt){
      reelK=Math.max(0,reelK-dt*3);
      // šnek pri mletí vykývne doľava ako pri vyprázdňovaní (farm.js), potom sa zloží späť
      const aT= left>.6? 1 : 0; augA+=Math.max(-dt/1.6, Math.min(dt/1.2, aT-augA));
      C.auger.rotation.y=-Math.PI/2*(1-Math.cos(Math.PI*augA))/2;
      if(left>0 || burst>0){ C.g.updateMatrixWorld(true);
        // ústie šneka (zložený dozadu, koniec skosený nadol) a smer prúdu
        C.auger.localToWorld(tip.set(0,-.05,-FARM_AUGER_L-.1)); C.auger.localToWorld(aim.set(0,-.9,-FARM_AUGER_L-1)); aim.sub(tip).normalize();
        acc+=dt*(left>0 && augA>.45? 70 : 0);
        while(acc>=1){ acc-=1; emit(tip, aim, 4+Math.random()*2.5, 1.2, 1.1+Math.random()*.5, .18+Math.random()*.22); }
        if(burst>0){ C.g.localToWorld(hdr.set((Math.random()-.5)*3,.8,4.2));   // krátky výstrek pri lište
          for(let i=0;i<4;i++) emit(hdr, aim.set(0,1,0), 2.5, 3, .7, .2+Math.random()*.2); }
        left=Math.max(0,left-dt); burst=Math.max(0,burst-dt); }
      for(const s of pool){ const u=s.userData; if(u.t>=u.life){ if(s.visible){ s.visible=false; s.material.opacity=0; } continue; }
        u.t+=dt; u.vy-=9.81*dt;
        s.position.x+=u.vx*dt; s.position.y+=u.vy*dt; s.position.z+=u.vz*dt;
        const gy=groundH(s.position.x,s.position.z); if(s.position.y<gy+.05){ s.position.y=gy+.05; u.vx*=.2; u.vz*=.2; u.vy=0; }   // kvapky ostanú chvíľu ležať
        s.scale.set(u.s,u.s,1); s.material.opacity=.92*Math.min(1,(u.life-u.t)/.35); }
    } };
}
// hrateľný kamión: ťahač z trucks.js (počiatok = stred zadného tandemu… predná náprava +3,7 m) a kĺbový náves.
// Náves sa ťahá za točňou rovnako ako v NPC premávke (truckStep): nápravy idú za točňou, lom najviac TRUCK_ART.
const TRUCK_KIT_SH=-1.55;   // posun modelu k stredu medzi nápravami
function truckKitKing(){ return TRUCK_KIT_SH-TRC.KING; }   // točňa v súradniciach súpravy (TRC je v trucks.js – načíta sa neskôr)
function truckCarKit(){
  if(!FARM.glowTex) throw new Error('farm.js ešte nie je pripravený');
  const T=truckMakeModel('nano'), M=T.M, group=new THREE.Group(), bodyP=new THREE.Group();
  M.paint.color.setHex(0x1d4f9c); M.paintD.color.copy(truckShade(0x1d4f9c,.78));   // pevné farby (NPC sú náhodné)
  M.curtain.color.setHex(0xdedbd4); M.curtainD.color.copy(truckShade(0xdedbd4,.82)); M.curtainL.color.copy(truckShade(0xdedbd4,1.35)); M.frame.color.copy(truckShade(0xdedbd4,.55));
  scene.remove(T.g); T.g.visible=true; T.g.position.set(0,-.9,TRUCK_KIT_SH); bodyP.position.y=.9; bodyP.add(T.g); group.add(bodyP);
  group.name='truck'; T.tg.name='truckTrailer';
  for(const g of [T.g,T.tg]) g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  const flame=carNitroFlame(T.g, [[1.12,.55,.6]], 0);
  const smoke=zetorSmoke(T.g, new THREE.Vector3(.95,3.3,1.5), 'truck', 1.7);   // kúdoly čierneho dymu z komína za kabínou pod plynom
  const lights=brake=>{
    const on=bigNightOn(), key=brake+on*2; if(lights.last===key) return; lights.last=key;
    M.head.emissiveIntensity=on*2.4; M.tail.emissiveIntensity=.15+on*1.1; M.brake.emissiveIntensity=brake? 2.6 : on*.25;
    for(const s of T.hGlow) s.material.opacity=on*.8;
    for(const s of T.tGlow) s.material.opacity=on*.5+(brake? .4 : 0);
  };
  // náves: A = stred náprav návesu; po teleporte (placeCar, R) sa postaví rovno za ťahač
  const A={ x:0, z:0, h:0, y:undefined, px:NaN, pz:NaN };
  const tick=dt=>{
    const fx=Math.cos(car.h), fz=Math.sin(car.h), kx=car.x+fx*truckKitKing(), kz=car.z+fz*truckKitKing();
    // teleport = ťahač poskočil o viac, ako stihne prejsť za snímku (prvé zobrazenie, placeCar, R); pri jazde sa náves nesmie resetovať
    const jump=Math.hypot(car.x-A.px,car.z-A.pz), lim=4+Math.hypot(car.vx,car.vz)*Math.max(dt,.05)*2;
    if(!(jump<=lim)){ A.x=kx-fx*TRV.AXLE; A.z=kz-fz*TRV.AXLE; A.y=undefined; }
    A.px=car.x; A.pz=car.z;
    let hT=Math.atan2(kz-A.z,kx-A.x);
    const ja=Math.atan2(Math.sin(hT-car.h),Math.cos(hT-car.h));
    if(Math.abs(ja)>TRUCK_ART) hT=car.h+(ja>0? TRUCK_ART : -TRUCK_ART);
    const ox=A.x, oz=A.z; A.x=kx-Math.cos(hT)*TRV.AXLE; A.z=kz-Math.sin(hT)*TRV.AXLE;
    const ux=Math.cos(hT), uz=Math.sin(hT), mx=kx-ux*TRV.KING, mz=kz-uz*TRV.KING;
    const yF=surfaceH(mx+ux*TRV.L*.45,mz+uz*TRV.L*.45,car.y).h, yR=surfaceH(mx-ux*TRV.L*.45,mz-uz*TRV.L*.45,car.y).h;
    A.y= A.y===undefined? (yF+yR)*.5 : A.y+((yF+yR)*.5-A.y)*Math.min(1,dt*9);
    T.tg.position.set(mx,A.y+ROAD_Y,mz); T.tg.rotation.order='YXZ'; T.tg.rotation.set(-Math.atan2(yF-yR,TRV.L*.9), Math.PI/2-hT, 0);
    const ds=(A.x-ox)*ux+(A.z-oz)*uz; for(const w of T.tWheels) w.rotation.x+=ds/TRV.WR;
  };
  // náhľad v menu: ťahač a náves rovno za sebou
  const showObj=()=>{ const g=new THREE.Group(), a=menuCloneObj(group), b=menuCloneObj(T.tg);
    a.position.set(0,0,0); a.rotation.set(0,0,0); b.position.set(0,0,truckKitKing()-TRV.KING); b.rotation.set(0,0,0); a.visible=b.visible=true; g.add(a,b); return g; };
  group.visible=false; scene.add(group); T.tg.visible=false;
  return { group, body:bodyP, wheels:T.wheels, steer:T.steer, mats:{}, flame, modelFlame:null, pops:null, lights, tick, showObj, extra:[T.tg], smoke,
           wr:TRC.WR, wx:1.08, wz:[3.7+TRUCK_KIT_SH, -.6+TRUCK_KIT_SH], hl:3.4, hw:1.3, cam:1.85, colR:1.35, colOffs:[-1.9,0,1.9] };
}
// hrateľný autobus: model z buses.js (prímestská schéma Arriva), predné kolesá dostanú otočné čapy
function busCarKit(){
  if(!busGeo) busGeo=buildBusGeometry();
  const grp=makeBusMesh(); busScheme(grp,'region'); grp.name='bus';
  const body=grp.children[0], wheels=[], steer=[];
  const W=grp.children.filter(o=>o.isMesh && o.geometry===busGeo.wheel), H=grp.children.filter(o=>o.isMesh && o.geometry===busGeo.hub);
  W.forEach((w,i)=>{ const h=H[i];
    if(w.position.z>0){ const kn=new THREE.Group(); kn.position.copy(w.position); grp.add(kn);
      h.position.sub(w.position); w.position.set(0,0,0); kn.add(w,h); steer.push(kn); }
    wheels.push(w); w.castShadow=true; });
  wheels.sort((a,b)=>(b.parent!==grp)-(a.parent!==grp));   // predné (v čapoch) prvé – ručná brzda blokuje zadné
  const flame=carNitroFlame(body, [[-.8,.38,-BUS_L/2-.05]], 0);
  // svetlá: na namaľované svetlomety a zadné svetlá (buses.js busTextures) svietiace plochy; nočné sprity (dnBusGlow) sú
  // spoločné pre všetky autobusy → hrateľný dostane vlastné kópie, aby zadné žiarili pri brzdení
  const px=BUS_W/256, hw=BUS_W/2, hl=BUS_L/2;
  const head=new THREE.MeshLambertMaterial({ color:0xf2f4f0, emissive:0xfff4dc, emissiveIntensity:0 }), tail=new THREE.MeshLambertMaterial({ color:0xc81e22, emissive:0xff2418, emissiveIntensity:.12 });
  head.userData.glow=tail.userData.glow=true;
  const glowF=[], glowR=[];
  body.traverse(o=>{ if(!o.isSprite) return;
    const rear=o.material===DN.busGlow.rear; o.material=o.material.clone(); (rear? glowR : glowF).push(o); });
  for(const sx of [-1,1]){
    const hp=new THREE.Mesh(new THREE.PlaneGeometry(46*px,.23), head); hp.position.set(sx*(hw-39*px),.565,hl+.006); body.add(hp);
    const tp=new THREE.Mesh(new THREE.PlaneGeometry(20*px,1.0), tail); tp.position.set(sx*(hw-18*px),1.1,-hl-.006); tp.rotation.y=Math.PI; body.add(tp);
  }
  const lights=brake=>{
    const on=bigNightOn(), key=brake+on*2; if(lights.last===key) return; lights.last=key;
    head.emissiveIntensity=on*1.4; tail.emissiveIntensity=brake? 2.2 : .12+on*.8;
    for(const g of glowF) g.material.opacity=on; for(const g of glowR) g.material.opacity=brake? 1 : on*.6;
  };
  lights(false);
  grp.visible=false;
  return { group:grp, body, wheels, steer, mats:{}, flame, modelFlame:null, pops:null, lights,
           wr:.5, wx:BUS_W/2-.2, wz:[BUS_AXF, BUS_AXR], hl:BUS_L/2, hw:BUS_W/2, cam:1.9, colR:1.35, colOffs:[-4.6,-1.55,1.55,4.6] };
}
// Zetor na zadných kolesách: nitro s plynom zdvihne predok (uhol a, rýchlosť v, čas nitra t)
const CAR_WHEELIE={ a:0, v:0, t:0 };
function updateWheelie(dt){
  const W=CAR_WHEELIE, thr=state==='drive' && (keys['ArrowUp']||keys['KeyW']||TOUCH.up);
  W.t= NITRO.active? W.t+dt : 0;
  const lift=NITRO.active && thr && W.t<1.3 && !car.air, T=lift? .42 : 0, kd=Math.min(dt,.033);
  W.v+=((T-W.a)*(lift? 24 : 32)-W.v*(lift? 6 : 2.5))*kd; W.a+=W.v*kd;
  if(W.a<0){ const imp=-W.v; W.a=0; W.v=imp>.6? imp*.25 : 0;   // dopad predných kolies
    if(imp>.6){ look.shake=Math.min(.7,imp*.25); if(typeof thud==='function') thud(Math.min(.8,imp*.3)); } }
  W.a=Math.min(W.a,.6);
}
// čierny dym z výfuku Zetora pod plynom (oblaky v svete, stúpajú a rozplývajú sa); pri voľnobehu len slabý obláčik.
// To isté pre komín ťahača (truckCarKit): pipe = ústie v súradniciach modelu, key = carKey vozidla, big = veľkosť oblakov
function zetorSmoke(model, pipeP, key, big){
  key=key||'zetor'; big=big||1;
  const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.5,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
  const tex=new THREE.CanvasTexture(cv), pool=[], pipe=new THREE.Vector3(), P=pipeP? pipeP.clone() : new THREE.Vector3(-.42,3.0,.85);
  for(let i=0;i<60;i++){ const m=new THREE.SpriteMaterial({ map:tex, color:0x141414, transparent:true, depthWrite:false, opacity:0 });
    const sp=new THREE.Sprite(m); sp.visible=false; sp.userData={ t:9, life:1, vx:0, vy:0, vz:0, a:0, s0:.3, s1:2 }; scene.add(sp); pool.push(sp); }
  let acc=0, k=0;
  return dt=>{
    const drive=state==='drive' && carKey===key;
    const thr=drive && (keys['ArrowUp']||keys['KeyW']||TOUCH.up), sp=Math.hypot(car.vx,car.vz);
    // pod plynom hustý čierny (najviac pri rozbiehaní), inak občas sivý obláčik
    const rate= !drive? 0 : thr? 26-10*Math.min(1,sp/11) : 2.5, dark= thr? .62 : .18;
    acc+=rate*dt;
    if(acc>=1){ model.updateMatrixWorld(); pipe.copy(P); model.localToWorld(pipe); }
    while(acc>=1){ acc-=1; const s=pool[k++%pool.length], u=s.userData;
      s.position.copy(pipe); s.visible=true;
      Object.assign(u, { t:0, life:(thr? 1.6+Math.random()*.8 : 1.1)*(.6+.4*big), a:dark*(.75+Math.random()*.25), s0:.35*big, s1:(thr? 2.2+Math.random()*1.2 : 1.2)*big,
        vx:car.vx*.6+(Math.random()-.5)*.5, vy:1.6+Math.random()*.8, vz:car.vz*.6+(Math.random()-.5)*.5 }); }
    for(const s of pool){ const u=s.userData; if(u.t>=u.life){ if(s.visible){ s.visible=false; s.material.opacity=0; } continue; }
      u.t+=dt; const q=Math.min(1,u.t/u.life), dr=Math.exp(-dt*1.6);
      u.vx*=dr; u.vz*=dr; u.vy*=Math.exp(-dt*.8);
      s.position.x+=u.vx*dt; s.position.y+=u.vy*dt; s.position.z+=u.vz*dt;
      const sc=u.s0+(u.s1-u.s0)*Math.sqrt(q); s.scale.set(sc,sc,1);
      s.material.opacity=u.a*(1-q)*Math.min(1,u.t/.08); }
  };
}
// maskáčová textúra (opakovateľná – škvrny sa kreslia aj posunuté o šírku plátna)
function carCamoTexture(){
  const N=512, cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d');
  let sd=20021; const rnd=()=>((sd=(sd*16807)%2147483647)/2147483647);
  g.fillStyle='#a9a780'; g.fillRect(0,0,N,N);
  const blob=(col, r0, r1, n)=>{ g.fillStyle=col;
    for(let i=0;i<n;i++){ const cx=rnd()*N, cy=rnd()*N, r=r0+rnd()*(r1-r0), k=9+(rnd()*5|0), ph=rnd()*6.28, sx=.7+rnd()*.9;
      const pts=[]; for(let j=0;j<k;j++){ const a=j/k*Math.PI*2, rr=r*(.6+.4*Math.sin(a*2+ph)+.25*rnd()); pts.push([Math.cos(a)*rr*sx, Math.sin(a)*rr]); }
      for(const ox of [-N,0,N]) for(const oy of [-N,0,N]){ g.beginPath();
        for(let j=0;j<=k;j++){ const p=pts[j%k], q=pts[(j+1)%k], mx=(p[0]+q[0])/2, my=(p[1]+q[1])/2;
          if(!j) g.moveTo(cx+ox+mx, cy+oy+my); else g.quadraticCurveTo(cx+ox+p[0], cy+oy+p[1], cx+ox+mx, cy+oy+my); }
        g.fill(); } } };
  blob('#c8c4a0', 40, 85, 9);   // piesková
  blob('#878870', 30, 70, 8);   // sivoolivová
  blob('#5d5f46', 26, 60, 10);  // tmavá olivová
  blob('#b8b690', 18, 34, 10);
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; return t;
}
// lak → maskáč: model nemá použiteľné UV laku, textúra sa premieta z troch strán v súradniciach modelu (m)
function carCamoPaint(m){
  const tex=carCamoTexture();
  m.color.setRGB(1,1,1); m.map=null; m.name='camoPaint';
  if('roughness' in m) m.roughness=Math.max(m.roughness||0,.55);
  if('clearcoat' in m) m.clearcoat=0;
  m.onBeforeCompile=sh=>{
    sh.uniforms.camoTex={ value:tex };
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCamoP; varying vec3 vCamoN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCamoP=position; vCamoN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D camoTex; varying vec3 vCamoP; varying vec3 vCamoN;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 cw=pow(abs(normalize(vCamoN)),vec3(4.)); cw/=cw.x+cw.y+cw.z;
        vec3 cp=vCamoP/3.2;
        vec3 cc=texture2D(camoTex,cp.zy).rgb*cw.x+texture2D(camoTex,cp.xz+.37).rgb*cw.y+texture2D(camoTex,cp.xy+.71).rgb*cw.z;
        diffuseColor.rgb*=cc;`);
  };
  m.customProgramCacheKey=()=>'carCamo';
  m.needsUpdate=true;
}
async function loadCarKit(key, env){
  const M=CAR_MODELS[key], b64=M.b64();
  if(!b64) throw new Error('model '+M.name+' chýba');
  const buf=await gunzipB64(b64);
  const gltf=await new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej));
  const body=gltf.scene.getObjectByName('body'), model=body.parent;
  const group=new THREE.Group(); group.name=key;
  // karoséria v pivote nad zemou → prirodzené nakláňanie pri zatáčaní a brzdení
  const bodyP=new THREE.Group(); bodyP.position.y=.55; body.position.y=-.55; bodyP.add(body); group.add(bodyP);
  const wheelsK=[], steerK=[], W={};
  for(const n of ['frontLeft','frontRight','rearLeft','rearRight']){
    const s=model.getObjectByName('wheel_'+n), sp=model.getObjectByName('spin_'+n);
    W[n]=s; group.add(s); wheelsK.push(sp); if(n.startsWith('front')) steerK.push(s);
  }
  // materiály: glTF farby sú lineárne, hra kreslí bez prevodu → prepočet do sRGB; lesk a odrazy oblohy (PMREM)
  const mats={}, seen=new Set();
  group.traverse(o=>{
    if(!o.isMesh) return;
    let wp=o; while(wp && wp!==group && !(wp.name||'').startsWith('wheel_')) wp=wp.parent;
    o.castShadow=!(IS_TOUCH && wp && wp!==group); o.receiveShadow=false;   // mobil: kolesá bez tieňa (pneumatiky a disky ~80 tis. trojuholníkov, tieň je aj tak pod karosériou)
    const m=o.material; if(seen.has(m)) return; seen.add(m); mats[m.name]=m;
    if(m.color) m.color.convertLinearToSRGB();
    if(m.emissive) m.emissive.convertLinearToSRGB();
    for(const k of ['map','emissiveMap']) if(m[k]) m[k].encoding=THREE.LinearEncoding;
    if(!m.isMeshBasicMaterial){ m.envMap=env; m.envMapIntensity=m.name==='paint'? M.paintEnv : 1; }
    m.needsUpdate=true;
  });
  if(mats.tail && mats.tail.emissive && mats.tail.emissive.getHex()===0) mats.tail.emissive.setRGB(1,.07,.07);   // Felicia má v modeli čierne emissive → brzdové svetlá by nesvietili
  if(M.npc) carFixTyres(wheelsK, mats);
  if(M.plate) setCarPlates(M, body, bodyP, mats);
  if(M.debadge) carDebadge(M, body, wheelsK, mats);
  if(M.e46Extras) carE46Extras(M, body, wheelsK, W, mats);
  if(M.camo && mats.paint) carCamoPaint(mats.paint);
  if(mats.headReflector) splitCarChrome(group, mats.headReflector);
  if(mats.headLens) mats.headLens.depthWrite=false;
  if(mats.glass) mats.glass.depthWrite=true;
  // plamene nitra pri každej koncovke výfuku (+ iskry z modelu BMW)
  const modelFlame=body.getObjectByName('flames');
  if(modelFlame){
    modelFlame.visible=false;
    modelFlame.traverse(o=>{ if(o.isMesh){ o.castShadow=false; Object.assign(o.material,{ blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, side:THREE.DoubleSide }); } });
  }
  const flame=carNitroFlame(bodyP, M.exhausts||[[.45,.3,-2.1]], -.55, M.flameS);
  // plamene pri podraďovaní (backfire): oranžové šľahnutia z koncoviek
  let pops=null;
  if(M.backfire){
    pops=carFlameJets(bodyP, M.exhausts, -.55, M.flameS, true);
  }
  memShrinkTex(group,1024);
  // koleso je ~9 dielov s vlastným materiálom (36 volaní na auto + tiene) → jedna sieť: farba, drsnosť a kov vo vrcholoch
  for(const n in W){ const sp=wheelsK[['frontLeft','frontRight','rearLeft','rearRight'].indexOf(n)]; carMergeParts(sp,null,env); carMergeParts(W[n],sp,env); }
  if(!M.npc) carMergeParts(body,null,env,/^(plastic|mirrorGlass|rubberSeal|glassInner|chrome|chromeTrim|caliper|darkMetal|alloy)$/);   // policajná súprava sa prerába na civilnú podľa mien materiálov – nechať
  // drobné diely karosérie (znaky, svetlá, ŠPZ) a kolesá (~60 tis. trojuholníkov, sú pod karosériou) tieň nevrhajú – na tvare tieňa ich nevidno
  group.traverse(o=>{ if(!o.isMesh || !o.castShadow) return; if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if(o.geometry.boundingSphere.radius<.45) o.castShadow=false; });
  // rozmery: kolesá z uzlov, dĺžka/šírka z laku (bez zrkadiel a plameňov)
  const fl=W.frontLeft.position, rl=W.rearLeft.position, bb=new THREE.Box3();
  group.updateMatrixWorld(true);
  group.traverse(o=>{ if(o.isMesh && o.material.name==='paint') bb.expandByObject(o); });
  const size=bb.isEmpty()? new THREE.Vector3(1.8,1.5,4.3) : bb.getSize(new THREE.Vector3());
  // svetlá: brzdové pri brzdení, koncové slabo
  const glow=M.npc? ()=>{} : carBrakeGlow(bodyP, mats.tail);   // policajná (NPC) súprava sa len klonuje pre Felíciu – tá si spraví vlastnú
  const lights=brake=>{
    const on=typeof DN!=='undefined'? Math.round(Math.max(0,Math.min(1,(DN.N-.25)/.4))*20)/20 : 0;   // v noci zapnuté svetlá
    if(lights.last===brake+on) return; lights.last=brake+on;
    if(mats.headReflector) mats.headReflector.emissiveIntensity=on*2.6;
    if(mats.amber) mats.amber.emissiveIntensity=.05;
    if(mats.tail) mats.tail.emissiveIntensity=brake? 2.2 : .12+on*.8;
    if(mats.brake3) mats.brake3.emissiveIntensity=brake? 3 : .05;
    glow(brake,on);
  };
  lights(false);
  group.visible=false; scene.add(group);
  return { group, body:bodyP, wheels:wheelsK, steer:steerK, mats, flame, modelFlame, pops, lights,
           wr:fl.y, wx:Math.abs(fl.x), wz:[fl.z, rl.z], hl:size.z/2, hw:Math.min(size.x/2,.95) };
}
// diely pod uzlom (glTF Standard bez textúry a svietenia) zlúči do jednej siete: farba, drsnosť a kov idú do vrcholov; skip = podstrom, ktorý sa hýbe zvlášť
const CAR_MERGE_MAT={};
function carMergeMat(side, env){
  if(CAR_MERGE_MAT[side]) return CAR_MERGE_MAT[side];
  const m=CAR_MERGE_MAT[side]=new THREE.MeshStandardMaterial({ vertexColors:true, envMap:env, side }); m.name='diely'; m.userData.shared=true;
  m.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aRm; varying vec2 vRm;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRm=aRm;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRm;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vRm.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vRm.y;'); };
  return m;
}
function carMergeParts(node, skip, env, only){
  // normály bývajú Int8 (zmenšené modely): getX vráti −127…127, dĺžku vyrovná normalize() nižšie
  node.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(node.matrixWorld).invert(), S=new Map();
  const go=o=>{ if(o===skip || !o.visible) return; const m=o.material, a=o.geometry && o.geometry.attributes;
    if(o!==node && o.isMesh && !o.children.length && m.type==='MeshStandardMaterial' && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.transparent && m.opacity===1 && !m.vertexColors && !m.flatShading && !m.alphaTest && m.depthWrite && m.envMapIntensity===1 && !m.emissive.getHex()
      && (only? only.test(m.name) : !/paint|tail|brake|amber|Reflector/i.test(m.name)) && a.position.array instanceof Float32Array && a.normal && (a.normal.array instanceof Float32Array || a.normal.array instanceof Int8Array)){ if(!S.has(m.side)) S.set(m.side,[]); S.get(m.side).push(o); }
    for(const c of o.children) go(c); }; go(node);
  for(const [side,L] of S){ if(L.length<2) continue;
    let nv=0, ni=0; for(const o of L){ nv+=o.geometry.attributes.position.count; ni+=o.geometry.index? o.geometry.index.count : o.geometry.attributes.position.count; }
    const P=new Float32Array(nv*3), N=new Float32Array(nv*3), C=new Float32Array(nv*3), R=new Float32Array(nv*2), I=nv>65535? new Uint32Array(ni) : new Uint16Array(ni), v=new THREE.Vector3(), M=new THREE.Matrix4(), nm=new THREE.Matrix3(); let vo=0, io=0;
    for(const o of L){ const g=o.geometry, ix=g.index, p=g.attributes.position, q=g.attributes.normal, m=o.material, n=p.count, cnt=ix? ix.count : n; M.multiplyMatrices(inv,o.matrixWorld); nm.getNormalMatrix(M); const flip=M.determinant()<0;
      for(let i=0;i<n;i++){ const j=vo+i; v.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(M); P[j*3]=v.x; P[j*3+1]=v.y; P[j*3+2]=v.z;
        v.set(q.getX(i),q.getY(i),q.getZ(i)).applyMatrix3(nm).normalize(); N[j*3]=v.x; N[j*3+1]=v.y; N[j*3+2]=v.z; C[j*3]=m.color.r; C[j*3+1]=m.color.g; C[j*3+2]=m.color.b; R[j*2]=m.roughness; R[j*2+1]=m.metalness; }
      for(let i=0;i<cnt;i++){ const k=flip? i-i%3+[0,2,1][i%3] : i; I[io++]=vo+(ix? ix.getX(k) : k); } vo+=n; }
    const geo=new THREE.BufferGeometry(); for(const [k,A,z] of [['position',P,3],['normal',N,3],['color',C,3],['aRm',R,2]]) geo.setAttribute(k,new THREE.BufferAttribute(A,z)); geo.setIndex(new THREE.BufferAttribute(I,1)); geo.computeBoundingSphere();
    const w=new THREE.Mesh(geo,carMergeMat(side,env)); w.castShadow=L.some(o=>o.castShadow); for(const o of L) o.parent.remove(o); node.add(w); }
}
// model Felície má v dátach prehodené materiály: pneumatika „alloy“, disk „tire“ → vymeniť, len ak je „alloy“ naozaj na obvode
function carFixTyres(wheels, mats){
  if(!mats.tire || !mats.alloy) return;
  const v=new THREE.Vector3();
  for(const sp of wheels){
    const R={ tire:0, alloy:0 }, L=[]; sp.updateMatrixWorld(true);
    const inv=new THREE.Matrix4().copy(sp.matrixWorld).invert();
    sp.traverse(o=>{ if(!o.isMesh || (o.material!==mats.tire && o.material!==mats.alloy)) return;
      L.push(o); const p=o.geometry.attributes.position, m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld), k=o.material.name;
      for(let i=0;i<p.count;i++){ v.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(m); R[k]=Math.max(R[k],Math.hypot(v.y,v.z)); } });
    if(R.alloy>R.tire) for(const o of L) o.material= o.material===mats.tire? mats.alloy : mats.tire;
  }
}
async function buildCarModel(){
  if(!THREE.GLTFLoader || typeof DecompressionStream==='undefined') throw new Error('prehliadač nevie načítať model');
  CAR.env=carEnvMap();
  const pm=new THREE.PMREMGenerator(renderer), env=pm.fromCubemap(CAR.env).texture; pm.dispose();
  CAR.pmrem=env;   // odrazy pre procedurálne autá (car-nula.js)
  for(const key of Object.keys(CAR_MODELS)){
    try{ CAR_MODELS[key].kit=CAR_MODELS[key].kitFn? CAR_MODELS[key].kitFn() : await loadCarKit(key, env); }
    catch(e){ console.log('Model '+CAR_MODELS[key].name+' sa nenačítal: '+e.message); }
  }
  const first=Object.keys(CAR_MODELS).find(k=>CAR_MODELS[k].kit && !CAR_MODELS[k].npc);
  if(!first) throw new Error('žiadny model auta');
  dmgInit(); for(const k in CAR_MODELS) if(CAR_MODELS[k].kit) dmgWarm(CAR_MODELS[k].kit.group);   // črepiny a príprava plechov (damage.js)
  useCar(first, true);   // výber vozidla v menu stavia menu.js (menuInit)
  console.log('Autá: '+Object.values(CAR_MODELS).filter(m=>m.kit&&!m.npc).map(m=>m.name).join(', ')+' (glTF)');
}
// prepne auto (model, rozmery aj jazdné vlastnosti); poloha a rýchlosť ostávajú
function useCar(key, quiet){
  const M=CAR_MODELS[key]; if(!M || !M.kit) return false;
  if(typeof footUseCarHook==='function') footUseCarHook(key);   // ukradnuté auto späť do premávky (onfoot.js)
  if(CAR.off) CAR.off();                                     // zvuk vrtuľníka, mierenie z bicykla
  if(carGroup) carGroup.visible=false;
  if(CAR.extra) for(const o of CAR.extra) o.visible=false;   // náves kamióna
  if(nitroFlame) nitroFlame.visible=false;
  const k=M.kit; carKey=key;
  if(!FOOT.swap) dmgRepair(k.group);   // nové vozidlo má celé okná; pri prestupovaní pešo škody ostávajú (damage.js)
  carGroup=k.group; bodyGroup=k.body; wheels=k.wheels; steerWheels=k.steer; nitroFlame=k.flame; carLights=k.lights; k.lights.last=undefined;
  if(CAR.modelFlame) CAR.modelFlame.visible=false;
  if(CAR.pops) CAR.pops.visible=false;
  CAR_WHEELIE.a=CAR_WHEELIE.v=0;
  car.flat=[0,0,0,0];   // iné vozidlo = celé pneumatiky
  Object.assign(CAR, { tick:k.tick||null, over:k.over||null, grind:k.grind||null, extra:k.extra||null, cam:k.cam||1, colR:k.colR||1.35, colOffs:k.colOffs||[0], smoke:k.smoke||null, wheelie:!!k.wheelie, light:!!k.light, drive:k.drive||null, mesh:k.mesh||null, camera:k.camera||null, off:k.off||null, spawn:k.spawn||null, reset:k.reset||null, canLeave:k.canLeave||null, leave:k.leave||null, enter:k.enter||null, wr:k.wr, wx:k.wx, wz:k.wz, wb:k.wz[0]-k.wz[1], phys:M, modelFlame:k.modelFlame||null, pops:k.pops||null });
  BACKFIRE.gear=-1; BACKFIRE.t=0;
  CAR_HL=k.hl; CAR_HW=k.hw;
  carGroup.visible=true;
  if(CAR.extra) for(const o of CAR.extra) o.visible=true;
  const cl=document.querySelector('.card .car'); if(cl) cl.textContent=M.label;
  if(typeof armsAimOn==='function' && !M.armed) armsAimOn(false);   // zameriavač len vo vozidle so zbraňou (bvp.js)
  if(typeof vehHint==='function' && state!=='loading') vehHint();
  if(!quiet) showMsg(''+M.name+' – '+M.info, 2200);
  return true;
}
// náhradné procedurálne auto (keď sa model nedá načítať)
function buildCar(){
  carGroup=new THREE.Group(); bodyGroup=new THREE.Group(); carGroup.add(bodyGroup);
  CAR.env=carEnvMap();
  const paint=new THREE.MeshPhongMaterial({ color:CAR.color, specular:0xe6e9ee, shininess:95, envMap:CAR.env, reflectivity:.34, combine:THREE.MixOperation });   // metalíza: výrazný lesk a odraz oblohy
  const glass=new THREE.MeshPhongMaterial({ color:0x18222c, specular:0xd0d8e0, shininess:120, envMap:CAR.env, reflectivity:.42, combine:THREE.MixOperation });
  const trim=new THREE.MeshPhongMaterial({ color:0x131416, specular:0x222222, shininess:20 });
  const lens=new THREE.MeshPhongMaterial({ color:0xeef4fa, specular:0xffffff, shininess:140, envMap:CAR.env, reflectivity:.5, combine:THREE.MixOperation,
    transparent:true, opacity:.28, depthWrite:false });
  const lamp=new THREE.MeshPhongMaterial({ color:0x20252c, specular:0xffffff, shininess:90, envMap:CAR.env, reflectivity:.55, combine:THREE.MixOperation });
  const fog=new THREE.MeshPhongMaterial({ color:0xd9e0e8, specular:0xffffff, shininess:120, envMap:CAR.env, reflectivity:.45, combine:THREE.MixOperation, emissive:0x202020 });
  const chrome=new THREE.MeshPhongMaterial({ color:0xb8bec6, specular:0xffffff, shininess:120, envMap:CAR.env, reflectivity:.6, combine:THREE.MixOperation });
  const red=new THREE.MeshPhongMaterial({ color:0xb3121c, specular:0xff9a9a, shininess:100, envMap:CAR.env, reflectivity:.2, combine:THREE.MixOperation, emissive:0x2a0003 });
  const amber=new THREE.MeshPhongMaterial({ color:0xe08a1e, specular:0xffffff, shininess:100, emissive:0x2a1400 });
  bodyGroup.add(buildCarBody([paint,glass,trim]));
  const X=new THREE.Vector3(1,0,0), Y=new THREE.Vector3(0,1,0);
  for(const mir of [false,true]){
    const sx=mir?-1:1;
    // svetlomety – veľká „kvapka" od rohu pri maske dozadu a nahor po blatníku: tmavé vnútro, reflektory, vypuklé čiré sklo
    const hlMap=(u,v)=>[1.81-.25*u, .45+.05*u+.10*v];
    const hlShape=teardrop(.68,.14);
    bodyGroup.add(carDecal(lamp, hlMap, t=>hlShape(t).map(x=>x*1.05), f=>.003, mir, 48));
    bodyGroup.add(carDecal(chrome, (u,v)=>[2.0+.055*u, .425+.036*v], ellipse, f=>.005+.004*(1-f), mir, 24));
    bodyGroup.add(carDecal(chrome, (u,v)=>[1.87+.045*u, .452+.028*v], ellipse, f=>.005+.004*(1-f), mir, 24));
    bodyGroup.add(carDecal(amber, (u,v)=>[1.73+.04*u, .478+.012*v], ellipse, f=>.005, mir, 20));
    bodyGroup.add(carDecal(lens, hlMap, hlShape, f=>.004+.012*(1-f*f), mir, 48));
    // smerovka na boku blatníka
    bodyGroup.add(carDecal(amber, (u,v)=>[1.60+.035*u, .405+.008*v], ellipse, f=>.004, mir, 20));
    // zadné svetlá: vysoké, v horných rohoch piatych dverí, pretiahnuté cez roh na bok
    const tlMap=(u,v)=>[-2.035+.055*v-.02*u, .45+.07*u];
    bodyGroup.add(carDecal(red, tlMap, roundRect(3), f=>.004+.006*(1-f*f), mir, 40));
    bodyGroup.add(carDecal(fog, (u,v)=>[-2.04+.025*v, .395+.018*u], roundRect(3), f=>.006, mir, 24));
    // spätné zrkadlá
    const mf=carFrame(.70,.53,mir);
    const base=carBlob(trim, mf, new THREE.Vector3(0,0,1), .07,.05,.03,.02,12); bodyGroup.add(base);
    const hous=new THREE.Mesh(_blobGeo[20]||new THREE.SphereGeometry(1,20,12), paint);
    hous.scale.set(.10,.062,.065); hous.position.copy(mf.p).addScaledVector(mf.n,.062).add(new THREE.Vector3(0,.03,-.035));
    hous.castShadow=true; bodyGroup.add(hous);
    const mg=new THREE.Mesh(new THREE.CircleGeometry(1,16), glass); mg.scale.set(.085,.05,1);
    mg.position.copy(hous.position).add(new THREE.Vector3(0,0,-.062)); mg.rotation.y=Math.PI; bodyGroup.add(mg);
    // kľučky dverí
    for(const z of [.10,-.92]) bodyGroup.add(carBlob(trim, carFrame(z,.452,mir), new THREE.Vector3(0,0,1), .07,.017,.02,.007,10));
    // hmlovky
    bodyGroup.add(carBlob(fog, carEndFrame(sx*.53,.37,true), X, .055,.042,.03,.012,12));
  }
  // predná maska: úzka horná mriežka, logo s levom, veľký spodný otvor
  bodyGroup.add(carBlob(trim, carEndFrame(0,.60,true), X, .27,.026,.06,.008));
  bodyGroup.add(carBlob(chrome, carEndFrame(0,.655,true), X, .045,.05,.03,.012,14));
  const intake=carEndFrame(0,.40,true);
  bodyGroup.add(carBlob(trim, intake, X, .40,.085,.10,.008,28));
  // ŠPZ vpredu a vzadu (fiktívne číslo, okres Levice)
  const plateMat=new THREE.MeshLambertMaterial({ map:plateTexture('LV543BO') });
  const plate=(fr,front)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), plateMat);
    m.position.copy(fr.p).addScaledVector(fr.n,.022); m.lookAt(m.position.clone().add(fr.n)); bodyGroup.add(m);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.54,.125,.02), trim); bk.position.copy(fr.p).addScaledVector(fr.n,.01);
    bk.lookAt(bk.position.clone().add(fr.n)); bodyGroup.add(bk); };
  plate(carEndFrame(0,.385,true),true);
  plate(carEndFrame(0,.80,false),false);
  // zadné logo + madlo piatych dverí
  bodyGroup.add(carBlob(chrome, carEndFrame(0,.93,false), X, .042,.048,.03,.012,14));
  // výfuk
  const ex=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.18,12), chrome); ex.rotation.x=Math.PI/2; ex.position.set(.45,.27,-2.03); bodyGroup.add(ex);
  // plameň nitra (viditeľný len počas nitra)
  nitroFlame=carNitroFlame(bodyGroup, [[.45,.27,-2.12]], 0);
  // anténa
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.006,.012,.32,6), trim);
  const ap=carPt(-1.55,1,{}); ant.position.set(0,ap.y+.13,ap.z-.06); ant.rotation.x=-.5; bodyGroup.add(ant);
  // kolesá
  for(const front of [true,false]) for(const side of [1,-1]) carGroup.add(buildWheel(side,front));
  scene.add(carGroup);
  CAR.phys=CAR_MODELS.p307; CAR.wb=CAR.wz[0]-CAR.wz[1];
}
