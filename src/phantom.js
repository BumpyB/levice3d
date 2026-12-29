'use strict';
// Levice 3D – Rolls-Royce Phantom (VII, podľa fotky): procedurálny model (v ponuke čierny, v premávke náhodná farba), najvzácnejšie NPC auto (src/traffic.js, najviac 1).
// Náraz doň = hneď naháňačka s 5 hliadkami a vrtuľníkom (phantomHit); keď ťa chytia, skončíš v nemocnici (arrestSequence).
// Rozmery Phantom VII: dĺžka 5,83 m, šírka 1,99 m, výška 1,63 m, rázvor 3,57 m, kolesá 21" (~0,80 m). Predok +z, zem y = 0.
const PHANTOM_L=5.83, PHANTOM_WR=.40;
const PHANTOM_AX=[2.02,-1.55];   // nápravy (z): rázvor 3,57 m, krátky predný previs
const PHANTOM_BLACK=0x0c0c0f, PHANTOM_ZE=2.55;                 // ZE: odtiaľ (vpredu aj vzadu) sa bok stáča do oblúka nárazníka
/* ---------- plochy karosérie ---------- */
// lomená čiara podľa z: P = [[z, hodnota], …] odpredu dozadu, medzi bodmi hladko
function phantomLine(P, z){
  if(z>=P[0][0]) return P[0][1]; for(let i=1;i<P.length;i++) if(z>=P[i][0]){ const u=(z-P[i][0])/(P[i-1][0]-P[i][0]), a=P[i][1], b=P[i-1][1], t=k=>{ const p=P[Math.max(0,k-1)], q=P[Math.min(P.length-1,k+1)]; return (p[1]-q[1])/(p[0]-q[0])*(P[i-1][0]-P[i][0]); }, m0=t(i), m1=t(i-1), u2=u*u, u3=u2*u; return a*(2*u3-3*u2+1)+m0*(u3-2*u2+u)+b*(3*u2-2*u3)+m1*(u3-u2); }
  return P[P.length-1][1];
}
const PHANTOM_SH=[[2.91,1.025],[2.5,1.045],[1.8,1.075],[1.1,1.1],[0,1.11],[-1.2,1.108],[-2.0,1.07],[-2.5,1.005],[-2.91,.935]];   // výška ramena (hrana boku a kapoty)
const PHANTOM_RAIL=[[.44,1.545],[.1,1.578],[-.4,1.588],[-.9,1.572],[-1.3,1.515]];                                                 // hrana strechy nad oknami
const phantomSh=z=>phantomLine(PHANTOM_SH,z), phantomRail=z=>phantomLine(PHANTOM_RAIL,z);
// polovičná šírka: pôdorys sa ku koncom zužuje, bok je mierne vypuklý
function phantomX(z, y){ const a=Math.max(0,Math.abs(z)-1), d=y-.75; return .99-(z>0? .013 : .024)*a*a-(d>0? .055*Math.pow(d/.35,2.4) : .03*(d/.45)*(d/.45)); }
const phantomXg=y=>.885-(y-1.1)/.45*.17;                          // sklon boku kabíny
// čelo a zadok: u = −1 … 1 naprieč, y = výška; e = 1 predok, −1 zadok
function phantomEnd(u, y, e){ const c=Math.pow(Math.max(0,1-Math.pow(Math.abs(u),e>0? 5 : 3.4)),1/2.5), up=Math.max(0,y-.84), lo=Math.max(0,.42-y); return [u*phantomX(e*PHANTOM_ZE,y),y,e*(PHANTOM_ZE+c*((e>0? .36 : .365)-up*up*(e>0? .8 : 1.6)-lo*lo*2))]; }
const phantomSpine=(u,z)=>(.016+.05*Math.pow(Math.max(0,Math.min(1,(z-1.2)/1.6)),1.3))*Math.exp(-Math.pow(u/.5,4));      // stred kapoty stúpa k maske
const phantomCrown=(u,h)=>h*(1-Math.pow(Math.abs(u),2.8));
function phantomEndTop(u, e){ let y=1; for(let k=0;k<4;k++) y=phantomSh(phantomEnd(u,y,e)[2])+phantomCrown(u,.06)+(e>0? phantomSpine(u,2.8) : 0); return y; }
function phantomRoof(u, z){ const y=phantomRail(z); return [u*phantomXg(y),y+.062*(1-Math.pow(Math.abs(u),2.4)),z]; }
function phantomRoofY(x, z){ return phantomRoof(Math.max(-1,Math.min(1,x/phantomXg(phantomRail(z)))),z)[1]; }
let PHANTOM_GEO=null;
// tvar sa počíta raz, všetky Phantomy (aj limuzína z príbehu) ho zdieľajú
function phantomGeo(){
  if(PHANTOM_GEO) return PHANTOM_GEO;
  const L={}, I=new THREE.Matrix4(), V=THREE.Vector3, put=(k,g,m)=>{ (L[k]=L[k]||[]).push([g,m||I]); }, q=IS_TOUCH? .6 : 1, N=n=>Math.max(2,Math.round(n*q));
  const at=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new V(sx||1,sy||1,sz||1));
  const box=(k,w,h,d,x,y,z,rx,ry,rz)=>put(k,new THREE.BoxGeometry(w,h,d),at(x,y,z,rx,ry,rz));
  const rbox=(k,w,h,d,b,x,y,z,rx,ry,rz)=>{ const a=w/2-b, c=h/2-b, g=new THREE.ExtrudeGeometry(new THREE.Shape([[-a,-c],[a,-c],[a,c],[-a,c]].map(p=>new THREE.Vector2(p[0],p[1]))),{ depth:d-2*b, bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:2 }); g.translate(0,0,b-d/2); put(k,g,at(x,y,z,rx,ry,rz)); };
  // hladká plocha f(u, v) → [x,y,z], u, v = 0 … 1; líc k smeru out; off = odsadenie od plochy
  const grid=(k,nu,nv,f,out,off)=>{ const P=[], X=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) P.push(...f(i/nu,j/nv)); for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; X.push(a,b,d,a,d,c); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(X); g.computeVertexNormals(); const n=g.attributes.normal, p=g.attributes.position; let s=0; for(let i=0;i<n.count;i++) s+=n.getX(i)*out[0]+n.getY(i)*out[1]+n.getZ(i)*out[2];
    if(s<0){ for(let i=0;i<X.length;i+=3){ const t=X[i+1]; X[i+1]=X[i+2]; X[i+2]=t; } g.setIndex(X); for(let i=0;i<n.count;i++) n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i)); }
    if(off) for(let i=0;i<p.count;i++) p.setXYZ(i,p.getX(i)+n.getX(i)*off,p.getY(i)+n.getY(i)*off,p.getZ(i)+n.getZ(i)*off); put(k,g); };
  const lerp=(a,b,t)=>a+(b-a)*t;
  // bok: stĺpce podľa z, dolný okraj vykrojený podbehmi
  const AR=.455, AY=.4, SILL=.27, cols=[]; { let z=PHANTOM_ZE; const run=(z1,n)=>{ for(let i=0;i<=n;i++) cols.push([lerp(z,z1,i/n),SILL]); };
    for(const c of PHANTOM_AX){ run(c+AR,N(c>0? 3 : 14)); for(let k=0;k<=N(20);k++){ const a=k/N(20)*Math.PI; cols.push([c+Math.cos(a)*AR,AY+Math.sin(a)*AR]); } z=c-AR; } run(-PHANTOM_ZE,N(6)); }
  const side=(i,v)=>{ const [z,b]=cols[i], y=lerp(b,phantomSh(z),v); return [phantomX(z,y),y,z]; };
  // čiara po boku (škáry dverí, lišty): body [z, y], šírka w
  const strip=(k,P,w,s,off)=>{ for(let i=1;i<P.length;i++){ const [z0,y0]=P[i-1], [z1,y1]=P[i], l=Math.hypot(z1-z0,y1-y0)||1, a=-(y1-y0)/l*w/2, b=(z1-z0)/l*w/2; grid(k,Math.max(1,Math.ceil(l/.15)),1,(u,v)=>{ const z=lerp(z0,z1,u)+a*(v*2-1), y=lerp(y0,y1,u)+b*(v*2-1); return [s*phantomX(z,y),y,z]; },[s,0,0],off||.003); } };
  const quad4=(k,P,out)=>grid(k,1,1,(u,v)=>P[v? (u? 2 : 3) : (u? 1 : 0)],out);
  const poly=(k,P,s,off)=>{ const g=new THREE.ShapeGeometry(new THREE.Shape(P.map(p=>new THREE.Vector2(p[0],p[1])))), p=g.attributes.position, X=Array.from(g.index.array), nx=.935, ny=.354;      // plocha boku kabíny
    for(let i=0;i<p.count;i++){ const z=p.getX(i), y=p.getY(i); p.setXYZ(i,s*(phantomXg(y)+off*nx),y+off*ny,z); g.attributes.normal.setXYZ(i,s*nx,ny,0); } if(s>0) for(let i=0;i<X.length;i+=3){ const t=X[i+1]; X[i+1]=X[i+2]; X[i+2]=t; } g.setIndex(X); put(k,g); };
  const DLO=[[1.09,1.142],[.45,1.516],[.1,1.546],[-.4,1.556],[-.95,1.538],[-1.17,1.506],[-1.53,1.25],[-1.55,1.142]];
  const WIN=[[[1.0,1.165],[.44,1.493],[.1,1.522],[.1,1.165]],[[.02,1.165],[.02,1.526],[-.4,1.532],[-.87,1.518],[-.97,1.165]],[[-1.05,1.165],[-.95,1.515],[-1.155,1.484],[-1.48,1.245],[-1.495,1.165]]];
  for(const s of [-1,1]){ const o=[s,0,0], m=p=>[s*p[0],p[1],p[2]], n=cols.length-1;
    grid('paint',n,N(12),(u,v)=>m(side(Math.round(u*n),v)),o);
    grid('paint',N(24),2,(u,v)=>{ const z=lerp(1.3,-2.12,u), y=phantomSh(z); return [s*lerp(phantomX(z,y),.86,v),y+.028*Math.sin(v*Math.PI/2),z]; },[0,1,0]);                   // rameno medzi bokom a kabínou
    // kabína: bočná plocha, chrómový rám, sklá a čierne stĺpiky
    { const R=[[1.24,1.09]]; for(let i=0;i<=10;i++){ const z=lerp(.44,-1.3,i/10); R.push([z,phantomRail(z)]); } R.push([-2.04,1.09]); poly('paint',R,s,0); }
    poly('chrome',DLO,s,.006); for(const P of WIN) poly('glass',P,s,.012); poly('black',[[.1,1.165],[.1,1.522],[.02,1.526],[.02,1.165]],s,.011); poly('black',[[-.97,1.165],[-.87,1.518],[-.95,1.515],[-1.05,1.165]],s,.011);
    // škáry: predné dvere, zadné „coach“ dvere s pántami vzadu, kapota a palivové dvierka
    strip('black',[[1.2,1.08],[1.21,.8],[1.17,.37],[.06,.37],[.06,1.09]],.009,s); strip('black',[[.06,.37],[-1.02,.37],[-1.05,.62],[-1.2,.88],[-1.22,1.08]],.009,s);
    strip('dark',[[1.565,.31],[-1.095,.31]],.08,s,.004); strip('dark',[[-2.005,.33],[-2.55,.33]],.12,s,.004); strip('dark',[[2.55,.37],[2.475,.37]],.2,s,.004); strip('amber',[[2.545,.9],[2.42,.9]],.036,s,.006);      // tmavý spodok, bočná smerovka
    for(const [z,l] of [[.24,.2],[-.12,.2]]) rbox('chrome',.028,.03,l,.01,s*(phantomX(z,.95)+.014),.95,z);                                                                    // kľučky oboch dverí vedľa seba
    // podbeh: tmavá výplň a lem
    for(const c of PHANTOM_AX){ grid('black',N(20),1,(u,v)=>{ const a=u*Math.PI, y=AY+Math.sin(a)*AR, z=c+Math.cos(a)*AR; return [s*lerp(phantomX(z,y),.55,v),y,z]; },[0,-1,0]); }
    // zrkadlo: vajcovitý kryt na ramene
    put('paint',new THREE.SphereGeometry(1,N(16),N(10)),at(s*1.045,1.17,.93,0,s*.12,0,.12,.082,.085)); put('glass2',new THREE.CircleGeometry(1,16),at(s*1.045,1.17,.846,0,Math.PI+s*.12,0,.09,.058,1)); rbox('black',.14,.025,.06,.008,s*.93,1.125,.95,0,0,s*.25); box('amber',.07,.01,.012,s*1.1,1.175,1.005,0,s*.5);
  }
  // čelo a zadok v oblúku, na ne nadväzuje kapota a kufor
  const cu=u=>{ const t=u*2-1; return Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.7)); };                          // hustejšie stĺpce v rohoch
  for(const e of [1,-1]){
    grid('paint',N(30),N(12),(u,v)=>{ const t=cu(u); return phantomEnd(t,lerp(.24,phantomEndTop(t,e),v),e); },[0,.2,e]);
    grid('paint',N(30),N(14),(u,v)=>{ const t=cu(u), a=phantomEnd(t,phantomEndTop(t,e),e), b=e>0? 1.18+.13*(1-t*t) : -1.96-.1*(1-t*t), z=lerp(a[2],b,v), y=phantomSh(z)+phantomCrown(t,.06)+(e>0? phantomSpine(t,z) : 0); return [t*phantomX(z,phantomSh(z)),y,z]; },[0,1,0]);
  }
  // nálepka na oblúku čela / zadku: obdĺžnik x0–x1, y0–y1
  const patch=(k,e,x0,x1,y0,y1,off,n)=>grid(k,n||4,1,(u,v)=>{ const y=lerp(y0,y1,v); return phantomEnd(lerp(x0,x1,u)/phantomX(e*PHANTOM_ZE,y),y,e); },[0,0,e],off);
  // škára kufra, chrómová linka po kapote od čelného skla k maske
  for(const s of [-1,1]){ patch('black',-1,s*.68,s*.688,.56,1.0,.003,1); grid('chrome',N(16),1,(u,v)=>{ const z=lerp(2.84,1.2,u), t=s*(.52+.38*Math.pow(u,.8)+v*.016); return [t*phantomX(z,phantomSh(z)),phantomSh(z)+phantomCrown(t,.06)+phantomSpine(t,z)+.004,z]; },[0,1,0]); } patch('black',-1,-.688,.688,.555,.563,.003,12);
  // čelné a zadné sklo: plech medzi kabínou a strechou, na ňom vypuklé sklo
  const front=(u,v)=>{ const t=u*2-1, a=[t*.885,1.09+.075*(1-t*t),1.235+.13*(1-t*t)], b=phantomRoof(t,.44); b[2]+=.05*(1-t*t); return a.map((p,i)=>lerp(p,b[i],v)+(i? .035*Math.sin(v*Math.PI) : 0)*(1-.4*t*t)*(i===1? .6 : .5)); };
  const rear=(u,v)=>{ const t=u*2-1, a=[t*.885,1.09+.05*(1-t*t),-2.03-.07*(1-t*t)], b=phantomRoof(t,-1.3); b[2]-=.04*(1-t*t); return a.map((p,i)=>lerp(p,b[i],v)+(i? .03*Math.sin(v*Math.PI) : 0)*(i===1? .6 : -.5)); };
  for(const [f,o,v0,v1] of [[front,[0,.5,1],.03,.955],[rear,[0,.5,-1],.12,.93]]){ grid('paint',N(16),N(8),f,o); const w=(a,b,c)=>(u,v)=>f(lerp(a,1-a,u),lerp(b,c,v)); grid('chrome',N(16),N(8),w(.012,v0-.015,v1+.018),o,.003); grid('black',N(16),N(8),w(.035,v0,v1),o,.005); grid('glass',N(16),N(8),w(.05,v0+.03,v1-.025),o,.01); }
  for(const [x,r] of [[.5,1.28],[-.12,1.28]]) put('black',new THREE.BoxGeometry(.016,.6,.012),at(x-.1,1.225,1.24,-1.0,0,0).multiply(new THREE.Matrix4().makeRotationZ(r)));
  // strecha
  grid('paint',N(18),N(16),(u,v)=>{ const t=u*2-1, z=lerp(.44+.05*(1-t*t),-1.3-.04*(1-t*t),v), p=phantomRoof(t,Math.max(-1.3,Math.min(.44,z))); return [p[0],p[1],z]; },[0,1,0]);
  put('paint',new THREE.ConeGeometry(.03,.05,8),at(0,1.655,-1.05,-.5,0,0,.6,1,1.5));
  // maska: matný kovový rám, ktorý hore prechádza do krytu na kapote, 20 zvislých lamiel, nad ním soška
  box('black',.7,.62,.03,0,.77,2.925); for(const s of [-1,1]) rbox('satin',.045,.68,.1,.012,s*.375,.775,2.93); rbox('satin',.795,.035,.1,.01,0,.445,2.93);
  const lid=(x,z)=>{ const t=x/phantomX(z,phantomSh(z)); return phantomSh(z)+phantomCrown(t,.06)+phantomSpine(t,z)+.016; };
  grid('satin',N(14),1,(u,v)=>{ const x=lerp(-.3975,.3975,u); return [x,lerp(1.045,lid(x,2.955),v),lerp(2.98,2.955,v)]; },[0,.3,1]); quad4('satin',[[-.3975,1.045,2.98],[.3975,1.045,2.98],[.3975,1.045,2.9],[-.3975,1.045,2.9]],[0,-1,0]);
  for(const s of [-1,1]) quad4('satin',[[s*.3975,1.045,2.98],[s*.3975,lid(.3975,2.955),2.955],[s*.34,lid(.34,2.5),2.5],[s*.34,1.0,2.5]],[s,0,0]);
  grid('satin',N(14),N(12),(u,v)=>{ const x=lerp(-1,1,u)*lerp(.3975,.34,v), z=lerp(2.955,2.5,v); return [x,lid(x,z),z]; },[0,1,0]);
  for(let k=0;k<20;k++) box('chrome',.014,.6,.016,(k-9.5)*.0355,.755,2.95); rbox('chrome',.04,.05,.01,.003,0,1.082,2.972,-.33);
  { const g0=new THREE.LatheGeometry([[.034,0],[.034,.012],[.018,.02],[.016,.045],[.021,.07],[.013,.092],[.007,.1]].map(p=>new THREE.Vector2(p[0],p[1])),10); put('chrome',g0,at(0,1.152,2.9,.18)); put('chrome',new THREE.SphereGeometry(.012,8,6),at(0,1.259,2.925));
    for(const s of [-1,1]) put('chrome',new THREE.ConeGeometry(.022,.1,4),at(s*.028,1.234,2.87,-1.15,0,s*-.45,1,1,.3)); }
  // svetlomety: hranaté v chrómovom ráme, pod nimi okrúhle hmlovky v chrómovom prstenci
  for(const s of [-1,1]){ const P=(k,a,b,c,d,o,n)=>patch(k,1,s*a,s*b,c,d,o,n);
    P('chrome',.465,.835,.85,.99,.006); P('black',.476,.824,.861,.979,.009); P('glass2',.482,.818,.867,.973,.012);
    for(const x of [.5,.665]){ P('chrome',x,x+.135,.877,.963,.015,2); P('head',x+.012,x+.123,.888,.952,.018,2); }
    { const c=phantomEnd(s*.64/phantomX(PHANTOM_ZE,.7),.7,1); put('chrome',new THREE.TorusGeometry(.078,.014,8,N(28)),at(c[0],c[1],c[2]+.006)); put('black',new THREE.CircleGeometry(.074,N(24)),at(c[0],c[1],c[2]+.008)); put('chrome',new THREE.TorusGeometry(.05,.006,6,N(24)),at(c[0],c[1],c[2]+.012)); put('head',new THREE.SphereGeometry(.045,N(14),4,0,Math.PI*2,0,1.2),at(c[0],c[1],c[2]-.004,Math.PI/2,0,0,1,.7,1)); }
    // zadné svetlá v chrómovom ráme, koncovky výfuku
    const R=(k,a,b,c,d,o,n)=>patch(k,-1,s*a,s*b,c,d,o,n); R('chrome',.735,.885,.7,.935,.004,2); R('tail',.747,.873,.712,.923,.008,2); R('black',.747,.873,.813,.819,.011,2); R('amber',.76,.86,.725,.75,.011,2);
    R('chrome',.5,.66,.275,.335,.008,3); R('black',.512,.648,.284,.326,.011,3); }
  grid('dark',N(30),2,(u,v)=>phantomEnd(cu(u),lerp(.243,.47,v),1),[0,0,1],.013); grid('dark',N(30),2,(u,v)=>phantomEnd(cu(u),lerp(.243,.39,v),-1),[0,0,-1],.004); patch('black',1,-.72,.72,.29,.385,.021,N(24));      // tmavý spodok nárazníkov a nasávanie
  put('plate',new THREE.PlaneGeometry(.52,.112),at(0,.345,phantomEnd(0,.345,1)[2]+.03));
  patch('chrome',-1,-.36,.36,.815,.835,.012,6); patch('black',-1,-.3,.3,.655,.8,.004,6); put('plate',new THREE.PlaneGeometry(.52,.112),at(0,.725,phantomEnd(0,.725,-1)[2]-.012,0,Math.PI));
  // spodok
  box('black',1.1,.5,5.1,0,.52,0); box('black',1.8,.1,2.4,0,.29,.08); box('black',1.5,.04,.4,0,.275,2.6); box('black',1.5,.04,.4,0,.275,-2.55);
  // koleso 21" (os x, líce +x): nízka pneumatika, strieborný disk so siedmimi širokými lúčmi a čiernym stredom
  const Q=new THREE.Matrix4().makeRotationZ(-Math.PI/2), v2=P=>P.map(p=>new THREE.Vector2(p[0],p[1])), R=PHANTOM_WR, TW=[], RW=[], n=IS_TOUCH? 24 : 36;
  TW.push([new THREE.LatheGeometry(v2([[.28,-.11],[.3,-.125],[.35,-.13],[R-.012,-.118],[R,-.095],[R,.095],[R-.012,.118],[.35,.13],[.3,.125],[.28,.11]]),n),Q]); TW.push([new THREE.CircleGeometry(.285,24),at(.03,0,0,0,Math.PI/2)]);
  RW.push([new THREE.LatheGeometry(v2([[.255,.03],[.262,.1],[.282,.122],[.292,.118],[.29,.1]]),n),Q]);
  { const D=new THREE.Shape(), A=Math.PI*2/7; D.absarc(0,0,.262,0,Math.PI*2); for(let k=0;k<7;k++){ const a=(k+.5)*A, f=(r,w)=>new THREE.Vector2(Math.cos(a+w)*r,Math.sin(a+w)*r); D.holes.push(new THREE.Path([f(.135,-.16),f(.15,-.21),f(.215,-.27),f(.232,-.24),f(.238,0),f(.232,.24),f(.215,.27),f(.15,.21),f(.135,.16),f(.13,0)])); }
    RW.push([new THREE.ExtrudeGeometry(D,{ depth:.024, bevelEnabled:true, bevelThickness:.01, bevelSize:.008, bevelSegments:1, curveSegments:N(28) }),at(.072,0,0,0,Math.PI/2)]); }
  RW.push([new THREE.CylinderGeometry(.075,.105,.022,24),new THREE.Matrix4().makeTranslation(.114,0,0).multiply(Q)]); TW.push([new THREE.CircleGeometry(.042,20),at(.1265,0,0,0,Math.PI/2)]);
  const G={ body:{}, tire:sesMergeGeo(TW), rim:sesMergeGeo(RW) }; for(const k in L) G.body[k]=sesMergeGeo(L[k]); for(const g of [G.tire,G.rim,...Object.values(G.body)]) g.userData.shared=true;
  return PHANTOM_GEO=G;
}
let PHANTOM_PLATE=null;
function buildPhantomModel(){
  const G=phantomGeo(), g=new THREE.Group(), body=new THREE.Group(); g.add(body); if(!PHANTOM_PLATE) PHANTOM_PLATE=plateTexture('LV001RR');
  const P=(c,sp,sh,o)=>new THREE.MeshPhongMaterial(Object.assign({ color:c, specular:sp, shininess:sh },o)), F=c=>new THREE.MeshLambertMaterial({ color:c });
  const M={ paint:P(PHANTOM_BLACK,0x8a8a98,95), chrome:P(0xcdd2d8,0xffffff,130), black:F(0x111214), dark:P(0x2b2e31,0x55585c,40), satin:P(0xaeb2b5,0xc8ccd0,28), glass:P(0x18222a,0xaab4bc,120), glass2:P(0x3a4650,0xd0d8de,120),
    head:P(0xf4f8fb,0xffffff,120,{ emissive:0xfff8ea, emissiveIntensity:0 }), tail:P(0xa8101a,0xff9a9a,90,{ emissive:0xff1010, emissiveIntensity:.12 }), amber:P(0xe07a10,0xffd0a0,80),
    tire:F(0x18191b), rim:P(0xc4c9cf,0xffffff,90), plate:new THREE.MeshLambertMaterial({ map:PHANTOM_PLATE }) };
  M.glass.name='glass';
  for(const k in G.body) body.add(new THREE.Mesh(G.body[k],M[k]));
  // kolesá: uzol natáčania (y) → otáčanie (x)
  const wheels=[], steer=[];
  for(const z of PHANTOM_AX) for(const s of [-1,1]){
    const node=new THREE.Group(), spin=new THREE.Group(); node.position.set(s*.835,PHANTOM_WR,z); node.add(spin); g.add(node);
    for(const k of ['tire','rim']){ const m=new THREE.Mesh(G[k],M[k]); if(s<0) m.rotation.y=Math.PI; spin.add(m); }
    wheels.push(spin); if(z>0) steer.push(node); }
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  dmgMark(g,'s',false,wheels);
  return { g, wheels, steer, paint:M.paint, recolor:hex=>M.paint.color.setHex(hex), tail:M.tail, head:M.head, wr:PHANTOM_WR, hl:PHANTOM_L/2+.06, hw:1.03 };
}

// náraz hráča do Phantomu: hneď naháňačka s 5 hliadkami (výnimka z bežného limitu 3) a vrtuľník
function phantomHit(){
  if(typeof JET!=='undefined' && JET.on) return;
  if(state!=='drive' || arrestBusy) return;
  const P=POLICE;
  if(P.on && (P.phantom || P.caught)) return;   // caught: naháňačka z misie s vlastným koncom sa neprepíše
  if(P.on) stopPolice();
  startPolice({ phantom:true });
}
// po zatknutí za Phantom: hráč sa preberie pred nemocnicou (najväčšia budova nemocnice v meste – poliklinika, na ceste pri nej)
function phantomHospitalRelease(){
  hits=0; POLICE.next=5; document.getElementById('hits').textContent='0'; document.getElementById('hitsT').textContent='0';
  let H=null; for(const b of WORLD.buildings){ if(b.kind!=='hospital' || !inCity(b.cx,b.cz)) continue; if(!H || (b.poli && !H.poli) || (b.poli===H.poli && b.area>H.area)) H=b; }
  const ref=H? { x:H.cx, z:H.cz } : project(48.2165,18.6125);
  let best=null, bd=1e9;
  for(const r of WORLD.roads){ if((RANK[r.hw]??9)>7 || r.bridge || r.deckH) continue;
    for(let i=1;i<r.pts.length;i++){ const A=r.pts[i-1], B=r.pts[i], q=segClosest(ref.x,ref.z,A.x,A.z,B.x,B.z); if(q.d<bd){ bd=q.d; best={ x:q.x, z:q.z, h:Math.atan2(B.z-A.z,B.x-A.x) }; } } }
  if(!best) best={ x:ref.x, z:ref.z, h:0 };
  placeCar(best.x, best.z, best.h); car.y=surfaceH(car.x,car.z,groundH(car.x,car.z)).h;
  look.yaw=0; look.pitch=0;
}
