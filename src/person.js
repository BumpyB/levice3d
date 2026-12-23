'use strict';
// Levice 3D – model človeka (spoločný pre chodcov, cestujúcich, cyklistov, hráča pešo a protestujúcich)
/* Diely sú „rúrky“ z prierezov (prsLoft) s farbami vo vrcholoch: farba vrcholu × farba inštancie – tvár, podrážky a lemy
   tak nepotrebujú textúru. Kostra: bedro .86, koleno .44, rameno 1.365, lakeť 1.095 m; predok = +z, ľavá strana = +x.
   Dav (prsFlush) sa kreslí inštanciami: blízko podrobný model, ďalej jednoduchý, mimo záberu nič. */
const PRS={ HIP:.86, HIPX:.081, THIGH:.42, SHIN:.44, SHY:1.365, UPARM:.27, HANDL:.33, HEADY:1.47, NEAR:38, kit:{}, rec:[], im:null };

/* ---------- geometria ---------- */
// rings: [y, rx, rz, z0, farba, x0] zdola nahor; pw = „hranatosť“ prierezu (2 = elipsa)
function prsLoft(rings, seg, pw){
  const P=[], C=[], U=[], I=[], n=rings.length, e=2/(pw||2);
  const col=c=>{ c=c===undefined? 1 : c; if(Array.isArray(c)) C.push(c[0],c[1],c[2]); else C.push(c,c,c); };
  for(const [y,rx,rz,z0,c,x0] of rings) for(let j=0;j<seg;j++){ const a=j/seg*Math.PI*2, s=Math.sin(a), k=Math.cos(a);
    P.push((x0||0)+rx*Math.sign(s)*Math.pow(Math.abs(s),e), y, (z0||0)+rz*Math.sign(k)*Math.pow(Math.abs(k),e)); col(c); U.push(Math.abs(j/seg*2-1)*.6,y*1.4); }
  for(let i=0;i<n-1;i++) for(let j=0;j<seg;j++){ const a=i*seg+j, b=i*seg+(j+1)%seg; I.push(a,b,b+seg, a,b+seg,a+seg); }
  for(const [i,up] of [[0,0],[n-1,1]]){ const r=rings[i], c=P.length/3; P.push(r[5]||0,r[0],r[3]||0); col(r[4]); U.push(.5,r[0]*1.4);   // uzavretie koncov
    for(let j=0;j<seg;j++){ const a=i*seg+j, b=i*seg+(j+1)%seg; if(up) I.push(a,b,c); else I.push(b,a,c); } }
  return prsGeom(P,C,U,I);
}
function prsGeom(P,C,U,I){
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function prsTint(g, c){   // hotová geometria (kváder, guľa…) s jednou farbou vrcholov
  const n=g.attributes.position.count, a=new Float32Array(n*3); for(let i=0;i<n;i++){ a[3*i]=c[0]; a[3*i+1]=c[1]; a[3*i+2]=c[2]; }
  g.setAttribute('color',new THREE.Float32BufferAttribute(a,3)); return g;
}
function prsBox(w,h,d,x,y,z,c,ry){ const g=new THREE.BoxGeometry(w,h,d); if(ry) g.rotateY(ry); g.translate(x,y,z); return prsTint(g,c); }
// zlúči diely [{ g, m: matica, c: farba }] do jednej geometrie (farba sa zapečie do vrcholov)
function prsMerge(list){
  const P=[], N=[], C=[], U=[], I=[], v=new THREE.Vector3(), nm=new THREE.Matrix3(); let off=0;
  for(const { g, m, c } of list){ const A=g.attributes, n=A.position.count; if(m) nm.getNormalMatrix(m);
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(A.position,i); if(m) v.applyMatrix4(m); P.push(v.x,v.y,v.z);
      v.fromBufferAttribute(A.normal,i); if(m) v.applyMatrix3(nm).normalize(); N.push(v.x,v.y,v.z);
      C.push(A.color.getX(i)*(c?c.r:1), A.color.getY(i)*(c?c.g:1), A.color.getZ(i)*(c?c.b:1)); U.push(A.uv.getX(i),A.uv.getY(i)); }
    for(let i=0;i<g.index.count;i++) I.push(g.index.getX(i)+off); off+=n; }
  const o=new THREE.BufferGeometry(); for(const [k,a,s] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]]) o.setAttribute(k,new THREE.Float32BufferAttribute(a,s));
  o.setIndex(I); return o;
}
// lebka: [y, rx, rz, z0] od brady po temeno (0 = brada)
const PRS_SKULL=[[.008,.026,.028,.046],[.03,.05,.055,.03],[.06,.065,.078,.016],[.10,.074,.09,.006],[.14,.078,.096,0],[.18,.077,.095,-.004],[.212,.065,.081,-.007],[.236,.042,.053,-.009],[.248,.012,.015,-.01]];
function prsSkullAt(y){
  const S=PRS_SKULL; if(y<=S[0][0]) return S[0]; for(let i=1;i<S.length;i++) if(y<=S[i][0]){ const a=S[i-1], b=S[i], t=(y-a[0])/(b[0]-a[0]); return a.map((q,k)=>q+(b[k]-q)*t); }
  return S[S.length-1];
}
// vlasy / čiapka: plášť lebky; pod hranicou line(k) (k = 1 vpredu, 0 bok, −1 vzadu) sa vtiahne do hlavy, takže ho nevidno
function prsHair(line, thick, seg, rows){
  const P=[], C=[], U=[], I=[], n=rows.length;
  for(const y of rows) for(let j=0;j<seg;j++){ const a=j/seg*Math.PI*2, k=Math.cos(a), s=Math.sin(a), r=prsSkullAt(y), on=y>=line(k), t=on? thick*(y>.2? 1.15 : 1) : -.014;
    P.push(s*(r[1]+t), y+(on? Math.max(0,(y-.17)/.078)*thick : 0), r[3]+k*(r[2]+t)); const f= on? .86+.14*((j%2)) : .8; C.push(f,f,f); U.push(0,0); }
  for(let i=0;i<n-1;i++) for(let j=0;j<seg;j++){ const a=i*seg+j, b=i*seg+(j+1)%seg; I.push(a,b,b+seg, a,b+seg,a+seg); }
  const c=P.length/3, T=prsSkullAt(.248); P.push(0,.25+thick,T[3]); C.push(1,1,1); U.push(0,0); for(let j=0;j<seg;j++) I.push((n-1)*seg+j,(n-1)*seg+(j+1)%seg,c);
  return prsGeom(P,C,U,I);
}
// prierezy bundy (podľa nich sa v actors.js kladú na hruď nášivky a potlač)
const PRS_TJ=[[-.115,.17,.138,0,.6],[-.07,.176,.142,0,.66],[-.062,.183,.145],[.05,.18,.132],[.16,.178,.13],[.27,.186,.133,.003],[.37,.197,.138,.005],[.45,.209,.13],[.528,.198,.105,-.004],[.56,.14,.088,-.008],[.575,.086,.08,-.008,.8],[.625,.08,.075,-.01,.75],[.626,.06,.056,-.01,.5]];
// sada dielov; q: 0 = ďaleko, 1 = blízko, 2 = hráč
function prsKit(q){
  if(PRS.kit[q]) return PRS.kit[q];
  const hi=q>0, s=[5,8,12][q], sb=[6,12,18][q], K={}, M=l=>prsMerge(l.map(g=>({ g }))), thin=a=>hi? a : a.filter((r,i)=>i===0 || i===a.length-1 || i%2===1);
  // stehno a predkolenie
  K.thigh=prsLoft(thin([[-.455,.035,.038],[-.43,.056,.06],[-.36,.061,.066],[-.2,.071,.08],[-.05,.079,.09],[.02,.072,.08],[.055,.045,.05]]),s);
  const shin=prsLoft(thin([[-.392,.05,.056,-.004,.8],[-.375,.05,.056,-.004],[-.28,.05,.055,-.006],[-.13,.058,.064,-.01],[-.02,.057,.062],[.025,.045,.048],[.04,.02,.02]]),s);
  const shoe=prsLoft(hi? [[-.44,.043,.128,.042,.42],[-.42,.046,.132,.042,.42],[-.418,.043,.127,.041],[-.395,.042,.112,.032],[-.37,.041,.075,.008],[-.345,.04,.052,-.004,.85],[-.335,.03,.04,-.004,.6]]
                         : [[-.44,.045,.128,.042,.3],[-.39,.042,.11,.032,.34],[-.345,.04,.052,-.004,.34]],s,2.5);
  if(hi){ K.shin=shin; K.shoe=shoe; } else K.shin=M([shin,shoe]);                       // ďaleko: topánka = tmavší odtieň nohavíc
  // rameno, predlaktie, dlaň (palec dopredu)
  K.upArm=prsLoft(thin([[-.29,.03,.03],[-.275,.041,.043,0,.94],[-.255,.043,.045],[-.12,.047,.053],[-.02,.051,.06],[.018,.042,.05],[.034,.02,.026]]),s);
  const fore=prsLoft(thin([[-.25,.026,.028,0,.8],[-.235,.031,.033],[-.12,.038,.041],[-.03,.041,.043],[.01,.039,.04],[.03,.02,.02]]),s);
  const palm=prsLoft(thin([[-.415,.007,.016,.006],[-.39,.013,.033,.004],[-.335,.017,.042],[-.28,.018,.036],[-.245,.022,.026],[-.225,.02,.022]]),s);
  if(hi){ K.fore=fore; K.hand=M([palm, prsLoft([[-.345,.007,.008,.05],[-.32,.011,.012,.047],[-.275,.011,.014,.028]],5)]); } else K.fore=M([fore,palm]);
  // trup: muž (tričko), žena, bunda so zipsom a golierom
  const skinNeck=[[.565,.058,.056,-.008],[.64,.052,.052,-.008]];
  const zip=R=>{ const out=[]; for(let i=1;i<R.length-2;i++){ const a=R[i], b=R[i+1], za=(a[3]||0)+a[2], zb=(b[3]||0)+b[2], h=b[0]-a[0], g=new THREE.BoxGeometry(.014,Math.hypot(h,zb-za)+.004,.006);
      g.rotateX(Math.atan2(zb-za,h)); g.translate(0,(a[0]+b[0])/2,(za+zb)/2+.001); out.push(prsTint(g,[.35,.35,.37])); } return out; };
  const tM=[[-.06,.164,.126,0,.7],[-.045,.17,.134,0,.84],[-.035,.17,.134],[.06,.165,.122],[.16,.162,.116],[.27,.174,.12,.003],[.37,.187,.127,.005],[.45,.199,.12],[.525,.188,.096,-.004],[.556,.135,.08,-.008],[.575,.072,.066,-.008,.75],[.585,.058,.056,-.008,.7]];
  const tF=[[-.06,.164,.126,0,.7],[-.045,.171,.134,0,.84],[-.035,.171,.134],[.05,.158,.118],[.15,.136,.1],[.24,.142,.105,.004],[.34,.158,.124,.012],[.43,.174,.112,.004],[.515,.163,.09,-.004],[.548,.112,.074,-.008],[.565,.07,.064,-.008,.75],[.575,.055,.054,-.008,.7]];
  const tJ=PRS_TJ;
  const tt=a=>hi? a : [a[1],a[4],a[6],a[7],a[9],a[a.length-1]];
  K.torsoM=prsLoft(tt(tM),sb,2.35); K.torsoF=prsLoft(tt(tF),sb,2.15); K.torsoJ= hi? M([prsLoft(tJ,sb,2.35),...zip(tJ.slice(0,11))]) : prsLoft(tt(tJ),sb,2.35);
  K.skirt=prsLoft(hi? [[-.47,.2,.165,0,.7],[-.455,.205,.17],[-.25,.196,.155],[-.06,.18,.142],[.06,.166,.124]] : [[-.46,.205,.17],[-.06,.18,.142],[.06,.166,.124]],sb);
  // hlava: krk, lebka, tvár
  const neck=prsLoft(hi? [[-.075,.06,.058,-.008,.9],[-.02,.05,.051,-.01,.88],[.06,.049,.052,-.008,.8]] : [[-.075,.06,.058,-.008,.9],[.06,.049,.052,-.008,.8]],s);
  const skull=prsLoft(hi? PRS_SKULL : [0,2,4,6,8].map(i=>PRS_SKULL[i]),hi? sb : 7);
  if(!hi) K.head=M([neck,skull]);
  else{ const F=[neck,skull];
    for(const e of [-1,1]){
      F.push(prsBox(.027,.0125,.01,e*.031,.137,.0865,[1.25,1.35,1.5],e*.3), prsBox(.012,.0128,.01,e*.0305,.137,.0885,[.1,.09,.09],e*.2));   // oko: bielko a dúhovka
      F.push(prsBox(.034,.0065,.01,e*.033,.1605,.0875,[.45,.35,.3],e*.3));                                                             // obočie
      const ear=new THREE.SphereGeometry(1,6,5); ear.scale(.011,.027,.017); ear.rotateY(e*-.25); ear.translate(e*.081,.128,-.006); F.push(prsTint(ear,[.93,.86,.84])); }
    F.push(prsLoft([[.092,.011,.008,.094,.88],[.098,.0155,.018,.097],[.108,.0115,.016,.097],[.135,.008,.009,.092],[.152,.005,.004,.09]],6));   // nos
    F.push(prsBox(.038,.0075,.01,0,.068,.0895,[.78,.45,.43])); K.head=M(F); }
  // účesy a šiltovka (pri hlave, farba vlasov / čiapky)
  const rows= hi? [.04,.06,.085,.11,.13,.15,.168,.186,.205,.225,.245] : [.06,.13,.175,.22,.245], sh=hi? 16 : 8, mix=(k,f,sd,b)=>k>0? sd+(f-sd)*Math.min(1,k*1.35) : sd+(b-sd)*Math.min(1,-k*1.6);
  K.hairS=prsHair(k=>mix(k,.2,.128,.058),.011,sh,rows);
  const cap=prsHair(k=>mix(k,.198,.11,.04),.015,sh,rows);
  K.hairL=M([cap, prsLoft(hi? [[-.13,.05,.018,-.085,.75],[-.1,.085,.03,-.082,.85],[0,.09,.038,-.072,.95],[.08,.092,.05,-.058],[.15,.085,.05,-.045],[.19,.05,.03,-.045]] : [[-.12,.08,.03,-.08,.8],[.08,.092,.05,-.058],[.17,.075,.045,-.045]],hi? 10 : 6)]);
  { const bun=new THREE.SphereGeometry(.042,hi? 8 : 5,hi? 6 : 4); bun.translate(0,.185,-.122); K.hairB=M([cap, prsTint(bun,[.9,.9,.9])]); }
  K.cap=M([prsHair(()=>.172,.02,sh,hi? [.15,.171,.173,.19,.21,.23,.246] : [.16,.173,.21,.245]), prsLoft([[.168,.066,.062,.118,.7],[.176,.07,.066,.118,.85],[.182,.06,.054,.114]],hi? 12 : 6)]);
  // pištoľ v pravej ruke policajta (v sústave predlaktia, hlaveň v smere ruky)
  K.gun=M([prsBox(.04,.2,.055,0,-PRS.HANDL-.07,.02,[1,1,1]), prsBox(.036,.055,.11,0,-PRS.HANDL,-.045,[.9,.9,.9])]);
  for(const g of Object.values(K)){ g.userData.shared=true; g.computeBoundingSphere(); }
  return PRS.kit[q]=K;
}

/* ---------- póza ---------- */
// dvojkĺbová končatina k bodu (dy,dz) od kĺbu: { a: uhol horného dielu, b: ohyb }; dir +1 koleno (dozadu), −1 lakeť (dopredu)
function prsIK(dy, dz, l1, l2, dir){
  const d=Math.max(.06,Math.min(l1+l2-.003,Math.hypot(dy,dz))), b=Math.acos(Math.max(-1,Math.min(1,(d*d-l1*l1-l2*l2)/(2*l1*l2))));
  return { a:Math.atan2(-dz,-dy)-dir*Math.atan2(l2*Math.sin(b),l1+l2*Math.cos(b)), b:dir*b };
}
const prsPose=()=>({ lL:0, lR:0, kL:0, kR:0, sp:0, aL:0, aR:0, eL:-.12, eR:-.12, sL:.06, sR:-.06, lean:0, hx:0, hy:0 });   // nohy, kolená, rozkročenie, ramená, lakte, odtiahnutie rúk, predklon, hlava
const _pE=new THREE.Euler(0,0,0,'YXZ'), _pL=new THREE.Matrix4(), _pU=new THREE.Matrix4(), _pT=new THREE.Matrix4(), _pS=new THREE.Vector3();
// 11 matíc postavy: 0 trup, 1 hlava, 2–3 stehná, 4–5 predkolenia, 6–7 ramená, 8–9 predlaktia, 10 sukňa
function prsMatrices(B, q, fem, skirt, M){
  const j=(out,base,x,y,z,rx,rz,ry)=>{ _pL.makeRotationFromEuler(_pE.set(rx,ry||0,rz)); _pL.setPosition(x,y,z); return out.multiplyMatrices(base,_pL); };
  const H=PRS.HIP, sx=fem? .172 : .199;
  if(q.lean) j(_pU,B,0,H,0,q.lean,0); else j(_pU,B,0,H,0,0,0);
  M[0].copy(_pU);
  j(M[1],_pU,0,PRS.HEADY-H,0,q.hx,0,q.hy);
  j(M[2],B, PRS.HIPX,H,0,q.lL, q.sp); j(M[4],M[2],0,-PRS.THIGH,0,q.kL,0);
  j(M[3],B,-PRS.HIPX,H,0,q.lR,-q.sp); j(M[5],M[3],0,-PRS.THIGH,0,q.kR,0);
  j(M[6],_pU, sx,PRS.SHY-H,0,q.aL,q.sL); j(M[8],M[6],0,-PRS.UPARM,0,q.eL,0);
  j(M[7],_pU,-sx,PRS.SHY-H,0,q.aR,q.sR); j(M[9],M[7],0,-PRS.UPARM,0,q.eR,0);
  if(skirt){ j(M[10],B,0,H,0,(q.lL+q.lR)*.5,0); M[10].scale(_pS.set(1,1,1+Math.min(1,Math.abs(q.lL-q.lR))*.75)); }   // sukňa sa rozšíri s krokom
  return M;
}
const PRS_M=()=>Array.from({ length:11 },()=>new THREE.Matrix4());
// ktoré diely a v akej matici / farbe tvoria postavu so vzhľadom L
const PRS_PARTS=[['thigh',2,'pants'],['thigh',3,'pants'],['shin',4,'shin'],['shin',5,'shin'],['shoe',4,'shoe'],['shoe',5,'shoe'],['upArm',6,'shirt'],['upArm',7,'shirt'],['fore',8,'sleeve'],['fore',9,'sleeve'],['hand',8,'skin'],['hand',9,'skin'],['head',1,'skin']];
/* vzhľad: { shirt, pants, shin, shoe, sleeve, skin, hair, cap: THREE.Color, torso:'torsoM|F|J', hs:'hairS|L|B'|null, capOn, skirt, fem } */
function prsLook(o){
  const C=v=>new THREE.Color(v), L={ shirt:C(o.shirt), pants:C(o.pants), skin:C(o.skin), hair:C(o.hair||0), shoe:C(o.shoe===undefined? 0x2a2624 : o.shoe), torso:o.torso||'torsoM', hs:o.hs===undefined? 'hairS' : o.hs,
    capOn:o.cap!==undefined, cap:C(o.cap||0), skirt:!!o.skirt, fem:!!o.fem, vest:C(o.vest===undefined? o.shirt : o.vest), gun:o.gun? C(0x1e1f22) : null };
  L.sleeve= o.short? L.skin : L.shirt; L.bottom=L.pants; L.shin= o.bare? L.skin : L.pants; if(L.skirt){ L.pants=L.shin= o.tights? C(o.tights) : L.skin; }
  return L;
}
// jedna nehybná postava ako jediná sieť (1 volanie kreslenia); camo = samostatný materiál nohavíc
function prsStatic(L, q, trousers){
  const K=prsKit(1), M=prsMatrices(new THREE.Matrix4(),q,L.fem,L.skirt,PRS_M()).map(m=>m.clone()), list=[], leg=[];
  for(const [k,i,c] of PRS_PARTS){ const p={ g:K[k], m:M[i], c:L[c] }; if(trousers && (k==='thigh' || k==='shin')) leg.push({ g:K[k], m:M[i] }); else list.push(p); }
  list.push({ g:K[L.torso], m:M[0], c:L.vest }); if(L.hs) list.push({ g:K[L.hs], m:M[1], c:L.hair }); if(L.capOn) list.push({ g:K.cap, m:M[1], c:L.cap }); if(L.skirt) list.push({ g:K.skirt, m:M[10], c:L.bottom });
  const G=new THREE.Group(); G.add(new THREE.Mesh(prsMerge(list),prsMat())); if(leg.length) G.add(new THREE.Mesh(prsMerge(leg),trousers));
  return G;
}
function prsMat(){ if(!PRS.mat){ PRS.mat=new THREE.MeshLambertMaterial({ vertexColors:true }); PRS.mat.userData.shared=true; } return PRS.mat; }

/* ---------- dav (inštancie) ---------- */
function prsCrowdInit(n){
  const G=new THREE.Group(), mk=(q,k,per)=>{ const m=new THREE.InstancedMesh(prsKit(q)[k],prsMat(),n*per); m.frustumCulled=false; m.count=0; m.visible=false;
    m.castShadow=!IS_TOUCH && (q>0 || k==='thigh' || k==='shin' || /^torso|skirt/.test(k));   // mobil: chodci bez tieňa; ďaleko vrhá tieň len trup a nohy
    m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*per*3),3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.add(m); return m; };
  const set=q=>{ const o={}; for(const k in prsKit(q)) o[k]=mk(q,k,/thigh|shin|shoe|upArm|fore|hand/.test(k)? 2 : 1); return o; };
  PRS.im=[set(0),set(1)]; scene.add(G);
  for(let i=0;i<n;i++) PRS.rec.push({ on:false, B:new THREE.Matrix4(), q:prsPose(), L:null });
  return G;
}
let PRS_TICK=0;
const _pF=new THREE.Frustum(), _pSph=new THREE.Sphere(), _pM=PRS_M();
function prsPut(m, M, c){ const i=m.count++; M.toArray(m.instanceMatrix.array,i*16); c.toArray(m.instanceColor.array,i*3); }
// pred vykreslením: len viditeľné postavy, hustou radou za sebou (skryté inštancie by GPU počítala zbytočne)
function prsFlush(){
  if(!PRS.im) return; PRS_TICK++; let ri=0;
  for(const S of PRS.im) for(const k in S) S[k].count=0;
  camera.updateMatrixWorld(); _pT.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); _pF.setFromProjectionMatrix(_pT);
  const cp=camera.position, zoom=camera.fov/60;
  for(const R of PRS.rec){ ri++; if(!R.on || !R.L) continue;
    const e=R.B.elements, d=Math.hypot(e[12]-cp.x,e[13]-cp.y,e[14]-cp.z);
    _pSph.center.set(e[12],e[13]+.9,e[14]); _pSph.radius= d<60? 5 : 1.6;          // blízko väčšia rezerva – tieň postavy tesne mimo záberu
    if(!_pF.intersectsSphere(_pSph)) continue;
    const near=d*zoom<PRS.NEAR, S=PRS.im[near?1:0], L=R.L; let M=_pM;
    // ďaleko (nad 60 m): matice dielov sa prepočítajú každý 3. snímok, medzitým sa použijú uložené (posun ~5 cm nevidno)
    if(d*zoom>60){ M=R.M||(R.M=PRS_M()); if(!((PRS_TICK+ri)%3) || !(PRS_TICK-R.mt<4) || Math.abs(e[12]-R.mx)+Math.abs(e[13]-R.my)+Math.abs(e[14]-R.mz)>.6){ prsMatrices(R.B,R.q,L.fem,L.skirt,M); R.mt=PRS_TICK; R.mx=e[12]; R.my=e[13]; R.mz=e[14]; } }
    else prsMatrices(R.B,R.q,L.fem,L.skirt,M);
    for(const [k,i,c] of PRS_PARTS) if(S[k]) prsPut(S[k],M[i],L[c]);
    prsPut(S[L.torso],M[0],L.vest); if(L.gun) prsPut(S.gun,M[9],L.gun); if(L.hs) prsPut(S[L.hs],M[1],L.hair); if(L.capOn) prsPut(S.cap,M[1],L.cap); if(L.skirt) prsPut(S.skirt,M[10],L.bottom);
  }
  for(const S of PRS.im) for(const k in S){ const m=S[k], n=m.count; m.visible=n>0; if(!n) continue;
    m.instanceMatrix.updateRange.count=n*16; m.instanceColor.updateRange.count=n*3; m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true; }
}
