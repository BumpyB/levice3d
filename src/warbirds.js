'use strict';
// Levice 3D – dobové lietadlá: Avia B-534 (1938) a Bf 109 G-6 (1944) pre hráča, Fiat CR.32 a Jak-9 ako protivníci
/* Modely sú procedurálne (rozmery podľa skutočných strojov: B-534 rozpätie 9,4 m a dĺžka 8,2 m, Bf 109 G-6 9,92 a 8,95 m, CR.32 9,5 a 7,45 m,
   Jak-9 9,74 a 8,55 m); tvar kapotáží a vzor kamufláže je odhad. Riadi sa ako MiG v arkáde: W/S výškovka, A/D krídelká, Q/E smerovka;
   náklon sám zatáča a pritiahnutie zákrutu zostrí. Myš sa len rozhliada. Rýchlosť drží energia (ťah motora, odpor, stúpanie, preťaženie v zákrute),
   pod pádovou rýchlosťou nos klesá.
   car.y = spodok kolies, poloha lietadla = car.y + P.gear. Zbrane a zásahy sú v arms.js, tlačidlá myši (AIM) v bvp.js. */
const WBD={ K:null, key:'', P:null, q:new THREE.Quaternion(), vd:new THREE.Vector3(0,0,1), V:0, wr:0, wp:0, wy:0, thr:1, boost:0, gnd:true, agl:0, ox:NaN, oz:NaN, am:[0,0], rel:[0,0], cd:[0,0,0], side:0, tr:0, stall:0, zp:false, bp:false, snd:null, hud:null, foes:[], chutes:[], prop:0, mdl:{}, view:false, hold:false, fire:false, edge:0, cq:null, ck:.35, steep:false, ct:0, ly:0, lp:0, lt:9, cls:false };
// výkony: pw = ťahový výkon na kg (W/kg), k0/k1 = škodlivý a indukovaný odpor, vs = pádová rýchlosť, n = najväčšie preťaženie, q = najrýchlejší otáčavý pohyb (rad/s)
const WBD_P={
  b534:{ pw:255, k0:2.45e-4, k1:1000, vs:28, vc:78, n:6.5, q:.95, roll:2.7, yaw:.42, gear:1.9, blades:2, fixed:true, guns:[[.42,.18,1.5],[-.42,.18,1.5],[.5,-.05,1.3],[-.5,-.05,1.3]], cannon:null, belt:[520,6], relT:[7,9], bomb:{ n:6, dmg:22, blast:11, m:.85, name:'20 kg' }, gun:'4× guľomet 7,92' },
  bf109:{ pw:290, k0:9.6e-5, k1:1700, vs:43, vc:118, n:7, q:.85, roll:2.6, yaw:.36, gear:1.95, blades:3, guns:[[.25,.5,1.9],[-.25,.5,1.9]], cannon:[0,0,3.7], belt:[420,4], relT:[7,12], bomb:{ n:4, dmg:42, blast:16, m:1.15, name:'50 kg' }, gun:'2× MG 131 a kanón 20 mm' },
  cr32:{ vc:74, n:6, q:.7, gear:1.85, blades:2, guns:[[.2,.4,1.8],[-.2,.4,1.8]] }, yak9:{ vc:112, n:6.5, q:.62, gear:1.9, blades:3, guns:[[.2,.45,1.8],[-.2,.45,1.8]], cannon:[0,0,3.4] } };
Object.assign(CAR_MODELS,{
  b534:{ name:'Avia B-534', label:'Avia B-534', tag:'Dvojplošník 1938', kitFn:()=>wbdKit('b534'), maxSpeed:108, power:3, nitro:0, mass:2, armor:1.5, ht:2.6, heli:true, wbd:WBD_P.b534, armed:'wbd', rpmMax:1000, engine:'none', info:'československá stíhačka · 4 guľomety, 6 bômb po 20 kg · W/S výškovka, A/D krídelká, Q/E smerovka' },
  bf109:{ name:'Messerschmitt Bf 109 G-6', label:'Bf 109 G-6', tag:'Stíhačka 1944', kitFn:()=>wbdKit('bf109'), maxSpeed:148, power:3, nitro:0, mass:3.1, armor:1.8, ht:2.4, heli:true, wbd:WBD_P.bf109, armed:'wbd', rpmMax:1000, engine:'none', info:'Slovenské vzdušné zbrane · kanón, 2 guľomety, 4 bomby po 50 kg · W/S výškovka, A/D krídelká, Q/E smerovka' } });
function wbdOn(){ return !!(CAR.phys && CAR.phys.wbd) && !FOOT.on && !JET.on; }

/* ---------- stavba modelu ---------- */
const _wbA=new THREE.Vector3(), _wbB=new THREE.Vector3(), _wbN=new THREE.Vector3(), _wbC=new THREE.Color();
function wbdTri(B, a, b, c, na, nb, nc, col){ B.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]); B.n.push(...na,...nb,...nc); _wbC.setHex(col); for(let i=0;i<3;i++) B.c.push(_wbC.r,_wbC.g,_wbC.b); }
function wbdNrm(a, b, c){ _wbA.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]); _wbB.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]); _wbN.crossVectors(_wbA,_wbB); const l=_wbN.length()||1; return [_wbN.x/l,_wbN.y/l,_wbN.z/l,l/2]; }
// plášť medzi prstencami bodov; smer stien sa určí od stredu, smooth = hladké normály, col(x,y,z,n) farba podľa ťažiska
function wbdLoft(B, R, col, smooth, caps){
  const n=R[0].length, C=R.map(r=>[0,1,2].map(k=>r.reduce((s,p)=>s+p[k],0)/n)), T=[], N=R.map(r=>r.map(()=>[0,0,0]));
  const face=(i,a,j,b,k,c,mid)=>{ let A=R[i][a], Q=R[j][b], S=R[k][c], u=wbdNrm(A,Q,S); if(u[3]<1e-7) return; const m=[0,1,2].map(q=>(A[q]+Q[q]+S[q])/3); let I=[[i,a],[j,b],[k,c]]; if((m[0]-mid[0])*u[0]+(m[1]-mid[1])*u[1]+(m[2]-mid[2])*u[2]<0){ I=[I[0],I[2],I[1]]; u=[-u[0],-u[1],-u[2],u[3]]; } T.push([I,u,m]); for(const [r,v] of I) for(let q=0;q<3;q++) N[r][v][q]+=u[q]*u[3]; };
  for(let i=0;i<R.length-1;i++){ const mid=[0,1,2].map(q=>(C[i][q]+C[i+1][q])/2); for(let a=0;a<n;a++){ const b=(a+1)%n; face(i,a,i+1,a,i+1,b,mid); face(i,a,i+1,b,i,b,mid); } }
  if(smooth) for(const r of N) for(const v of r){ const l=Math.hypot(...v)||1; v[0]/=l; v[1]/=l; v[2]/=l; }
  for(const [I,u,m] of T){ const P=I.map(([r,v])=>R[r][v]), q=smooth? I.map(([r,v])=>N[r][v]) : [u.slice(0,3),u.slice(0,3),u.slice(0,3)]; wbdTri(B,P[0],P[1],P[2],q[0],q[1],q[2],col(m[0],m[1],m[2],u)); }
  if(caps!==false) for(const e of [0,R.length-1]){ const o=C[e], z=C[e? e-1 : 1], d=[o[0]-z[0],o[1]-z[1],o[2]-z[2]], l=Math.hypot(...d)||1, nn=d.map(x=>x/l); for(let a=0;a<n;a++){ const A=R[e][a], S=R[e][(a+1)%n], u=wbdNrm(o,A,S); if(u[3]<1e-7) continue; const fl=u[0]*nn[0]+u[1]*nn[1]+u[2]*nn[2]<0; wbdTri(B,o,fl? S : A,fl? A : S,nn,nn,nn,col((o[0]+A[0]+S[0])/3,(o[1]+A[1]+S[1])/3,(o[2]+A[2]+S[2])/3,nn)); } }
}
// trup: rezy [z, stred y, polšírka, polvýška, hranatosť]
function wbdHull(B, S, col, n){ n=n||18; wbdLoft(B,S.map(([z,y,w,h,e,x])=>{ const r=[]; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2, c=Math.cos(a), s=Math.sin(a), k=2/(e||2); r.push([(x||0)+Math.sign(c)*Math.pow(Math.abs(c),k)*w,y+Math.sign(s)*Math.pow(Math.abs(s),k)*h,z]); } return r; }),col,true); }
// krídlo alebo chvostová plocha: rezy [s, výška/bok, z nábežnej hrany, hĺbka, hrúbka], os 'x' (krídlo) alebo 'y' (kýlovka); medzi rezmi sa delí po ~0,6 m kvôli kamufláži
const WBD_FOIL=[[0,0],[.07,.42],[.28,.56],[.62,.34],[1,.03],[.66,-.24],[.3,-.4],[.07,-.32]];
function wbdFoil(B, S, col, ax, sg){
  const R=[]; for(let i=0;i<S.length;i++){ const m= i? Math.max(1,Math.round(Math.abs(S[i][0]-S[i-1][0])/.6)) : 1; for(let j=i? 1 : 0;j<=(i? m : 0);j++){ const k=i? j/m : 0, q=i? S[i-1].map((v,t)=>v+(S[i][t]-v)*k) : S[0]; R.push(WBD_FOIL.map(([u,v])=> ax==='y'? [v*q[4]+q[1],q[0],q[2]-u*q[3]] : [sg*q[0],q[1]+v*q[4],q[2]-u*q[3]])); } }
  wbdLoft(B,R,col,false);
}
function wbdRod(B, r, a, b, col, n){ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), l=d.length(), q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),d.divideScalar(l||1)), R=[a,b].map(p=>{ const o=[]; for(let i=0;i<(n||6);i++){ const t=i/(n||6)*Math.PI*2, v=new THREE.Vector3(Math.cos(t)*r,Math.sin(t)*r,0).applyQuaternion(q); o.push([p[0]+v.x,p[1]+v.y,p[2]+v.z]); } return o; }); wbdLoft(B,R,()=>col,(n||6)>5); }
function wbdBox(B, w, h, d, x, y, z, col){ const o=(zz,k)=>[[x-w/2*k,y-h/2*k,zz],[x+w/2*k,y-h/2*k,zz],[x+w/2*k,y+h/2*k,zz],[x-w/2*k,y+h/2*k,zz]]; wbdLoft(B,[o(z-d/2,1),o(z+d/2,1)],()=>col,false); }
function wbdWheel(B, x, y, z, r, w){ const R=[]; for(const [s,k] of [[-1,.55],[-1,.92],[-.5,1],[.5,1],[1,.92],[1,.55]]){ const o=[]; for(let i=0;i<16;i++){ const a=i/16*Math.PI*2; o.push([x+s*w/2,y+Math.sin(a)*r*k,z+Math.cos(a)*r*k]); } R.push(o); } wbdLoft(B,R,()=>0x1c1d1f,true); }
// znaky a nápisy: štvorce s výrezom zo spoločného plátna (4 × 4 polia), kreslí ich draw[k](g, 0–128)
function wbdDecals(draw){
  const cv=texCanvas(512,512,g=>{ draw.forEach((f,k)=>{ g.save(); g.translate((k%4)*128,(k>>2)*128); g.beginPath(); g.rect(1,1,126,126); g.clip(); f(g); g.restore(); }); }), t=new THREE.CanvasTexture(cv); t.anisotropy=4;
  const m=new THREE.MeshLambertMaterial({ map:t, transparent:false, alphaTest:.5, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }), P=[], N=[], U=[];
  // stred c, osi u (doprava) a v (hore) v metroch – obrázok sa číta proti normále u×v
  return { put(k,c,u,v){ const u0=(k%4)/4+.004, v1=1-(k>>2)/4-.004, s=.242, n=new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize(), q=(a,b)=>[c[0]+u[0]*a/2+v[0]*b/2+n.x*.012,c[1]+u[1]*a/2+v[1]*b/2+n.y*.012,c[2]+u[2]*a/2+v[2]*b/2+n.z*.012]; for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){ P.push(...q(a,b)); N.push(n.x,n.y,n.z); U.push(u0+(a+1)/2*s,v1-s+(b+1)/2*s); } },
    mesh(){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.computeBoundingSphere(); return new THREE.Mesh(g,m); } };
}
const wbdMark={
  // československý kruh: modrý, biely a červený výsek v modrom okraji
  cs(g){ const c=64, R=58; [['#1d3f94',90],['#f4f4f0',210],['#cf2027',330]].forEach(([f,a])=>{ g.fillStyle=f; g.beginPath(); g.moveTo(c,c); g.arc(c,c,R,(a-60)*Math.PI/180,(a+60)*Math.PI/180); g.closePath(); g.fill(); }); g.strokeStyle='#1d3f94'; g.lineWidth=5; g.beginPath(); g.arc(c,c,R,0,7); g.stroke(); },
  // slovenský kríž 1941–1945: modrý s bielym okrajom, v strede červený kruh
  sk(g){ const c=64, k=(w,l,f)=>{ g.fillStyle=f; g.fillRect(c-w/2,c-l/2,w,l); g.fillRect(c-l/2,c-w/2,l,w); }; k(44,118,'#f5f5f2'); k(30,104,'#1f4aa0'); g.fillStyle='#f5f5f2'; g.beginPath(); g.arc(c,c,20,0,7); g.fill(); g.fillStyle='#c81f28'; g.beginPath(); g.arc(c,c,16,0,7); g.fill(); },
  // maďarský klin z augusta 1938: červená, biela, zelená
  hu(g){ const v=(a,f)=>{ g.fillStyle=f; g.beginPath(); g.moveTo(64,4+a); g.lineTo(124-a*.55,122); g.lineTo(4+a*.55,122); g.closePath(); g.fill(); }; v(0,'#c8202a'); v(18,'#f4f4f0'); v(74,'#2f7a3c'); },
  star(g){ const s=(r,f)=>{ g.fillStyle=f; g.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, q=i%2? r*.4 : r; g.lineTo(64+Math.cos(a)*q,66+Math.sin(a)*q); } g.closePath(); g.fill(); }; s(62,'#f4f4f0'); s(53,'#c61d24'); },
  num:(t,f,o)=>g=>{ g.font='800 '+(t.length>1? 84 : 112)+'px "Arial Narrow", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; if(o){ g.strokeStyle=o; g.lineWidth=8; g.strokeText(t,64,70); } g.fillStyle=f; g.fillText(t,64,70); } };
// tvary strojov: S = rezy trupu, W = krídla, atď.; vracia { g, prop, disc, gear, muz }
function wbdModel(key){
  const M=WBD.mdl[key]; if(M) return wbdClone(M); const P=WBD_P[key], B={ p:[], n:[], c:[] }, L={ p:[], n:[], c:[] }, g=new THREE.Group(), bi=key==='b534'||key==='cr32', rn=seededRnd(hashStr(key));
  const nz=(x,z,s)=>Math.sin(x*1.7*s+3.1)+Math.sin(z*2.1*s+x*.9*s)+Math.sin((x+z)*1.13*s+1.7);          // pokojný „šum“ pre škvrny kamufláže
  const up={ b534:()=>0x59603a, cr32:(x,z)=>nz(x,z,1.5)>.5? 0x5b4a33 : nz(z,x,1.3)>.9? 0x8b7c50 : 0x4d5a3a, bf109:(x,z)=>Math.sin(x*1.1+z*1.4)+Math.sin(x*.7-z*.9)>.1? 0x4c5250 : 0x666a70, yak9:(x,z)=>nz(x,z,.8)>.2? 0x5a6266 : 0x767f83 }[key], lo={ b534:0xb4bcc0, cr32:0xa9b1b3, bf109:0x9fb0ba, yak9:0x9cc0d4 }[key];
  const side=key==='bf109'? (x,y,z)=> rn()<.3+y*.55? 0x5d6568 : 0x93a3ac : null;
  const hull=(yl)=>(x,y,z,n)=>{ if(key==='bf109'){ if(z<-2.35 && z>-2.95) return 0xe0b321; if(z>1.9 && y<-.25) return 0xe0b321; if(z>3.02) return 0x23312b; return n[1]>.75? up(x,z) : y<yl || n[1]<-.55? lo : side(x,y,z); } if(key==='yak9' && z>3.0) return 0xb9242a; return y<yl || n[1]<-.6? lo : up(x*1.4,z); }, skin=(x,y,z,n)=> n[1]<-.02? lo : up(x,z), fin=(x,y,z)=> up(y*1.5+3,z);
  const both=(S,col)=>{ for(const s of [1,-1]) wbdFoil(B,S,col||skin,'x',s); };
  let top=0, D=null;
  if(bi){
    const hu=key==='cr32';
    wbdHull(B,[[3.42,0,.03,.03],[3.3,0,.12,.12],[3.05,-.02,.22,.22]],()=>hu? 0xb9bec2 : 0x6b4a2a,14);
    wbdHull(B,hu? [[3.02,-.06,.36,.42,2.4],[2.4,-.08,.44,.56,2.6],[1.5,-.05,.46,.6,2.5],[.5,.02,.48,.66,2.3],[-.4,.02,.47,.66,2.2],[-1.6,0,.38,.56],[-2.9,.02,.24,.4],[-4,.06,.07,.2]] : [[3.02,0,.27,.3,2.2],[2.3,.02,.38,.48,2.5],[1.4,.02,.44,.58,2.5],[.4,.04,.48,.64,2.3],[-.5,.05,.49,.66,2.2],[-1.7,.03,.41,.58],[-3.2,.03,.26,.42],[-4.6,.08,.07,.2]],hull(hu? -.32 : -.34));
    const zt=hu? -3.1 : -3.65, zc=hu? 1.3 : 1.42, zl=hu? .95 : .86, xl=hu? 3.1 : 4.0;
    for(const s of [1,-1]){ for(const x of [.42,hu? .5 : .46]) wbdRod(B,.028,[s*.4,.6,x===.42? 1.2 : .2],[s*(hu? .6 : .55),1.18,x===.42? 1.15 : .15],0x33383a);
      if(hu){ wbdRod(B,.03,[s*.5,-.3,.5],[s*1.9,1.2,.75],0x33383a); wbdRod(B,.03,[s*xl*.86,-.25,.55],[s*1.9,1.2,.75],0x33383a); wbdRod(B,.03,[s*xl*.86,-.25,.55],[s*3.7,1.24,.8],0x33383a); }
      else{ for(const [a,b] of [[.62,1.12],[-.22,.22]]) wbdRod(B,.032,[s*3.05,-.3,a],[s*3.25,1.24,b],0x33383a); wbdRod(B,.024,[s*3.05,-.3,.62],[s*3.25,1.24,.22],0x33383a); for(const [a,b] of [[[.5,-.42,.4],[3.2,1.2,.7]],[[.5,1.2,.7],[3.05,-.32,.4]]]) wbdRod(B,.01,[s*a[0],a[1],a[2]],[s*b[0],b[1],b[2]],0x2a2d2f,4); }
      // pevný podvozok s kvapkovitými krytmi
      wbdRod(B,.05,[s*.36,-.55,1.25],[s*.92,-1.35,1.15],0x4a5133); wbdRod(B,.035,[s*.36,-.55,.35],[s*.9,-1.3,1.0],0x4a5133); wbdHull(B,[[1.85,-1.42,.03,.05,2,s*.96],[1.6,-1.42,.15,.26,2.3,s*.96],[1.15,-1.44,.17,.3,2.3,s*.96],[.6,-1.44,.1,.2,2,s*.96],[.15,-1.42,.02,.04,2,s*.96]],(x,y)=>y<-1.5? lo : up(x,1),12); wbdWheel(B,s*.96,-1.55,1.15,.33,.16); }
    wbdRod(B,.03,[-.92,-1.35,1.1],[.92,-1.35,1.1],0x33383a);
    both([[0,1.26,zc,1.5,.16],[2.4,1.27,zc,1.5,.16],[4.1,1.31,zc-.08,1.36,.14],[4.5,1.32,zc-.25,1.05,.11],[4.72,1.325,zc-.55,.5,.06]]); both([[.3,-.46,zl,1.32,.15],[xl*.7,-.36,zl,1.3,.15],[xl*.88,-.33,zl-.06,1.18,.13],[xl*.97,-.31,zl-.22,.85,.1],[xl*1.02,-.3,zl-.45,.4,.05]]);
    both([[0,.22,zt+.55,.95,.09],[.9,.22,zt+.45,.82,.08],[1.35,.22,zt+.25,.5,.05]]); wbdFoil(B,[[.1,0,zt+.35,1.0,.1],[.75,0,zt+.15,.95,.09],[1.05,0,zt-.08,.6,.06],[1.15,0,zt-.25,.3,.03]],fin,'y',1); wbdRod(B,.03,[0,-.1,zt-.2],[0,-.42,zt-.55],0x33383a);
    // chladič, výfuky, guľomety v bokoch, opierka a pilot v otvorenej kabíne
    if(hu) wbdHull(B,[[2.95,-.42,.3,.24,3],[2.2,-.56,.32,.26,3],[1.5,-.56,.24,.12,2.5]],(x,y,z)=>z>2.85? 0x2a2d2f : lo,12); else wbdHull(B,[[1.35,-.72,.24,.2,3],[.9,-.76,.27,.24,3],[.35,-.68,.2,.12,2.5]],(x,y,z)=>z>1.3? 0x2a2d2f : lo,12);
    for(const s of [1,-1]){ for(let i=0;i<6;i++) wbdRod(B,.032,[s*(.36+i*.012),.2-(hu? .02 : 0),2.55-i*.2],[s*(.5+i*.008),.18,2.45-i*.2],0x2a2320,5); if(!hu) for(const [y,z] of [[.02,1.5],[-.14,1.35]]) wbdRod(B,.024,[s*.46,y,z-.5],[s*.47,y,z+.42],0x202326,5); else wbdRod(B,.022,[s*.2,.52,1.0],[s*.2,.5,2.2],0x202326,5); }
    wbdHull(B,[[-.62,.62,.17,.2],[-1.2,.52,.16,.16],[-2.2,.36,.08,.1]],hull(-9),10); wbdHull(B,[[.62,.62,.32,.1,2.4],[.2,.68,.33,.08,2.4],[-.5,.66,.3,.08,2.4]],()=>0x17191a,12); top=.98;
  } else {
    const yk=key==='yak9';
    wbdHull(B,yk? [[3.75,0,.03,.03],[3.55,0,.14,.14],[3.2,0,.25,.25],[3.0,-.01,.3,.3]] : [[3.72,0,.05,.05],[3.55,0,.16,.16],[3.3,0,.26,.26],[3.05,-.01,.33,.33]],hull(-9),16);
    wbdHull(B,yk? [[3.0,-.02,.31,.33,2.2],[2.2,-.02,.41,.5,2.5],[1.3,-.03,.46,.58,2.5],[.3,-.02,.47,.6,2.3],[-.9,0,.42,.56,2.2],[-2.4,.05,.29,.42],[-3.8,.1,.15,.27],[-4.7,.16,.04,.12]] : [[3.04,-.03,.34,.36,2.2],[2.2,-.05,.43,.54,2.6],[1.2,-.02,.47,.6,2.5],[.2,0,.46,.6,2.3],[-1,.03,.4,.55,2.2],[-2.4,.08,.28,.41],[-3.9,.14,.15,.26],[-5.1,.2,.04,.11]],hull(yk? -.2 : -.28));
    if(yk){ both([[.3,-.44,1.45,2.35,.3],[1.8,-.33,1.32,2.0,.24],[3.7,-.2,1.08,1.45,.16],[4.5,-.14,.86,1.02,.11],[4.86,-.12,.55,.45,.05]]); both([[0,.34,-3.35,1.15,.1],[1.1,.34,-3.5,.9,.08],[1.6,.34,-3.75,.5,.04]]); wbdFoil(B,[[.15,0,-3.2,1.55,.12],[.9,0,-3.62,1.12,.09],[1.3,0,-3.95,.7,.06],[1.45,0,-4.2,.35,.03]],fin,'y',1);
      wbdHull(B,[[2.85,-.38,.2,.12,3],[2.4,-.46,.24,.16,3],[1.7,-.48,.16,.08,2.5]],(x,y,z)=>z>2.75? 0x2a2d2f : lo,12); wbdHull(B,[[.1,-.62,.3,.12,3],[-.4,-.68,.32,.18,3],[-1.3,-.56,.2,.1,2.5]],(x,y,z)=>z>0? 0x2a2d2f : lo,12); }
    else{ both([[.3,-.46,1.32,2.15,.3],[1.6,-.31,1.25,1.88,.25],[3.4,-.11,1.1,1.42,.17],[4.4,0,1.0,1.12,.12],[4.8,.045,.82,.82,.09],[4.97,.06,.55,.4,.04]]); both([[0,.62,-3.95,.98,.09],[1.0,.62,-4.02,.78,.07],[1.45,.62,-4.18,.5,.04]]); wbdFoil(B,[[.2,0,-3.75,1.4,.12],[.9,0,-4.1,1.05,.09],[1.35,0,-4.42,.72,.07],[1.5,0,-4.68,.35,.03]],fin,'y',1);
      wbdHull(B,[[2.75,-.5,.2,.1,3],[2.3,-.6,.24,.15,3],[1.5,-.62,.18,.06,2.5]],(x,y,z)=>z>2.65? 0x2a2d2f : 0xe0b321,12); for(const s of [1,-1]){ wbdHull(B,[[.25,-.5,.42,.1,4,s*1.45],[-.1,-.52,.44,.13,4,s*1.45],[-.7,-.45,.4,.06,4,s*1.45]],(x,y,z)=>z>.2? 0x2a2d2f : lo,12); wbdHull(B,[[1.95,.42,.1,.05,2,s*.24],[1.5,.48,.15,.13,2,s*.24],[.95,.46,.06,.06,2,s*.24]],(x,y,z)=>up(x,z),10); wbdRod(B,.022,[s*.2,.5,1.7],[s*.2,.47,2.5],0x202326,5); } wbdRod(B,.13,[.48,.08,1.45],[.52,.08,1.9],0x5d6568,10); wbdRod(B,.012,[0,.95,-.95],[0,1.35,-1.0],0x33383a,4); }
    for(const s of [1,-1]) for(let i=0;i<6;i++) wbdRod(B,.035,[s*(.33+i*.012),.14,2.6-i*.2],[s*(.47+i*.006),.12,2.48-i*.2],0x2a2320,5);
    // zasunutý podvozok: samostatné diely, vidno ich len pri zemi
    for(const s of [1,-1]){ wbdRod(L,.055,[s*.75,-.4,1.0],[s*1.0,-1.62,1.3],0x8a9296); wbdBox(L,.04,.75,.4,s*.92,-1.0,1.16,lo); wbdWheel(L,s*1.04,-1.62,1.32,.33,.15); } wbdRod(L,.03,[0,-.1,-3.9],[0,-.42,-4.2],0x8a9296); wbdWheel(L,0,-.5,-4.25,.15,.08);
    // rám kabíny
    const F=0x3d4448, z0=yk? .55 : .5, z1=yk? -.95 : -.85, yt=yk? 1.0 : .98; for(const s of [1,-1]){ wbdRod(B,.02,[s*.36,.52,z0+.35],[s*.23,yt,z0-.12],F,4); wbdRod(B,.02,[s*.23,yt,z0-.12],[s*.23,yt,z1],F,4); wbdRod(B,.02,[s*.38,.52,z1],[s*.23,yt,z1],F,4); wbdRod(B,.018,[s*.39,.52,z0-.35],[s*.23,yt,z0-.45],F,4); } wbdRod(B,.02,[-.23,yt,z0-.12],[.23,yt,z0-.12],F,4); wbdRod(B,.02,[-.23,yt,z1],[.23,yt,z1],F,4);
    wbdHull(B,yk? [[-.92,.62,.3,.36,2.4],[-1.4,.55,.26,.3,2.2],[-2.3,.35,.12,.14]] : [[-.84,.62,.3,.36,2.4],[-1.5,.52,.25,.3,2.2],[-2.6,.38,.1,.13]],hull(-9),12); top=.86;
    const gl=new THREE.Mesh(new THREE.BufferGeometry(),wbdGlassMat()), G={ p:[], n:[], c:[] }; wbdLoft(G,[[z0+.36,.37,.53],[z0-.12,.235,yt],[z1,.235,yt]].map(([z,w,h])=>[[-.39,.5,z],[.39,.5,z],[w,h,z],[-w,h,z]]),()=>0xffffff,false,false); wbdGeo(gl.geometry,G); gl.renderOrder=2; gl.userData.noBatch=true; g.add(gl);
  }
  // pilot
  const pz=bi? -.12 : -.2; wbdHull(B,[[pz+.14,top-.02,.05,.07],[pz+.05,top,.12,.15],[pz-.08,top,.12,.15],[pz-.16,top-.02,.05,.07]],(x,y,z)=> z>pz+.06 && y<top? 0xd9a27c : 0x4a3222,10); wbdBox(B,.2,.05,.04,0,top+.02,pz+.13,0x20262a); wbdHull(B,[[pz+.12,top-.33,.2,.16,2.6],[pz-.18,top-.33,.2,.16,2.6]],()=>0x5b4a36,10);
  // znaky
  const mk=[wbdMark.cs,wbdMark.sk,wbdMark.hu,wbdMark.star,wbdMark.num(key==='b534'? '7' : key==='bf109'? '6' : key==='yak9'? '24' : 'V','#f4f4ef',key==='yak9'? '#7a1016' : null),g2=>{ g2.fillStyle='#f4f4f0'; g2.fillRect(2,2,124,62); g2.fillStyle='#cf2027'; g2.fillRect(2,64,124,62); g2.fillStyle='#1d3f94'; g2.beginPath(); g2.moveTo(2,2); g2.lineTo(66,64); g2.lineTo(2,126); g2.closePath(); g2.fill(); }]; D=wbdDecals(mk);
  const k={ b534:0, bf109:1, cr32:2, yak9:3 }[key], wing=(x,yu,yd,z,s)=>{ for(const q of [1,-1]){ D.put(k,[q*x,yu,z],[-s,0,0],[0,0,s]); if(yd!==null) D.put(k,[q*x,yd,z],[s,0,0],[0,0,s]); } }, flank=(i,w,y,z,s)=>{ D.put(i,[w,y,z],[0,0,-s],[0,s,0]); D.put(i,[-w,y,z],[0,0,s],[0,s,0]); };
  if(key==='b534'){ wing(3.7,1.41,null,.72,1.05); for(const q of [1,-1]) D.put(0,[q*3.1,-.44,.18],[.95,0,0],[0,0,.95]); flank(5,.062,.62,-3.95,.62); flank(4,.36,.06,-2.35,.6); }
  else if(key==='cr32'){ wing(3.7,1.41,null,.6,1.15); for(const q of [1,-1]) D.put(2,[q*3.7,1.2,.6],[1.15,0,0],[0,0,1.15]); flank(2,.062,.6,-3.35,.55); flank(4,.33,.05,-2.1,.55); }
  else if(key==='bf109'){ wing(3.4,.02,-.23,.38,1.15); flank(1,.31,.1,-1.85,.62); flank(1,.062,.95,-4.75,.5); flank(4,.41,.14,-1.1,.56); }
  else { for(const q of [1,-1]) D.put(3,[q*3.3,-.31,.35],[1.2,0,0],[0,0,1.2]); flank(3,.3,.08,-2.15,.62); flank(3,.075,.78,-4.02,.5); flank(4,.43,.08,-1.15,.56); }
  const mat=wbdSkin(), body=new THREE.Mesh(wbdGeo(new THREE.BufferGeometry(),B),mat); body.castShadow=true; g.add(body); const dm=D.mesh(); g.add(dm); let gear=null; if(L.p.length){ gear=new THREE.Mesh(wbdGeo(new THREE.BufferGeometry(),L),mat); gear.castShadow=true; g.add(gear); }
  // vrtuľa: listy vidno pri nízkych otáčkach, inak rozmazaný kotúč
  const prop=new THREE.Group(), Q={ p:[], n:[], c:[] }, R=bi? 1.45 : 1.5; for(let i=0;i<P.blades;i++){ const a=i/P.blades*Math.PI*2, c=Math.cos(a), s=Math.sin(a), pt=(r,w,t)=>[[r*c-w*s,r*s+w*c,t],[r*c+w*s,r*s-w*c,-t],[r*c+w*s,r*s-w*c,-t-.03],[r*c-w*s,r*s+w*c,t-.03]]; wbdLoft(Q,[pt(.12,.05,.05),pt(R*.35,.12,.05),pt(R*.75,.11,.025),pt(R,.04,.01)],()=>bi && key==='b534'? 0x6b4a2a : 0x25282b,false); }
  prop.position.z=bi? 3.2 : 3.3; const bl=new THREE.Mesh(wbdGeo(new THREE.BufferGeometry(),Q),mat); prop.add(bl); g.add(prop); const disc=new THREE.Mesh(new THREE.CircleGeometry(R,28),new THREE.MeshBasicMaterial({ color:0x30343a, transparent:true, opacity:.17, depthWrite:false, side:THREE.DoubleSide })); disc.position.z=prop.position.z; disc.renderOrder=2; disc.visible=false; g.add(disc);
  g.traverse(o=>{ if(o.geometry) o.geometry.userData.shared=true; }); body.name='wb'; prop.name='pr'; bl.name='bl'; disc.name='di'; if(gear) gear.name='gr'; WBD.mdl[key]=g; return wbdClone(g);
}
function wbdGeo(g, B){ g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3)); g.computeBoundingSphere(); return g; }
function wbdSkin(){ return WBD.skin||(WBD.skin=Object.assign(new THREE.MeshPhongMaterial({ vertexColors:true, specular:0x2a2d30, shininess:22 }),{ userData:{ shared:true } })); }
function wbdGlassMat(){ return WBD.glass||(WBD.glass=Object.assign(new THREE.MeshPhongMaterial({ color:0xa9c6d4, specular:0xffffff, shininess:90, transparent:true, opacity:.34, depthWrite:false, side:THREE.DoubleSide }),{ userData:{ shared:true } })); }
function wbdClone(src){ const g=src.clone(true), f=n=>g.getObjectByName(n); return { g, body:f('wb'), prop:f('pr'), blades:f('bl'), disc:f('di'), gear:f('gr')||null }; }
function wbdPropStep(M, w, dt, ph){ M.prop.rotation.z=ph; const fast=w>14; M.disc.visible=fast; M.blades.visible=!fast; }

/* ---------- súprava pre hráča ---------- */
function wbdKit(key){
  const M=wbdModel(key), P=WBD_P[key], group=new THREE.Group(), body=new THREE.Group(); group.name=key; group.userData.hist=true; body.add(M.g); body.position.y=P.gear; group.add(body); group.visible=false; scene.add(group);
  return { group, body, wheels:[], steer:[], mats:{}, flame:null, modelFlame:null, pops:null, lights:()=>{}, wr:.33, wx:.96, wz:[1.2,-3.8], hl:3.9, hw:2.3, cam:1.5, colR:1.6, colOffs:[-2.5,0,2.5], M,
    drive:wbdDrive, mesh:wbdMesh, camera:wbdCamera, spawn:()=>wbdRunway(), reset:wbdReset, off(){ wbdSound(false); wbdView(false); }, canLeave:()=>!WBD.gnd? 'Najprv pristaň – drž X (brzda) a zleť nízko nad rovné pole' : WBD.V>2? 'Zastav' : '',
    enter(){ wbdArm(); wbdStand(); wbdAimOn(); }, leave(){ armsAimOn(false); wbdSound(false); wbdView(false); } };
}
const WBD_TIP='PgUp/PgDn plyn · W/S výškovka · A/D krídelká · Q/E smerovka · ľavé tlačidlo strieľa, pravé alebo B zhodí bombu';
function wbdAimOn(){ if(AIM.on) return; armsAimOn(true,WBD_TIP); AIM.y=AIM.p=0; }   // AIM.y a AIM.p sú pri lietadle len pohyb myši od minulej snímky (wbdLook)
function wbdArm(){ const W=WBD; W.key=carKey; W.P=CAR.phys.wbd; W.K=CAR_MODELS[carKey].kit; W.am=W.P.belt.slice(); W.rel=[0,0]; W.cd=[0,0,0]; W.arm=null; W.out=false; W.K.group.visible=true; AIM.lo=-1.35; AIM.hi=1.35; AIM.y=AIM.p=0; W.ly=W.lp=0; W.cq=null; W.hold=false; W.edge=0; }
function wbdStand(){ const W=WBD; W.gnd=true; W.V=0; W.thr=0; W.wr=W.wp=W.wy=0; W.ox=car.x; W.oz=car.z; W.agl=0; car.vx=car.vz=0; W.q.setFromEuler(new THREE.Euler(-.12,Math.PI/2-car.h,0,'YXZ')); W.vd.set(Math.cos(car.h),0,Math.sin(car.h)); }
// letí v danej výške nad terénom v smere car.h
function wbdAir(alt, V){ const W=WBD; wbdArm(); W.gnd=false; W.V=V||W.P.vc; W.thr=1; W.wr=W.wp=W.wy=0; W.prop=0; car.y=groundH(car.x,car.z)+alt; W.agl=alt; W.ox=car.x; W.oz=car.z; W.q.setFromEuler(new THREE.Euler(0,Math.PI/2-car.h,0,'YXZ')); W.vd.set(Math.cos(car.h),0,Math.sin(car.h)); car.vx=W.vd.x*W.V; car.vz=W.vd.z*W.V; wbdAimOn(); wbdView(true); }
// voľná jazda: štart len zo zeme na prahu dráhy v Tekovskom Hrádku (aj po R a po havárii); v misiách a na historickej mape, kde letisko nie je, rovno vo vzduchu
function wbdRunway(){
  const s=!HIST_ON() && !STO.M && letiskoSpawn(); if(!s){ wbdAir(260); return; }
  placeCar(s.x,s.z,s.h); wbdArm(); wbdStand(); wbdAimOn(); WBD.edge=0; showMsg(IS_TOUCH? 'Joystick dopredu pridá plyn, stroj sa po rozbehu odlepí sám' : 'PgUp pridá plyn, PgDn uberie – stroj sa po rozbehu odlepí sám',4500);
}
function wbdReset(){ if(WBD.gnd || WBD.V<WBD.P.vs) wbdRunway(); else WBD.bp=true; }   // R: vo vzduchu bomba, na zemi znova štart
// ďaleký dohľad v dnešnom svete ako pri stíhačke (v historickom ho riadi history.js)
function wbdView(on){ const W=WBD; if(W.view===on) return; W.view=on; if(HIST.on) return; if(!JET.tilesR) qualApply(); TILES.R_LOAD= on? qual().jet : JET.tilesR[0]; TILES.R_KEEP= on? TILES.R_LOAD+300 : JET.tilesR[1]; TILES.R_FULL= on && !IS_TOUCH? 2000 : qualFull(on); if(!on) qualFogBase(); }

/* ---------- let ---------- */
const _wF=new THREE.Vector3(), _wU=new THREE.Vector3(), _wL=new THREE.Vector3(), _wT=new THREE.Vector3(), _wQ=new THREE.Quaternion(), _wE=new THREE.Euler(), _wX=new THREE.Vector3(), WBD_Y=new THREE.Vector3(0,1,0);
function wbdAxes(q){ _wF.set(0,0,1).applyQuaternion(q); _wU.set(0,1,0).applyQuaternion(q); _wL.set(1,0,0).applyQuaternion(q); }
function wbdWrap(a){ return Math.atan2(Math.sin(a),Math.cos(a)); }
function wbdDrive(dt){
  const W=WBD, P=CAR.phys.wbd; if(W.key!==carKey || !W.P) wbdArm(); if(W.out){ W.K.group.visible=false; car.vx=car.vz=0; return; } if(!(Math.hypot(car.x-W.ox,car.z-W.oz)<8+W.V*.2)) wbdStand(); wbdAimOn(); if(AIM.lo!==-1.35){ AIM.lo=-1.35; AIM.hi=1.35; } if(!W.gnd && !W.view) wbdView(true);
  // knipel: sy + = nos hore, sx + = doprava, sz + = smerovka doprava (na mobile je knipel joystick)
  const k=keys, C=(x,a,b)=>Math.max(a,Math.min(b,x)), up=!!(k['ArrowUp']||k['KeyW']||TOUCH.up), dn=!!(k['ArrowDown']||k['KeyS']||TOUCH.down), l=k['ArrowLeft']||k['KeyA'], r=k['ArrowRight']||k['KeyD'], sx= l||r? (r?1:0)-(l?1:0) : TOUCH.steer||0, sz=(k['KeyE']?1:0)-(k['KeyQ']?1:0);
  curRoad=nearestRoad(car.x,car.z); offRoad=false; car.flat=[0,0,0,0]; NITRO.active=false; car.air=false; car.braking=false; wbdAxes(W.q); if(!up) W.hold=false;
  W.boost+=((k['ShiftLeft']||k['ShiftRight']? 1 : 0)-W.boost)*Math.min(1,dt*3); if(k['PageUp']) W.thr=Math.min(1,W.thr+dt*.5); if(k['PageDown']) W.thr=Math.max(0,W.thr-dt*.5);
  if(W.gnd){ wbdGround(dt,P,!!TOUCH.up||W.boost>.5,!!k['KeyX']||!!k['PageDown']&&W.thr<=0,!!TOUCH.down,sx||sz); return; }   // plyn len PgUp / PgDn, W a S sú výškovka; na mobile, kde klávesy nie sú, plyn na zemi ovláda joystick
  // joystick držaný dopredu od rozjazdu (hold) netlačí po odlepení nos k zemi, kým ho pilot nepustí; klapky: X alebo stiahnutý plyn
  const sy=(dn?1:0)-(up && !W.hold? 1 : 0), brk=!!k['KeyX']||W.thr<.05, V=Math.max(1,W.V), vs=P.vs*(brk? .9 : 1), ctl=C((V-vs*.6)/(vs*.9),.12,1), nm=Math.min(P.n,(V/vs)**2), q=Math.min(P.q,9.81*Math.sqrt(Math.max(.03,nm*nm-1))/V), bank=Math.asin(C(_wL.y,-1,1)), lv=!sx && _wU.y>0;
  // náklon sám zatáča ako pri MiG-u v arkáde, pritiahnutie zákrutu zostrí – spolu najviac po medzu preťaženia q
  const tw=C(9.81*Math.tan(C(bank,-1.25,1.25))/Math.max(vs,V),-q,q)*Math.hypot(_wF.x,_wF.z); let ro=sx*P.roll*ctl, pi= sy>0? sy*Math.max(q*.3,q-Math.abs(tw*_wL.y)) : sy*q*.7;
  if(lv && Math.abs(bank)<.24) ro=-bank*1.3*ctl;   // malý náklon krídla samy vyrovnajú, inak by lietadlo stále pomaly zatáčalo
  if(brk && W.agl<8 && !sy && W.V<P.vs*2.3){ pi=C((-2/V-_wF.y)*2.5,-.25,.4); if(lv) ro=-bank*2.5; }   // s klapkami si tesne nad zemou samo sadne
  W.wr+=(ro-W.wr)*Math.min(1,dt*(sx? 7 : 11)); W.wp+=(pi-W.wp)*Math.min(1,dt*(sy? 7 : 11)); W.wy+=(sz*P.yaw*ctl-W.wy)*Math.min(1,dt*(sz? 5 : 9));
  let tn=tw; if(W.edge>0){ W.edge-=dt; tn=C(wbdWrap(Math.atan2(-car.z,-car.x-2500)-Math.atan2(_wF.z,_wF.x))*1.5,-1,1); }   // koniec mapy: samo sa otočí späť
  _wE.set(-W.wp*dt,-W.wy*dt,W.wr*dt); W.q.multiply(_wQ.setFromEuler(_wE)); W.q.premultiply(_wQ.setFromAxisAngle(WBD_Y,-tn*dt)).normalize(); wbdAxes(W.q);
  // energia: ťah klesá s rýchlosťou, odpor rastie s preťažením
  const n=V*(W.wp+tw*_wL.y)/9.81+_wU.y, T=P.pw*(W.thr+(1-W.thr)*W.boost)*(1+.2*W.boost)*(k['KeyX']? .35 : 1)/Math.max(V,P.vs*.75), D=P.k0*V*V*(brk? 3 : 1)+P.k1*n*n/Math.max(400,V*V); W.V=C(V+(T-D-9.81*_wF.y)*dt,8,P.vc*2.2);
  // pád: nos klesá, kým lietadlo znova nenaberie rýchlosť
  const sl=C((vs*1.12-W.V)/(vs*.4),0,1); W.stall+=(sl-W.stall)*Math.min(1,dt*4); if(sl>0){ _wX.crossVectors(_wF,_wT.set(0,-1,0)); if(_wX.lengthSq()>1e-4){ _wQ.setFromAxisAngle(_wX.normalize(),sl*.95*dt); W.q.premultiply(_wQ).normalize(); } wbdAxes(W.q); }
  W.vd.lerp(_wF,Math.min(1,dt*(2.4+W.V*.03))).normalize(); const x0=car.x, y0=car.y, z0=car.z; car.x+=W.vd.x*W.V*dt; car.y+=W.vd.y*W.V*dt-sl*4*dt; car.z+=W.vd.z*W.V*dt; if(car.y>2400) car.y=2400;
  car.vx=W.vd.x*W.V; car.vz=W.vd.z*W.V; car.h=Math.atan2(_wF.z,_wF.x); car.yaw=0; car.steer=0; car.fwd=W.V;
  const g=surfaceH(car.x,car.z,car.y).h; W.agl=car.y-g;
  if(W.agl<=0){ const sink=-W.vd.y*W.V; if(sink<7 && _wU.y>0 && Math.abs(_wL.y)<.42 && _wF.y>-.25 && W.V<P.vs*2.4 && !wbdWater(car.x,car.z)){ W.gnd=true; car.y=g; W.thr=0; W.stall=0; thud(.35); look.shake=Math.max(look.shake||0,.2); showMsg(IS_TOUCH? 'Na zemi – joystick dopredu pridá plyn, dozadu brzdí' : 'Na zemi – PgUp pridá plyn, X brzdí',1800); } else { car.x=x0; car.y=Math.max(y0,g); car.z=z0; wbdCrash(); return; } }
  else if(W.agl<60 && wbdHit()){ car.x=x0; car.y=y0; car.z=z0; wbdCrash(); return; }
  const bx=car.x, bz=car.z; physBorder(); if(bx!==car.x || bz!==car.z) W.edge=1.2; W.ox=car.x; W.oz=car.z;
}
function wbdWater(x, z){ return waterInStream(x,z) || (WORLD.waterAreas||[]).some(w=>w.pts && bboxOf(w)[0]<x && bboxOf(w)[1]>x && bboxOf(w)[2]<z && bboxOf(w)[3]>z && pointInPoly(x,z,w.pts)); }
function wbdGround(dt, P, go, brk, dn, st){
  const W=WBD, dh=st, C=Math.max, run=W.thr>.5 && W.V>P.vs*.7; if(dn && !run) brk=true;   // joystick dozadu brzdí; v rozbehu na plný plyn už nie – pilot ťahá knipel, aby vzlietol
  W.thr=C(0,Math.min(1,W.thr+(go? .9 : brk? -2 : 0)*dt)); const V=W.V, a=P.pw*W.thr/C(V,P.vs*.8)-P.k0*V*V-(V>.05? .5+(brk? 5 : 0) : 0); W.V=C(0,V+a*dt); car.h+=dh*Math.min(.8,W.V*.12)*(W.V>P.vs*.6? .45 : 1)*dt;
  const ux=Math.cos(car.h), uz=Math.sin(car.h), nx=car.x+ux*W.V*dt, nz=car.z+uz*W.V*dt; const h=l39GunHitAt(nx+ux*3.4,car.y+1.6,nz+uz*3.4)||l39GunHitAt(nx-uz*3.6,car.y+2,nz+ux*3.6)||l39GunHitAt(nx+uz*3.6,car.y+2,nz-ux*3.6);
  if(h && h.kind!=='ground'){ if(W.V>9){ wbdCrash(); return; } W.V=0; } else { car.x=nx; car.z=nz; } const g=surfaceH(car.x,car.z,car.y+1).h; if(g-car.y>2.5 && W.V>12){ wbdCrash(); return; } car.y=g; W.agl=0; if(wbdWater(car.x,car.z) && W.V>1){ wbdCrash(); return; }
  const s=(groundH(car.x+ux*3,car.z+uz*3)-groundH(car.x-ux*3,car.z-uz*3))/6, tail=.12*Math.max(0,1-W.V/(P.vs*.6)); _wE.set(-Math.atan(s)-tail,Math.PI/2-car.h,0,'YXZ'); W.q.setFromEuler(_wE); W.vd.set(ux,0,uz); car.vx=ux*W.V; car.vz=uz*W.V; car.fwd=W.V; W.wr=W.wp=W.wy=0; physBorder(); W.ox=car.x; W.oz=car.z;
  if(W.V>P.vs*1.15 && W.thr>.5){ W.gnd=false; if(TOUCH.up) W.thr=1; car.y+=.3; W.q.setFromEuler(_wE.set(-.1,Math.PI/2-car.h,0,'YXZ')); W.vd.set(ux,.07,uz).normalize(); W.hold=!!TOUCH.up; wbdView(true); }
}
function wbdHit(){ const y=car.y+WBD.P.gear; for(const [f,s] of [[3.4,0],[0,4.2],[0,-4.2],[-3.6,0]]){ const h=l39GunHitAt(car.x+_wF.x*f+_wL.x*s,y+_wF.y*f+_wL.y*s,car.z+_wF.z*f+_wL.z*s); if(h && h.kind!=='ground') return true; } return false; }
// zničené v misii: stroj zmizne a neriadi sa, kým sa časť nezačne znova; po zostrele ostane pilot na padáku
function wbdOut(chute){ const W=WBD; W.out=true; W.V=0; W.gnd=true; car.vx=car.vz=0; W.K.group.visible=false; if(chute) wbdChute(car.x,car.y+1,car.z); }
function wbdCrash(){
  const p=new THREE.Vector3(car.x,car.y+1.5,car.z); footBoomFx(p,1.7); look.shake=1; WBD.V=0; car.vx=car.vz=0; if(ARMS.onWreck && ARMS.onWreck('náraz')){ wbdOut(false); return; } wbdRunway(); showMsg('Lietadlo je na kusy – máš nové',2600);
}
function wbdMesh(dt){
  const W=WBD, K=W.K||CAR_MODELS[carKey].kit, P=CAR.phys.wbd, live=state==='drive', w= state==='menu'? 20 : W.gnd? 4+W.thr*30 : 40; W.prop=(W.prop+w*dt)%(Math.PI*2); K.group.position.set(car.x,car.y+ROAD_Y,car.z); K.group.quaternion.identity(); K.body.quaternion.copy(W.q); wbdPropStep(K.M,w,dt,W.prop); if(K.M.gear) K.M.gear.visible=W.gnd || (W.agl<30 && W.V<P.vs*1.9);
  if(live && VHP.hp<55 && (W.tr-=dt)<=0){ W.tr=.05; const f=VHP.hp<28; armsPuff(car.x-_wF.x*2,car.y+P.gear,car.z-_wF.z*2,f? 0x2a2624 : 0x8a8a88,.6,2.8,1.6,.4,f? .7 : .4); }
  if(W.out){ if(W.snd) W.snd[0].g.gain.setTargetAtTime(0,audio.ctx.currentTime,.1); return; } wbdSoundStep(); if(!HIST.on && !W.gnd && scene.fog) histFog(car.y-groundH(car.x,car.z)); if(live) wbdGuns(dt); if(live && IS_TOUCH && (W.sn=(W.sn||0)+1)%6===0) jetSliderHud(W.thr,W.boost>.5);
}

/* ---------- zbrane ---------- */
const _wO=new THREE.Vector3(), _wD=new THREE.Vector3();
function wbdPoint(o, a, b, q){ return o.set(a[0],a[1],a[2]).applyQuaternion(q).add(b); }
// jemná pomoc pri mierení: cieľ tesne pri kruhu (do ~2,5°) – zbrane sa dotiahnu na bod, kde ho strela stretne; vráti smer hlavne
const _wA=new THREE.Vector3(), _wK=new THREE.Vector3();
function wbdAssist(p, v0, own){
  const W=WBD; let b=null, bw=0; for(const T of ARMS.targets){ if(T.off || !T.mk || T.side==='friend' || T.hl<.5) continue; const dx=T.x-p.x, dy=T.y+(T.ht||2)*.45-p.y, dz=T.z-p.z, D=Math.hypot(dx,dy,dz); if(D>(T.mk==='air'? 650 : 800) || D<20) continue; const t=D/(v0+W.V), k=T.v; _wK.set(dx/t-own.x+(k? k.x : 0),dy/t-own.y+4.905*t+(k? k.y : 0),dz/t-own.z+(k? k.z : 0)).normalize(); const c=_wF.dot(_wK), e= T.mk==='air'? .0037 : .0015, w= c<1-e? 0 : Math.min(1,(c-1+e)/(e*.6)); if(w>bw){ bw=w; b=T; _wA.copy(_wK); } }      // pozemný cieľ do 3,1° (naplno do 2°), lietadlo do 4,9° (naplno do 3,1°)
  W.lock=b; return b? _wA.lerp(_wF,1-bw).normalize() : _wA.copy(_wF);
}
function wbdGuns(dt){
  const W=WBD, P=W.P, p=_wX.set(car.x,car.y+P.gear,car.z); for(let i=0;i<3;i++) W.cd[i]-=dt; for(let i=0;i<2;i++) if(W.rel[i]>0 && (W.rel[i]-=dt)<=0) W.am[i]=P.belt[i];
  wbdAxes(W.q); if(!W.gnd) W.dir=(W.dir||new THREE.Vector3()).copy(wbdAssist(p,P.cannon? 760 : 780,_wK.copy(W.vd).multiplyScalar(W.V).clone())); else W.lock=null;
  W.fire=!W.gnd && !!(AIM.fire||keys['Space']||keys['KeyV']); if(W.fire && W.rel[0]<=0 && W.am[0]>0){ const base=p.clone(), own=W.vd.clone().multiplyScalar(W.V), d=_wD.copy(W.dir||_wF);
    if(W.cd[0]<=0){ W.cd[0]=.055; const G=P.guns[W.side++%P.guns.length]; wbdPoint(_wO,G,base,W.q); armsFire({ x:_wO.x, y:_wO.y, z:_wO.z, d, v:780, vel:own, dmg:P.cannon? 1.7 : 1.35, spr:.0045, life:1.7, col:0xffd890, len:16 }); armsFlash(_wO.x+_wF.x*.6,_wO.y+_wF.y*.6,_wO.z+_wF.z*.6,.55,.04); W.am[0]--; if(W.side%2) armsSound('mg',car.x,car.z,.8); }
    if(P.cannon && W.cd[1]<=0){ W.cd[1]=.14; wbdPoint(_wO,P.cannon,base,W.q); armsFire({ x:_wO.x, y:_wO.y, z:_wO.z, d, v:740, vel:own, dmg:7, blast:2.2, spr:.004, life:1.8, col:0xff9a50, len:18, kind:'shell' }); armsSound('bmg',car.x,car.z,1); W.am[0]-=1; }
    if(W.am[0]<=0) W.rel[0]=P.relT[0]; }
  const bk=AIM.zoom||keys['KeyB']||W.bp; if(bk && !W.zp && !W.gnd && !W.arm) wbdBombKey(); if(W.arm) wbdBombWait(dt); W.zp=!!bk; W.bp=false;
  armsHud('Guľomet '+(W.rel[0]>0? 'nabíjam '+Math.ceil(W.rel[0])+' s' : W.am[0])+' · bomba '+(W.rel[1]>0? 'nové o '+Math.ceil(W.rel[1])+' s' : W.am[1]+'× '+P.bomb.name)+' · výška '+Math.max(0,Math.round(W.agl))+' m'+(W.gnd? IS_TOUCH? '' : ' · PgUp / PgDn plyn '+Math.round(W.thr*100)+' %, X brzda' : W.thr<.99? ' · plyn '+Math.round(W.thr*100)+' %' : ''));
}
function wbdBombMesh(k){ if(!WBD.bg){ const B={ p:[], n:[], c:[] }; wbdHull(B,[[.62,0,.02,.02],[.5,0,.09,.09],[.2,0,.13,.13],[-.2,0,.11,.11],[-.5,0,.04,.04]],()=>0x4a5145,10); wbdBox(B,.3,.012,.24,0,0,-.52,0x3a4038); wbdBox(B,.012,.3,.24,0,0,-.52,0x3a4038); WBD.bg=wbdGeo(new THREE.BufferGeometry(),B); WBD.bg.userData.shared=true; } const m=new THREE.Mesh(WBD.bg,wbdSkin()); m.scale.setScalar(k); return m; }
// pomoc pri bombách: keď je pozemný cieľ na dráhe tesne za miestom dopadu, bomba počká na správny okamih (najviac 1,1 s)
function wbdBombTo(T, I){ const W=WBD, l=Math.hypot(W.vd.x,W.vd.z)||1, dx=T.x+(T.vx||0)*I.t-I.x, dz=T.z+(T.vz||0)*I.t-I.z; return [(dx*W.vd.x+dz*W.vd.z)/l,Math.abs(dz*W.vd.x-dx*W.vd.z)/l]; }
function wbdBombKey(){ const W=WBD, I=W.am[1]>0 && W.rel[1]<=0? wbdImpact(_wX) : null; let b=null, bd=W.V*.95; if(I) for(const T of ARMS.targets){ if(T.off || T.side!=='enemy' || T.mk==='air' || T.hl<.5) continue; const [al,cr]=wbdBombTo(T,I); if(al>2 && al<bd && cr<13){ bd=al; b=T; } } if(b) W.arm={ T:b, t:1.1 }; else wbdBomb(); }
function wbdBombWait(dt){ const W=WBD, A=W.arm, I=W.gnd? null : wbdImpact(_wX); A.t-=dt; if(I && A.t>0 && ARMS.targets.has(A.T) && wbdBombTo(A.T,I)[0]>W.V*dt*.6) return; W.arm=null; if(!W.gnd) wbdBomb(); }
function wbdBomb(){
  const W=WBD, P=W.P, b=P.bomb; if(W.rel[1]>0 || W.am[1]<=0){ showMsg('Bomby ešte nie sú',700); return; } wbdAxes(W.q); const s=(W.am[1]%2? 1 : -1)*1.6; W.am[1]--; const o={ x:car.x+_wL.x*s, y:car.y+P.gear-.8, z:car.z+_wL.z*s }; armsFire({ ...o, d:W.vd.clone(), v:W.V, g:9.81, dmg:b.dmg, blast:b.blast, kind:'bomb', mesh:wbdBombMesh(b.m), trace:false, life:25, safe:.12 }); thud(.18); if(W.am[1]<=0){ W.rel[1]=P.relT[1]; if(W.onEmpty) W.onEmpty(); }
}
// kde bomba dopadne, keby sa pustila teraz
function wbdImpact(out){ const W=WBD; let x=car.x, y=car.y+W.P.gear-.8, z=car.z, vy=W.vd.y*W.V; const vx=W.vd.x*W.V, vz=W.vd.z*W.V, h=.08; for(let t=0;t<14;t+=h){ vy-=9.81*h; x+=vx*h; y+=vy*h; z+=vz*h; const g=groundH(x,z); if(y<=g){ out.t=t; return out.set(x,g+.3,z); } } return null; }

/* ---------- kamera a zameriavač ---------- */
// rozhliadanie: myš (na mobile prst) pootočí kameru okolo lietadla a po chvíli sa vráti za chvost; drobný pohyb ruky pri streľbe sa neráta
function wbdLook(dt){
  const W=WBD; armsAimStep(dt); if(Math.abs(AIM.y)+Math.abs(AIM.p)>1e-4 || look.drag) W.lt=0; else W.lt+=dt; W.ly=wbdWrap(W.ly+AIM.y); W.lp=Math.max(-1.2,Math.min(1.2,W.lp+AIM.p)); AIM.y=AIM.p=0; if(W.lt>.9){ const k=Math.exp(-dt*3.2); W.ly*=k; W.lp*=k; }
}
const _wcF=new THREE.Vector3(), _wcU=new THREE.Vector3(), _wcM=new THREE.Matrix4(), _wcQ=new THREE.Quaternion(), WBD_O=new THREE.Vector3(), wbdDead=a=>Math.sign(a)*Math.max(0,Math.abs(a)-.07);
// kamera za chvostom: pozerá v smere nosa s malým oneskorením a z tretiny sa nakláňa s krídlami. V strmom lete sa drží lietadla a ostane tak, kým nie je
// znova hlavou hore – inak by sa obraz v lopingu dvakrát pretočil
function wbdCamera(dt){
  wbdLook(dt); const W=WBD, P=CAR.phys.wbd, R=(W.gnd? 13 : 15)*look.zoom*(camera.aspect<1? 1.5 : 1), now=performance.now(), snap=!W.cq || now-W.ct>400; wbdAxes(W.q); if(Math.abs(_wF.y)>.7) W.steep=true; else if(_wU.y>.3 || W.gnd) W.steep=false; W.ck= snap? .35 : W.ck+((W.gnd? 0 : W.steep? 1 : .35)-W.ck)*Math.min(1,dt*4);
  if(W.gnd) _wcF.set(Math.cos(car.h),-.03,Math.sin(car.h)); else _wcF.copy(_wF); _wcU.copy(WBD_Y).lerp(_wU,W.ck); _wcQ.setFromRotationMatrix(_wcM.lookAt(WBD_O,_wcF,_wcU)); if(snap) W.cq=(W.cq||new THREE.Quaternion()).copy(_wcQ); else W.cq.slerp(_wcQ,Math.min(1-Math.exp(-dt*7),5*dt/Math.max(.01,W.cq.angleTo(_wcQ)))); W.ct=now;
  _wcQ.setFromEuler(_wE.set(wbdDead(W.lp),-wbdDead(W.ly),0,'YXZ')); camera.quaternion.copy(W.cq).multiply(_wcQ); _wE.order='XYZ'; const f=_wcF.set(0,0,-1).applyQuaternion(camera.quaternion), u=_wcU.set(0,1,0).applyQuaternion(camera.quaternion), x=car.x-f.x*R+u.x*3.1, z=car.z-f.z*R+u.z*3.1, y=Math.max(car.y+P.gear-f.y*R+u.y*3.1,groundH(x,z)+1.2);
  camPos.set(x,y,z); camera.up.set(0,1,0); camera.position.copy(camPos); lookPos.set(x+f.x*20,y+f.y*20,z+f.z*20); if(look.shake>0){ const s=look.shake*.5; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.6); }
  const fv=62+Math.max(0,W.V-P.vc)*.12+W.boost*2.5; if(Math.abs(camera.fov-fv)>.05){ camera.fov+=(fv-camera.fov)*Math.min(1,dt*4); camera.updateProjectionMatrix(); } camSun(car.x,W.agl<70? car.y-W.agl*.5 : car.y-W.agl,car.z); if(state==='drive') wbdHudDraw();
}
const _wV=new THREE.Vector3();
function wbdHudOff(){ const H=WBD.hud; if(H && H.on){ H.on=false; H.g.setTransform(1,0,0,1,0,0); H.g.clearRect(0,0,H.cv.width,H.cv.height); } }
function wbdTick(){ const on=wbdOn() && state==='drive'; if(WBD.cls!==on){ WBD.cls=on; document.body.classList.toggle('wbdfly',on); } if(WBD.hud && WBD.hud.on && !(wbdOn() && state==='drive')) wbdHudOff(); if(AIM.lo===-1.35 && !wbdOn()){ AIM.lo=-.6; AIM.hi=1.1; } }   // z vehUpdate každú snímku
function wbdHudDraw(){
  let H=WBD.hud; if(!H){ const cv=document.createElement('canvas'); cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'; document.body.appendChild(cv); H=WBD.hud={ cv, g:cv.getContext('2d'), on:false }; } const W=innerWidth, h=innerHeight, d=Math.min(1.5,devicePixelRatio||1), g=H.g, B=WBD; if(H.cv.width!==Math.round(W*d) || H.cv.height!==Math.round(h*d)){ H.cv.width=Math.round(W*d); H.cv.height=Math.round(h*d); } H.on=true; g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,h); if(B.gnd) return;
  camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); const pr=v=>{ v.project(camera); return v.z<1? [(v.x+1)*W/2,(1-v.y)*h/2] : null; }; wbdAxes(B.q); const P=_wV.set(car.x,car.y+B.P.gear,car.z).clone();
  // kam mieria zbrane
  const G=pr(_wV.copy(P).addScaledVector(_wF,420)); if(G){ g.strokeStyle='rgba(20,24,20,.55)'; g.lineWidth=4; g.beginPath(); g.arc(G[0],G[1],15,0,7); g.stroke(); g.strokeStyle=B.lock? '#ff5a3c' : '#ffe9a8'; g.lineWidth=B.lock? 2.6 : 1.8; g.beginPath(); g.arc(G[0],G[1],15,0,7); for(const [a,b] of [[1,0],[-1,0],[0,-1]]){ g.moveTo(G[0]+a*15,G[1]+b*15); g.lineTo(G[0]+a*23,G[1]+b*23); } g.stroke(); g.fillStyle='#ffe9a8'; g.fillRect(G[0]-1.2,G[1]-1.2,2.4,2.4); }
  // dopad bomby
  if(B.am[1]>0 && B.rel[1]<=0 && B.vd.y<.2){ const I=wbdImpact(_wX), q=I && pr(_wV.copy(I)); if(q && q[0]>-50 && q[0]<W+50 && q[1]<h+50){ g.strokeStyle=B.arm? '#ffe04a' : 'rgba(255,120,80,.95)'; g.lineWidth=B.arm? 3 : 2; g.beginPath(); g.moveTo(q[0]-8,q[1]-8); g.lineTo(q[0]+8,q[1]+8); g.moveTo(q[0]+8,q[1]-8); g.lineTo(q[0]-8,q[1]+8); g.stroke(); g.beginPath(); g.ellipse(q[0],q[1],15,8,0,0,7); g.stroke(); } }
  // ciele: lietadlá v rámčeku s predsadením, pozemné malým trojuholníkom
  g.textAlign='center'; g.textBaseline='top'; g.font='700 11px Barlow, Segoe UI, sans-serif'; let far=null, fd=1e9, pri=false, fin=false; for(const T of ARMS.targets){ if(T.off || !T.mk) continue; const D=Math.hypot(T.x-P.x,T.y-P.y,T.z-P.z), own=T.side==='friend', air=T.mk==='air', q=pr(_wV.set(T.x,T.y+(T.ht||2)*(air? .5 : 1.6),T.z)); if(!own && (T.pri && !pri || D<fd && !!T.pri===pri)){ pri=!!T.pri; fd=D; far=T; fin=!!q && q[0]>=0 && q[0]<=W && q[1]>=0 && q[1]<=h; } if(!q || D>(air? 3200 : 2300)) continue; const c=own? '#7fd4ff' : air? '#ff6a4d' : T.mkc||'#ffc04d';
    if(air){ const s=Math.max(9,Math.min(26,4200/D)); g.strokeStyle=c; g.lineWidth=1.8; g.beginPath(); for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ g.moveTo(q[0]+a*s,q[1]+b*s-b*s*.5); g.lineTo(q[0]+a*s,q[1]+b*s); g.lineTo(q[0]+a*s-a*s*.5,q[1]+b*s); } g.stroke(); g.fillStyle=c; g.fillText(T.name? T.name+' '+Math.round(D/10)*10+' m' : Math.round(D/10)*10+' m',q[0],q[1]+s+3); if(!own && T.v && D<700){ const t=D/800, L=pr(_wV.set(T.x+T.v.x*t,T.y+1+T.v.y*t,T.z+T.v.z*t)); if(L){ g.fillStyle='rgba(255,90,60,.95)'; g.beginPath(); g.arc(L[0],L[1],3.6,0,7); g.fill(); } } }
    else { g.fillStyle=c; g.beginPath(); g.moveTo(q[0],q[1]); g.lineTo(q[0]-5,q[1]-8); g.lineTo(q[0]+5,q[1]-8); g.closePath(); g.fill(); if(T.name && (T===B.lock || own && D<900 || T.hl<.5)){ g.fillStyle='rgba(255,255,255,.92)'; g.fillText(T.name,q[0],q[1]-23); } } }
  // šípka na najbližší cieľ mimo obrazu
  if(far && !fin){ _wV.set(far.x-P.x,far.y-P.y,far.z-P.z).applyQuaternion(_wQ.copy(camera.quaternion).invert()); const a=Math.atan2(-_wV.y,_wV.x), R=Math.min(W,h)*.36, x=W/2+Math.cos(a)*R*1.25, y=h/2+Math.sin(a)*R; g.save(); g.translate(x,y); g.rotate(a); g.fillStyle=far.mk==='air'? '#ff6a4d' : '#ffc04d'; g.beginPath(); g.moveTo(15,0); g.lineTo(-7,-9); g.lineTo(-2,0); g.lineTo(-7,9); g.closePath(); g.fill(); g.restore(); g.fillStyle='rgba(255,255,255,.9)'; g.fillText(fd>950? (fd/1000).toFixed(1).replace('.',',')+' km' : Math.round(fd/10)*10+' m',x,y+13); }
  if(B.stall>.25){ g.font='800 20px Barlow, Segoe UI, sans-serif'; g.fillStyle=performance.now()%400<240? '#ff5a4a' : '#ffd0c0'; g.fillText('PÁDOVÁ RÝCHLOSŤ – NOS DOLE'+(IS_TOUCH? '' : ' (W)'),W/2,h*.3); } else if(B.agl<45 && B.vd.y<-.22 && B.agl/Math.max(1,-B.vd.y*B.V)<2){ g.font='800 20px Barlow, Segoe UI, sans-serif'; g.fillStyle='#ff5a4a'; g.fillText('ZEM! PRITIAHNI'+(IS_TOUCH? '' : ' (S)'),W/2,h*.3); }
}

/* ---------- zvuk vrtuľového motora ---------- */
function wbdBuf(c){ if(WBD.buf) return WBD.buf; const sr=c.sampleRate, b=c.createBuffer(1,sr,sr), d=b.getChannelData(0); let l=0; for(let i=0;i<sr;i++){ const t=i/sr*Math.PI*2; let v=0; for(let k=1;k<9;k++) v+=Math.sin(t*58*k+k*k*.7)/Math.pow(k,.75); for(let k=1;k<5;k++) v+=.55*Math.sin(t*116*k+k)/k+.3*Math.sin(t*29*k+k*2)/k; l+=((Math.random()*2-1)-l)*.35; d[i]=(v*.16+l*.5*(.6+.4*Math.sin(t*58)))*.6; } for(let i=0;i<400;i++){ const k=i/400; d[i]=d[i]*k+d[sr-400+i]*(1-k); } return WBD.buf=b; }
function wbdNode(){ const c=audio.ctx, s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=wbdBuf(c); s.loop=true; s.loopEnd=1-400/c.sampleRate; f.type='lowpass'; f.frequency.value=1500; g.gain.value=0; s.connect(f); f.connect(g); g.connect(audio.master); s.start(); return { s, f, g }; }
function wbdSound(on){ const W=WBD; if(on && !W.snd && audio.ctx) W.snd=[wbdNode(),wbdNode()]; else if(!on && W.snd){ for(const N of W.snd){ N.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.25); N.s.stop(audio.ctx.currentTime+1.4); } W.snd=null; } }
function wbdSoundStep(){
  const W=WBD, on=state==='drive' && wbdOn() || state==='cine' && wbdOn(); if(on && !W.snd) wbdSound(true); if(!W.snd) return; if(state==='menu'){ wbdSound(false); return; } const t=audio.ctx.currentTime, P=W.P||CAR.phys.wbd, N=W.snd[0], mute=audio.muted || !on, cv=state==='cine'? .4 : 1, k=.55+.4*W.thr+.12*W.boost+.12*Math.max(-1,Math.min(1.5,(W.V-P.vc)/P.vc));
  N.s.playbackRate.setTargetAtTime(Math.max(.35,k*(P.cannon? 1.12 : .95)),t,.12); N.f.frequency.setTargetAtTime(900+1100*W.thr,t,.2); N.g.gain.setTargetAtTime(mute? 0 : (.2+.12*W.thr)*cv,t,.12);
  // najbližšie cudzie lietadlo počuť pri prelete
  let d=1e9, B=null; for(const E of W.foes){ if(E.dead) continue; const q=Math.hypot(E.x-camera.position.x,E.y-camera.position.y,E.z-camera.position.z); if(q<d){ d=q; B=E; } } const M=W.snd[1], v= B? Math.max(0,1-d/650) : 0; M.g.gain.setTargetAtTime(mute? 0 : v*v*.3,t,.1); if(B){ const vr=(B.v.x*(car.x-B.x)+B.v.y*(car.y-B.y)+B.v.z*(car.z-B.z))/(d||1); M.s.playbackRate.setTargetAtTime(1.02*340/(340-Math.max(-150,Math.min(150,vr))),t,.08); }
}

/* ---------- cudzie lietadlá ---------- */
/* o: { key, x, y, z, h, side:'enemy'|'friend', hp, skill 0–1, name, tgt() → bod, ktorý má napadnúť (inak hráč), path } */
function wbdFoe(o){
  const P=WBD_P[o.key], M=wbdModel(o.key), E={ key:o.key, dmg:o.dmg||2.4, M, P, x:o.x, y:o.y, z:o.z, d:new THREE.Vector3(Math.cos(o.h),0,Math.sin(o.h)), v:new THREE.Vector3(), V:P.vc*(o.vk||.92), h:o.h, bank:0, hp:o.hp||14, side:o.side||'enemy', skill:o.skill===undefined? .5 : o.skill, name:o.name||'', st:o.st||'hunt', t:0, brk:0, bx:0, by:0, cd:0, burst:0, ph:Math.random()*6, dead:false, tgt:o.tgt||null, on:o.on||{} };
  M.g.userData.hist=true; scene.add(M.g); if(M.gear) M.gear.visible=false; E.T={ x:E.x, y:E.y-1, z:E.z, h:o.h, hl:4, hw:4.4, ht:2.4, side:E.side, mk:'air', name:E.name, v:E.v, hit:(dmg,at,dir,R)=>{ E.hp-=dmg; armsPuff(at.x,at.y,at.z,0x9a9a96,.4,1.6,.5,.4,.6); if(R && R.own==='player' && E.st==='hunt' && E.brk<=0 && Math.random()<.35+E.skill*.4) wbdFoeBreak(E); if(E.hp<=0 && !E.dead) wbdFoeDown(E); } }; ARMS.targets.add(E.T); WBD.foes.push(E); wbdFoePose(E,0); return E;
}
function wbdFoeBreak(E){ E.brk=1.8+Math.random()*2; E.bx=(Math.random()<.5? -1 : 1)*(1+Math.random()*.5); E.by=(Math.random()-.4)*.9; }
function wbdFoeDown(E){ E.dead=true; E.st='fall'; E.t=0; ARMS.targets.delete(E.T); ARMS.kills++; armsFlash(E.x,E.y,E.z,5,.12); for(let i=0;i<4;i++) armsPuff(E.x,E.y,E.z,0xffa040,1,4,.6,.5,.9); jetSfx('boom',Math.max(.1,.5-Math.hypot(E.x-car.x,E.z-car.z)/1600)); if(Math.random()<.75) wbdChute(E.x,E.y+2,E.z); if(E.on.down) E.on.down(E); }
// pilot na padáku
function wbdChute(x, y, z){ const B={ p:[], n:[], c:[] }, R=[]; for(let k=0;k<5;k++){ const a=k/4*1.35+.08, o=[]; for(let i=0;i<12;i++){ const t=i/12*Math.PI*2; o.push([Math.cos(t)*Math.sin(a)*2.6,Math.cos(a)*2.2+4,Math.sin(t)*Math.sin(a)*2.6]); } R.push(o); } wbdLoft(B,R,()=>0xf1ece0,true,false); for(let i=0;i<4;i++){ const t=i/4*Math.PI*2+.4; wbdRod(B,.02,[Math.cos(t)*2.4,4.4,Math.sin(t)*2.4],[0,1.5,0],0xd8d2c4,3); } wbdBox(B,.42,.95,.3,0,.8,0,0x5b4a36); wbdBox(B,.26,.28,.26,0,1.45,0,0x4a3222);
  const m=new THREE.Mesh(wbdGeo(new THREE.BufferGeometry(),B),wbdChuteMat()); m.position.set(x,y,z); m.userData.hist=true; scene.add(m); WBD.chutes.push({ m, t:0, a:Math.random()*6 }); }
function wbdChuteMat(){ return WBD.cm||(WBD.cm=Object.assign(new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }),{ userData:{ shared:true } })); }
const _wP=new THREE.Vector3(), _wG=new THREE.Vector3(), _wH=new THREE.Vector3(), _wM=new THREE.Matrix4();
function wbdFoeStep(E, dt){
  E.t+=dt; E.ph+=dt*40; const g=groundH(E.x,E.z);
  if(E.st==='fall'){ E.d.y-=dt*.55; E.d.normalize(); E.V=Math.min(150,E.V+dt*14); E.bank+=dt*(2+E.bx); E.x+=E.d.x*E.V*dt; E.y+=E.d.y*E.V*dt; E.z+=E.d.z*E.V*dt; if((E.sm=(E.sm||0)-dt)<=0){ E.sm=.045; armsPuff(E.x,E.y,E.z,0x24201e,1.2,4.5,2.4,.8,.75); if(Math.random()<.5) armsPuff(E.x,E.y,E.z,0xff8a30,.8,2.2,.35,.4,.9); } if(E.y<g+1){ footBoomFx(new THREE.Vector3(E.x,g+1,E.z),1.8); wbdFoeFree(E); return; } wbdFoePose(E,dt); return; }
  // cieľ: bod vpredu pred hráčom, pri úhybe bočný smer
  const T=E.tgt? E.tgt(E) : { x:car.x, y:car.y+1.8, z:car.z, v:{ x:car.vx, y:WBD.vd.y*WBD.V, z:car.vz } }; let want=_wG; const px=T.x-E.x, py=T.y-E.y, pz=T.z-E.z, D=Math.hypot(px,py,pz)||1, lead=T.v? Math.min(1.1,D/760) : 0; want.set(px+(T.v? T.v.x*lead : 0),py+(T.v? T.v.y*lead : 0),pz+(T.v? T.v.z*lead : 0)).normalize(); const aim=want.dot(E.d);
  if(!E.tgt && E.brk<=0){ wbdAxes(WBD.q); const on=-(_wF.x*px+_wF.y*py+_wF.z*pz)/D; if(on>.965 && D<520 && Math.random()<dt*(.5+E.skill*1.3)) wbdFoeBreak(E); else if(D<120 && aim>.2) wbdFoeBreak(E); }
  if(E.brk>0){ E.brk-=dt; const a=Math.atan2(E.d.z,E.d.x)+E.bx*.9; want.set(Math.cos(a),E.by*.4,Math.sin(a)).normalize(); }
  // dlhé krúženie bez výstrelu: po chvíli z kruhu odletí rovno (kto krúžil za ním, dostane šancu), inak by sa točili donekonečna
  if(E.st==='hunt' && !E.tgt && E.brk<=0){ if(E.ext>0){ E.ext-=dt; want.set(Math.cos(E.exh),.05,Math.sin(E.exh)).normalize(); } else if(D<1100 && aim<.7){ if((E.cir=(E.cir||0)+dt)>9+4*E.skill){ E.cir=0; E.ext=4+Math.random()*2; E.exh=Math.atan2(E.d.z,E.d.x); } } else E.cir=Math.max(0,(E.cir||0)-dt*2); }
  if(E.st==='away'){ want.set(Math.cos(E.h0||0),.12,Math.sin(E.h0||0)).normalize(); }
  const lo=Math.max(g,groundH(E.x+E.d.x*E.V*2.2,E.z+E.d.z*E.V*2.2)), al=E.y-lo; if(al<75) want.y=Math.max(want.y,(75-al)*.012); else if(al>900) want.y=Math.min(want.y,-.1); want.normalize();
  const a0=Math.atan2(E.d.z,E.d.x), rate=E.P.q*(.5+.4*E.skill), dot=Math.max(-1,Math.min(1,want.dot(E.d))), an=Math.acos(dot); if(an>1e-4){ _wH.crossVectors(E.d,want); if(_wH.lengthSq()<1e-8) _wH.set(0,1,0); _wQ.setFromAxisAngle(_wH.normalize(),Math.min(an,rate*dt)); E.d.applyQuaternion(_wQ).normalize(); }
  const tr=wbdWrap(Math.atan2(E.d.z,E.d.x)-a0)/Math.max(dt,1e-4); E.bank+=(Math.max(-1.35,Math.min(1.35,Math.atan(tr*E.V/9.81)))-E.bank)*Math.min(1,dt*3.2); E.v.copy(E.d).multiplyScalar(E.V); E.x+=E.v.x*dt; E.y+=E.v.y*dt; E.z+=E.v.z*dt; if(E.y<g+12) E.y=g+12;
  // krátke dávky, keď je cieľ pred nosom
  E.cd-=dt; if(E.side==='enemy' && E.brk<=0 && E.cd<=0 && state==='drive'){ if(E.burst>0){ E.burst--; E.cd=E.burst? .075 : 1.5-.8*E.skill; const G=E.P.guns[E.burst%E.P.guns.length]; wbdPoint(_wO,G,_wP.set(E.x,E.y,E.z),E.M.g.quaternion); armsFire({ x:_wO.x, y:_wO.y, z:_wO.z, d:want, v:760, vel:E.v.clone(), dmg:1, car:E.dmg, own:'enemy', spr:.03-.014*E.skill, life:1.3, col:E.key==='yak9'? 0x9dff90 : 0xffb0a0, len:14, who:E.name||'stíhačka' }); if(E.burst%2) armsSound('mg',E.x,E.z,.9); } else if(aim>.985 && D<430) E.burst=8+(E.skill*10|0); }
  if(E.hp<6 && (E.sm=(E.sm||0)-dt)<=0){ E.sm=.07; armsPuff(E.x-E.d.x*2,E.y,E.z-E.d.z*2,0x6a6865,.5,2.4,1.4,.4,.55); }
  Object.assign(E.T,{ x:E.x, y:E.y-1.2, z:E.z, h:Math.atan2(E.d.z,E.d.x) }); wbdFoePose(E,dt);
}
function wbdFoePose(E, dt){ const g=E.M.g; g.position.set(E.x,E.y,E.z); _wH.set(0,1,0); if(Math.abs(E.d.y)>.98) _wH.set(Math.cos(E.h),0,Math.sin(E.h)); _wM.lookAt(E.d,_wP.set(0,0,0),_wH); g.quaternion.setFromRotationMatrix(_wM); _wQ.setFromAxisAngle(_wP.set(0,0,1),E.bank); g.quaternion.multiply(_wQ); wbdPropStep(E.M,E.dead? 6 : 40,dt,E.ph%6.283); }
function wbdFoeFree(E){ const i=WBD.foes.indexOf(E); if(i>=0) WBD.foes.splice(i,1); ARMS.targets.delete(E.T); if(E.M.g.parent) E.M.g.parent.remove(E.M.g); E.gone=true; }
function wbdFoesClear(){ for(const E of WBD.foes.slice()) wbdFoeFree(E); for(const c of WBD.chutes) if(c.m.parent){ c.m.parent.remove(c.m); c.m.geometry.dispose(); } WBD.chutes.length=0; }
function wbdFoesUpdate(dt){
  if(state==='drive' || state==='cine') for(const E of WBD.foes.slice()) wbdFoeStep(E,dt);
  for(const c of WBD.chutes.slice()){ c.t+=dt; const p=c.m.position, g=groundH(p.x,p.z); if(p.y>g){ p.y-=5.2*dt; p.x+=Math.cos(c.a)*1.2*dt; p.z+=Math.sin(c.a)*1.2*dt; c.m.rotation.set(Math.sin(c.t*1.3)*.12,0,Math.cos(c.t*1.1)*.12); } else if((c.g=(c.g||0)+dt)>8){ c.m.parent.remove(c.m); c.m.geometry.dispose(); WBD.chutes.splice(WBD.chutes.indexOf(c),1); } }
}
