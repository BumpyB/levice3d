'use strict';
// Levice 3D – Hummer H2 (procedurálny model): biely s airbrushom (orol, šachovnica, zasnežené hory – podľa fotky)
// alebo jednofarebný (žltý, v príbehu tmavý). Jeden parkuje pred Deska barom, zopár jazdí ako NPC (src/traffic.js).
// Rozmery H2: dĺžka 4,82 m, šírka 2,06 m, výška 2,01 m, rázvor 3,12 m, kolesá ~0,9 m. Predok +z, zem y = 0.
const HUMMER_L=4.82, HUMMER_W=1.98, HUMMER_WR=.45;
const HUMMER_AX=[1.6,-1.52];   // nápravy (z)
// obrys podbehu (z, y) zozadu dopredu: hranatejší oblúk, d = o koľko je väčší ako otvor (lem blatníka)
function hummerArch(cx, d){
  const P=[], w=.6+d, h=.6+d*.9; for(let k=0;k<=16;k++){ const a=Math.PI*(1-k/16), c=Math.cos(a), n=Math.sin(a); P.push([cx+Math.sign(c)*Math.pow(Math.abs(c),.72)*w, .42+Math.pow(Math.max(0,n),.72)*h]); }
  P[0][1]=P[16][1]=.58; return P;
}
const HUMMER_BELT=1.40, HUMMER_TOP=1.94;     // pás pod oknami a hrana strechy; nad pásom sa boky skláňajú dnu
function hummerX(y){ return HUMMER_W/2-Math.max(0,y-HUMMER_BELT)/(HUMMER_TOP-HUMMER_BELT)*.1; }
const HUMMER_HOOD=[[2.36,1.2],[2.31,1.262],[2.0,1.305],[1.2,HUMMER_BELT]];   // horná hrana blatníka (z, y)
// bočné okná (z, y); na bielom aute s orlom je zadné zalepené fóliou a z okna zadných dverí ostáva voľné len to pred zobákom
function hummerWin(scheme){
  const W=[[[.08,1.46],[1.03,1.46],[.85,1.86],[.08,1.86]]];
  if(scheme==='eagle') W.push([[-.11,1.49],[-.07,1.49],[-.07,1.86],[-.62,1.86],[-.52,1.8],[-.37,1.745],[-.22,1.69],[-.12,1.6]]);
  else W.push([[-.92,1.46],[-.08,1.46],[-.08,1.86],[-.92,1.86]],[[-2.22,1.46],[-1.08,1.46],[-1.08,1.86],[-2.22,1.86]]);
  return W;
}
// bok auta na plátne: u = (x+2.45)/4,9, v = y/2,1
function hummerLiveryTex(scheme){
  const W=1024, H=440, X=x=>(x+2.45)/4.9*W, Y=y=>(1-y/2.1)*H, S=W/4.9;
  const cv=texCanvas(W,H,g=>{
    let sd=scheme==='eagle'? 7 : 3; const r=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
    const poly=(P,fill)=>{ g.beginPath(); P.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.closePath(); g.fillStyle=fill; g.fill(); };
    g.fillStyle=scheme==='eagle'? '#f3f3f1' : '#fff'; g.fillRect(0,0,W,H);      // bez polepu dá farbu materiál
    // škáry dverí a kľučky
    const seams=()=>{ const line=(P,w,c)=>{ g.strokeStyle=c; g.lineWidth=w; g.beginPath(); P.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.stroke(); };
      const A=hummerArch(HUMMER_AX[1],.15).filter(q=>q[0]>HUMMER_AX[1]+.3);                // zadné dvere sú dole vykrojené okolo blatníka
      for(const [w,c,o] of [[2.5,'rgba(0,0,0,.5)',0],[1.5,'rgba(255,255,255,.35)',.008]]){
        line([[1.19+o,1.38],[1.17+o,.66],[.03+o,.66],[.0+o,1.9],[.9+o,1.9],[1.19+o,1.38]],w,c); line([[.0+o,1.9],[-1.0+o,1.9],[-1.0+o,1.12],...A.map(q=>[q[0]+o,q[1]]),[-.72+o,.66],[.03+o,.66]],w,c); }
      line([[-2.36,1.395],[1.18,1.395]],2,'rgba(0,0,0,.16)'); line([[-.7,.76],[1.16,.76]],2,'rgba(0,0,0,.14)');
      g.strokeStyle='#101214'; g.lineWidth=7; g.lineJoin='round'; hummerWin(scheme).forEach((P,k)=>{ if(scheme==='eagle' && k) return; g.beginPath(); P.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.closePath(); g.stroke(); });   // tesnenie okien
      if(scheme==='eagle') line([[-.62,1.87],[-.06,1.87],[-.06,1.48]],7,'#101214'); };
    if(scheme!=='eagle'){ seams(); return; }
    // --- airbrush: zasnežené hory pozdĺž spodku ---
    const ridge=[[-2.41,1.02],[-2.25,1.12],[-2.05,1.0],[-1.8,1.24],[-1.55,1.08],[-1.3,1.16],[-1.0,.98],[-.7,1.02],[-.4,.86],[-.15,.82],[.15,.76],[.5,.94],[.72,.78],[.98,.66]];
    const mg=g.createLinearGradient(0,Y(1.25),0,Y(.62)); mg.addColorStop(0,'#8796b4'); mg.addColorStop(.5,'#5f7196'); mg.addColorStop(1,'#a8b6cf');
    poly([...ridge,[.98,.6],[-2.41,.6]], mg);
    g.save(); g.beginPath(); ridge.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.lineTo(X(.98),Y(.6)); g.lineTo(X(-2.41),Y(.6)); g.closePath(); g.clip();
    for(let k=1;k<ridge.length-1;k++){ const [px,py]=ridge[k]; if(py<ridge[k-1][1] || py<ridge[k+1][1]) continue;   // sneh na vrcholoch
      for(let i=0;i<14;i++){ const dx=(r()-.3)*.4, dy=-r()*.35; g.fillStyle=`rgba(${235+r()*20|0},${240+r()*15|0},255,${.55+r()*.4})`;
        g.beginPath(); g.moveTo(X(px+dx*.2),Y(py+dy*.2)); g.lineTo(X(px+dx+.08),Y(py+dy)); g.lineTo(X(px+dx-.03),Y(py+dy-.05)); g.closePath(); g.fill(); } }
    g.strokeStyle='rgba(40,55,90,.35)'; g.lineWidth=1.5;
    for(let i=0;i<60;i++){ const x=-2.4+r()*3.3, y=.62+r()*.5; g.beginPath(); g.moveTo(X(x),Y(y)); g.lineTo(X(x+.05+r()*.12),Y(y-.08-r()*.15)); g.stroke(); }
    g.restore();
    g.strokeStyle='#4d5f86'; g.lineWidth=3; g.beginPath(); g.moveTo(X(-2.41),Y(.64)); g.lineTo(X(.98),Y(.64)); g.stroke();
    // --- perie orla (hnedé, dozadu) cez zadné bočné okno ---
    g.save(); g.beginPath(); g.moveTo(X(-2.41),Y(2.0)); g.lineTo(X(-.5),Y(2.0)); g.lineTo(X(-.5),Y(1.3)); g.bezierCurveTo(X(-1.0),Y(1.05),X(-1.8),Y(1.25),X(-2.41),Y(1.0)); g.closePath(); g.clip();
    g.fillStyle='#2e1a10'; g.fillRect(X(-2.45),Y(2.05),X(-.4)-X(-2.45),Y(.95)-Y(2.05));
    for(let i=0;i<520;i++){ const x=-2.4+r()*1.95, y=1.0+r()*1.0, L=(.1+r()*.16)*S, a=Math.PI+(-.35+r()*.5);
      const t=r(), col=t<.45? '#4a2a18' : t<.75? '#6e3f24' : t<.93? '#9a6038' : '#d8c8b8';
      g.save(); g.translate(X(x),Y(y)); g.rotate(a); g.fillStyle=col; g.beginPath(); g.ellipse(L/2,0,L/2,L*.16,0,0,Math.PI*2); g.fill();
      g.strokeStyle='rgba(20,10,5,.35)'; g.lineWidth=1; g.beginPath(); g.moveTo(0,0); g.lineTo(L,0); g.stroke(); g.restore(); }
    g.restore();
    // svetlý slovenský dvojkríž v perí (dolné rameno dlhšie, konce ramien mierne rozšírené), cez neho jemné perie
    const cx0=-1.5, bw=.085, cross=[[1.565,.25],[1.335,.39]];
    g.save(); g.beginPath(); g.rect(X(cx0-bw),Y(1.84),2*bw*S,(1.84-1.04)*S);
    for(const [cy,hw] of cross){ const t=.055, f=.02; g.moveTo(X(cx0-hw),Y(cy+t+f)); g.lineTo(X(cx0-hw+.06),Y(cy+t)); g.lineTo(X(cx0+hw-.06),Y(cy+t)); g.lineTo(X(cx0+hw),Y(cy+t+f));
      g.lineTo(X(cx0+hw),Y(cy-t-f)); g.lineTo(X(cx0+hw-.06),Y(cy-t)); g.lineTo(X(cx0-hw+.06),Y(cy-t)); g.lineTo(X(cx0-hw),Y(cy-t-f)); g.closePath(); }
    g.clip('nonzero');
    const cg=g.createLinearGradient(0,Y(1.84),0,Y(1.04)); cg.addColorStop(0,'rgba(245,240,234,.95)'); cg.addColorStop(1,'rgba(222,216,210,.9)');
    g.fillStyle=cg; g.fillRect(X(cx0-.5),Y(1.9),1*S,.9*S);
    for(let i=0;i<120;i++){ const x=cx0-.42+r()*.84, y=1.04+r()*.8, L=(.08+r()*.14)*S, a=Math.PI+(-.35+r()*.5);   // perie presvitá (ako na fotke)
      g.save(); g.translate(X(x),Y(y)); g.rotate(a); g.fillStyle=r()<.5? 'rgba(120,80,50,.18)' : 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(L/2,0,L/2,L*.14,0,0,Math.PI*2); g.fill(); g.restore(); }
    g.restore();
    // --- hlava orla skalného (tmavohnedá, zlatohnedý zátylok), pozerá dopredu ---
    const hx=-.66, hy=1.64;
    const hg=g.createRadialGradient(X(hx+.05),Y(hy-.05),4,X(hx),Y(hy),.55*S); hg.addColorStop(0,'#5e3d26'); hg.addColorStop(.6,'#46291a'); hg.addColorStop(1,'rgba(58,36,20,0)');
    g.fillStyle=hg; g.beginPath(); g.ellipse(X(hx-.12),Y(hy-.02),.52*S,.36*S,-.15,0,Math.PI*2); g.fill();
    g.filter='blur(5px)'; g.fillStyle='#7a5030'; g.beginPath(); g.ellipse(X(hx-.08),Y(hy+.02),.46*S,.3*S,-.1,0,Math.PI*2); g.fill(); g.filter='none';   // plná hlava (veľká ako na fotke)
    for(let i=0;i<260;i++){ const a=r()*Math.PI*2, d=.06+r()*.42, x=hx-.14+Math.cos(a)*d*1.2, y=hy+Math.sin(a)*d*.75;   // perie hlavy
      if(x>hx+.22) continue; const nape=x<hx-.15 && y>hy-.05, t=r();
      const col= nape? (t<.5? '#c99050' : t<.8? '#e2b36a' : '#8a5a30') : (t<.45? '#8a5c36' : t<.75? '#5a3820' : t<.93? '#b58250' : '#e8dccb');
      g.strokeStyle=col; g.globalAlpha=.75; g.lineWidth=2;
      g.beginPath(); g.moveTo(X(x),Y(y)); g.lineTo(X(x-.06-r()*.07),Y(y-.015+r()*.02)); g.stroke(); }
    g.globalAlpha=1;
    // zobák: žltý ozobok a kútik, sivý zahnutý hák s tmavou špičkou
    g.fillStyle='#e9b52a'; g.beginPath(); g.moveTo(X(-.47),Y(1.72)); g.lineTo(X(-.36),Y(1.73)); g.lineTo(X(-.35),Y(1.6)); g.lineTo(X(-.48),Y(1.58)); g.closePath(); g.fill();
    const bk=g.createLinearGradient(X(-.36),0,X(-.12),0); bk.addColorStop(0,'#77777a'); bk.addColorStop(.7,'#4b4b4f'); bk.addColorStop(1,'#222225');
    g.fillStyle=bk; g.beginPath(); g.moveTo(X(-.37),Y(1.735)); g.bezierCurveTo(X(-.24),Y(1.74),X(-.12),Y(1.66),X(-.12),Y(1.5));
    g.bezierCurveTo(X(-.15),Y(1.46),X(-.18),Y(1.5),X(-.2),Y(1.53)); g.bezierCurveTo(X(-.26),Y(1.56),X(-.32),Y(1.57),X(-.37),Y(1.58)); g.closePath(); g.fill();
    g.strokeStyle='rgba(255,255,255,.25)'; g.lineWidth=2; g.beginPath(); g.moveTo(X(-.34),Y(1.72)); g.bezierCurveTo(X(-.24),Y(1.72),X(-.16),Y(1.66),X(-.14),Y(1.56)); g.stroke();
    g.strokeStyle='#e3b23a'; g.lineWidth=3; g.beginPath(); g.moveTo(X(-.62),Y(1.57)); g.bezierCurveTo(X(-.48),Y(1.585),X(-.3),Y(1.575),X(-.2),Y(1.535)); g.stroke();   // žltý kútik zobáka až pod oko
    g.fillStyle='#2a1c10'; g.beginPath(); g.ellipse(X(-.42),Y(1.68),.018*S,.01*S,0,0,Math.PI*2); g.fill();   // nozdra
    // oko: jantárové s čiernou zrenicou, tmavý previs obočia
    g.fillStyle='#24160c'; g.beginPath(); g.ellipse(X(-.6),Y(1.665),.055*S,.045*S,0,0,Math.PI*2); g.fill();
    g.fillStyle='#c98f22'; g.beginPath(); g.arc(X(-.6),Y(1.655),.04*S,0,Math.PI*2); g.fill();
    g.fillStyle='#111'; g.beginPath(); g.arc(X(-.595),Y(1.655),.019*S,0,Math.PI*2); g.fill();
    g.fillStyle='#fff'; g.beginPath(); g.arc(X(-.585),Y(1.666),.006*S,0,Math.PI*2); g.fill();
    g.fillStyle='#2e1d10'; g.beginPath(); g.moveTo(X(-.72),Y(1.73)); g.quadraticCurveTo(X(-.6),Y(1.735),X(-.5),Y(1.69)); g.lineTo(X(-.55),Y(1.695)); g.quadraticCurveTo(X(-.62),Y(1.71),X(-.72),Y(1.7)); g.closePath(); g.fill();
    seams();
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  t.repeat.set(1/4.9,1/2.1); t.offset.set(2.45/4.9,0);   // UV bočnice = súradnice tvaru v metroch
  return t;
}
// tvary sa počítajú raz pre každú schému, všetky Hummery ich zdieľajú
const HUMMER_GEO=new Map();
function hummerGeo(scheme){
  let G=HUMMER_GEO.get(scheme); if(G) return G;
  const L={}, I=new THREE.Matrix4(), V=THREE.Vector3, put=(k,g,m)=>{ (L[k]=L[k]||[]).push([g,m||I]); };
  const at=(x,y,z,rx,ry,rz)=>new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new V(1,1,1));
  const box=(k,w,h,d,x,y,z,rx,ry,rz)=>put(k,new THREE.BoxGeometry(w,h,d),at(x,y,z,rx,ry,rz));
  // hranol so skosenými hranami (nárazníky, zrkadlá, maska)
  const rbox=(k,w,h,d,b,x,y,z,rx,ry,rz)=>{ const a=w/2-b, c=h/2-b, S=new THREE.Shape([[-a,-c],[a,-c],[a,c],[-a,c]].map(p=>new THREE.Vector2(p[0],p[1])));
    const g=new THREE.ExtrudeGeometry(S,{ depth:d-2*b, bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:1 }); g.translate(0,0,b-d/2); put(k,g,at(x,y,z,rx,ry,rz)); };
  const cyl=(k,r,len,x,y,z,rx,rz,n,r2)=>put(k,new THREE.CylinderGeometry(r2===undefined? r : r2,r,len,n||12),at(x,y,z,rx,0,rz));
  // trojuholníky z bodov natočené lícom k smeru out; uv = (z, y) pre polep
  const tris=(k,T,out)=>{ const P=[], N=[], U=[], a=new V(), b=new V(), o=new V(...out);
    for(let i=0;i<T.length;i+=3){ let t=[T[i],T[i+1],T[i+2]]; a.set(...t[1]).sub(b.set(...t[0])); const n=new V(...t[2]).sub(b); n.crossVectors(a,n); if(n.lengthSq()<1e-12) continue; n.normalize(); if(n.dot(o)<0){ n.negate(); t=[t[0],t[2],t[1]]; }
      for(const v of t){ P.push(...v); N.push(n.x,n.y,n.z); U.push(v[2],v[1]); } }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); put(k,g); };
  const quad=(k,a,b,c,d,out)=>tris(k,[a,b,c,a,c,d],out);
  const v2=P=>P.map(p=>new THREE.Vector2(p[0],p[1]));
  const flat=(P,H)=>{ const S=new THREE.Shape(v2(P)); for(const h of H||[]) S.holes.push(new THREE.Path(v2(h))); const g=new THREE.ShapeGeometry(S), p=g.attributes.position, T=[]; for(let i=0;i<g.index.count;i++){ const q=g.index.getX(i); T.push([p.getX(q),p.getY(q)]); } return T; };
  const win=hummerWin(scheme), W=HUMMER_W/2, B=HUMMER_BELT, TP=HUMMER_TOP, xt=hummerX(TP);
  // boky: plech po pás, nad ním sklonený rám s vyrezanými oknami, blatníky s vystúpeným lemom
  const low=flat([[-2.38,.58],...hummerArch(HUMMER_AX[1],0),...hummerArch(HUMMER_AX[0],0),[2.3,.58],...HUMMER_HOOD,[-2.4,B]]), up=flat([[-2.4,B],[1.2,B],[.92,TP],[-2.34,TP]],win);
  for(const s of [-1,1]){ const o=[s,0,0], on=(q,d)=>[s*(hummerX(q[1])+(d||0)),q[1],q[0]];
    tris('side',low.map(q=>on(q)),o); tris('side',up.map(q=>on(q)),o);
    for(const P of win){ tris('glass',flat(P).map(q=>on(q,-.02)),o); const cz=P.reduce((a,q)=>a+q[0],0)/P.length, cy=P.reduce((a,q)=>a+q[1],0)/P.length;
      P.forEach((q,i)=>{ const n=P[(i+1)%P.length]; quad('black',on(q),on(n),on(n,-.03),on(q,-.03),[0,cy-(q[1]+n[1])/2,cz-(q[0]+n[0])/2]); }); }
    for(const c of HUMMER_AX){ const a=hummerArch(c,0), m=hummerArch(c,.09), e=hummerArch(c,.13);
      for(let i=0;i<a.length-1;i++){ const f=(q,x)=>[s*x,q[1],q[0]], j=i+1, dn=[0,.5-(a[i][1]+a[j][1])/2,c-(a[i][0]+a[j][0])/2];
        quad('side',f(a[i],W+.06),f(a[j],W+.06),f(m[j],W+.06),f(m[i],W+.06),o); quad('side',f(m[i],W+.06),f(m[j],W+.06),f(e[j],W),f(e[i],W),[s*.7,-dn[1],-dn[2]]);
        quad('black',f(a[i],W+.06),f(a[j],W+.06),f(a[j],.5),f(a[i],.5),dn); }
      for(const i of [0,16]) quad('black',[s*(W+.06),.58,a[i][0]],[s*(W+.06),.58,m[i][0]],[s*W,.58,e[i][0]],[s*W,.58,a[i][0]],[0,-1,0]); }
    box('black',.05,.05,3.24,s*(xt+.005),TP+.012,-.71);                                              // čierna odkvapová lišta
    // kľučky, mriežka za kapotou, háčik kapoty, bočné obrysové svetlo
    for(const z of [.17,-.84]){ rbox('black',.02,.1,.2,.006,s*W,1.28,z); rbox(scheme==='eagle'? 'black' : 'paint',.03,.045,.16,.008,s*(W+.008),1.285,z); }
    box('black',.02,.17,.15,s*W,1.26,1.34); for(let k=0;k<4;k++) box('paint',.03,.014,.15,s*W,1.2+k*.04,1.34,s*0,0,s*.4);
    rbox('black',.05,.13,.045,.01,s*(W+.012),1.23,1.5,.5); rbox('amber',.03,.08,.16,.008,s*(W+.006),1.12,2.2);
    // zrkadlo na čiernom ramene
    rbox('black',.05,.2,.05,.01,s*(W+.05),1.42,1.0); box('black',.2,.04,.05,s*(W+.1),1.5,1.0); rbox('chrome',.24,.21,.1,.025,s*(W+.2),1.6,1.0); box('glassS',.19,.16,.01,s*(W+.2),1.6,.947);
    // dvojité nášľapné rúry s gumou a držiakmi
    cyl('chrome',.04,1.96,s*1.06,.43,.04,Math.PI/2); cyl('chrome',.032,1.9,s*.95,.5,.04,Math.PI/2); for(const z of [-.45,.52]){ box('chrome',.13,.02,.5,s*1.01,.478,z); box('black',.09,.012,.42,s*1.02,.49,z); }
    for(const z of [-.8,.04,.88]) box('black',.3,.04,.05,s*.92,.45,z,0,0,s*-.3);
    // zvislé koncové svetlá: červené, oranžové a biele pole v čiernom ráme
    rbox('black',.13,.44,.03,.008,s*.88,1.13,-2.405); rbox('tail',.1,.23,.035,.01,s*.88,1.22,-2.42); box('amber',.1,.08,.03,s*.88,1.055,-2.418); box('lens',.1,.07,.03,s*.88,.965,-2.418);
  }
  // kapota: vyvýšený stred so skosením k blatníkom, vpredu klesá k maske
  { const X=[[W,0],[.94,.025],[.66,.03],[.58,.08],[0,.095]], K=[.35,1,1,1], p=(i,j,s)=>[s*X[j][0],HUMMER_HOOD[i][1]+X[j][1]*K[i],HUMMER_HOOD[i][0]];
    for(const s of [-1,1]) for(let i=0;i<3;i++) for(let j=0;j<4;j++) quad('paint',p(i,j,s),p(i+1,j,s),p(i+1,j+1,s),p(i,j+1,s),[0,1,0]);
    const a=.119; box('black',.56,.03,.3,0,1.415,1.86,a); for(let k=0;k<5;k++) box('chrome',.5,.016,.028,0,1.432-(k-2)*.0066,1.86+(k-2)*.055,a+.35); for(const s of [-1,1]) box('chrome',.025,.03,.3,s*.27,1.425,1.86,a);
    for(const s of [-1,1]) rbox('paint',.24,.09,.28,.025,s*.76,1.45,1.31,.1); box('black',1.3,.03,.12,0,1.475,1.2); cyl('black',.005,.62,-.84,1.74,1.3,-.25,0,5); }
  // čelné sklo v čiernom ráme, stierače
  { const q=(x,t,o)=>[x,B+(TP+.02-B)*t+o*.46,1.2-.28*t+o*.89], n=[0,.46,.89]; quad('black',q(-W,0,0),q(W,0,0),q(xt,1,0),q(-xt,1,0),n); quad('glass',q(-.885,.15,.012),q(.885,.15,.012),q(.82,.93,.012),q(-.82,.93,.012),n);
    for(const [x,r] of [[.42,.95],[-.3,.95]]) put('black',new THREE.BoxGeometry(.018,.52,.014),new THREE.Matrix4().makeTranslation(x,1.6,1.128).multiply(new THREE.Matrix4().makeRotationX(-.479)).multiply(new THREE.Matrix4().makeRotationZ(r))); }
  // strecha: mierne klenutá, vpredu čierne strešné okno, oranžové obrysové svetlá
  { const X=[[xt,TP],[.85,1.985],[.76,2.005],[0,2.025]]; for(const s of [-1,1]) for(let j=0;j<3;j++) quad('paint',[s*X[j][0],X[j][1],.9],[s*X[j+1][0],X[j+1][1],.9],[s*X[j+1][0],X[j+1][1],-2.33],[s*X[j][0],X[j][1],-2.33],[s*.2,1,0]);
    rbox('black',1.74,.1,.16,.02,0,1.965,.87); rbox('black',1.74,.1,.08,.02,0,1.965,-2.32); box('black',1.1,.02,.78,0,2.022,.28); box('glassS',1.0,.012,.66,0,2.031,.28);
    for(const x of [-.78,-.24,0,.24,.78]) rbox('amber',.12,.045,.09,.012,x,2.025,.88); for(const x of [-.78,-.16,0,.16,.78]) rbox('amber',.1,.04,.07,.01,x,2.02,-2.31); }
  // predok: chrómová maska so siedmimi otvormi, svetlomety v chrómových rámoch, spodná mriežka
  rbox('paint',1.94,.54,.1,.02,0,.965,2.32); rbox('chrome',1.86,.27,.06,.02,0,1.09,2.375); box('black',.93,.19,.02,0,1.09,2.4);
  for(let k=0;k<8;k++) rbox('chrome',.052,.23,.05,.012,(k-3.5)*.13,1.09,2.41);
  for(const s of [-1,1]){ box('black',.23,.21,.02,s*.63,1.09,2.4); put('chrome',new THREE.TorusGeometry(.094,.013,6,20),at(s*.63,1.09,2.415)); put('head',new THREE.SphereGeometry(.09,16,4,0,Math.PI*2,0,.7),new THREE.Matrix4().compose(new V(s*.63,1.09,2.35),new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,0,0)),new V(1.5,1,1.5)));
    rbox('amber',.14,.13,.05,.012,s*.835,1.09,2.395); }
  box('black',1.04,.14,.05,0,.875,2.375); for(let k=0;k<4;k++) box('chrome',1.0,.01,.02,0,.825+k*.033,2.405);
  // nárazník: rohové diely s hmlovkami, spodný nosník s ťažnými otvormi, kryt spodku
  for(const s of [-1,1]){ rbox('paint',.48,.21,.24,.04,s*.77,.845,2.42); cyl('black',.062,.02,s*.68,.845,2.538,Math.PI/2,0,16); cyl('lens',.048,.03,s*.68,.845,2.54,Math.PI/2,0,16);
    rbox('paint',.12,.2,.36,.03,s*.97,.7,2.36); box('black',.2,.06,.02,s*.46,.66,2.572); rbox('dark',.05,.045,.05,.01,s*.46,.66,2.585); box('black',.3,.08,.3,s*.84,.6,2.28); }
  rbox('paint',2.02,.2,.2,.045,0,.65,2.475); quad('dark',[-.7,.56,2.54],[.7,.56,2.54],[.55,.4,2.2],[-.55,.4,2.2],[0,-.5,1]); put('plate',new THREE.PlaneGeometry(.52,.112),at(0,.65,2.577));
  // zadok: dvere so sklom, rezerva na držiaku, nárazník so schodíkom
  { const n=[0,0,-1]; quad('paint',[-W,.58,-2.38],[W,.58,-2.38],[W,B,-2.4],[-W,B,-2.4],n); quad('paint',[-W,B,-2.4],[W,B,-2.4],[xt,TP,-2.34],[-xt,TP,-2.34],n);
    const q=(x,y,o)=>[x,y,-2.4+(y-B)*.111-o]; quad('black',q(-.8,1.45,.006),q(.8,1.45,.006),q(.75,1.89,.006),q(-.75,1.89,.006),n); quad('glass',q(-.76,1.48,.014),q(.76,1.48,.014),q(.72,1.86,.014),q(-.72,1.86,.014),n);
    for(const s of [-1,1]) box('black',.012,.72,.01,s*.79,1.09,-2.397); box('black',1.58,.012,.01,0,1.42,-2.402); rbox('chrome',.05,.14,.04,.01,-.66,1.2,-2.42);
    rbox('paint',2.04,.26,.26,.045,0,.7,-2.47); box('black',1.3,.02,.18,0,.835,-2.48); box('black',.34,.07,.1,0,.54,-2.5); rbox('dark',.09,.09,.12,.01,0,.5,-2.56); put('plate',new THREE.PlaneGeometry(.52,.112),at(-.47,.98,-2.425,0,Math.PI)); rbox('black',.56,.15,.02,.006,-.47,.98,-2.412);
    box('black',.1,.5,.12,.28,1.12,-2.45); }
  // spodok: vnútorné steny podbehov, rám, nápravy, výfuk
  box('black',1.02,.72,4.7,0,.86,-.02); box('black',1.88,.12,1.86,0,.56,.04); for(const z of [-2.28,2.26]) box('black',1.86,.05,.16,0,.6,z);
  for(const z of HUMMER_AX){ cyl('black',.05,1.5,0,HUMMER_WR,z,0,Math.PI/2,8); put('black',new THREE.SphereGeometry(.15,10,8),at(z>0? .2 : 0,HUMMER_WR,z)); } cyl('chrome',.035,.3,-.72,.48,-2.5,Math.PI/2,0,10);
  // koleso (os x, líce +x): vysoká terénna pneumatika s hranatým dezénom, disk s 8 otvormi a veľkou stredovou krytkou
  const TW=[], RW=[], Q=new THREE.Matrix4().makeRotationZ(-Math.PI/2);
  { const R=HUMMER_WR-.012, prof=[[.24,-.12],[.262,-.155],[.33,-.168],[.4,-.16],[R-.012,-.14],[R,-.11],[R,.11],[R-.012,.14],[.4,.16],[.33,.168],[.262,.155],[.24,.12]];
    TW.push([new THREE.LatheGeometry(v2(prof),IS_TOUCH? 20 : 28),Q]); const dk=new THREE.CircleGeometry(.25,20); TW.push([dk,at(.05,0,0,0,Math.PI/2)]);
    if(!IS_TOUCH) for(let k=0;k<44;k++){ const s=k%2? 1 : -1, a=k/44*Math.PI*2; TW.push([new THREE.BoxGeometry(.13,.03,.036),new THREE.Matrix4().makeRotationX(a).multiply(at(s*.09,HUMMER_WR-.014,0,0,s*.25))]); }
    RW.push([new THREE.LatheGeometry(v2([[.225,.07],[.24,.15],[.256,.158],[.264,.15],[.262,.12]]),24),Q]);
    const D=new THREE.Shape(); D.absarc(0,0,.236,0,Math.PI*2); for(let k=0;k<8;k++){ const a=(k+.5)/8*Math.PI*2, f=(r,w)=>new THREE.Vector2(Math.cos(a)*r-Math.sin(a)*w,Math.sin(a)*r+Math.cos(a)*w); D.holes.push(new THREE.Path([f(.125,-.026),f(.195,-.042),f(.195,.042),f(.125,.026)])); }
    const dg=new THREE.ExtrudeGeometry(D,{ depth:.035, bevelEnabled:false, curveSegments:24 }); RW.push([dg,at(.085,0,0,0,Math.PI/2)]);
    RW.push([new THREE.CylinderGeometry(.075,.1,.05,20),new THREE.Matrix4().makeTranslation(.142,0,0).multiply(Q)]); RW.push([new THREE.TorusGeometry(.045,.007,5,16,5.2),at(.168,0,0,.55,Math.PI/2)]); }
  { const m=at(.28,1.12,-2.62,0,Math.PI/2); for(const [g,k] of TW) put('tire',g,m.clone().multiply(k)); for(const [g,k] of RW) put('rim',g,m.clone().multiply(k)); }
  G={ body:{}, tire:sesMergeGeo(TW), rim:sesMergeGeo(RW) }; for(const k in L) G.body[k]=sesMergeGeo(L[k]);
  for(const g of [G.tire,G.rim,...Object.values(G.body)]) g.userData.shared=true;
  HUMMER_GEO.set(scheme,G); return G;
}
// scheme: 'eagle' = biely s polepom, 'yellow' = žltý, 'plain' = farbu nastaví paint.color (autá príbehu)
const HUMMER_TEX=new Map();
function buildHummerModel(scheme){
  const eagle=scheme==='eagle', G=hummerGeo(eagle? 'eagle' : 'plain'), tex=(k,f)=>{ let t=HUMMER_TEX.get(k); if(!t) HUMMER_TEX.set(k,t=f()); return t; };
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const P=(c,sp,sh,o)=>new THREE.MeshPhongMaterial(Object.assign({ color:c, specular:sp, shininess:sh },o)), F=c=>new THREE.MeshLambertMaterial({ color:c });
  const paint=P(scheme==='yellow'? 0xf2c311 : 0xf3f3f1,0x4a4a4a,60), side=P(0xffffff,0x4a4a4a,60,{ map:tex(eagle? 'eagle' : 'plain',()=>hummerLiveryTex(eagle? 'eagle' : 'plain')) }); if(!eagle) side.color=paint.color;   // jedna farba pre celé auto
  const M={ paint, side, black:F(0x17181a), dark:F(0x3a3d41), chrome:P(0xc6cbd1,0xffffff,110), glass:P(0x1a252c,0xaab4bc,120), glassS:P(0x141b20,0xaab4bc,120), lens:P(0xe4e8ea,0xffffff,110),
    head:P(0xeef3f6,0xffffff,120,{ emissive:0xfff4d8, emissiveIntensity:0 }), tail:P(0xb3121c,0xff9a9a,90,{ emissive:0xff1010, emissiveIntensity:.12 }), amber:P(0xff8a00,0xffd0a0,80,{ emissive:0xff7a00, emissiveIntensity:.25 }),
    tire:F(0x1d1e20), rim:P(eagle? 0xf1f1ef : 0xb4b9bf,0x888888,60), plate:new THREE.MeshLambertMaterial({ map:tex('plate',()=>plateTexture('LV207HM')) }) };
  M.glass.name='glass';
  for(const k in G.body) body.add(new THREE.Mesh(G.body[k],M[k]));
  // kolesá: uzol natáčania (y) → otáčanie (x), ako modely áut
  const wheels=[], steer=[];
  for(const z of HUMMER_AX) for(const s of [-1,1]){
    const node=new THREE.Group(), spin=new THREE.Group(); node.position.set(s*.86,HUMMER_WR,z); node.add(spin); g.add(node);
    for(const k of ['tire','rim']){ const m=new THREE.Mesh(G[k],M[k]); if(s<0) m.rotation.y=Math.PI; spin.add(m); }
    wheels.push(spin); if(z>0) steer.push(node); }
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  dmgMark(g,'m',false,wheels);
  return { g, wheels, steer, paint, recolor:eagle? null : hex=>paint.color.setHex(hex), tail:M.tail, head:M.head, wr:HUMMER_WR, hl:HUMMER_L/2+.08, hw:1.02 };
}
// parkovacie miesto pred Deska barom: okraj cesty pred terasou, auto pozdĺž cesty
function hummerDeskaSpot(){
  if(typeof DESKA_FRAME==='undefined' || !DESKA_FRAME) return null;
  const { P, nx, nz }=DESKA_FRAME, c=P(4,0);
  // najbližšia cesta smerom k ceste (normála baru)
  let best=null, bd=40;
  for(let s=0;s<40;s+=1){ const x=c.x+nx*s, z=c.z+nz*s;
    for(const sg of WORLD.roadGrid.query(x,z,[])){ if(!sg.road || (RANK[sg.road.hw]??9)>7) continue;
      const q=segClosest(x,z,sg.ax,sg.az,sg.bx,sg.bz); if(q.d<1.5 && s<bd){ bd=s; best=sg; } } }
  if(!best) return null;
  const q=segClosest(c.x,c.z,best.ax,best.az,best.bx,best.bz), d=Math.hypot(q.x-c.x,q.z-c.z)||1;
  const ox=(c.x-q.x)/d, oz=(c.z-q.z)/d, hw=roadHW(best.road)||3;
  const off=Math.min(d-1.6, hw+.3);   // napoly na obrubníku – v pruhu nezavadzia NPC autám, od steny baru ~1,5 m
  const x=q.x+ox*off, z=q.z+oz*off; let h=Math.atan2(best.bz-best.az,best.bx-best.ax);
  // smer jazdy po pravej strane: pravá strana od smeru má byť bar
  if((-Math.sin(h))*ox+Math.cos(h)*oz<0) h+=Math.PI;
  return { x, z, h };
}
