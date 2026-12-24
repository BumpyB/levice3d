'use strict';
// Pohľad z kabíny lietadiel (I, na mobile 👁️): MiG-29 aj L-39, voľba sa pamätá v localStorage.
// Kreslí sa v troch krokoch: svet bez vlastného lietadla (kamera má ďalej veľké near, inak by v diaľke preblikávali polia),
// potom cez zmazanú hĺbku vlastné lietadlo (nos, krídla) a nakoniec interiér. Interiér tak nemusí presne sedieť do trupu.
// Interiér má vlastnú scénu CKP.scene, do ktorej sú požičané svetlá hlavnej scény – ich počet sa nemení (materiály sa neprekompilujú).
// Miery sú v metroch od očí pilota (+z dopredu, +x vľavo); tvary, farby a rozloženie prístrojov sú odhad.
const CKP={ want:false, was:false, zoom:1, scene:null, cam:null, kit:{}, lights:null, drawT:0 };
try{ CKP.want=localStorage.getItem('levice-cockpit')==='1'; }catch(e){}
const CKP_FOV=70, CKP_TILT=-.15;   // základný sklon pohľadu nadol, aby bolo vidno prístroje
const CKP_TYPE={
  mig:{ eye:[0,.98,5.62], wall:'#8a979f', frame:0x59636a, archZ:.44, archH:.27 },
  l39:{ eye:[0,.50,2.78], wall:'#747d80', frame:0x3f464a, archZ:.42, archH:.26 } };
const CKP_PW=1792, CKP_PH=720;   // plátno prístrojovej dosky
const _ckV=new THREE.Vector3(), _ckF=new THREE.Vector3(), _ckQ=new THREE.Quaternion(), _ckE=new THREE.Euler();
function ckpType(){ return JET.type==='l39'? 'l39' : 'mig'; }
function ckpGroup(){ return JET.type==='l39'? L39.group : JET.group; }
// pohľad z kabíny práve platí (nie pri havárii, cutscéne a pohľade dozadu)
function ckpOn(){ return CKP.want && JET.on && !(JET.crashT>0) && !(typeof BOOM!=='undefined' && BOOM.on) && !keys['KeyC']; }
function ckpToggle(){
  CKP.want=!CKP.want; CKP.zoom=1; look.yaw=look.pitch=0;
  try{ localStorage.setItem('levice-cockpit',CKP.want? '1' : '0'); }catch(e){}
  showMsg(CKP.want? 'Pohľad z kabíny' : 'Pohľad zvonku',1200);
}
// medze rozhliadania a priblíženie (main.js): z kabíny sa dá pozrieť aj dole, koliesko mení zorný uhol
function lookPitchMin(){ return ckpOn()? -.95 : -.35; }
function lookZoomBy(k){
  if(ckpOn()) CKP.zoom=Math.max(.45,Math.min(1.25,CKP.zoom*k));
  else look.zoom=Math.max(.55,Math.min(2.2,look.zoom*k));
}
// kamera v očiach pilota (volá jetCamera)
function ckpCamera(dt){
  const T=CKP_TYPE[ckpType()];
  if(!look.drag){ look.idle+=dt; if(look.idle>1.1){ const k=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*k; look.pitch-=look.pitch*k; } }
  look.yaw=Math.max(-2.3,Math.min(2.3,look.yaw));
  const P=JET.cam.copy(_ckV.fromArray(T.eye).applyQuaternion(JET.q)).add(JET.pos);
  camera.position.copy(P); camera.up.set(0,1,0).applyQuaternion(JET.q); JET.camUp.copy(camera.up);
  // kamera sa pozerá do −z, lietadlo do +z; potiahnutie nadol zdvihne pohľad
  const el=CKP_TILT*Math.max(0,Math.cos(look.yaw))+look.pitch;
  camera.quaternion.copy(JET.q).multiply(_ckQ.setFromEuler(_ckE.set(el,Math.PI+look.yaw,0,'YXZ')));
  camera.fov=CKP_FOV*CKP.zoom;
  camera.near=Math.max(.5,Math.min(6,(P.y-groundH(P.x,P.z))*.3)); camera.updateProjectionMatrix();
  JET.camOff=null; CKP.was=true;   // po návrate von začne kamera hneď za lietadlom
}
// kamera po havárii: z očí pilota by bola vnútri ohnivej gule, preto odskočí
function ckpCrashCam(p){
  if(!CKP.was) return; CKP.was=false;
  _ckF.set(0,0,1).applyQuaternion(JET.q); _ckF.y=0; if(_ckF.lengthSq()<1e-4) _ckF.set(0,0,1); _ckF.normalize();
  const x=p.x-_ckF.x*34, z=p.z-_ckF.z*34; camera.up.set(0,1,0);
  camera.position.set(x,Math.max(p.y+9,groundH(x,z)+4),z); camera.near=.5; camera.updateProjectionMatrix();
}

/* ---- interiér ----
   MiG-29 podľa fotiek kabíny (Wikimedia Commons: „MiG-29 cockpit 1, 2“, „Polski mig 29 kokpit“): sivomodrá doska, veľký horizont
   nad kompasom, vľavo rýchlosť a výška, vpravo motor, displej a výstražný prijímač SPO-15, červené rukoväte sedadla.
   L-39: čelné sklo z jedného kusa so širokým oblúkom je podľa fotiek stroja, rozloženie dosky je odhad. */
function ckpTex(w,h,draw){ const t=new THREE.CanvasTexture(texCanvas(w,h,draw)); t.anisotropy=4; return t; }
function ckpScrew(g,x,y,r){ g.fillStyle='rgba(0,0,0,.35)'; g.beginPath(); g.arc(x+1,y+1.5,r+1,0,7); g.fill(); g.fillStyle='#a9b0b5'; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  g.strokeStyle='#4b5156'; g.lineWidth=1.4; const a=x*3.1+y; g.beginPath(); g.moveTo(x-Math.cos(a)*r*.8,y-Math.sin(a)*r*.8); g.lineTo(x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.8); g.stroke(); }
// bočný pult: ovládacie panely s gombíkmi a vypínačmi (bez nápisov – skutočné popisy nepoznáme)
function ckpConsoleTex(col,seed){
  let h=seed; const rnd=()=>((h=(h*1103515245+12345)&0x7fffffff)/0x7fffffff);
  return ckpTex(256,1280,(g,W,H)=>{ g.fillStyle=col; g.fillRect(0,0,W,H);
    for(let y=8;y<H-60;){ const ph=110+Math.floor(rnd()*4)*30; if(y+ph>H) break;
      g.fillStyle=rnd()<.6? '#23272a' : '#2f3539'; g.fillRect(10,y,W-20,ph); g.strokeStyle='rgba(255,255,255,.16)'; g.lineWidth=2; g.strokeRect(10,y,W-20,ph);
      for(const x of [21,W-21]) for(const yy of [y+11,y+ph-11]) ckpScrew(g,x,yy,5);
      const n=2+Math.floor(rnd()*2), kind=rnd();
      for(let r=0;r<Math.floor((ph-20)/58);r++) for(let i=0;i<n;i++){ const x=38+(W-76)*(i+.5)/n, yy=y+38+r*56;
        if(kind<.45){ g.fillStyle='#0c0e10'; g.beginPath(); g.arc(x,yy,20,0,7); g.fill(); g.fillStyle='#474e53'; g.beginPath(); g.arc(x,yy,14,0,7); g.fill(); g.strokeStyle='#e6e9ea'; g.lineWidth=3; const a=rnd()*6; g.beginPath(); g.moveTo(x,yy); g.lineTo(x+Math.cos(a)*13,yy+Math.sin(a)*13); g.stroke(); }
        else if(kind<.8){ g.fillStyle='#0c0e10'; g.beginPath(); g.arc(x,yy,11,0,7); g.fill(); g.fillStyle='#c3c9cd'; g.fillRect(x-4,yy-(rnd()<.6? 20 : 2),8,22); }
        else { g.fillStyle=['#7a2a22','#8a7420','#2c5f3a','#4b5358'][Math.floor(rnd()*4)]; g.fillRect(x-18,yy-13,36,26); g.strokeStyle='#0c0e10'; g.lineWidth=3; g.strokeRect(x-18,yy-13,36,26); }
        g.fillStyle='rgba(225,230,232,.5)'; g.fillRect(x-14,yy+25,28,3); }   // náznak popisu
      y+=ph+8; } });
}
function ckpWallTex(col){
  return ckpTex(512,512,(g,W,H)=>{ g.fillStyle=col; g.fillRect(0,0,W,H);
    for(let i=0;i<260;i++){ g.fillStyle=i%2? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.035)'; g.fillRect((i*197)%W,(i*131)%H,30+(i*37)%90,2); }   // ošúchaný náter
    g.strokeStyle='rgba(0,0,0,.4)'; g.lineWidth=3; for(const x of [130,384]){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); } g.beginPath(); g.moveTo(0,170); g.lineTo(W,170); g.stroke();
    g.fillStyle='rgba(0,0,0,.34)'; for(let i=0;i<W;i+=26) for(const y of [158,182]){ g.beginPath(); g.arc(i+8,y,3,0,7); g.fill(); }
    for(let i=0;i<H;i+=26) for(const x of [118,142,372,396]){ g.beginPath(); g.arc(x,i+8,3,0,7); g.fill(); } });
}
function ckpBuild(type){
  const T=CKP_TYPE[type], G=new THREE.Group(), K={ g:G }, mig=type==='mig', SX=.54, SY=-.27, AZ=T.archZ;   // SX, SY = parapet
  const mat=(c,o)=>new THREE.MeshLambertMaterial(Object.assign({ color:c, side:THREE.DoubleSide, vertexColors:true },o||{}));
  const wall=mat(0xffffff,{ map:ckpWallTex(T.wall) }), frame=mat(T.frame), black=mat(0x15171a), rubber=mat(0x24282b), seat=mat(mig? 0x2b2f33 : 0x3f4638),
    metal=mat(0x8f979c), dark=mat(0x0d0f11), red=mat(0xb3261c), belt=mat(0x7c7a5c);
  wall.map.wrapS=wall.map.wrapT=THREE.RepeatWrapping;
  // siete sa zbierajú podľa rodiča a materiálu a na konci zlúčia (málo volaní kreslenia)
  const bag=[], add=(g,m,x,y,z,par,rot)=>{ g=g.index? g.toNonIndexed() : g; if(rot){ g.rotateX(rot[0]||0); g.rotateY(rot[1]||0); g.rotateZ(rot[2]||0); } g.translate(x||0,y||0,z||0); bag.push({ g, m, par:par||G }); };
  const box=(w,h,d,m,x,y,z,par,rot)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,par,rot);
  const cyl=(r0,r1,h,m,x,y,z,par,rot)=>add(new THREE.CylinderGeometry(r0,r1,h,14),m,x,y,z,par,rot);
  const quads=(Q,m)=>{ const p=[], u=[]; for(const q of Q) for(const i of [0,1,2,0,2,3]){ p.push(...q[i]); u.push((q[i][2]+q[i][0]*.3)*1.3,q[i][1]*1.3+.7); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2)); g.computeVertexNormals(); add(g,m); };
  const curve=P=>new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(...p)));
  const tube=(P,r,m,par)=>add(new THREE.TubeGeometry(curve(P),40,r,8),m,0,0,0,par);
  for(const s of [-1,1]){
    quads([[[s*SX,SY,-1],[s*SX,SY,.62],[s*SX,-1.05,.62],[s*SX,-1.05,-1]],[[s*SX,SY,.62],[s*.26,-.27,1.2],[s*.26,-1.05,1.2],[s*SX,-1.05,.62]]],wall);   // bočné steny
    quads([[[s*(SX+.03),SY+.012,-1],[s*(SX+.03),SY+.012,.62],[s*(SX-.045),SY+.004,.62],[s*(SX-.045),SY+.004,-1]],
      [[s*(SX-.045),SY+.004,-1],[s*(SX-.045),SY+.004,.62],[s*(SX-.045),SY-.03,.62],[s*(SX-.045),SY-.03,-1]],
      [[s*(SX+.03),SY+.012,.62],[s*.29,-.262,1.2],[s*.24,-.262,1.2],[s*(SX-.045),SY+.004,.62]]],frame);          // široká lišta parapetu
    for(let i=0;i<13;i++) cyl(.006,.006,.006,metal,s*(SX-.012),SY+.012,-.9+i*.12);                               // skrutky v lište
    tube([[s*(SX-.05),SY-.05,-.5],[s*(SX-.045),SY-.075,-.1],[s*(SX-.05),SY-.05,.35]],.009,rubber);                 // hadica
    // bočný pult s textúrou ovládačov, zvýšený predný diel a pár skutočných gombíkov
    box(.20,.36,1.35,rubber,s*(SX-.10),-.70,-.10);
    { const g=new THREE.PlaneGeometry(.195,1.34); add(g,mat(0xffffff,{ map:ckpConsoleTex(mig? '#76828a' : '#565e63',s>0? 4711 : 1234) }),s*(SX-.10),-.518,-.10,G,[-Math.PI/2,Math.PI,0]); }
    for(let i=0;i<5;i++){ cyl(.011,.013,.022,i%2? metal : black,s*(SX-.055),-.507,-.12+i*.115); if(i<4) cyl(.004,.004,.03,metal,s*(SX-.15),-.505,-.05+i*.1,G,[.3,0,0]); }
    box(.10,.03,.17,metal,s*.17,-.90,1.0,G,[-.7,0,0]); box(.10,.12,.02,black,s*.17,-.86,1.06,G,[-.35,0,0]);     // pedále
    box(.10,.16,.60,seat,s*.20,-.74,.02);                                                                           // bočnica sedadla
    quads([[[s*.10,-.12,-.29],[s*.15,-.12,-.29],[s*.13,-.62,-.18],[s*.08,-.62,-.18]]],belt);                         // popruhy
  }
  quads([[[-SX,-1.05,-1],[SX,-1.05,-1],[SX,-1.05,1.2],[-SX,-1.05,1.2]],[[-.26,-.27,1.2],[.26,-.27,1.2],[.26,-1.05,1.2],[-.26,-1.05,1.2]],
    [[-SX,-.27,-1],[SX,-.27,-1],[SX,-1.05,-1],[-SX,-1.05,-1]]],dark);
  // oblúky prekrytu: široký plochý pás so skrutkami (superelipsa od parapetu k vrchu)
  const arch=(z,h,wd,dp)=>{ const N=40, at=(i,o)=>{ const a=i/N*Math.PI, c=Math.cos(a), s=Math.sin(a); return [Math.sign(c)*Math.pow(Math.abs(c),.72)*(SX+.02-o),SY+(h-o-SY)*Math.pow(s,.72)]; }, Q=[];
    for(let i=0;i<N;i++){ const a=at(i,0), b=at(i+1,0), c=at(i,dp), d=at(i+1,dp);
      Q.push([[...c,z],[...d,z],[...d,z+wd],[...c,z+wd]],[[...a,z],[...b,z],[...d,z],[...c,z]],[[...a,z+wd],[...b,z+wd],[...d,z+wd],[...c,z+wd]]); }
    quads(Q,frame); for(let i=2;i<N-1;i+=3){ const c=at(i,dp+.001); add(new THREE.SphereGeometry(.0055,6,4),metal,c[0],c[1],z+wd*.5); } };
  arch(AZ,T.archH,.055,.022); arch(-.72,T.archH+.02,.09,.03);
  // čalúnený kryt nad doskou: tenká hrana, po stranách sa zvažuje až na lištu parapetu (nesmie trčať do priestoru), dopredu klesá pod výhľad
  { const Q=[], L=[], N=48, w=SX, z0=.585, top=x=>-.184-.084*Math.pow(Math.abs(x)/w,36), at=i=>w*Math.sin(Math.PI*(i/N-.5));   // hustejšie delenie pri oblých rohoch
    for(let i=0;i<N;i++){ const a=at(i), b=at(i+1), ya=top(a), yb=top(b);
      Q.push([[a,ya,z0],[b,yb,z0],[b*.5,-.275,1.18],[a*.5,-.275,1.18]],[[a,ya-.02,z0],[b,yb-.02,z0],[b,yb-.02,.66],[a,ya-.02,.66]]);
      L.push([[a,ya,z0],[b,yb,z0],[b,yb-.02,z0],[a,ya-.02,z0]]); }
    quads(Q,black); quads(L,rubber); }
  // zameriavač: MiG-29 má široký projektor so sklom v ráme, L-39 menší kolimátor
  { const hw=mig? .088 : .058, y0=-.15;
    box(hw*2.1,.055,.17,black,0,-.168,.68); box(hw*1.5,.03,.05,rubber,0,-.155,.585); cyl(.03,.034,.02,dark,0,-.137,.66);
    for(const s of [-1,1]){ tube([[s*hw,y0,.615],[s*hw,-.06,.65],[s*hw,.05,.69]],.005,black); cyl(.009,.009,.012,metal,s*(hw+.012),-.165,.60,G,[Math.PI/2,0,0]); }
    if(mig) tube([[-hw,.05,.69],[0,.056,.692],[hw,.05,.69]],.004,black);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(hw*2,.205),new THREE.MeshBasicMaterial({ color:0x9fd8c0, transparent:true, opacity:.08, side:THREE.DoubleSide, depthWrite:false, fog:false }));
    gl.position.set(0,-.045,.655); gl.rotation.x=.36; gl.renderOrder=2; G.add(gl); }
  // knipel s tvarovanou rukoväťou a tlačidlami, gumový mech
  K.stick=new THREE.Group(); K.stick.position.set(0,-1.02,.36); G.add(K.stick);
  { const S=K.stick; cyl(.05,.085,.09,rubber,0,.045,0,S); cyl(.016,.019,.36,metal,0,.22,0,S); cyl(.024,.021,.15,black,0,.46,-.012,S,[-.16,0,0]); cyl(.032,.026,.022,rubber,0,.385,0,S);
    box(.075,.05,.055,black,0,.545,-.028,S,[-.16,0,0]); cyl(.010,.010,.018,red,.024,.565,-.056,S,[1.2,0,0]); cyl(.010,.010,.018,metal,0,.572,-.056,S,[1.2,0,0]); cyl(.010,.010,.018,mat(0x2f7f78),-.024,.565,-.056,S,[1.2,0,0]);
    tube([[0,.52,.018],[0,.49,.045],[0,.45,.03]],.006,red,S); }
  // plyn vľavo na pulte (rukoväť naprieč) a páka podvozka vedľa dosky
  K.thr=new THREE.Group(); K.thr.position.set(SX-.115,-.52,.18); G.add(K.thr);
  box(.018,.13,.025,metal,0,.06,0,K.thr); box(.085,.05,.06,black,-.015,.135,0,K.thr); cyl(.009,.009,.012,red,-.05,.165,-.01,K.thr); cyl(.008,.008,.012,metal,-.02,.165,-.01,K.thr);
  K.gear=new THREE.Group(); K.gear.position.set(SX-.045,-.40,.50); G.add(K.gear);
  box(.012,.012,.10,metal,0,0,-.05,K.gear); cyl(.022,.022,.018,red,0,0,-.10,K.gear,[0,0,Math.PI/2]);
  // vystreľovacie sedadlo
  box(.34,.10,.52,seat,0,-.82,.03); box(.36,.62,.09,seat,0,-.56,-.34); box(.22,.17,.09,black,0,-.15,-.38); box(.28,.05,.12,rubber,0,-.27,-.37);
  if(mig) for(const s of [-1,1]) add(new THREE.TorusGeometry(.042,.009,8,20),red,s*.045,-.70,.27,G,[-.5,0,0]);   // rukoväte katapultáže
  // zlúčenie; farby vrcholov = tieň smerom k podlahe (kabína hlboko dole nedostáva svetlo)
  const sets=new Map(); for(const b of bag){ const k=b.par.uuid+b.m.uuid; if(!sets.has(k)) sets.set(k,[]); sets.get(k).push(b); }
  for(const L of sets.values()){ let n=0; for(const b of L) n+=b.g.attributes.position.count;
    const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2), C=new Float32Array(n*3); let o=0; const par=L[0].par, y0=par===G? 0 : par.position.y;
    for(const b of L){ const a=b.g.attributes; P.set(a.position.array,o*3); N.set(a.normal.array,o*3); if(a.uv) U.set(a.uv.array,o*2);
      for(let i=0;i<a.position.count;i++){ const v=Math.max(.3,Math.min(1,1.32+(a.position.getY(i)+y0)*1.1)); C[(o+i)*3]=C[(o+i)*3+1]=C[(o+i)*3+2]=v; } o+=a.position.count; b.g.dispose(); }
    const g=new THREE.BufferGeometry(); for(const [k,A,s] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]]) g.setAttribute(k,new THREE.BufferAttribute(A,s));
    par.add(new THREE.Mesh(g,L[0].m)); }
  // prístrojová doska: živé prístroje na plátne (ckpPanelDraw)
  const cv=document.createElement('canvas'); K.k=IS_TOUCH? .5 : 1; cv.width=CKP_PW*K.k; cv.height=CKP_PH*K.k;
  K.ctx=cv.getContext('2d'); K.tex=new THREE.CanvasTexture(cv); K.tex.generateMipmaps=false; K.tex.minFilter=THREE.LinearFilter;
  K.pm=new THREE.MeshBasicMaterial({ map:K.tex, fog:false }); K.bg=ckpPanelBg(mig);
  K.panel=new THREE.Mesh(new THREE.PlaneGeometry(1.04,1.04*CKP_PH/CKP_PW),K.pm); K.panel.position.set(0,-.418,.615); K.panel.rotation.set(.10,Math.PI,0); G.add(K.panel);
  G.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; });
  return CKP.kit[type]=K;
}
// miesta prístrojov na doske MiG-29: [x, y, polomer]
const CKP_MIG={ spd:[118,124,96], alt:[118,336,96], adi:[350,142,120], hsi:[350,398,120], vs:[582,124,96], g:[582,336,96], aoa:[790,124,96], clk:[790,336,80], rpm:[998,124,96], spo:[998,346,104] };
// nemenné pozadie dosky: plech, rámiky, skrutky, vypínače
function ckpPanelBg(mig){
  return texCanvas(CKP_PW,CKP_PH,(g,W,H)=>{
    g.fillStyle=mig? '#87949d' : '#4a5156'; g.fillRect(0,0,W,H);
    for(let i=0;i<500;i++){ g.fillStyle=i%2? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.035)'; g.fillRect((i*397)%W,(i*151)%H,40+(i*53)%160,2); }
    const sh=g.createLinearGradient(0,0,0,110); sh.addColorStop(0,'rgba(0,0,0,.55)'); sh.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=sh; g.fillRect(0,0,W,110);   // tieň krytu
    const plate=(x,y,w,h)=>{ g.strokeStyle='rgba(0,0,0,.45)'; g.lineWidth=4; g.strokeRect(x,y,w,h); g.strokeStyle='rgba(255,255,255,.16)'; g.lineWidth=2; g.strokeRect(x+3,y+3,w-6,h-6);
      for(const xx of [x+17,x+w-17]) for(const yy of [y+17,y+h-17]) ckpScrew(g,xx,yy,6.5); };
    const well=(x,y,r)=>{ const q=g.createRadialGradient(x,y,r*.9,x,y,r*1.16); q.addColorStop(0,'rgba(0,0,0,.65)'); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.beginPath(); g.arc(x,y+3,r*1.16,0,7); g.fill();
      for(const a of [.785,2.356,3.927,5.498]) ckpScrew(g,x+Math.cos(a)*r*1.17,y+Math.sin(a)*r*1.17,5); };
    const sw=(x,y,up)=>{ g.fillStyle='#14171a'; g.beginPath(); g.arc(x,y,16,0,7); g.fill(); g.strokeStyle='#6a7277'; g.lineWidth=3; g.stroke(); g.fillStyle='#cfd5d8'; g.fillRect(x-4.5,up? y-27 : y-2,9,29); g.fillStyle='rgba(235,240,242,.6)'; g.fillRect(x-14,y+34,28,3); };
    if(mig){ plate(4,4,462,H-8); plate(470,4,640,H-8); plate(1114,4,W-1118,H-8);
      for(const k in CKP_MIG) well(...CKP_MIG[k]);
      for(let i=0;i<7;i++) sw(520+i*88,500,i%3>0); for(let i=0;i<7;i++) sw(1170+i*92,520,i%2>0);
      g.fillStyle='#101214'; g.fillRect(1146,34,404,318); for(let i=0;i<5;i++){ g.fillStyle='#2f3539'; g.fillRect(1192+i*66,326,46,18); }   // rám displeja s tlačidlami
      g.fillStyle='#e9ecec'; g.fillRect(676,30,5,H); }                                                                                       // biela zvislá čiara: stredná poloha knipla
    else { plate(4,4,W-8,252); plate(4,262,W-8,216); plate(4,484,W-8,H-488); for(let i=0;i<7;i++) well(CKP_L39X(i),130,112);
      for(let i=0;i<16;i++) sw(110+i*105,560,i%4>0); }
  });
}
const CKP_L39X=i=>14+(CKP_PW-28)/7*(i+.5);
function ckpPanelDraw(type,K){
  const g=K.ctx, mig=type==='mig';
  g.setTransform(K.k,0,0,K.k,0,0); g.textAlign='center'; g.textBaseline='middle'; g.drawImage(K.bg,0,0);
  if(mig) ckpMigDraw(g); else ckpL39Draw(g);
  K.tex.needsUpdate=true;
}
function ckpThrMark(g,x,y,r,k){   // poloha páky plynu na otáčkomere (oranžový trojuholník)
  const a=l39DialA((JET.thr||0)*100,0,110), s=Math.sin(a), c=-Math.cos(a); g.fillStyle='#ffa040'; g.beginPath(); g.moveTo(x+s*r*.78,y+c*r*.78); g.lineTo(x+s*r*.98-c*6*k,y+c*r*.98+s*6*k); g.lineTo(x+s*r*.98+c*6*k,y+c*r*.98-s*6*k); g.fill(); }
// L-39: rad prístrojov, pod ním kontrolky, panel autopilota, tlmiče a tutoriál (na PC sa kliká priamo na dosku – ckpPanelPt)
function ckpL39Draw(g){
  const r=112, k=1.72; l39DialRow(g,CKP_L39X,130,r,k); ckpThrMark(g,CKP_L39X(6),130,r,k);
  const A=L39AP, H=A.hits, S=L39HUD.sasR; if(IS_TOUCH) A.hits=[];   // na dotyk sa ťuká na 2D dosku, jej plochy sa nesmú prepísať
  g.textAlign='center'; g.textBaseline='middle';
  g.fillStyle='#16191c'; l39RRect(g,22,272,212,196,8); g.fill(); l39Lamps(g,28,276,204,188,1.42);
  l39ApPanel(g,246,272,1290,196,1.62);
  g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#16191c'; l39RRect(g,1548,272,222,196,8); g.fill();
  l39SasSwitch(g,1548,272,111,196,1.42); l39TutButton(g,1659,272,111,196,1.42);
  if(IS_TOUCH){ A.hits=H; L39HUD.sasR=S; }
}
function ckpMigDraw(g){
  const V=Math.max(0,JET.V), air=!JET.ground, vs=air? (JET.arcade||!JET.vel? V*_ckF.set(0,0,1).applyQuaternion(JET.q).y : JET.vel.y) : 0, M=CKP_MIG, D=(p,...a)=>l39Dial(g,p[0],p[1],p[2],p[2]/66,...a);
  const N=(p,v,lo,hi,c)=>l39Needle(g,p[0],p[1],p[2]*.82,l39DialA(Math.max(lo,Math.min(hi,v)),lo,hi),p[2]/26,c||'#f2f2f2');
  D(M.spd,'km/h',0,2500,100,500,v=>String(v/100)); N(M.spd,V*3.6,0,2500);
  l39AltDial(g,...M.alt,M.alt[2]/66,l39AltM());
  l39Horizon(g,...M.adi,M.adi[2]/66); l39Compass(g,...M.hsi,M.hsi[2]/66); l39VsDial(g,...M.vs,M.vs[2]/66,vs);
  D(M.g,'G',-4,10,1,2,v=>String(v)); N(M.g,air? (JET.nLoad==null? 1 : JET.nLoad) : 1,-4,10,'#ffa040');
  D(M.aoa,'α°',-10,30,2,10,v=>String(v)); N(M.aoa,air? (JET.alpha||0)*L39_R2D : 0,-10,30);
  D(M.rpm,'% ot.',0,110,5,20,v=>String(v/10)); N(M.rpm,(JET.spool==null? JET.thr : JET.spool)*100,0,110); ckpThrMark(g,...M.rpm,M.rpm[2]/66);
  // hodiny (skutočný čas)
  { const [x,y,r]=M.clk, d=new Date(), k=r/66; l39Bezel(g,x,y,r,k); g.strokeStyle='#e8e8e8'; for(let i=0;i<12;i++){ const a=i*Math.PI/6; g.lineWidth=(i%3? 2 : 4)*k; g.beginPath(); g.moveTo(x+Math.sin(a)*r*.76,y-Math.cos(a)*r*.76); g.lineTo(x+Math.sin(a)*r*.92,y-Math.cos(a)*r*.92); g.stroke(); }
    const m=d.getMinutes()+d.getSeconds()/60; l39Needle(g,x,y,r*.5,(d.getHours()%12+m/60)*Math.PI/6,4*k,'#f2f2f2'); l39Needle(g,x,y,r*.74,m*Math.PI/30,3*k,'#f2f2f2'); l39Needle(g,x,y,r*.8,d.getSeconds()*Math.PI/30,1.2*k,'#ffb43c'); }
  // výstražný prijímač SPO-15: silueta lietadla, žltá = batéria ťa sleduje, červená bliká = raketa z toho smeru
  { const [x,y,r]=M.spo; g.fillStyle='#0c0e10'; l39RRect(g,x-r,y-r,2*r,2*r,14); g.fill(); g.strokeStyle='#596167'; g.lineWidth=4; g.stroke();
    g.fillStyle='#e6e9ea'; g.beginPath(); for(const [a,b] of [[0,-44],[7,-22],[9,-4],[36,16],[36,25],[9,20],[8,32],[18,42],[18,48],[0,44],[-18,48],[-18,42],[-8,32],[-9,20],[-36,25],[-36,16],[-9,-4],[-7,-22]]) g.lineTo(x+a,y+b); g.fill();
    const n=12, L=new Array(n).fill(0), F=_ckF.set(0,0,1).applyQuaternion(JET.q), h=Math.atan2(F.x,-F.z);
    const mark=(p,v)=>{ const a=Math.atan2(p.x-JET.pos.x,-(p.z-JET.pos.z))-h, i=((Math.round(a/(2*Math.PI)*n)%n)+n)%n; L[i]=Math.max(L[i],v); };
    if(typeof SAM!=='undefined'){ for(const S of SAM.sites) if(S.alive && (S.track>0 || misEmit(S))) mark(S,1); for(const m of SAM.mis) if(m.on && !m.other) mark(m.pos,2); }
    const bl=performance.now()%300<150; for(let i=0;i<n;i++){ const a=i/n*2*Math.PI; g.fillStyle=L[i]===2? (bl? '#ff3a2a' : '#6a1a14') : L[i]? '#ffc83c' : '#3b3520'; g.beginPath(); g.arc(x+Math.sin(a)*r*.80,y-Math.cos(a)*r*.80,10,0,7); g.fill(); } }
  // displej: výzbroj a klamné ciele
  { g.fillStyle='#06140c'; g.fillRect(1166,52,364,262); g.strokeStyle='#1f4a30'; g.lineWidth=3; g.strokeRect(1166,52,364,262);
    const r=JET.stores? JET.stores.filter(s=>s.on).length : 0, R=[['RAKETY',r],['GŠ-30',typeof L39_GUN!=='undefined'? L39_GUN.nMig : '–'],['SVETLICE',JET.flares==null? SAM_FLARES : JET.flares],['CHAFF',JET.chaff==null? SAM_CHAFF : JET.chaff]];
    g.font='700 31px ui-monospace,monospace'; R.forEach((q,i)=>{ const y=86+i*52; g.fillStyle=q[1]===0? '#ff6a4a' : '#7dff8a'; g.textAlign='left'; g.fillText(q[0],1186,y); g.textAlign='right'; g.fillText(String(q[1]),1510,y); });
    g.textAlign='center'; g.fillStyle='#4fae62'; g.font='700 22px ui-monospace,monospace'; g.fillText(JET.arcade? 'ARKÁDA' : 'SIMULÁCIA',1348,290); }
  // tablo kontroliek
  const T=[['PODVOZOK',JET.gear,'#3cff6a'],['FORSÁŽ',JET.ab,'#ffb43c'],['BRZDY',!!(keys['ControlLeft']||keys['KeyB']),'#ffb43c'],['ZEM',JET.ground,'#9fd8ff'],['RAKETA',SAM.mis.some(m=>m.on&&!m.other),'#ff4636'],['RADAR',SAM.tracking,'#ffc83c']];
  g.font='700 20px system-ui,sans-serif'; T.forEach((t,i)=>{ const x=1146+(i%3)*136, y=372+Math.floor(i/3)*52; g.fillStyle=t[1]? t[2] : '#1b1f22'; g.fillRect(x,y,130,46); g.strokeStyle='#0a0c0d'; g.lineWidth=3; g.strokeRect(x,y,130,46); g.fillStyle=t[1]? '#101010' : '#727b81'; g.fillText(t[0],x+65,y+24); });
  // pásový ukazovateľ plynu (na fotke je v tomto mieste pásový prístroj)
  { const x=1590, y=40, h=430, v=JET.thr||0; g.fillStyle='#0c0e10'; l39RRect(g,x,y,150,h,12); g.fill(); g.strokeStyle='#596167'; g.lineWidth=4; g.stroke(); const y0=y+h-50, hh=h-105;
    g.fillStyle=JET.ab? '#ff8a2a' : '#f2f2f2'; g.fillRect(x+36,y0-hh*v,26,hh*v); g.strokeStyle='#e8e8e8'; g.fillStyle='#e8e8e8'; g.font='600 21px ui-monospace,monospace';
    for(let i=0;i<=10;i++){ const yy=y0-hh*i/10; g.lineWidth=i%5? 2 : 4; g.beginPath(); g.moveTo(x+68,yy); g.lineTo(x+(i%5? 82 : 90),yy); g.stroke(); if(i%5===0) g.fillText(String(i*10),x+116,yy); } g.fillText('PLYN %',x+75,y+h-22); }
}
// bod na doske pod kurzorom v pixeloch plátna dosky (klik a koliesko na paneli autopilota); null = mimo dosky
let _ckRay=null;
function ckpPanelPt(e){
  const K=CKP.kit[ckpType()]; if(!K || !CKP.cam) return null;
  const b=renderer.domElement.getBoundingClientRect(); if(!_ckRay) _ckRay=new THREE.Raycaster(); _ckRay.near=0;
  _ckRay.setFromCamera({ x:(e.clientX-b.left)/b.width*2-1, y:1-(e.clientY-b.top)/b.height*2 },CKP.cam);
  const h=_ckRay.intersectObject(K.panel)[0]; return h? { x:h.uv.x*CKP_PW, y:(1-h.uv.y)*CKP_PH } : null;
}
function ckpPanelLive(){ return !IS_TOUCH && ckpOn(); }   // ovládače a texty HUD sú na doske, nie na obrazovke

/* ---- kreslenie (loop v main.js) ---- */
// svet sa kreslí bez vlastného lietadla; viditeľnosť sa hneď vráti, lebo sa podľa nej riadi PVO aj zbrane
function ckpHide(){ const live=ckpPanelLive() && state!=='menu'; if(CKP.cls!==live){ CKP.cls=live; CKP.drawT=0; document.body.classList.toggle('ckp',live); }
   const G=ckpOn()? ckpGroup() : null; CKP.hid=G && G.visible? G : null; if(CKP.hid) G.visible=false; }
function ckpRender(){
  const G=CKP.hid; if(!G) return; CKP.hid=null; filmCockpit(); G.visible=true;   // filmový obraz: svet dokončiť, kým má cieľ jeho hĺbku (film.js)
  const type=ckpType(), T=CKP_TYPE[type], K=CKP.kit[type]||ckpBuild(type);
  if(!CKP.scene){ CKP.scene=new THREE.Scene(); CKP.cam=new THREE.PerspectiveCamera(); CKP.lights=[]; scene.traverse(o=>{ if(o.isLight) CKP.lights.push(o); }); }
  const now=performance.now(); if(now-CKP.drawT>(IS_TOUCH? 125 : 50) || CKP.last!==type){ CKP.drawT=now; CKP.last=type; ckpPanelDraw(type,K); }
  const N=typeof DN!=='undefined'? DN.N||0 : 0; K.pm.color.setScalar(1-.45*N);   // v noci podsvietené prístroje, nie plný jas
  K.g.quaternion.copy(JET.q); K.g.position.copy(_ckV.fromArray(T.eye).applyQuaternion(JET.q)).add(JET.pos);
  const l9=type==='l39' && L39.st, cp=l9? -(L39.st.de||0)*1.2 : JET.cs? JET.cs.p : 0, cr=l9? (L39.st.da||0)*2 : JET.cs? JET.cs.r : 0;
  K.stick.rotation.set(-Math.max(-1,Math.min(1,cp))*.16,0,Math.max(-1,Math.min(1,cr))*.16);
  K.thr.rotation.x=-.45+(JET.thr||0)*.9; K.gear.rotation.x+=((JET.gear? .5 : -.5)-K.gear.rotation.x)*.12;
  const S=CKP.scene, cam=CKP.cam; S.fog=scene.fog; S.environment=scene.environment;
  cam.fov=camera.fov; cam.aspect=camera.aspect; cam.near=.03; cam.far=40; cam.updateProjectionMatrix();
  cam.position.copy(camera.position); cam.quaternion.copy(camera.quaternion);
  // diely, ktoré by boli priamo pred očami (sklo, rám, hlava pilota, predné sedadlo)
  const hide=(type==='l39'? L39.ckpHide : JET.ckpHide)||[]; for(const o of hide) o.visible=false;
  const R=renderer, ac=R.autoClear, M=R.shadowMap, au=M.autoUpdate, nu=M.needsUpdate;
  R.autoClear=false; M.autoUpdate=false; M.needsUpdate=false;   // tieňová mapa ostáva z kreslenia sveta
  // objekty sú len požičané: rodičom ostáva hlavná scéna, preto sa zapisuje priamo do poľa
  S.children=[...CKP.lights,G]; R.clearDepth(); R.render(S,cam);
  S.children=[...CKP.lights,K.g]; R.clearDepth(); R.render(S,cam);
  S.children=[]; R.autoClear=ac; M.autoUpdate=au; M.needsUpdate=nu;
  for(const o of hide) o.visible=true;
}
