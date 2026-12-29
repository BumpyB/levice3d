'use strict';
// Levice 3D – herci: samostatné postavy s vlastným vzhľadom (jazdec na BMX, osádky, postavy príbehu a cutscény)
/* Kostra a diely sú z person.js (prsKit 2), ale postava nie je v dave: každá z 11 častí je vlastná sieť, takže sa dá doplniť
   okuliarmi, fúzmi, kravatou alebo vecou v ruke a pri reči otvára ústa. A.q = póza ako prsPose(); actPose(A) ju prepíše do sietí.
   Skupina A.g sa umiestňuje ako celok (počiatok pri nohách, predok +z). A.mode vyberá pohyb, A.x/z/h sú poloha vo svete. */
const ACT={ I:new THREE.Matrix4(), R:new THREE.Matrix4(), F:new THREE.Matrix4().makeScale(1.7,.5,.95).setPosition(0,-.1175,0) };      // F: dlaň zovretá v päsť (zápästie ostáva)
function actRest(){ return Object.assign(prsPose(),{ fL:0, fR:0, bow:0, oL:0, oR:0, tw:0 }); }

// rúrka po bodoch [x,y,z,polomer,odtieň]; prierezy sú kolmo na smer, takže môže ísť aj vodorovne (prsLoft vie len zdola nahor)
function actTube(pts, seg){
  const P=[], C=[], U=[], I=[], n=pts.length, t=new THREE.Vector3(), u=new THREE.Vector3(), v=new THREE.Vector3(), X=new THREE.Vector3(1,0,.35).normalize();
  for(let i=0;i<n;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)], p=pts[i]; t.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(); u.crossVectors(t,X).normalize(); v.crossVectors(t,u);
    for(let j=0;j<seg;j++){ const w=j/seg*Math.PI*2, c=Math.cos(w)*p[3], s=Math.sin(w)*p[3]; P.push(p[0]+u.x*c+v.x*s,p[1]+u.y*c+v.y*s,p[2]+u.z*c+v.z*s); C.push(p[4],p[4],p[4]); U.push(0,0); } }
  for(let i=0;i<n-1;i++) for(let j=0;j<seg;j++){ const a=i*seg+j, b=i*seg+(j+1)%seg; I.push(a,b,b+seg, a,b+seg,a+seg); }
  for(const e of [0,n-1]){ const c=P.length/3, p=pts[e]; P.push(p[0],p[1],p[2]); C.push(p[4],p[4],p[4]); U.push(0,0); for(let j=0;j<seg;j++){ const a=e*seg+j, b=e*seg+(j+1)%seg; if(e) I.push(a,b,c); else I.push(b,a,c); } }
  return prsGeom(P,C,U,I);
}
// dredy: pramene od temena po lebke dolu, vpredu odhrnuté do strán cez plecia, vzadu po lopatky, na temene zviazaný zväzok (hlava má počiatok pri brade)
const actRnd=k=>{ const s=Math.sin(k*127.1+311.7)*43758.5453; return s-Math.floor(s); };
function actDreads(){
  const L=[], sm=x=>x*x*(3-2*x); let id=0;
  const strand=(a0, y0, lay)=>{ const k=++id, r1=actRnd(k), r2=actRnd(k+50), r3=actRnd(k+90), sg=a0<0? -1 : 1, A=Math.abs(a0), a1=sg*Math.max(A,1.2+.3*r1), pts=[];
    const back=A>2, front=Math.abs(a1)<1.52, end= back? -.13-.11*r2 : front? -.1-.09*r2 : -.03-.02*r2, ph=r3*6, W=.0128+.0042*r1, tip=.95+.55*r3;
    for(let i=0;i<=11;i++){ const t=i/11, y=y0+(end-y0)*t, a=a0+(a1-a0)*sm(Math.min(1,t*2.6))+.05*Math.sin(t*7+ph), S=prsSkullAt(Math.max(.1,Math.min(.244,y))), hang=Math.max(0,.13-y), over=Math.max(0,hang-.1), off=.014+lay*.014+hang*(back? .2 : .26)+.006*Math.sin(t*9+ph);
      const x=Math.sin(a)*(S[1]+off); let z=S[3]+Math.cos(a)*(S[2]+off*.9)+(front? over*.52 : 0); if(back) z=Math.min(z,-.09-Math.min(.055,hang*.36)-lay*.01);
      const lump=1+.2*Math.sin(i*2.4+ph), r=W*(t<.06? .8 : t>.92? .7 : 1)*lump; pts.push([x,y,z,r,(.78+(tip-.78)*t*t)*(.88+.14*Math.sin(i*2.4+ph+1))]); }
    L.push({ g:actTube(pts,6) }); };
  for(let i=0;i<16;i++) strand((i/16*2-1)*Math.PI+.19,.236,.1);                                  // vrchná vrstva od temena
  for(let i=0;i<14;i++){ const a=(i/13*2-1)*2.95; if(Math.abs(a)>.5) strand(a,.205,-.2); }       // spodná vrstva od spánkov
  for(let i=0;i<11;i++){ const a=i/11*Math.PI*2+.3, k=++id, r1=actRnd(k), r2=actRnd(k+50), q=.055+.05*r1, dn=.02+.1*r2, pts=[];                       // zväzok na temene: hore a prepadnutý do strán
    for(let j=0;j<=8;j++){ const t=j/8, o=.012+q*Math.pow(t,1.15)*1.25, y=.248+.075*Math.sin(Math.min(1,t*1.25)*Math.PI*.62)-dn*t*t*(1+r1); pts.push([Math.sin(a)*o,y,-.03+Math.cos(a)*o,(.0105+.003*r1)*(1+.2*Math.sin(j*2.3+k))*(j===8? .7 : 1),(.8+.5*t*r2+.1*t)*(.9+.12*Math.sin(j*2.3+k+1))]); }
    L.push({ g:actTube(pts,6) }); }
  return prsMerge(L);
}
// polodlhé vlasy sčesané dozadu: pramene od čela cez temeno po krk, svetlejšie melírom
function actMane(){
  const L=[]; for(let i=0;i<17;i++){ const s=i/8-1, r1=actRnd(i+7), r2=actRnd(i+31), k=1-s*s*.45, wv=.004*Math.sin(i*2.1), end=-.02-.03*r1, c=.82+.42*r2, P=[[s*.064,.2-.05*s*s,.083*Math.sqrt(k)-.022],[s*.073,.23-.05*s*s,.056*k+.004],[s*.08,.262-.05*s*s,-.012],[s*.088,.232-.035*s*s,-.075*k-.012],[s*.093,.165,-.103*Math.sqrt(k)],[s*.093+wv,.09,-.104*Math.sqrt(k)-.002],[s*.09-wv,.03,-.092*Math.sqrt(k)-.004],[s*.086+wv*2,end,-.082*Math.sqrt(k)-.012]];
    const C=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(...p))), pts=C.getPoints(15).map((v,j)=>[v.x,v.y,v.z,(j<1? .006 : j<2? .0095 : j>14? .005 : j>12? .0085 : .0115),c*(.92+.1*Math.sin(j*1.7+i))]); L.push({ g:actTube(pts,6) }); }
  return prsMerge(L);
}
// číslo na drese z hranolčekov: x stred, y spodok, z povrch, v výška, s = 1 vpredu, −1 na chrbte
function actNumber(txt, y, z, v, s){
  const w=v*.52, b=v*.17, L=[], SEG={ 0:'abcdef', 1:'bc', 2:'abged', 3:'abgcd', 4:'fgbc', 5:'afgcd', 6:'afgedc', 7:'abc', 8:'abcdefg', 9:'abcdfg' }, n=txt.length;
  for(let i=0;i<n;i++){ const x=((i-(n-1)/2)*(w+b*1.3))*s; for(const q of SEG[txt[i]]){ const [dx,dy,ww,hh]={ a:[0,v-b/2,w,b], b:[w/2-b/2,v*.73,b,v*.54], c:[w/2-b/2,v*.27,b,v*.54], d:[0,b/2,w,b], e:[-w/2+b/2,v*.27,b,v*.54], f:[-w/2+b/2,v*.73,b,v*.54], g:[0,v/2,w,b] }[q]; L.push({ g:prsBox(ww,hh,.012,x+dx*s,y+dy,z*s,[1,1,1]) }); } }
  const g=prsMerge(L), P=g.attributes.position; for(let i=0;i<P.count;i++) P.setZ(i,P.getZ(i)-s*z*(1-Math.pow(1-Math.pow(Math.min(.9,Math.abs(P.getX(i))/.2),2.35),1/2.35)));      // ohnuté podľa trupu
  return g;
}

/* ---------- rozopnutá bunda s nášivkami, tričko s lebkou, šiltovka nakrivo (Joško) ---------- */
const actRGB=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; };
// hĺbka predku bundy v bode (x,y)
function actFrontJ(x, y){
  const R=PRS_TJ; let i=1; while(i<R.length-1 && R[i][0]<y) i++; const a=R[i-1], b=R[i], t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))), m=k=>(a[k]||0)+((b[k]||0)-(a[k]||0))*t; return m(3)+m(2)*Math.pow(1-Math.pow(Math.min(.97,Math.abs(x)/m(1)),2.35),1/2.35);
}
// plôška na hrudi: vypuklý mnohouholník (proti smeru hodín pri pohľade spredu) položený na bundu
function actDecal(pts, off, c){
  const P=[], C=[], U=[], I=[], n=pts.length, m=pts.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n],[0,0]); for(const [x,y] of [m,...pts]){ P.push(x,y,actFrontJ(x,y)+off); C.push(c[0],c[1],c[2]); U.push(0,0); } for(let i=0;i<n;i++) I.push(0,1+i,1+(i+1)%n); return prsGeom(P,C,U,I);
}
function actVarsity(add, skin){
  const dec=(p,o,c)=>add(0,actDecal(p,o,c)), box=(x,y,w,h,o,c)=>dec([[x-w/2,y-h/2],[x,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x,y+h/2],[x-w/2,y+h/2]],o,c), oval=(x,y,a,b,o,c)=>dec(Array.from({ length:12 },(_,i)=>[x+Math.cos(i*Math.PI/6)*a,y+Math.sin(i*Math.PI/6)*b]),o,c);
  const tee=actRGB(0x0c0d11), lt=actRGB(0xcfd4dc), rib=actRGB(0x101116), wh=actRGB(0xe9ebee), sil=actRGB(0xb4bac4), half=y=>.08-.028*Math.max(0,(y-.3)/.26);
  // tričko medzi krajmi bundy a krk nad ním
  { const P=[], C=[], U=[], I=[], n=14, m=6; for(let j=0;j<=n;j++){ const y=-.112+j/n*.674, w=half(y); for(let i=0;i<=m;i++){ const x=(i/m*2-1)*w; P.push(x,y,actFrontJ(x,y)+.0035); C.push(tee[0],tee[1],tee[2]); U.push(0,0); } } for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const a=j*(m+1)+i; I.push(a,a+1,a+m+2, a,a+m+2,a+m+1); } add(0,prsGeom(P,C,U,I)); }
  dec([[-.022,.567],[0,.556],[.022,.567],[.032,.59],[.03,.627],[-.03,.627],[-.032,.59]],.0045,[skin.r*.92,skin.g*.92,skin.b*.92]);
  // kraje bundy a patentky
  for(const s of [-1,1]) for(let j=0;j<9;j++){ const a=-.11+j*.075, b=a+.076, p=[[s*half(a),a],[s*(half(a)+.011),a],[s*(half(b)+.011),b],[s*half(b),b]]; dec(s>0? p : p.reverse(),.005,actRGB(0x2c3142)); } for(const y of [.0,.13,.26,.39,.51]) oval(half(y)+.006,y,.0055,.0055,.0065,sil);
  // golier, spodný lem a manžety s pásikmi
  for(const [a,b] of [[.584,.592],[.603,.611]]) add(0,prsLoft([[a,.0862,.0803,-.0084,lt],[b,.0855,.0795,-.0088,lt]],18,2.35)); for(const [a,b] of [[-.104,-.097],[-.087,-.08]]) add(0,prsLoft([[a,.1745,.1425,0,lt],[b,.1775,.1445,0,lt]],18,2.35));
  for(const i of [8,9]){ add(i,prsLoft([[-.25,.036,.038,0,rib],[-.244,.0395,.0415,0,rib],[-.202,.0435,.0455,0,rib],[-.196,.04,.042,0,rib]],12)); for(const y of [-.234,-.217]) add(i,prsLoft([[y,.0415,.0435,0,lt],[y+.007,.0425,.0445,0,lt]],12)); }
  // nášivky na ľavej strane hrude
  box(.128,.478,.05,.032,.004,actRGB(0xb3202a)); box(.121,.478,.012,.02,.0055,wh); box(.137,.478,.012,.02,.0055,wh); box(.128,.441,.044,.024,.004,wh); box(.128,.441,.034,.006,.0055,actRGB(0xb3202a)); box(.128,.411,.048,.022,.004,actRGB(0x24407e)); box(.128,.411,.034,.005,.0055,wh); box(.128,.382,.036,.02,.004,actRGB(0xb3202a)); box(.128,.382,.022,.005,.0055,wh);
  // lebka na tričku a pár ťahov potlače okolo nej
  oval(0,.372,.044,.04,.0055,wh); dec([[-.027,.312],[.027,.312],[.034,.35],[-.034,.35]],.0056,wh); for(const s of [-1,1]) oval(s*.0175,.367,.0125,.0115,.0075,tee); dec([[-.0055,.342],[.0055,.342],[0,.355]],.0075,tee); for(const x of [-.0165,-.0055,.0055,.0165]) box(x,.3205,.0028,.016,.0075,tee);
  for(const s of [-1,1]){ dec(s>0? [[.05,.3],[.056,.298],[.062,.36],[.056,.372]] : [[-.056,.298],[-.05,.3],[-.056,.372],[-.062,.36]],.0055,wh); dec(s>0? [[.02,.27],[.048,.262],[.05,.27],[.024,.28]] : [[-.048,.262],[-.02,.27],[-.024,.28],[-.05,.27]],.0055,wh); } for(let i=0;i<7;i++) box((i-3)*.0125,.45+.006*Math.sin(i*2.1),.0055,.026+.01*(i%2),.0055,wh); box(0,.215,.07,.006,.0055,wh); box(0,.2,.04,.005,.0055,wh);
  // retiazka s polmesiacom
  { const p=[]; for(let i=0;i<=16;i++){ const u=i/8-1, x=u*.05, y=.412+.158*Math.pow(Math.abs(u),1.7); p.push([x,y,actFrontJ(x,y)+.0095,.0033,1]); } add(0,actTube(p,6),new THREE.Color(0xc3c8d0)); const g=new THREE.TorusGeometry(.0165,.0046,6,16,Math.PI*1.5); g.rotateZ(Math.PI*.75); g.translate(0,.3945,actFrontJ(0,.395)+.012); add(0,prsTint(g,actRGB(0xe9e4d2))); }
}
// šiltovka s rovným šiltom otočená nabok a vyhrnutá (vidno sivý spodok šiltu), pod ňou ofina
function actFlatCap(add, col, hair){
  const c=actRGB(col), u=actRGB(0xb9c0ca), d=c.map(v=>v*.72), T=new THREE.Matrix4().makeTranslation(0,.17,0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.1,0,.07))).multiply(new THREE.Matrix4().makeTranslation(0,-.17,0)), put=(g,f)=>add(1,f? prsTint(g,f) : g,null,T);
  put(prsLoft([[.166,.0905,.11,-.006,d],[.185,.095,.1135,-.007,c],[.216,.093,.11,-.01,c],[.244,.078,.092,-.012,c],[.265,.049,.058,-.014,c],[.273,.01,.012,-.014,c]],18));
  const b=prsLoft([[.168,.07,.07,.126,u],[.1705,.0745,.0745,.127,u],[.1735,.0745,.0745,.127,c],[.176,.07,.07,.126,c]],18,2.3); b.translate(0,-.172,-.09); b.rotateX(-.3); b.translate(0,.172,.09); b.rotateY(-.72); put(b);
  const at=(a,y,k)=>{ const r=.0935+(y>.22? -(y-.22)*.62 : 0); return [Math.sin(a)*(r+k),y,-.009+Math.cos(a)*(r*1.19+k)]; };      // bod na dne čiapky
  for(const [a,y,w,h,q] of [[-.72,.212,.006,.05,0],[-.86,.216,.006,.036,.5],[-.58,.216,.006,.036,-.5],[-.72,.232,.034,.006,0],[-.72,.196,.026,.006,0]]){ const g=new THREE.BoxGeometry(w,h,.005); g.rotateZ(q); g.rotateY(a); g.translate(...at(a,y,.0015)); put(g,actRGB(0xd5dae2)); }      // strieborný znak vpredu na čiapke
  for(let i=0;i<13;i++){ const a=.15+i*.42, g=new THREE.OctahedronGeometry(.0065,0); g.scale(1,1,.4); g.rotateY(a); g.translate(...at(a,i%2? .2 : .226,0)); const n=g.attributes.position.count, h=g.toNonIndexed? g : g; if(!h.index) h.setIndex(Array.from({ length:n },(_,k)=>k)); put(h,actRGB(0x6f93ee)); }
  for(let i=0;i<13;i++){ const a0=-.95+i*.155, r=actRnd(i+201), p=[]; for(let j=0;j<=6;j++){ const t=j/6, y=.187-(.036+.01*r)*t, a=a0+.2*t*t, S=prsSkullAt(y), o=.0085+.004*Math.sin(t*Math.PI); p.push([Math.sin(a)*(S[1]+o),y,S[3]+Math.cos(a)*(S[2]+o),.0085-.0058*t*t,.86+.22*r]); } add(1,actTube(p,5),hair); }      // ofina sčesaná nabok
}

/* ---------- Máti (Joškova mama z komiksu): natupírované vlasy s čelenkou, dlhý krk, zelené tričko do véčka, kabelka cez plece ---------- */
// spodok tela, topánky a chrbát v komikse nevidno – sú odhad
const ACT_MATI={ fem:true, shirt:0xf1dfd0, vest:0x9adba6, pants:0x8fb2d8, skirt:true, skin:0xf1dfd0, hair:0xb3a088, hs:null, shoe:0x4f79a8, torso:'torsoF', sub:{ head:'-' }, mati:true, neck:.06, sc:1.03, wd:.95 };
const actSm=(a,b,t)=>{ t=Math.max(0,Math.min(1,(t-a)/(b-a))); return t*t*(3-2*t); };
// hĺbka predku ženského trupu v bode (x,y)
function actFrontF(x, y){
  const [R,pw]=PRS.tor.torsoF; let i=1; while(i<R.length-1 && R[i][0]<y) i++; const a=R[i-1], b=R[i], t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))), m=k=>(a[k]||0)+((b[k]||0)-(a[k]||0))*t; return m(3)+m(2)*Math.pow(1-Math.pow(Math.min(.97,Math.abs(x)/m(1)),pw),1/pw);
}
// plochý popruh po bodoch [x,y,z, smer von x,y,z]
function actRibbon(pts, w, h, n){
  const V=THREE.Vector3, A=new THREE.CatmullRomCurve3(pts.map(p=>new V(p[0],p[1],p[2]))), B=new THREE.CatmullRomCurve3(pts.map(p=>new V(p[3],p[4],p[5]))), P=[], C=[], U=[], I=[], s=new V(), N=new V();
  for(let i=0;i<=n;i++){ const u=i/n, p=A.getPoint(u), t=A.getTangent(u); N.copy(B.getPoint(u)); N.addScaledVector(t,-N.dot(t)).normalize(); s.crossVectors(t,N); for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ P.push(p.x+s.x*a*w/2+N.x*b*h/2,p.y+s.y*a*w/2+N.y*b*h/2,p.z+s.z*a*w/2+N.z*b*h/2); const c=b>0? 1 : .7; C.push(c,c,c); U.push(0,0); } }
  for(let i=0;i<n;i++) for(let j=0;j<4;j++){ const a=i*4+j, b=i*4+(j+1)%4; I.push(a,b,b+4, a,b+4,a+4); } return prsGeom(P,C,U,I);
}
function actMatiHair(){
  const L=[], n=48, R=9, base=[.29,.105,.108], P=[], C=[], U=[], I=[];
  // uhol a: 0 = čelo, π = zátylok; ofina má dva zárezy, po bokoch a vzadu visia špicaté končeky vykrútené von
  const end=j=>{ const k=Math.min(j,n-j); if(k<=9) return k===3? .207 : .17+.004*(k%2); return (k%4===1? -.045 : k%4===3? -.005 : .012)-.02*actRnd(j+3); };
  for(const inn of [0,1]) for(let j=0;j<n;j++){ const a=j/n*Math.PI*2, sa=Math.sin(a), ca=Math.cos(a), k=Math.min(j,n-j), bang=k<=9, e=end(j), f=1+.035*Math.sin(j*2.4)+.03*(actRnd(j+60)-.5);
    for(let i=0;i<=R;i++){ const u=i/R; let y, r;
      if(bang){ y=e+(.312-e)*Math.cos(u*Math.PI/2); r=Math.pow(Math.sin(u*Math.PI/2),.7)*f; }
      else if(u<=.55){ const q=u/.55*Math.PI/2; y=.15+.162*Math.cos(q); r=Math.pow(Math.sin(q),.8)*f*(1+.06*Math.max(0,-ca)); }
      else{ const q=(u-.55)/.45, tip=k%4===1? .3 : .1; y=.15+(e-.15)*q; r=f*(1+.06*Math.max(0,-ca))*(1-.1*Math.sin(q*Math.PI)+tip*q*q*q); }
      const o=inn? .007 : 0; P.push(sa*Math.max(0,r*.106-o),y-o*(u<.4? 1 : 0),-.008+ca*Math.max(0,r*(ca>0? .108 : .122)-o)); const c=inn? .62 : (.88+.16*actRnd(j+11))*(bang && u>.8? .93 : 1); C.push(c,c,c); U.push(0,0); } }
  const id=(q,j,i)=>q*n*(R+1)+(j%n)*(R+1)+i;
  for(let j=0;j<n;j++){ for(let i=0;i<R;i++){ I.push(id(0,j,i),id(0,j,i+1),id(0,j+1,i+1), id(0,j,i),id(0,j+1,i+1),id(0,j+1,i)); I.push(id(1,j,i),id(1,j+1,i+1),id(1,j,i+1), id(1,j,i),id(1,j+1,i),id(1,j+1,i+1)); }
    I.push(id(0,j,R),id(1,j,R),id(1,j+1,R), id(0,j,R),id(1,j+1,R),id(0,j+1,R)); }
  L.push({ g:prsGeom(P,C,U,I) });
  // odstávajúce pramene: hrebeň vzadu na temene
  for(const [x,y,z,dx,dy,dz,r] of [[0,.262,-.05,0,.055,-.1,.05],[.045,.25,-.06,.035,.03,-.085,.042],[-.045,.245,-.06,-.035,.025,-.085,.042],[0,.2,-.08,0,.005,-.088,.044]])
    L.push({ g:actTube([0,.35,.7,1].map(t=>[x+dx*t,y+dy*t*t,z+dz*t,r*(1-t*.97),.9+.12*t]),6) });
  return prsMerge(L);
}
function actMati(add, L, o){
  const lift=new THREE.Matrix4().makeTranslation(0,o.neck,0), W=new THREE.Color(0xffffff), H=(g,c)=>add(1,g,c||W,lift), line=[.1,.085,.08];
  const zs=(x,y)=>{ const s=prsSkullAt(y); return s[3]+s[2]*Math.sqrt(Math.max(0,1-(x/s[1])**2)); }, ball=(x,y,z,a,b,c,col,ry)=>{ const g=new THREE.SphereGeometry(1,16,10); g.scale(a,b,c); if(ry) g.rotateY(ry); g.translate(x,y,z); return prsTint(g,col); };
  // dlhý tenký krk, hlava, uši
  add(1,prsLoft([[-.085,.06,.057,-.008,.93],[-.05,.048,.048,-.009,.94],[.0,.041,.043,-.01,.94],[.06+o.neck,.043,.047,-.008,.88]],16),L.skin); H(prsLoft(PRS_SKULL,18),L.skin);
  for(const e of [-1,1]){ const g=new THREE.SphereGeometry(1,8,6); g.scale(.012,.028,.018); g.rotateY(e*-.25); g.translate(e*.081,.128,.006); H(prsTint(g,[.93,.86,.84]),L.skin); }
  H(prsLoft([[.09,.01,.007,.094,.9],[.097,.0135,.015,.096],[.107,.0105,.014,.096],[.135,.0065,.008,.092],[.15,.004,.004,.09]],8),L.skin);
  // veľké okrúhle oči s obrysom, prísne viečka a obočie, pery ohnuté dolu
  for(const e of [-1,1]){ const x=e*.0325, y=.139, z=zs(x,y), r=e*.36; H(ball(x,y,z-.003,.0205,.0195,.008,line,r)); H(ball(x,y,z-.001,.0178,.0168,.0098,[1,1,1],r)); H(ball(x-e*.003,y-.002,z+.0078,.0052,.0058,.0036,line,r));
    const lid=new THREE.BoxGeometry(.046,.013,.018); lid.rotateZ(e*.36); lid.rotateY(r); lid.translate(x,y+.0165,z+.002); H(prsTint(lid,[.97,.94,.92]),L.skin); const b=new THREE.BoxGeometry(.046,.0052,.019); b.rotateZ(e*.36); b.rotateY(r); b.translate(x-e*.001,y+.0092,z+.0035); H(prsTint(b,line)); }
  { const p=[]; for(let i=0;i<=12;i++){ const u=i/6-1, x=u*.0255, y=.071-.0165*u*u; p.push([x,y,zs(x,y)+.0015,.0031,1]); } H(actTube(p,6),new THREE.Color(0x5c3a34)); H(ball(0,.0585,zs(0,.0585)-.002,.017,.0065,.006,[.86,.6,.57]),L.skin); }
  H(actMatiHair(),L.hair);
  { const p=[]; for(let i=0;i<=16;i++){ const t=(i/8-1)*1.5, s=Math.sin(t), c=Math.cos(t), y=c*.93, z=c*.42; p.push([s*.12,.15+y*.18,-.008+z*.126,s,y,z]); } H(actRibbon(p,.021,.008,36),new THREE.Color(0x4f93c4)); }
  // výstrih do véčka s lemom
  { const P=[], C=[], U=[], I=[], n=10, m=6, y0=.425, y1=.578, hw=y=>.062*Math.pow((y-y0)/(y1-y0),.9)+.0005; for(let j=0;j<=n;j++) for(let i=0;i<=m;i++){ const y=y0+(y1-y0)*j/n, x=(i/m*2-1)*hw(y); P.push(x,y,actFrontF(x,y)+.004); C.push(.97,.97,.97); U.push(0,0); } for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const a=j*(m+1)+i; I.push(a,a+1,a+m+2, a,a+m+2,a+m+1); } add(0,prsGeom(P,C,U,I),L.skin);
    for(const s of [-1,1]) add(0,actTube(Array.from({ length:9 },(_,j)=>{ const y=y0-.003+(y1-y0)*j/8, x=s*(hw(Math.max(y0,y))+.001); return [x,y,actFrontF(x,y)+.003,.0042,.72]; }),6),L.vest); }
  for(const i of [6,7]) add(i,prsLoft([[-.195,.044,.05,0,.7],[-.188,.06,.067,0,.82],[-.175,.06,.067],[-.1,.057,.066],[-.02,.055,.064],[.02,.045,.054],[.037,.022,.028]],14),L.vest);      // rukáv nad lakeť
  // kabelka na pravom boku: telo, chlopňa s obrysom do písmena V, popruh cez pravé plece
  const O=new THREE.Color(0xf2ac52), T=new THREE.Matrix4().makeTranslation(-.228,-.045,.0), box=(w,h,d,x,y,z,c)=>add(0,prsBox(w,h,d,x,y,z,c||[1,1,1]),O,T), dk=[.42,.3,.22];
  add(0,prsLoft([[-.095,.022,.1,0,.8],[-.085,.029,.108,0,.92],[.02,.029,.102],[.075,.02,.092],[.082,.014,.086,0,.9]],16,5),O,T);
  { const f=new THREE.BufferGeometry(), x=-.0325; f.setAttribute('position',new THREE.Float32BufferAttribute([x+.002,.07,-.086, x+.002,.07,.086, x-.002,-.025,0],3)); f.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,0,0,0],2)); f.setIndex([0,1,2, 0,2,1]); f.computeVertexNormals(); f.attributes.normal.array.set([-1,0,0,-1,0,0,-1,0,0]); add(0,prsTint(f,[1.02,1.02,1.02]),O,T);
    for(const s of [-1,1]) add(0,actTube([[x,.07,s*.086,.0028,.45],[x-.003,.022,s*.043,.0028,.45],[x-.004,-.026,0,.0028,.45]],5),O,T); box(.008,.014,.014,x-.004,-.022,0,[1.05,1.2,1.1]); }
  const F=(x,y)=>actFrontF(x,y)+.014, B=(x,y)=>-(actFrontF(x,y)-.006)-.02; add(0,actRibbon([[-.226,.028,.088,-1,0,.6],[-.176,.12,.082,-1,0,.8],[-.135,.26,F(-.12,.26)-.006,-.6,0,1],[-.116,.4,F(-.116,.4),-.2,.1,1],[-.106,.5,F(-.106,.5)+.004,-.1,.5,1],[-.1,.578,-.006,-.25,1,0],[-.106,.5,B(-.106,.5)-.004,-.1,.5,-1],[-.116,.4,B(-.116,.4),-.2,.1,-1],[-.135,.26,B(-.12,.26)+.004,-.6,0,-1],[-.176,.12,-.082,-1,0,-.8],[-.226,.028,-.088,-1,0,-.6]],.021,.007,44),O);
}

/* ---------- Kálo: tepláková súprava s pásikmi, vyhrnutý golier, široké okuliare, krátke vlasy s vyholenými bokmi ---------- */
// vymyslená postava; z fotiek je len štýl oblečenia a účes, nie tvár, tetovanie ani nápisy
const ACT_KALO={ shirt:0x171a24, pants:0x171a24, skin:0xc48a60, hair:0x17110e, hs:null, shoe:0xf0f0ee, torso:'torsoJ', track:0xe6e8ec, ext:[['shades',1,0x24262c]] };
function actKaloHair(add, L){      // hore krátke vlasy, po bokoch a vzadu len tieň strniska
  const rows=[.04,.06,.075,.09,.105,.12,.135,.15,.165,.18,.192,.205,.22,.235,.246], line=(f,sd,b)=>k=>k>0? sd+(f-sd)*Math.min(1,k*1.35) : sd+(b-sd)*Math.min(1,-k*1.6);
  add(1,prsHair(line(.2,.115,.06),.0025,28,rows),L.skin.clone().lerp(L.hair,.62)); add(1,prsHair(line(.198,.178,.15),.01,28,rows),L.hair);
  for(const e of [-1,1]){ const g=new THREE.TorusGeometry(.0072,.0019,6,14); g.rotateY(Math.PI/2); g.translate(e*.085,.0945,-.005); add(1,prsTint(g,[1,1,1]),new THREE.Color(0xd8dce2)); }      // malé krúžky v uchu
}
function actTrack(add, L, col){
  const c=new THREE.Color(col), side=(i,s,R)=>{ for(const z of [-.0115,.0115]) add(i,actRibbon(R.map(([y,x])=>[s*(x+.0015),y,z,s,0,0]),.0115,.004,10),c); };
  for(const [i,s] of [[6,1],[7,-1]]) side(i,s,[[-.262,.043],[-.12,.047],[-.02,.051],[.016,.043]]);
  for(const [i,s] of [[8,1],[9,-1]]) side(i,s,[[-.23,.032],[-.12,.038],[-.03,.041],[.008,.039]]);
  for(const [i,s] of [[2,1],[3,-1]]) side(i,s,[[-.42,.057],[-.36,.061],[-.2,.071],[-.05,.079],[.01,.074]]);
  for(const [i,s] of [[4,1],[5,-1]]) side(i,s,[[-.372,.05],[-.28,.05],[-.13,.058],[-.02,.057]]);
  // rozopnutý golier: holý krk do véčka, okraje bundy, strieborný jazdec zipsu a hladká nášivka
  const y0=.4, y1=.6, hw=y=>.052*Math.pow(Math.max(0,(y-y0)/(y1-y0)),.85)+.0005, P=[], C=[], U=[], I=[], n=12, m=6; for(let j=0;j<=n;j++) for(let i=0;i<=m;i++){ const y=y0+(y1-y0)*j/n, x=(i/m*2-1)*hw(y); P.push(x,y,actFrontJ(x,y)+.007); C.push(.94,.94,.94); U.push(0,0); }
  for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const a=j*(m+1)+i; I.push(a,a+1,a+m+2, a,a+m+2,a+m+1); } add(0,prsGeom(P,C,U,I),L.skin);
  const col2=L.vest.clone().lerp(new THREE.Color(0xffffff),.1); for(const s of [-1,1]) add(0,actRibbon(Array.from({ length:9 },(_,j)=>{ const y=y0+.232*j/8, x=s*(hw(Math.min(y,y1))+.009+.012*j/8); return [x,y,actFrontJ(x,Math.min(y,.62))+.009+.012*j/8,s*.25,0,1]; }),.03,.007,16),col2);
  const z=(x,y,o)=>actFrontJ(x,y)+o; add(0,prsBox(.009,.024,.006,0,y0-.012,z(0,y0-.012,.007),[1,1,1]),new THREE.Color(0xc8ccd2)); add(0,actDecal([[.1,.418],[.128,.41],[.156,.418],[.156,.45],[.128,.458],[.1,.45]],.004,actRGB(0xb9b6a8)));
  const p=[]; for(let i=0;i<=16;i++){ const u=i/8-1, x=u*.043, y=.47+.105*Math.pow(Math.abs(u),1.7); p.push([x,y,z(x,y,.0115),.0036,1]); } add(0,actTube(p,6),new THREE.Color(0xd9b04a));
}

/* ---------- Scarface: rozopnutá mikina s kapucňou na hlave, žlté okuliare, tričko s potlačou ---------- */
// vymyslená postava; z fotky je len štýl oblečenia, nie tvár; potlač je len vzor bez nápisu
const ACT_SCAR={ shirt:0x35a883, pants:0x1d2233, skin:0xe6bd9c, hair:0x5a4130, hs:'hairS', shoe:0xeeeeea, torso:'torsoJ', hoodie:0x111116, sub:{ upArm:'upArmB', fore:'foreB', thigh:'thighB', shin:'shinB' }, ext:[['shades',1,0xe8d02c]] };
// voľná kapucňa na hlave: oblúky od okraja pred tvárou (v = 0) po šev vzadu (v = 1); druhá časť je látka, ktorá z nej padá na plecia
/* oblúk: [v, polovičná šírka, vrch, šírka dolu, z hore, z v strede, z dolu, spodok] */
const ACT_HOOD=[[0,.1,.274,.07,.124,.082,.07,-.07],[.14,.112,.292,.088,.092,.05,.05,-.078],[.42,.121,.299,.108,.008,-.022,.0,-.085],[.68,.112,.281,.108,-.076,-.09,-.055,-.09],[.87,.077,.243,.08,-.13,-.138,-.1,-.09],[1,.0,.205,.0,-.152,-.158,-.122,-.09]];
function actHood(add, c){
  const H=ACT_HOOD, m=18, n=32, sm=t=>t*t*(3-2*t), at=v=>{ let i=1; while(i<H.length-1 && H[i][0]<v) i++; const a=H[i-1], b=H[i], z=H[i-2]||a, q=H[i+1]||b, t=(v-a[0])/(b[0]-a[0]), h=b[0]-a[0]; return a.map((A,k)=>{ const ma=(b[k]-z[k])/((b[0]-z[0])||1)*h, mb=(q[k]-a[k])/((q[0]-a[0])||1)*h, t2=t*t, t3=t2*t; return (2*t3-3*t2+1)*A+(t3-2*t2+t)*ma+(3*t2-2*t3)*b[k]+(t3-t2)*mb; }); };
  const pt=(v,u,o)=>{ const [,W,top,Wb,zt,zm,zb,yb]=at(v), e=Math.sign(u), k=Math.abs(u), yc=.125, w=Math.max(0,W-o); let x, y, z;
    if(k<.52){ const f=k/.52*Math.PI/2; x=w*Math.pow(Math.sin(f),.86); y=yc+(top-o-yc)*Math.pow(Math.cos(f),.92); z=zm+(zt-zm)*Math.pow(Math.cos(f),1.5); }
    else{ const f=(k-.52)/.48; x=w+(Math.max(0,Wb-o)-w)*sm(f); y=yc+(yb-yc)*f; z=zm+(zb-zm)*sm(f); }
    const fold=.0045*Math.sin(k*17+v*9)*Math.sin(Math.PI*v)*sm(Math.min(1,k*1.6)); return [e*(x+fold),y,z+(o? (v<.5? 0 : o) : 0)-fold]; };
  const sheet=(R,C2,nu,nv,inn)=>{ const P=[], C=[], U=[], I=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ P.push(...R(j/nv,i/nu*2-1,inn? .007 : 0)); C.push(C2,C2,C2); U.push(0,0); } for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, d=a+nu+1, e=d+1; if(inn) I.push(a,b,e, a,e,d); else I.push(a,e,b, a,d,e); } return prsGeom(P,C,U,I); };
  add(1,sheet((v,u,o)=>pt(v,-u,o),1,n,m,false),c); add(1,sheet((v,u,o)=>pt(v,-u,o),.5,n,m,true),c);
  { const p=[]; for(let i=0;i<=30;i++) p.push([...pt(0,i/15-1,.003),.0065,1]); add(1,actTube(p,7),c); const q=[]; for(let i=0;i<=30;i++){ const a=pt(.13,i/15-1,-.0015); q.push([...a,.0016,.62]); } add(1,actTube(q,5),c); }      // lem okraja a prešitie
  // látka okolo krku na pleciach: vpredu otvorená, vzadu nazbieraná
  const R=[[.455,.15,.094,-.012],[.485,.166,.121,-.022],[.52,.162,.14,-.032],[.555,.146,.142,-.036],[.583,.128,.132,-.034],[.598,.112,.117,-.03],[.59,.098,.1,-.026]], q=R.length-1;
  const co=(v,u,o)=>{ const f=v*q, i=Math.min(q-1,Math.floor(f)), t=f-i, g=k=>R[i][k]+(R[i+1][k]-R[i][k])*t, a=Math.PI+u*(Math.PI-.5), b=Math.max(0,Math.cos(a)), w=.0045*Math.sin(u*13+v*4)*Math.sin(Math.PI*v), y=g(0)+.03*b*(1-v)-.012*b*v; return [Math.sin(a)*(g(1)-o+w)*(1-.16*b*b),y,g(3)+Math.cos(a)*(g(2)-o+w)+b*.012]; };
  add(0,sheet((v,u,o)=>co(v,-u,o),1,n,12,false),c); add(0,sheet((v,u,o)=>co(v,-u,o),.6,n,12,true),c);
}
function actHoodie(add, L, col){
  const tee=actRGB(col), gr=L.vest, dk=gr.clone().multiplyScalar(.42), half=y=>.088-.022*Math.max(0,(y-.3)/.26), dec=(p,o,c)=>add(0,actDecal(p,o,c)), box=(x,y,w,h,o,c)=>dec([[x-w/2,y-h/2],[x,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x,y+h/2],[x-w/2,y+h/2]],o,c);
  { const P=[], C=[], U=[], I=[], n=14, m=6; for(let j=0;j<=n;j++){ const y=-.112+j/n*.674, w=half(y); for(let i=0;i<=m;i++){ const x=(i/m*2-1)*w; P.push(x,y,actFrontJ(x,y)+.006); C.push(...tee); U.push(0,0); } } for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const a=j*(m+1)+i; I.push(a,a+1,a+m+2, a,a+m+2,a+m+1); } add(0,prsGeom(P,C,U,I)); }
  box(0,.515,.034,.075,.0125,tee); dec([[-.03,.566],[0,.55],[.03,.566],[.058,.592],[.056,.632],[-.056,.632],[-.058,.592]],.012,[L.skin.r*.92,L.skin.g*.92,L.skin.b*.92]);
  for(let k=0;k<34;k++){ const y=.14+.26*actRnd(k+301), x=(actRnd(k+331)*2-1)*.056, g=.35+.5*actRnd(k+361); box(x,y,.01+.022*actRnd(k+391),.008+.026*actRnd(k+421),.0078+.0003*(k%5),[g,g*.98,g*1.02]); } for(let i=0;i<6;i++) box((i-2.5)*.0165,.425+.006*Math.sin(i*2),.009,.022,.0085,actRGB(0xb06a8a));      // potlač
  // kraje mikiny, spodný lem, tmavé pásy na hrudi a na bruchu
  for(const s of [-1,1]) add(0,actRibbon(Array.from({ length:12 },(_,j)=>{ const y=-.11+.685*j/11, x=s*(half(y)+.006); return [x,y,actFrontJ(x,y)+.007,s*.2,0,1]; }),.016,.01,22),gr);
  for(const [y,h] of [[-.02,.012],[.03,.007],[.17,.006],[.33,.006]]) for(const s of [-1,1]) add(0,actRibbon(Array.from({ length:7 },(_,j)=>{ const x=s*(half(y)+.014+(.158-half(y)-.014)*j/6); return [x,y,actFrontJ(x,y)+.0015,s*.3*j/6,0,1]; }),h,.004,10),dk);
  for(const i of [8,9]) for(const y of [-.17,-.12]) add(i,prsLoft([[y-.005,.0585,.063],[y-.003,.0605,.065],[y+.003,.0605,.065],[y+.005,.0585,.063]],14),dk);
  actHood(add,gr); add(0,prsLoft([[.565,.088,.08,-.008,.9],[.585,.0895,.0835,-.008,.9],[.628,.0825,.0785,-.01,.9],[.665,.046,.05,-.01,.86]],18,2.35),L.skin);      // krk namiesto stojatého goliera bundy
  for(const e of [-1,1]){ const p=[]; for(let i=0;i<=8;i++){ const u=i/8, x=e*(.074+.012*u+.003*Math.sin(u*5+e)), y=.545-.165*u-(e>0? .02*u : 0); p.push([x,y,actFrontJ(x,y)+.0135,i<8? .0032 : .0045,1]); } add(0,actTube(p,6),new THREE.Color(0xe9ece8)); }      // šnúrky
  { const p=[]; for(let i=0;i<=16;i++){ const u=i/8-1, x=u*.05, y=.45+.125*Math.pow(Math.abs(u),1.7); p.push([x,y,actFrontJ(x,y)+.0125,.0036,1]); } add(0,actTube(p,6),new THREE.Color(0xc3c8d0)); }
  const wh=new THREE.Color(0xe6e8ec); for(const [a,b,s] of [[2,4,1],[3,5,-1]]) for(const z of [-.012,.012]){ add(a,actRibbon([[-.44,.09],[-.34,.0915],[-.2,.0955],[-.06,.0945],[0,.086]].map(([y,x])=>[s*x,y,z,s,0,0]),.011,.004,10),wh); add(b,actRibbon([[-.36,.088],[-.285,.0865],[-.13,.0865],[-.02,.0835]].map(([y,x])=>[s*x,y,z,s,0,0]),.011,.004,10),wh); }
}

/* ---------- Magián: zelené tričko, široké mestské maskáče, vysoké topánky s bielymi šnúrkami, vyholená hlava, bez okuliarov ---------- */
// vymyslená postava; z fotky je len štýl oblečenia, nie tvár ani tetovanie; na tričku je dvojkríž v kruhu bez nápisu (želanie používateľa)
const ACT_MAGI={ shirt:0x586a42, pants:0xffffff, skin:0xf2d6c6, hair:0x6a5a4e, hs:null, shoe:0x17181a, short:true, belly:.22, wd:1.06, stub:true, magi:true, sub:{ thigh:'-', shin:'-', upArm:'upArmB' } };
// nohavica z prierezov R zahustená, aby maskáčové škvrny (farby vrcholov) mali ostrejší okraj; k = iná vzorka pre každý diel
function actCamoLeg(R, k){
  const N=26, S=30, Q=[], P=[], U=[], C=[], col=[0xe2e4e6,0x8e9298,0x54585f,0x2b2d32].map(actRGB), y0=R[0][0], y1=R[R.length-1][0];
  for(let j=0;j<=N;j++){ const y=y0+(y1-y0)*j/N; let i=1; while(i<R.length-1 && R[i][0]<y) i++; const a=R[i-1], b=R[i], t=(y-a[0])/(b[0]-a[0]); Q.push([y,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,(a[3]||0)+((b[3]||0)-(a[3]||0))*t]); }
  const g=prsLoft(Q,S).toNonIndexed(), p=g.attributes.position, c=g.attributes.color, w=(x,y,z,f,h)=>Math.sin(x*f+h+1.7*Math.sin(y*f*.8+h*2))+Math.sin(y*f*.9+h*3+1.5*Math.sin(z*f+h))+Math.sin(z*f*1.1-h+1.3*Math.sin(x*f*.9));
  for(let i=0;i<p.count;i+=3){ let x=0,y=0,z=0; for(let q=0;q<3;q++){ x+=p.getX(i+q)/3; y+=p.getY(i+q)/3; z+=p.getZ(i+q)/3; } const m= w(x,y,z,34,k)>.95? 0 : w(x,y,z,27,k+4)>.8? 1 : w(x,y,z,30,k+9)>.55? 3 : 2; for(let q=0;q<3;q++) c.setXYZ(i+q,col[m][0],col[m][1],col[m][2]); }
  g.setIndex([...Array(p.count).keys()]); return g;
}
function actMagi(add, L, bl){
  const TH=[[-.47,.05,.055],[-.45,.082,.092],[-.34,.088,.099],[-.2,.092,.106],[-.06,.091,.104],[.02,.08,.09],[.055,.045,.05]], SH=[[-.315,.05,.055],[-.3,.074,.084,.004],[-.27,.09,.102,.004],[-.2,.088,.1],[-.1,.086,.097],[-.02,.082,.093],[.03,.06,.066],[.045,.02,.02]];
  for(const [i,R,k] of [[2,TH,1],[3,TH,2.3],[4,SH,3.1],[5,SH,5.2]]) add(i,actCamoLeg(R,k));
  // vysoké topánky: sára, hrubá podrážka, biele šnúrky krížom
  for(const i of [11,12]){ add(i,prsLoft([[-.4,.044,.06,.004],[-.35,.047,.056,-.002],[-.29,.05,.056,-.004],[-.285,.044,.05,-.004,.7]],14),L.shoe); add(i,prsLoft([[-.442,.049,.137,.042,.7],[-.424,.049,.137,.042,.8]],14,2.5),L.shoe);
    for(const [y,z] of [[-.383,.106],[-.369,.085],[-.354,.066],[-.335,.0575],[-.316,.0545]]) for(const e of [-1,1]){ const g=prsBox(.046,.0055,.005,0,0,0,[1,1,1]); g.rotateZ(e*.24); g.rotateX(y<-.35? -.85 : -.1); g.translate(0,y,z); add(i,g,new THREE.Color(0xe9e9e6)); } }
  // hodinky na pravej ruke
  add(9,prsLoft([[-.222,.036,.038],[-.219,.039,.041],[-.201,.039,.041],[-.198,.036,.038]],14),new THREE.Color(0x26211e)); add(9,prsBox(.008,.026,.026,-.04,-.21,0,[1,1,1]),new THREE.Color(0x3a3c40));
  // okrúhly znak na ľavej strane hrude s dvojkrížom, bez nápisu
  const R=PRS.tor.torsoM[0], z=(x,y)=>{ let i=1; while(i<R.length-1 && R[i][0]<y) i++; const a=R[i-1], b=R[i], t=(y-a[0])/(b[0]-a[0]), m=q=>(a[q]||0)+((b[q]||0)-(a[q]||0))*t; return m(3)+m(2)*Math.pow(1-Math.pow(Math.min(.97,Math.abs(x)/m(1)),2.35),1/2.35); };
  const disc=(r,o,c)=>{ const P=[], C=[], U=[], I=[], n=22; for(let i=0;i<=n;i++){ const x=.078+(i? Math.cos(i/n*Math.PI*2)*r : 0), y=.405+(i? Math.sin(i/n*Math.PI*2)*r : 0); P.push(x,y,z(x,y)+o); C.push(...c); U.push(0,0); if(i) I.push(0,i,i%n+1); } add(0,prsGeom(P,C,U,I),null,bl); };
  disc(.037,.003,actRGB(0xe6e8e2)); disc(.031,.0042,actRGB(ACT_MAGI.shirt)); disc(.0285,.0054,actRGB(0xe6e8e2));
  // dvojkríž v tvare zo štátneho znaku (horné rameno kratšie, konce rozšírené); [x0, y0, x1, y1, polovičná šírka v strede, na konci]
  const G=actRGB(ACT_MAGI.shirt); for(const [x0,y0,x1,y1,a,b] of [[0,-.024,0,.024,.0028,.0042],[-.0125,.0095,.0125,.0095,.0027,.004],[-.0175,-.0035,.0175,-.0035,.0027,.004]]){ const P=[], C=[], U=[], I=[], n=8, v=x0===x1;
    for(let i=0;i<=n;i++){ const t=i/n, w=a+(b-a)*Math.pow(Math.abs(t*2-1),2.5); for(const s of [-1,1]){ const x=.078+x0+(x1-x0)*t+(v? -s*w : 0), y=.405+y0+(y1-y0)*t+(v? 0 : s*w); P.push(x,y,z(x,y)+.0068); C.push(...G); U.push(0,0); } if(i){ const q=i*2; I.push(q-2,q,q+1, q-2,q+1,q-1); } }
    add(0,prsGeom(P,C,U,I),null,bl); }
}

/* o: vzhľad ako prsLook + doplnky { glasses, shades, stache, beard, tie, white, belly, chain, epaul, pcap, bald, sc, wd, dreads,
   varsity: rozopnutá bunda s nášivkami a tričkom s lebkou, fcap: farba šiltovky nakrivo, band: farba čelenky, mane: vlasy po krk sčesané dozadu, stub: strnisko, eyes: farba očí, sleepy: privreté oči, num: číslo na drese, trim: farba lemu a čísla, mati: hlava, vlasy a kabelka Máti (actMati), neck: o koľko je hlava vyššie, track: farba pásikov na teplákovej súprave a účes Kála (actTrack, actKaloHair), hoodie: farba trička pod rozopnutou mikinou s kapucňou (actHoodie), magi: maskáče, topánky a znak Magiána (actMagi) } */
function actMake(o){
  const L=prsLook(o), K=prsKit(2), by=Array.from({ length:15 },()=>[]), W=new THREE.Color(0xffffff), H=new THREE.Color(o.hair||0x2a1d14);
  const add=(i,g,c,m)=>by[i].push({ g, c:c||W, m });
  for(const [k,i,c] of PRS_PARTS) { const g=K[L.sub && L.sub[k] || k]; if(g) add(k==='shoe'? i+7 : k==='hand' && o.fists? i+5 : i,g,L[c]); }      // diely 11, 12 = topánky (členok, ik.js), 13, 14 = dlane zvlášť (hráč ich v garde zovrie)
  const bl= o.belly? new THREE.Matrix4().makeScale(1+.1*o.belly,1,1+.34*o.belly) : null, zc=.128*(1+.34*(o.belly||0));   // zc: predok hrude
  add(0,K[L.torso],L.vest,bl);
  if(o.bald) add(1,prsLoft([[.055,.07,.07,-.03],[.09,.088,.09,-.024],[.15,.09,.092,-.024],[.178,.08,.086,-.02]],14),H);          // vlasy len po bokoch a vzadu
  else if(L.hs) add(1,K[L.hs],L.hair);
  if(o.dreads) add(1,actDreads(),L.hair);
  if(o.mane) add(1,actMane(),L.hair);
  if(o.track!==undefined) { actTrack(add,L,o.track); actKaloHair(add,L); } if(o.hoodie!==undefined) actHoodie(add,L,o.hoodie); if(o.magi) actMagi(add,L,bl); if(o.mati){ actMati(add,L,o); L.bag=true; } if(o.varsity) actVarsity(add,L.skin); if(o.fcap!==undefined) actFlatCap(add,o.fcap,L.hair);
  if(o.band!==undefined){ const g=new THREE.TorusGeometry(.095,.0052,6,30); g.rotateX(Math.PI/2); g.scale(1,1.5,1.16); g.rotateX(-.56); g.translate(0,.178,-.014); add(1,prsTint(g,[1,1,1]),new THREE.Color(o.band)); }      // tenká čelenka: vpredu nad čelom, vzadu pod vlasmi
  if(o.stub) add(1,prsLoft([[.004,.029,.031,.0455],[.014,.0425,.046,.037],[.04,.0595,.0665,.0245],[.062,.0668,.079,.0156],[.074,.0672,.077,.0105]],18),L.skin.clone().lerp(H,.3));
  if(o.eyes!==undefined) for(const e of [-1,1]) add(1,prsBox(.0125,.0126,.01,e*.0305,.137,.0889,[1,1,1],e*.2),new THREE.Color(o.eyes));
  if(o.sleepy) for(const e of [-1,1]) add(1,prsBox(.031,.0068,.0125,e*.031,.1413,.0888,[.9,.83,.81],e*.3),L.skin);
  if(o.trim!==undefined){ const c=new THREE.Color(o.trim); add(0,prsLoft([[.561,.121,.0785,-.008],[.5755,.0755,.0695,-.008],[.5865,.0615,.0595,-.008]],18,2.35),c); for(const i of [6,7]) add(i,prsLoft([[-.29,.044,.046],[-.284,.0465,.0485],[-.266,.0465,.0485],[-.26,.044,.046]],12),c);
    if(o.num){ add(0,actNumber(o.num,.3,.1275,.1,1),c); add(0,actNumber(o.num,.24,.1225,.2,-1),c); } }
  if(L.capOn) add(1,K.cap,L.cap); if(L.skirt) add(10,K[L.skirtK],L.bottom); for(const [k,i,c] of L.ext) if(K[k]) add(i,K[k],c);      // doplnky ako v dave
  if(o.pcap!==undefined){ const c=new THREE.Color(o.pcap);                                                                       // brigadírka: dienko, obruba, šilt, znak
    add(1,prsLoft([[.17,.09,.108,-.006,.7],[.205,.092,.11,-.006,.7],[.215,.125,.14,-.004],[.243,.122,.138,-.006],[.25,.1,.115,-.006,.9]],16),c);
    add(1,prsLoft([[.17,.062,.058,.108],[.177,.066,.062,.11],[.182,.058,.05,.106]],12),new THREE.Color(0x101114)); add(1,prsBox(.026,.026,.008,0,.207,.106,[.95,.78,.25])); }
  if(o.glasses || o.shades){ const c= o.shades? [.03,.03,.035] : [.08,.07,.07], h= o.shades? .026 : .02;
    for(const e of [-1,1]){ if(o.shades) add(1,prsBox(.044,h,.006,e*.031,.138,.0965,c,e*.22));
      else{ add(1,prsBox(.04,.004,.006,e*.031,.149,.0965,c,e*.22)); add(1,prsBox(.04,.004,.006,e*.031,.126,.0965,c,e*.22)); for(const s of [-1,1]) add(1,prsBox(.004,.024,.006,e*.031+s*.019,.1375,.0965-(s*e>0? .004 : 0),c)); }
      add(1,prsBox(.004,.006,.09,e*.077,.143,.048,c)); }
    add(1,prsBox(.014,.004,.006,0,.143,.099,c)); }
  if(o.stache) add(1,prsBox(.052,.013,.014,0,.0825,.0965,[1,1,1]),H);
  if(o.beard) add(1,prsLoft([[-.012,.03,.032,.05],[.012,.056,.06,.033],[.04,.067,.074,.02],[.066,.0705,.0795,.0135],[.084,.069,.072,.004]],14),H);
  if(o.white) add(0,prsBox(.085,.2,.012,0,.455,zc-.008,[1,1,1]),new THREE.Color(0xf4f3ee));                                       // biela košeľa pod sakom
  if(o.tie!==undefined){ add(0,prsBox(.034,.235,.012,0,.425,zc+.003,[1,1,1]),new THREE.Color(o.tie)); add(0,prsBox(.042,.03,.016,0,.548,zc-.045,[1,1,1]),new THREE.Color(o.tie)); }
  if(o.chain) add(0,prsChain(L.torso,.43,.0058),new THREE.Color(0xe0b030),bl);
  if(o.epaul) for(const e of [-1,1]) add(0,prsBox(.1,.014,.055,e*.145,.547,-.006,[1,1,1]),new THREE.Color(o.epaul));
  const G=new THREE.Group(), P=[];
  for(let i=0;i<15;i++) if(by[i].length){ const m=new THREE.Mesh(prsMerge(by[i]),prsMat()); m.matrixAutoUpdate=false; m.castShadow=!IS_TOUCH; G.add(m); P[i]=m; }
  if(!ACT.mouth){ ACT.mouth=new THREE.SphereGeometry(1,8,6); ACT.mouth.userData.shared=true; ACT.mouthM=new THREE.MeshBasicMaterial({ color:0x2a0f0f }); ACT.mouthM.userData.shared=true; }
  const mo=new THREE.Mesh(ACT.mouth,ACT.mouthM); mo.position.set(0,.0675+(o.neck||0),.0905); mo.scale.set(.015,.0008,.006); mo.visible=false; P[1].add(mo);
  const s=o.sc||1; G.scale.set(s*(o.wd||1),s,s);
  const A={ g:G, P, L, q:actRest(), M:Array.from({ length:15 },()=>new THREE.Matrix4()), w:actRest(), mode:'idle', t:Math.random()*9, talk:0, mouth:mo, sp:0, ph:0, x:0, z:0, y:0, h:0, dy:0, tilt:0, sc:s, wd:o.wd||1, ik:null, hand:null, look:null, path:null, held:[] };
  actPose(A); return A;
}
function actPose(A){
  const L=A.L, q=A.q; prsMatrices(ACT.I,q,L.fem,L.skirt,A.M);
  if(q.fL) A.M[8].multiply(ACT.R.makeRotationZ(q.fL)); if(q.fR) A.M[9].multiply(ACT.R.makeRotationZ(q.fR));      // predlaktie do strany (prekrížené ruky, ruky vbok) – dav v person.js to nepotrebuje
  if(q.bow || A.tp) actBow(A,q); if(q.oL) actElbow(A.M,6,8,q.oL); if(q.oR) actElbow(A.M,7,9,-q.oR);
  if(q.tw) ikTorso(A.M,PRS.HIP,0,q.tw,1);
  A.M[11].copy(A.M[4]); A.M[12].copy(A.M[5]); ikApply(A); if(A.P[13]){ A.M[13].copy(A.M[8]); A.M[14].copy(A.M[9]); if(A.fist) for(const i of [13,14]) A.M[i].multiply(ACT.F); }
  if(A.P[10]) actSkirt(A);
  for(let i=0;i<15;i++) if(A.P[i]){ A.P[i].matrix.copy(A.M[i]); A.P[i].matrixWorldNeedsUpdate=true; }
}
// sukňa podľa skutočnej polohy nôh (aj po inverznej kinematike): uhly stehien a lýtok z ich matíc
function actSkirt(A){
  const G=A.P[10].geometry, P=G.attributes.position, N=G.attributes.normal, g=i=>{ const e=A.M[i].elements; return Math.atan2(e[6],e[5]); }, a=[g(2),g(4),g(3),g(5)]; if(!A.skP){ A.skP=P.array.slice(); A.skN=N.array.slice(); A.skA=null; G.computeBoundingSphere(); G.boundingSphere.radius+=.5; }
  if(A.skA && a.every((v,i)=>Math.abs(v-A.skA[i])<.004)) return; A.skA=a; prsSkirtBend(A.skP,A.skN,P.array,N.array,...a); P.needsUpdate=N.needsUpdate=true;
}
/* Ohnutý chrbát: q.bow = o koľko radiánov je hrudník predklonený viac než panva. Trup je jedna sieť, preto sa jeho vrcholy ohnú po oblúku medzi
   pásom (a) a plecami (b); plecia sa pritom posunú dopredu, ruky a hlava idú s hrudníkom a hlava sa zakláňa od spodku krku (n). */
const ACT_BOW={ a:.03, b:.49, n:.56, K:new THREE.Matrix4(), V:new THREE.Matrix4(), X:new THREE.Matrix4(), s:new THREE.Vector3(), h:new THREE.Vector3() };
const actFwd=w=>.04*Math.max(0,Math.min(1,w/.8));
function actBow(A, q){
  const O=ACT_BOW, { a,b,n,K,V,X }=O, M=A.M, w=Math.abs(q.bow)<1e-3? 1e-3 : q.bow, L=b-a, r=L/w, c=Math.cos(w), s=Math.sin(w), f=actFwd(w);
  const chest=(y,z)=>K.makeRotationX(w).setPosition(0,a+r*s+(y-b)*c-z*s,r*(1-c)+(y-b)*s+z*c);                                          // sústava hrudníka s počiatkom vo výške y a hĺbke z
  V.copy(M[0]).invert(); chest(0,f); X.multiplyMatrices(M[0],K).multiply(V); for(let i=6;i<10;i++) M[i].premultiply(X);
  M[1].makeRotationFromEuler(_pE.set(q.hx,q.hy,0)); M[1].multiply(V.makeTranslation(0,PRS.HEADY-PRS.HIP-n,0)); chest(n,f*.5); M[1].premultiply(K).premultiply(M[0]);
  if(Math.abs(w-(A.bw===undefined? 9 : A.bw))<.004) return; A.bw=w;
  const G=A.P[0].geometry, P=G.attributes.position, N=G.attributes.normal, p=P.array, m=N.array; if(!A.tp){ A.tp=p.slice(); A.tn=m.slice(); G.computeBoundingSphere(); G.boundingSphere.radius+=.25; }
  const tp=A.tp, tn=A.tn, sm=(u,v,t)=>{ t=Math.max(0,Math.min(1,(t-u)/(v-u))); return t*t*(3-2*t); };
  for(let j=0;j<tp.length;j+=3){ const y=tp[j+1], u=Math.max(0,Math.min(1,(y-a)/L)), t=w*u, C=Math.cos(t), S=Math.sin(t), up=Math.max(0,y-b), z=tp[j+2]*(tp[j+2]<0? 1+.16*f/.04*Math.sin(Math.PI*u) : 1)+f*sm(.09,.19,Math.abs(tp[j]))*sm(.3,.46,y);      // chrbát sa pri ohnutí vydúva, plecia idú dopredu
    p[j+1]=(y<a? y : a+r*S+up*C)-z*S; p[j+2]=(y<a? 0 : r*(1-C)+up*S)+z*C; m[j+1]=tn[j+1]*C-tn[j+2]*S; m[j+2]=tn[j+1]*S+tn[j+2]*C; }
  P.needsUpdate=N.needsUpdate=true;
}
// vytočenie lakťa do strany okolo spojnice rameno – dlaň (dlaň ostane na mieste); u = rameno, f = predlaktie
function actElbow(M, u, f, o){
  const { s,h,X,V }=ACT_BOW; s.setFromMatrixPosition(M[u]); h.set(0,-PRS.HANDL,0).applyMatrix4(M[f]).sub(s).normalize(); X.makeRotationAxis(h,o); X.multiply(V.makeTranslation(-s.x,-s.y,-s.z)); X.premultiply(V.makeTranslation(s.x,s.y,s.z)); M[u].premultiply(X); M[f].premultiply(X);
}
// uhly ruky, aby bola dlaň v bode (x,y,z) v sústave postavy (počiatok pri nohách, predok +z, ľavá strana +x); side 1 = ľavá, −1 = pravá
function actReach(A, side, x, y, z){
  const q=A.q, { a,b }=ACT_BOW, w=Math.abs(q.bow)<1e-3? 1e-3 : q.bow, r=(b-a)/w, o=PRS.SHY-PRS.HIP-b, f=actFwd(w), cy=a+r*Math.sin(w)+o*Math.cos(w)-f*Math.sin(w), cz=r*(1-Math.cos(w))+o*Math.sin(w)+f*Math.cos(w);
  const cl=Math.cos(q.lean), sl=Math.sin(q.lean), Y=y-PRS.HIP-(cy*cl-cz*sl), Z=z-(cy*sl+cz*cl), ct=Math.cos(q.lean+w), st=Math.sin(q.lean+w), dx=x-(A.L.fem? .172 : .199)*side, dy=Y*ct+Z*st, dz=Z*ct-Y*st;      // cieľ od ramena v sústave hrudníka
  const l1=PRS.UPARM, l2=PRS.HANDL, d=Math.max(.08,Math.min(l1+l2-.003,Math.hypot(dx,dy,dz))), e=Math.acos(Math.max(-1,Math.min(1,(d*d-l1*l1-l2*l2)/(2*l1*l2)))), p=l1+l2*Math.cos(e), k=Math.asin(Math.max(-1,Math.min(1,dx/p)));
  return { a:Math.atan2(-dz,-dy)+Math.atan2(l2*Math.sin(e),p*Math.cos(k)), s:k, e:-e };
}
// vec do ruky: side 1 = ľavá, −1 = pravá; o je v sústave predlaktia (hlaveň zbrane smeruje po −y)
function actHold(A, o, side){ const p=A.P[side>0? 8 : 9]; o.position.y-=PRS.HANDL; p.add(o); A.held.push(o); return o; }
function actDrop(A){ for(const o of A.held) if(o.parent) o.parent.remove(o); A.held.length=0; A.tel=null; }
function actProp(kind){   // jednoduché veci do ruky
  const g=new THREE.Group(), M=c=>new THREE.MeshLambertMaterial({ color:c }), box=(w,h,d,c,x,y,z)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M(c)); m.position.set(x||0,y||0,z||0); g.add(m); return m; };
  if(kind==='gun'){ box(.04,.2,.055,0x1e1f22,0,-.07,.02); box(.036,.055,.11,0x26272b,0,0,-.045); }
  else if(kind==='smg'){ box(.06,.32,.085,0x1e1f22,0,-.1,.035); box(.028,.13,.028,0x1e1f22,0,-.32,.05); box(.04,.05,.17,0x26272b,0,-.02,-.08); }
  else if(kind==='phone') box(.012,.14,.068,0x111317,.024,-.03,.012);
  else if(kind==='parcel') box(.36,.26,.3,0xb58a52,.19,-.1,-.13);
  else if(kind==='packet') box(.1,.13,.05,0xb58a52,0,-.05,.03);
  else if(kind==='bag') box(.18,.34,.42,0x3a4a3a,0,-.24,0);
  else if(kind==='case') box(.1,.32,.44,0x2a2320,0,-.22,0);
  else if(kind==='cup'){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.028,.1,12),M(0xf0ede6)); m.rotation.x=Math.PI/2; m.position.set(0,-.02,.03); g.add(m); }
  else if(kind==='cigar'){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.009,.008,.12,8),M(0x6b4a2c)); m.rotation.x=1.2; m.position.set(0,-.05,.05); g.add(m); }
  else if(kind==='radio') box(.03,.16,.05,0x15171a,0,-.03,.03);
  g.userData.kind=kind;
  return g;
}

// červený odtlačok dlane na ľavom líci (po facke): plôšky na povrchu lebky, prsty smerujú k uchu
function actSlapMark(A){
  if(!ACT.slap){ const P=[], C=[], U=[], I=[], pad=(a0,a1,y0,y1,dy)=>{ const n=5, o=P.length/3; for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){ const u=i/n, v=j/n*2-1, r=Math.sqrt(Math.max(0,1-Math.pow(Math.abs(u*2-1),6))), a=a0+(a1-a0)*u, y=(y0+y1)/2+v*r*(y1-y0)/2+dy*u, S=prsSkullAt(y); P.push(Math.sin(a)*(S[1]+.0016),y,S[3]+Math.cos(a)*(S[2]+.0016)); C.push(1,1,1); U.push(0,0); }
      for(let i=0;i<n;i++) for(let j=0;j<n;j++){ const a=o+i*(n+1)+j, b=a+n+1; I.push(a,b,b+1, a,b+1,a+1); } };
    pad(.4,.72,.066,.126,0); for(const [i,l] of [[0,.4],[1,.54],[2,.58],[3,.46]]) pad(.74,.74+l,.067+i*.0155,.0795+i*.0155,.006*(i-1)); const g=prsGeom(P,C,U,I); g.userData.shared=true; const m=new THREE.MeshLambertMaterial({ color:0xd0604e }); m.userData.shared=true; ACT.slap={ g, m }; }
  if(!A.slap){ A.slap=new THREE.Mesh(ACT.slap.g,ACT.slap.m); A.P[1].add(A.slap); } A.slap.visible=true;
}

/* ---------- pohyby ---------- */
const ACT_REST=actRest();
function actTarget(A, dt){
  const w=Object.assign(A.w,ACT_REST), t=A.t, s=Math.sin; A.wdy=0; A.wtilt=0;
  w.lean=.015*s(t*1.7); w.aL=.05+.03*s(t*.9); w.aR=.05-.03*s(t*.8); w.eL=-.18; w.eR=-.2; w.sp=.05; w.hx=.03*s(t*.7); w.hy=.12*s(t*.37);
  switch(A.mode){
    case 'walk': { const I=A.ik, ik=I? I.w : 0, v=A.sp, run=v>4.2, z=I&&I.go? I.om/(A.rate||9) : 0; if(ik>.5 && I.go) A.ph=2*Math.PI*I.cyc+4.71+Math.atan(z); else A.ph+=v*dt/(run? 1.9 : 1.3)*Math.PI; const a=Math.sqrt(1+z*z)*(run? .9 : .5)*Math.min(1,v/1.5), sw=s(A.ph)*a, c=Math.cos(A.ph), b=run? 1.5 : 1.15;
      w.lL=sw; w.lR=-sw; w.kL=.04+Math.max(0,-c)*a*b; w.kR=.04+Math.max(0,c)*a*b; w.aL=-sw*.85; w.aR=sw*.85; w.eL=w.eR=run? -1.35 : -.3; w.lean=run? .22 : .05; w.sp=0; w.hy=0; w.tw=-sw*.2; A.wdy=-Math.min(.09,.8*(1-Math.cos(sw)))*(1-ik); break; }
    case 'sit': w.lL=w.lR=-1.5; w.kL=w.kR=1.5; w.sp=.12; w.aL=w.aR=-.55; w.eL=w.eR=-.75; w.sL=.1; w.sR=-.1; w.lean=-.06; A.wdy=-.41; break;
    case 'drive': w.lL=w.lR=-1.35; w.kL=w.kR=1.05; w.aL=w.aR=-1.05; w.eL=w.eR=-.55; w.lean=-.1; A.wdy=-.5; break;
    case 'point': w.aR=-1.5; w.eR=-.05; w.sR=.05; break;
    case 'aim': w.aR=-Math.PI/2+(A.pitch||0); w.eR=0; w.sR=.06; w.aL=-1.45; w.eL=-.35; w.sL=-.5; w.lean=.06; w.hy=0; break;
    case 'phone': w.aR=-1.464; w.sR=1.098; w.eR=-2.351; w.oR=1.288; w.hx=.05; w.hy=-.1; break;      // dlaň pri uchu, lakeť dopredu (uhly nájdené číselne)
    case 'cross': w.aL=-.3; w.aR=-.24; w.eL=-1.42; w.eR=-1.2; w.sL=.1; w.sR=-.1; w.fL=-1.22; w.fR=1.22; break;
    case 'hips': w.aL=w.aR=.42; w.eL=w.eR=-.95; w.sL=.62; w.sR=-.62; w.fL=-1.35; w.fR=1.35; break;
    case 'handsup': w.aL=w.aR=-2.75; w.eL=w.eR=-.35; w.sL=.3; w.sR=-.3; break;
    case 'cuffed': w.aL=w.aR=.62; w.eL=w.eR=-.62; w.sL=-.24; w.sR=.24; w.hx=.32; w.lean=.1; break;
    case 'smoke': { const u=(t%6)/6, up=u>.72? Math.min(1,(u-.72)*14)*Math.min(1,(1-u)*14) : 0; w.aR=.05-1.05*up; w.eR=-.35-1.95*up; w.sR=-.06+.1*up; w.aL=-.1; break; }
    case 'carry': w.aL=w.aR=-.45; w.eL=w.eR=-1.12; w.fL=-.32; w.fR=.32; w.lean=-.05; break;
    case 'kneel': w.lL=-1.5; w.kL=1.55; w.lR=.15; w.kR=1.75; w.aL=w.aR=-.7; w.eL=w.eR=-.6; w.lean=.35; A.wdy=-.42; break;
    case 'lie': A.wtilt=-Math.PI/2; w.aL=-.4; w.aR=.3; w.sL=.5; w.sR=-.6; w.lL=.15; w.lR=-.1; w.kR=.35; A.wdy=.13; break;
    case 'slump': w.lL=w.lR=-1.45; w.kL=.35; w.kR=.7; w.sp=.18; w.lean=.42; w.hx=.55; w.aL=w.aR=-.1; w.eL=w.eR=-.25; A.wdy=-.74; break;   // sedí na zemi so zvesenou hlavou
    case 'give': w.aR=-1.05; w.eR=-.5; w.lean=.1; break;
    case 'wave': w.aR=-2.6; w.eR=-.5+.35*s(t*9); w.sR=-.25; break;
  }
  if(A.talk>0 && /idle|sit|smoke|drive/.test(A.mode)){                // reč: gestá pravou, menej ľavou rukou
    const g=.5+.5*s(t*1.3), k=A.mode==='idle'? 1 : A.mode==='sit'? .6 : .25;
    w.aR+=(-.55-.3*s(t*2.9))*k*g; w.eR+=(-.95-.35*s(t*4.1+1))*k*g; w.aL+=(-.3-.2*s(t*2.3+2))*k*(1-g); w.eL+=(-.7-.3*s(t*3.7))*k*(1-g); w.hx+=.06*s(t*5.3); w.hy+=.1*s(t*2.1); }
  else if(A.talk>0 && /hips|cross|phone/.test(A.mode)){ w.hx+=.07*s(t*5.3); w.hy+=.12*s(t*2.1); w.lean+=.03*s(t*2.7); }                  // ruky majú prácu – hovorí hlavou
  if(A.look){ let d=Math.atan2(A.look.z-A.z,A.look.x-A.x)-A.h; d=Math.atan2(Math.sin(d),Math.cos(d)); d=Math.max(-1.45,Math.min(1.45,-d));
    if(IK_STAND.test(A.mode) && A.mode!=='aim' && !(A.over && (A.over.aL!==undefined || A.over.aR!==undefined))){ const t=Math.sign(d)*Math.max(0,Math.abs(d)-.3)*.4; w.tw+=t; d-=t; } w.hy=Math.max(-1.1,Math.min(1.1,d)); }   // hlava za tým, na koho sa díva
  if(A.L.bag && /^(idle|walk)$/.test(A.mode)) w.sR=Math.min(w.sR,-.24);      // ruka visí mimo kabelky na boku
  if(A.over) Object.assign(w,A.over);
  return w;
}
function actStep(A, dt, world){
  A.t+=dt; A.talk=Math.max(0,A.talk-dt);
  if(A.mode==='phone' && !A.tel && !A.held.length) A.tel=actHold(A,actProp('phone'),-1); else if(A.tel) A.tel.visible=A.mode==='phone';      // kto telefonuje, má v ruke telefón
  if(A.path) actPathStep(A,dt);
  if(world!==false){ if(actNear(A)) ikStep(A,dt); else if(A.ik){ A.ik.w=0; A.ik.on=false; } actGrip(A,dt); }
  const w=actTarget(A,dt), q=A.q, k=1-Math.exp(-dt*(A.rate||9)); for(const n in q) q[n]+=(w[n]-q[n])*k;
  A.dy+=(A.wdy-A.dy)*k; A.tilt= A.tl!==undefined? A.tl : A.tilt+(A.wtilt-A.tilt)*k;
  const m=A.mouth, op=A.talk>0? Math.abs(Math.sin(A.t*13.7)*.7+Math.sin(A.t*21.3)*.5) : 0; m.visible=op>.12; if(m.visible) m.scale.set(.013+.004*op,.001+.0095*op,.006);
  actPose(A);
  if(world!==false){ A.g.position.set(A.x,A.y+A.dy*A.sc,A.z); A.g.rotation.set(A.tilt,Math.PI/2-A.h,0,'YXZ'); }
}
function actNear(A){ const c=camera.position, dx=A.x-c.x, dz=A.z-c.z, r=IK.NEAR*(IS_TOUCH? .55 : 1)*(camera.fov<30? 1.8 : 1); return A.self || dx*dx+dz*dz<r*r; }      // ďalej od kamery stačí chôdza z uhlov
// čo drží oboma rukami: zbraň pri mierení, škatuľa pri nosení
function actGrip(A, dt){
  if(A.self) return; const o=A.held.length? A.held[0].userData.kind : null, on=A.mode==='aim' && (o==='gun' || o==='smg'); A.aimK=(A.aimK||0)+((on? 1 : 0)-(A.aimK||0))*(1-Math.exp(-dt*9)); if(A.aimK<.01) A.aimK=0;
  if(on){ const G=A.aim||(A.aim={ d:0, p:0, two:'smg', rec:0 }); G.p=-(A.pitch||0); G.two=o==='smg'? 'smg' : 'pistol'; }
  if(o==='parcel' && A.mode==='carry' || A.boxK){ const h=o==='parcel' && A.mode==='carry'? _ikT.set(.385,-PRS.HANDL-.1,-.13).applyMatrix4(A.M[9]) : null; ikHold(A,0,h? [h.x,h.y,h.z] : null,dt,10); A.boxK=!!h; }
}
// chôdza po bodoch [{x,z}], na konci then()
function actGo(A, pts, sp, then){ A.path={ pts:pts.slice(), sp:sp||1.5, then:then||null }; A.back=A.mode==='walk'? (A.back||'idle') : A.mode; A.mode='walk'; A.sp=sp||1.5; }
function actPathStep(A, dt){
  const P=A.path, t=P.pts[0]; if(!t){ A.path=null; A.mode=P.end||A.back||'idle'; A.sp=0; if(P.then) P.then(A); return; }
  const dx=t.x-A.x, dz=t.z-A.z, d=Math.hypot(dx,dz), st=P.sp*dt; if(d<=st+.05){ P.pts.shift(); return; }
  const h=Math.atan2(dz,dx), dh=Math.atan2(Math.sin(h-A.h),Math.cos(h-A.h)); A.h+=dh*Math.min(1,dt*9); A.x+=dx/d*st; A.z+=dz/d*st;
  A.y=actGround(A.x,A.z,A.y);
}
function actGround(x, z, y){ return surfaceH(x,z,y===undefined? groundH(x,z) : y).h+ROAD_Y; }
function actPut(A, x, z, h, y){ if(A.ik && Math.hypot(x-A.x,z-A.z)>.6) A.ik.on=false; A.x=x; A.z=z; if(h!==undefined) A.h=h; A.y= y===undefined? actGround(x,z) : y; if(!A.g.parent) scene.add(A.g); A.g.visible=true; }
function actFree(A){ if(A.g.parent) A.g.parent.remove(A.g); actDrop(A); for(const m of A.P) if(m) m.geometry.dispose(); }

// hrdina: rovnaký vzhľad ako postava pešo (onfoot.js footBuild)
const ACT_HERO={ shirt:0x2b2f36, pants:0x31476e, skin:0xe3b48c, hair:0x2a1d14, shoe:0x3a3a3e, cap:0xb5161b, torso:'torsoJ' };
/* ---------- vzhľad hráča vo voľnej jazde (voľba v menu, buildHeroPick v menu.js) ---------- */
// ďalšia postava = ďalší riadok; vzhľady sú z obsadenia príbehu (STO_CAST), preto funkcia – story-missions.js sa načíta neskôr
const HERO_LOOKS=[{ key:'hero', label:'Beťár', info:'predvolený', look:()=>ACT_HERO }, { key:'dodo', label:'Joško', info:'bunda a šiltovka', look:()=>STO_CAST.dodo.look },
  { key:'mati', label:'Máti', info:'čelenka a kabelka', look:()=>ACT_MATI }, { key:'kalo', label:'Kálo', info:'súprava a okuliare', look:()=>ACT_KALO },
  { key:'scarface', label:'Scarface', info:'mikina s kapucňou', look:()=>ACT_SCAR },
  { key:'magian', label:'Magián', info:'maskáče a dvojkríž', look:()=>ACT_MAGI }];
let heroKey='hero'; try{ const k=localStorage.getItem('levice3dPostava'); if(HERO_LOOKS.some(H=>H.key===k)) heroKey=k; }catch(e){}
function heroLookNow(){ return HERO_LOOKS.find(H=>H.key===(startPlace==='pribeh'? 'hero' : heroKey)); }      // v príbehu je hráč vždy Beťár
function heroMake(o){ const H=heroLookNow(), A=actMake(Object.assign({},o,H.look())); A.wear=H.key;
  if(!A.P[10]){ const m=new THREE.Mesh(prsTint(new THREE.PlaneGeometry(1e-4,1e-4),[0,0,0]),prsMat()); m.matrixAutoUpdate=false; m.castShadow=!IS_TOUCH; A.g.add(m); A.P[10]=m; }      // miesto na sukňu má každý vzhľad, aby prezlečenie menilo len obsah sietí (aj v kópii BMX v menu)
  A.L.skirt=true; actPose(A); return A; }
// prezlečie hotovú postavu: mení len obsah sietí, takže zbrane v rukách, póza aj kópia BMX v menu ostanú
function heroDress(A, o, fix){
  if(!A || A.wear===heroLookNow().key) return; const B=heroMake(o); if(fix) fix(B);
  for(let i=0;i<A.P.length;i++) if(A.P[i] && B.P[i]){ const g=A.P[i].geometry; g.dispose(); g.copy(B.P[i].geometry); g.computeBoundingSphere(); if(i===0 || i===10) g.boundingSphere.radius+=.5; }      // obálku číta orezávanie v batch.js, copy() by ju nechalo prázdnu
  A.skP=A.skN=A.skA=A.tp=A.tn=null; A.bw=undefined; A.mouth.position.copy(B.mouth.position);      // uložené tvary sukne a chrbta patria starému vzhľadu
  A.g.scale.copy(B.g.scale); A.L=B.L; A.sc=B.sc; A.wd=B.wd; A.wear=B.wear; actFree(B);
}
function heroSync(){ heroDress(FOOT.A,{ fists:true }); if(BMX.K) heroDress(BMX.K.R,null,bmxGrip); }   // hráč pešo a jazdec na BMX
