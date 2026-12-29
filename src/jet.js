'use strict';
// Levice 3D – stíhačka MiG-29 (štart na letisku Tekovský Hrádok): jednoduchý model v slovenskej digitálnej kamufláži
// (3 odtiene sivej v štvorčekoch, nízkoviditeľné štátne znaky, číslo 0921 podľa fotky), arkádový let.
// Ovládanie: PgUp/PgDn plyn, Shift forsáž, W/S alebo ↑/↓ výškovka (nos dole/hore, ako knipel), ←/→ alebo A/D náklon,
// Q/E smerovka (na zemi predné koleso),
// Ctrl / B brzdy, medzerník zámok navádzanej rakety (jet-lock.js), G podvozok, R raketa, C pohľad dozadu. Dotyk: joystick = knipel, NITRO = forsáž, RUČNÁ = brzdy, plyn sám.
// Model: predok +z, hore +y, vpravo −x; počiatok 2 m nad zemou pri vysunutom podvozku (kolesá na y = −2).
const JET={ navMode:1, landMode:2, arcade:(()=>{ try{ return localStorage.getItem('levice3dJetArcade')!=='0'; }catch(e){ return true; } })(),   /* predvolená arkáda, kým hráč nezvolí simuláciu (X) */ surf:[], nozzles:[], cs:{ p:0, r:0, y:0 }, nozR:.46, on:false, built:false, type:'mig', lim:null,   /* 'mig' | 'l39' – L-39 Albatros (src/l39.js) zdieľa tento stav, kameru, zvuk aj HUD; lim = medze výstrah */ group:null, pos:new THREE.Vector3(), q:new THREE.Quaternion(), V:0, thr:0, ab:false, gear:true, ground:true,
  sink:0, crashT:0, gearH:2.0, cam:new THREE.Vector3(), camUp:new THREE.Vector3(0,1,0), flames:[], gearParts:[], lights:[] };
// výkony ako skutočný MiG-29 pri zemi (2 × RD-33: 2 × 50 kN, s forsážou 2 × 81 kN, ~15 t): odlepenie ~260 km/h (zdvihnutie
// predného kolesa ~240), plný plyn ~1 080 km/h (M 0,88), s forsážou ~1 500 km/h (M 1,22); rozbeh motora ~3 s (m/s)
const JET_VS=72, JET_VROT=67, JET_VMAX=300, JET_VAB=417, JET_MACH=343;
const JET_TMIL=6.7, JET_TAB=10.8;   // ťah / hmotnosť pri nulovej rýchlosti (m/s²): plný plyn, forsáž
// odpor: k·v²·(1 + vlnový odpor okolo M 1); ťah rastie s rýchlosťou (náporový efekt) – koeficienty spočítané tak,
// aby sa ťah a odpor vyrovnali pri JET_VMAX (plný plyn) a pri JET_VAB (forsáž)
const JET_RAM_MIL=.0012, JET_WAVE=.9;
function jetWave(M){ const t=Math.max(0,Math.min(1,(M-.85)/.2)); return JET_WAVE*t*t*(3-2*t); }
const JET_KD=JET_TMIL*(1+JET_RAM_MIL*JET_VMAX)/(JET_VMAX*JET_VMAX*(1+jetWave(JET_VMAX/JET_MACH)));
const JET_RAM_AB=(JET_KD*JET_VAB*JET_VAB*(1+jetWave(JET_VAB/JET_MACH))/JET_TAB-1)/JET_VAB;
const JET_KI=.96/JET_KD;   // indukovaný odpor: min. celkový odpor 2·√(KD·KI) ≈ 1,96 m/s² → max. kĺzavosť g/1,96 ≈ 5 (okolo 400 km/h)
// vztlak: KL·v²·CL(α); pri 260 km/h stačí α ≈ 0,2 rad (11°, pristávací uhol), kritický uhol 0,42 rad (24°) – za ním vztlak padá
const JET_KL=.00946, JET_AMAX=.42;
// štandardná atmosféra (ISA) podľa nadmorskej výšky: s = hustota vzduchu / pri hladine mora, a = rýchlosť zvuku (m/s).
// Vztlak a odpor ∝ s, ťah motora ∝ √s → maximálka s forsážou rastie s výškou: pri zemi ~1 500 km/h (M 1,2),
// v 6 km ~1 900 km/h (M 1,7), v 11 km ~2 400 km/h (M 2,26) – skutočný MiG-29 ~2 450 km/h (M 2,3). Plný plyn bez forsáže
// ostáva ~1 080 km/h (zastaví ho vlnový odpor pri M 1). Mach a zvuková bariéra počítajú s miestnou rýchlosťou zvuku.
function jetAtm(y){ const h=Math.max(0,Math.min(y,11000)), T=288.15-.0065*h; let s=(T/288.15)**4.256; if(y>11000) s*=Math.exp(-(y-11000)/6341);
  JET.sig=s; JET.aS=20.05*Math.sqrt(T); return s; }
function jetMach(){ return JET.V/(JET.aS||JET_MACH); }
function jetCL(a){ const s=Math.sign(a), x=Math.abs(a); return s*(x<=JET_AMAX? x : Math.max(JET_AMAX*.35, JET_AMAX-(x-JET_AMAX)*1.6)); }

// digitálna kamufláž: štvorčeky 8 px v 3 odtieňoch na svetlosivom podklade (zhluky rastú náhodnou prechádzkou)
function jetCamoTex(){
  const N=64, cell=8, C=['#a7b1b6','#7f8a92','#56616a','#c2c8cb'], grid=new Uint8Array(N*N);
  let seed=921; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  for(const [col,blobs,len] of [[1,26,60],[2,22,45],[3,10,25]]) for(let b=0;b<blobs;b++){
    let x=rnd()*N|0, y=rnd()*N|0; for(let k=0;k<len;k++){ grid[((y+N)%N)*N+(x+N)%N]=col; const d=rnd()*4|0; x+=d===0?1:d===1?-1:0; y+=d===2?1:d===3?-1:0; } }
  const t=new THREE.CanvasTexture(texCanvas(N*cell,N*cell,g=>{ for(let y=0;y<N;y++) for(let x=0;x<N;x++){ g.fillStyle=C[grid[y*N+x]]; g.fillRect(x*cell,y*cell,cell,cell); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.NearestFilter; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return t;
}
// trup z prierezov (superelipsa): S = [{ z, w, h, y }], uv = pozdĺž a okolo (kamufláž ~8 m na textúru)
function jetLoft(S, n, ex){
  const pos=[], uv=[], idx=[];
  for(const s of S) for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, c=Math.cos(a), si=Math.sin(a), e=2/(ex||2.6);
    const x=s.w*Math.sign(c)*Math.abs(c)**e, y=s.y+s.h*Math.sign(si)*Math.abs(si)**e; pos.push(x,y,s.z); uv.push(s.z/8, i/n*(s.w+s.h)*4/8); }
  for(let k=0;k+1<S.length;k++) for(let i=0;i<n;i++){ const a=k*(n+1)+i, b=a+n+1; idx.push(a,a+1,b, a+1,b+1,b); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// horná polovica prierezu (kabína, chrbtový hrb): oblúk od pravého parapetu cez vrch k ľavému, sedí na trupe
function jetLoftTop(S, n, ex){
  const pos=[], uv=[], idx=[];
  for(const s of S) for(let i=0;i<=n;i++){ const a=i/n*Math.PI, c=Math.cos(a), si=Math.sin(a), e=2/(ex||2.6);
    pos.push(s.w*Math.sign(c)*Math.abs(c)**e, s.y+s.h*si**e, s.z); uv.push(s.z/8, i/n*(s.w+s.h)*2/8); }
  // poradie vrcholov tak, aby normály mierili von (sklo kabíny je jednostranné – inak ho bolo vidno len z jednej strany)
  for(let k=0;k+1<S.length;k++) for(let i=0;i<n;i++){ const a=k*(n+1)+i, b=a+n+1; idx.push(a,b,a+1, a+1,b,b+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// plochý diel (krídlo, chvost): obrys v rovine (a, b), hrúbka t, map(a,b,c) → [x,y,z]
function jetSlab(poly, t, map, side){   // side: zvislý diel (kýl) – uv z (z, y), inak z (z, x)
  const shape=new THREE.Shape(poly.map(([a,b])=>new THREE.Vector2(a,b))), g=new THREE.ExtrudeGeometry(shape,{ depth:t, bevelEnabled:false });
  const p=g.attributes.position, uv=[]; for(let i=0;i<p.count;i++){ const a=p.getX(i), b=p.getY(i), c=p.getZ(i)-t/2, v=map(a,b,c); p.setXYZ(i,v[0],v[1],v[2]); uv.push(v[2]/8, (side? v[1] : v[0])/8); }
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); return g;
}
// nízkoviditeľný štátny znak SR (obrys štítu, dvojkríž na trojvrší) a číslo lietadla – plátno s priehľadným pozadím
function jetDecalTex(kind){
  return new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.clearRect(0,0,w,h); g.strokeStyle=g.fillStyle='#3f4a52'; g.lineWidth=5;
    if(kind==='num'){ g.font='bold 54px sans-serif'; g.textAlign='center'; g.fillText('0921',w/2,h/2+18); return; }
    g.beginPath(); g.moveTo(20,16); g.lineTo(108,16); g.lineTo(108,70); g.quadraticCurveTo(106,104,64,118); g.quadraticCurveTo(22,104,20,70); g.closePath(); g.stroke();
    g.lineWidth=7; g.beginPath(); g.moveTo(64,28); g.lineTo(64,92); g.moveTo(46,44); g.lineTo(82,44); g.moveTo(40,62); g.lineTo(88,62); g.stroke();
    g.lineWidth=4; g.beginPath(); g.arc(42,104,14,Math.PI,0); g.arc(64,98,16,Math.PI,0); g.arc(86,104,14,Math.PI,0); g.stroke(); }));
}
// dýza z lamiel: tmavý kov s pozdĺžnymi škárami a obručami (u okolo, v pozdĺž)
function jetNozzleTex(){
  const t=new THREE.CanvasTexture(texCanvas(256,64,(g,w,h)=>{ g.fillStyle='#2e3134'; g.fillRect(0,0,w,h);
    for(let i=0;i<24;i++){ const x=i*w/24; g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(x+2,0,w/24-4,h); g.fillStyle='rgba(0,0,0,.45)'; g.fillRect(x,0,1.5,h); }
    g.fillStyle='rgba(0,0,0,.4)'; for(const y of [.18,.55,.9]) g.fillRect(0,y*h,w,2); }));
  t.wrapS=THREE.RepeatWrapping; return t;
}
// pohyblivá plocha: geometria posunutá k závesu A, skupina v A, otáča sa okolo osi A→B (jetMesh)
function jetHinged(parent, poly, t, map, A, B, mat, kind, sx, side){
  const g=jetSlab(poly,t,map,side); g.translate(-A[0],-A[1],-A[2]);
  const grp=new THREE.Group(); grp.position.set(A[0],A[1],A[2]); const m=new THREE.Mesh(g,mat); m.castShadow=true; grp.add(m); parent.add(grp);
  return { g:grp, axis:new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize(), kind, sx, a:0 };
}
// pohľad do dýzy: oranžový žiar (najjasnejší v strede) cez tmavý stabilizátor plameňa – lúče, sústredné kruhy, kužeľ v strede
function jetCoreTex(){
  return new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ const c=w/2;
    const gr=g.createRadialGradient(c,c,4,c,c,c); gr.addColorStop(0,'#ffd9a0'); gr.addColorStop(.35,'#ff9a4a'); gr.addColorStop(.75,'#e0561c'); gr.addColorStop(1,'#5a1c08');
    g.fillStyle=gr; g.fillRect(0,0,w,h);
    g.strokeStyle='#1a0d08'; g.lineCap='round';
    for(let i=0;i<20;i++){ const a=i/20*Math.PI*2; g.lineWidth=7; g.beginPath(); g.moveTo(c+Math.cos(a)*30,c+Math.sin(a)*30); g.lineTo(c+Math.cos(a)*120,c+Math.sin(a)*120); g.stroke(); }   // lúče
    g.lineWidth=6; for(const r of [58,92]){ g.beginPath(); g.arc(c,c,r,0,Math.PI*2); g.stroke(); }                                                                               // kruhy
    const cg=g.createRadialGradient(c-6,c-6,2,c,c,30); cg.addColorStop(0,'#5a2a14'); cg.addColorStop(1,'#140806'); g.fillStyle=cg; g.beginPath(); g.arc(c,c,30,0,Math.PI*2); g.fill();   // kužeľ
    g.lineWidth=14; g.strokeStyle='#120806'; g.beginPath(); g.arc(c,c,c-7,0,Math.PI*2); g.stroke(); }));                                                                        // okraj
}
// ústie kanóna GŠ-30-1 v modeli MiG-29 (ľavé = +x, z = 11,22 − vzdialenosť od hrotu sondy): ľavý koreň krídla ~5,25 m od hrotu
const JET_GUN_MUZ={ x:.62, y:.03, z:11.22-5.25 };
function buildJet(){
  const camo=jetCamoTex(), M=new THREE.MeshLambertMaterial({ map:camo }), dark=new THREE.MeshLambertMaterial({ color:0x2c3237 }),
    nose=new THREE.MeshLambertMaterial({ color:0x5f686e }), metal=new THREE.MeshLambertMaterial({ color:0x55585a }),
    glass=new THREE.MeshPhongMaterial({ color:0x24323c, shininess:80, specular:0x99aabb, transparent:true, opacity:.82 }), tyre=new THREE.MeshLambertMaterial({ color:0x1c1d1e });
  const nozzleM=new THREE.MeshLambertMaterial({ map:jetNozzleTex() });
  // žeravé jadro motora vo vnútri dýzy (jas podľa plynu – jetNozzles); svieti aj v noci (glow)
  const coreM=new THREE.MeshBasicMaterial({ map:jetCoreTex(), color:0x202020, fog:false }); coreM.userData.glow=true; JET.coreM=coreM;
  for(const m of [M,dark,nose,metal,nozzleM]) m.side=THREE.DoubleSide;   // zrkadlené diely (−x) majú otočené trojuholníky
  const G=new THREE.Group(), add=(geo,m,o)=>{ const me=new THREE.Mesh(geo,m); if(o) o(me); me.castShadow=true; G.add(me); return me; };
  // tvar podľa trojpohľadu MiG-29 (pôdorys a bokorys odmerané po pixeloch, 174,4 px/m): x = vzdialenosť od hrotu sondy,
  // z = 11,22 − x (predok +z), y nad osou (zem y = −2), ľavé krídlo +x
  const Z=x=>11.22-x;
  // trup: jeden súvislý prierez – úzky zvesný nos prechádza do plochého nosného tela s LERX a chvostovými nosníkmi
  // [x, polovica šírky trupu (kabína/chrbát), vrch, spodok, polovica šírky tela (LERX/nosníky), výška hrany, hrúbka hrany]
  const ST=[[1.4,.02,-.24,-.26,0,0,0],[1.7,.17,-.05,-.40,0,0,0],[2.0,.28,.11,-.46,0,0,0],[2.5,.355,.24,-.48,0,0,0],[3.0,.34,.34,-.46,0,0,0],
    [3.5,.33,.47,-.44,0,0,0],[4.0,.34,.54,-.43,0,0,0],[4.3,.37,.56,-.42,.37,.05,.04],[4.7,.4,.57,-.41,.54,.05,.05],[5.2,.43,.58,-.40,.72,.05,.06],
    [5.8,.47,.6,-.38,.9,.05,.07],[6.5,.5,.63,-.37,1.11,.04,.08],[7.0,.5,.76,-.36,1.24,.03,.09],[7.5,.5,.78,-.32,1.33,.02,.1],[8.0,.5,.74,-.27,1.42,.01,.11],
    [8.5,.5,.69,-.24,1.55,0,.13],[9.0,.48,.63,-.22,1.72,0,.3],[10,.45,.48,-.2,1.72,0,.4],[11,.42,.39,-.2,1.72,0,.46],[12,.38,.33,-.2,1.72,0,.5],
    [13,.34,.29,-.2,1.72,0,.5],[14,.3,.27,-.2,1.74,0,.46],[14.6,.28,.25,-.2,1.5,0,.32],[15.0,.25,.22,-.2,1.05,0,.22],[15.4,.21,.17,-.18,.45,0,.16],[15.95,.09,.07,-.07,0,0,0]];
  // za krídlom sa ploché telo zužuje k motorom (medzi dýzami ostane úzky chvostový kužeľ), kýly a stabilizátory nesú samostatné nosníky
  const sect=([x,wc,yt,yb,wb,yl,th])=>{   // 12 bodov sprava zhora dole
    const ell=[]; for(let i=0;i<12;i++){ const t=Math.PI/2-Math.PI*i/11, c=Math.cos(t), sn=Math.sin(t);
      ell.push([wc*Math.abs(c)**(2/2.3), (yt+yb)/2+(yt-yb)/2*Math.sign(sn)*Math.abs(sn)**(2/2.3)]); }
    const f=Math.max(0,Math.min(1,(wb-wc)/.25)); if(!f) return ell;
    const ys=Math.min(yt-.05,yl+th/2+.12), up=yl+th/2, lo=yl-th/2, W=Math.max(wb,wc+.02);
    const str=[[0,yt],[wc*.55,yt-(yt-ys)*.08],[wc*.92,ys+(yt-ys)*.45],[wc,ys],[wc+(W-wc)*.15,up+.03],[(wc+W)/2,up+.01],[W-th*.45,yl+th*.38],[W,yl],
      [W-th*.45,yl-th*.38],[(wc+W)/2,lo],[wc*.95,Math.min(lo-.02,yb+.08)],[0,yb]];
    return ell.map((e,i)=>[e[0]+(str[i][0]-e[0])*f, e[1]+(str[i][1]-e[1])*f]); };
  { const pos=[], uv=[], idx=[], R=22;
    ST.forEach((S,k)=>{ const sc=sect(S), ring=sc.concat(sc.slice(1,11).reverse().map(([x,y])=>[-x,y])); let L=0;
      ring.forEach(([x,y],i)=>{ if(i) L+=Math.hypot(x-ring[i-1][0],y-ring[i-1][1]); pos.push(x,y,Z(S[0])); uv.push(-S[0]/8, L/8); }); });
    for(let k=0;k+1<ST.length;k++) for(let i=0;i<R;i++){ const a=k*R+i, b2=k*R+(i+1)%R, c=a+R, d=b2+R; idx.push(a,c,b2, b2,c,d); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx); g.computeVertexNormals(); add(g,M); }
  // kanón GŠ-30-1 v ľavom koreni krídla (LERX): krátka hlaveň s tmavým ústím pred otvorom (poloha odhad podľa fotiek)
  add(new THREE.CylinderGeometry(.045,.05,.38,10).rotateX(Math.PI/2),dark,m=>m.position.set(JET_GUN_MUZ.x,JET_GUN_MUZ.y,JET_GUN_MUZ.z-.17));
  add(new THREE.CylinderGeometry(.06,.06,.05,10).rotateX(Math.PI/2),metal,m=>m.position.set(JET_GUN_MUZ.x,JET_GUN_MUZ.y,JET_GUN_MUZ.z));
  // radóm (tmavší) a sonda
  add(jetLoft([{z:Z(1.4),w:.03,h:.03,y:-.25},{z:Z(1.7),w:.17,h:.175,y:-.225},{z:Z(2.0),w:.282,h:.287,y:-.175},{z:Z(2.45),w:.356,h:.36,y:-.12}],16,2.3),nose);
  add(new THREE.CylinderGeometry(.02,.035,1.4,6).rotateX(Math.PI/2),metal,m=>m.position.set(0,-.25,Z(.7)));
  // gondoly motorov pod telom (osi ±0,86 m) so šikmými nasávaniami (horná hrana vpredu), dýzy medzi nosníkmi
  for(const sx of [-1,1]){ const X=sx*.86;
    add(jetLoft([{z:Z(6.65),w:.44,h:.12,y:-.18},{z:Z(7.0),w:.46,h:.24,y:-.3},{z:Z(7.45),w:.48,h:.38,y:-.45},{z:Z(7.92),w:.5,h:.48,y:-.53},
      {z:Z(10),w:.5,h:.48,y:-.55},{z:Z(12.5),w:.48,h:.46,y:-.52},{z:Z(14),w:.46,h:.44,y:-.46},{z:Z(14.9),w:.45,h:.43,y:-.42}],14,4),M,m=>m.position.x=X);
    // ústie nasávania na šikmej ploche (od hornej prednej hrany k dolnej zadnej)
    const ig=new THREE.PlaneGeometry(.86,1.32); ig.rotateX(-Math.PI/2+Math.atan2(.72,1.27)); add(ig,dark,m=>m.position.set(X,-.62,Z(7.28)+.04));
    // dlhé tmavé dýzy (z lamiel) vysunuté za trup, vnútri čierny otvor s kužeľom turbíny
    add(new THREE.CylinderGeometry(.5,.47,.5,20,1,true).rotateX(Math.PI/2),metal,m=>m.position.set(X,-.42,Z(14.75)));
    // lamely dýzy: predný okraj pevný (0,47 m), zadný prstenec sa zviera a otvára podľa plynu (jetNozzles)
    const nzG=new THREE.CylinderGeometry(.47,.5,1.05,20,1,true).rotateX(Math.PI/2), nz=add(nzG,nozzleM,m=>m.position.set(X,-.42,Z(15.5)));
    nz.userData.p0=Float32Array.from(nzG.attributes.position.array);
    const rim=add(new THREE.CylinderGeometry(.5,.5,.06,20,1,true).rotateX(Math.PI/2),dark,m=>m.position.set(X,-.42,Z(16.0)));   // okraj ústia
    JET.nozzles.push({ m:nz, rim });
    add(new THREE.CircleGeometry(.46,24).rotateY(Math.PI),coreM,m=>{ m.position.set(X,-.42,Z(15.7)); m.castShadow=false; });
    const fl=new THREE.Group(); fl.position.set(X,-.42,Z(16.02)); G.add(fl); JET.flames.push(fl);
    for(const [r,l,c,o] of [[.38,3.4,0xff7a20,.75],[.24,2.1,0xffe9b0,.9]]){ const cg=new THREE.ConeGeometry(r,l,14,1,true); cg.rotateX(-Math.PI/2); cg.translate(0,0,-l/2);
      const fm=new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }); fm.userData.glow=true; fl.add(new THREE.Mesh(cg,fm)); }
  }
  // krídlo (šípový nábeh, takmer kolmá odtoková hrana, mierny záporný vzopär), stabilizátory, kýly na nosníkoch (vyklonené 6° von)
  const P=pts=>pts.map(([lat,x])=>[lat,Z(x)]);
  for(const sx of [-1,1]){
    add(jetLoft([{z:Z(12.4),w:.1,h:.12,y:.03},{z:Z(13.4),w:.2,h:.25,y:.03},{z:Z(15.7),w:.2,h:.25,y:.03},{z:Z(16.35),w:.05,h:.07,y:.03}],12,2.2),M,m=>m.position.x=sx*1.72);   // nosník
    // krídlo s výrezom pre krídelko (vonkajšia časť odtokovej hrany, záves 0,55 m pred ňou)
    const wy=(a,c)=>.02+c-(a-1.5)*.035;
    add(jetSlab(P([[1.5,8.69],[5.42,12.42],[5.56,12.7],[5.56,13.07],[3.2,12.67],[3.2,13.22],[1.5,12.92]]),.12,(a,b,c)=>[sx*a,wy(a,c),b]),M);
    JET.surf.push(jetHinged(G, P([[3.2,12.67],[5.45,13.07],[5.45,13.62],[3.2,13.22]]), .07, (a,b,c)=>[sx*a,wy(a,c),b], [sx*3.2,wy(3.2,0),Z(12.67)], [sx*5.45,wy(5.45,0),Z(13.07)], M, 'ail', sx));
    // celopohyblivý stabilizátor (os otáčania priečne, 15,1 m od hrotu)
    JET.surf.push(jetHinged(G, P([[1.5,13.6],[3.7,16.02],[3.76,16.2],[3.76,16.9],[3.6,16.97],[1.5,15.75]]), .09, (a,b,c)=>[sx*a,-.12+c-(a-1.5)*.03,b], [sx*1.5,-.12,Z(15.1)], [sx*3.7,-.186,Z(15.1)], M, 'stab', sx));
    // kýl so smerovkou (záves 0,55 m pred odtokovou hranou, od 0,45 m po 2,1 m výšky)
    const fin=new THREE.Group(); fin.position.set(sx*1.72,0,0); fin.rotation.z=-sx*.105; G.add(fin);
    const fm=new THREE.Mesh(jetSlab([[Z(12.75),.3],[Z(15.0),2.44],[Z(15.68),2.47],[Z(15.717),2.1],[Z(15.167),2.1],[Z(15.335),.45],[Z(15.885),.45],[Z(15.9),.3]],.12,(a,b,c)=>[c,b,a],true),M); fm.castShadow=true; fin.add(fm);
    JET.surf.push(jetHinged(fin, [[Z(15.335),.45],[Z(15.167),2.1],[Z(15.717),2.1],[Z(15.885),.45]], .08, (a,b,c)=>[c,b,a], [0,.45,Z(15.335)], [0,2.1,Z(15.167)], M, 'rud', sx, true));
  }
  // kabína ako na MiG-29 (bokorys z výkresu): nízky kryt na vyvýšenom trupe, zarámované čelné sklo, zadná časť krytu plynule
  // prechádza do chrbtového hrbu (nie samostatná bublina). Prierez = horná polovica superelipsy nad parapetom (y 0,5).
  const cs=(x,top,w)=>({ z:Z(x), w, h:top-.5, y:.5 });
  const nC=G.children.length;
  add(jetLoftTop([cs(4.22,.58,.3),cs(4.45,.74,.31),cs(4.7,.9,.32),cs(4.95,1.03,.33)],16,2.6),glass);                      // čelné sklo
  add(jetLoftTop([cs(4.95,1.03,.33),cs(5.3,1.14,.34),cs(5.7,1.18,.34),cs(6.1,1.12,.34),cs(6.5,1.01,.33)],16,2.6),glass); // kryt
  add(jetLoftTop([cs(6.5,1.01,.33),cs(6.9,.9,.36),cs(7.4,.82,.4),cs(8.0,.75,.44),cs(8.6,.69,.46)],16,2.4),M);             // chrbtový hrb za krytom
  for(const [x,top,w] of [[4.95,1.03,.33],[6.5,1.01,.33]])                                                                 // rámy (len oblúk nad parapetom)
    add(jetLoftTop([cs(x-.04,top+.012,w+.012),cs(x+.04,top+.012,w+.012)],16,2.6),dark);
  add(new THREE.SphereGeometry(.17,10,8),dark,m=>m.position.set(0,.95,Z(5.75)));
  JET.ckpHide=G.children.slice(nC).filter(m=>m.material!==M);   // sklo, rámy a hlava – v pohľade z kabíny sa nekreslia (cockpit.js)
  // podvozok: predné koleso (7,1 m od hrotu), hlavné (10,7 m, rozchod 3,1 m) – kolesá končia na y = −2
  for(const [x,z,r,top] of [[0,Z(7.1),.27,-.42],[1.55,Z(10.7),.41,-.6],[-1.55,Z(10.7),.41,-.6]]){
    const strut=top-(-2+r);
    const s2=add(new THREE.CylinderGeometry(.07,.07,strut,6),metal,m=>m.position.set(x,top-strut/2,z));
    const w=add(new THREE.CylinderGeometry(r,r,.26,14).rotateZ(Math.PI/2),tyre,m=>m.position.set(x,-2+r,z)); if(!x) JET.noseWheel=w;   // predné koleso sa natáča (jetUpdate)
    JET.gearParts.push(s2,w); if(!x) JET.noseParts=[s2,w]; }
  // pristávacie svetlá na vnútorných krytoch hlavného podvozku (svietia v noci s vysunutým podvozkom – jetMesh)
  JET.landLights=[];
  { const lm=new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.35,'rgba(255,250,230,.8)'); gr.addColorStop(1,'rgba(255,240,200,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); })),
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); lm.userData.glow=true;
    for(const sx of [-1,1]){ const sp=new THREE.Sprite(lm); sp.position.set(sx*1.05,-1.05,Z(10.2)); sp.scale.set(1.3,1.3,1); G.add(sp); JET.landLights.push(sp); JET.gearParts.push(sp); } }
  // znaky: štátny znak navrchu krídel a na vonkajšej strane kýlov, číslo na kýloch
  const ems=new THREE.MeshBasicMaterial({ map:jetDecalTex('emblem'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const num=new THREE.MeshBasicMaterial({ map:jetDecalTex('num'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const finX=h=>1.72+Math.sin(.105)*h+.07;   // vonkajšia strana vykloneného kýlu vo výške h
  for(const sx of [-1,1]){
    add(new THREE.PlaneGeometry(1.0,1.0).rotateX(-Math.PI/2),ems,m=>m.position.set(sx*4.0,.02+.07-(4.0-1.5)*.035+.01,Z(12.4)));
    add(new THREE.PlaneGeometry(.7,.7).rotateY(sx*Math.PI/2),ems,m=>{ m.position.set(sx*finX(1.75),1.75,Z(15.0)); m.rotation.z=-sx*.105; });
    add(new THREE.PlaneGeometry(1.05,1.05).rotateY(sx*Math.PI/2),num,m=>{ m.position.set(sx*finX(.85),.85,Z(14.55)); m.rotation.z=-sx*.105; });
  }
  // parný kužeľ (Prandtl–Glauertova singularita) okolo trupu a hmla nad krídlami – viditeľné okolo M 1 (jetMesh)
  const vtex=new THREE.CanvasTexture(texCanvas(64,128,(g,w,h)=>{ const gr=g.createLinearGradient(0,0,0,h);
    gr.addColorStop(0,'rgba(255,255,255,0)'); gr.addColorStop(.25,'rgba(255,255,255,.95)'); gr.addColorStop(.55,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,w,h); g.globalCompositeOperation='destination-out';
    for(let i=0;i<40;i++){ g.fillStyle='rgba(0,0,0,'+(.15+Math.random()*.35)+')'; g.fillRect(Math.random()*w,0,1+Math.random()*3,h); } }));   // pozdĺžne prúžky
  vtex.wrapS=THREE.RepeatWrapping; vtex.repeat.set(3,1);
  const vm=new THREE.MeshBasicMaterial({ map:vtex, color:0xffffff, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide });
  const cone=new THREE.CylinderGeometry(.9,4.6,6.5,40,1,true); cone.rotateX(Math.PI/2);   // užší koniec vpredu (+z)
  JET.vapor=add(cone,vm,m=>{ m.position.set(0,0,-.6); m.castShadow=false; m.visible=false; });
  const wtex=new THREE.CanvasTexture(texCanvas(128,64,(g,w,h)=>{ for(let i=0;i<60;i++){ const x=Math.random()*w, y=Math.random()*h, r=6+Math.random()*14, gr=g.createRadialGradient(x,y,1,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,w,h); } }));
  const wm=new THREE.MeshBasicMaterial({ map:wtex, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide });
  JET.wingVapor=[];
  for(const sx of [-1,1]) JET.wingVapor.push(add(jetSlab([[.6,6.0],[1.5,2.6],[5.3,-1.3],[5.4,-2.3],[1.5,-1.7],[.5,-1.0]],.02,(a,b,c)=>[sx*a,.3+c-(Math.abs(a)-1.5)*.03,b]),wm,m=>{ m.castShadow=false; m.visible=false; }));
  // aerodynamické brzdy: dve klapky na chvostovom kuželi medzi dýzami (hore a dole), záves vpredu (14,9 m od hrotu)
  JET.abrkParts=[];
  for(const up of [1,-1]){ const hg=new THREE.Group(); hg.position.set(0,up*.19,Z(14.9)); G.add(hg);
    const pm=new THREE.Mesh(new THREE.BoxGeometry(.34,.03,.72).translate(0,up*.015,-.36),M); pm.castShadow=true; hg.add(pm); JET.abrkParts.push({ g:hg, up }); }
  // pozičné svetlá: červené na ľavom konci krídla (+x), zelené na pravom, biele hore pri odtokovej hrane ľavej smerovky (striedajú sa – jetMesh);
  // červené zábleskové majáky – na chrbte medzi kabínou a kýlmi a pod trupom pri hlavnom podvozku (rytmus podľa videa MiG-29AS – jetMesh)
  for(const [x,y,z,c,beacon] of [[5.6,-.1,-1.9,0xff2020],[-5.6,-.1,-1.9,0x20ff40],[1.72+Math.sin(.105)*2.2,2.19,Z(15.74),0xffffff],[0,.62,Z(9.6),0xff3010,true],[0,-.28,Z(10.5),0xff3010,true]]){
    const sm=new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); })),
      color:c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); sm.userData.glow=true;
    const sp=new THREE.Sprite(sm); sp.position.set(x,y,z); const ls=beacon? 1.2 : c===0xffffff? .5 : .24; sp.scale.set(ls,ls,1); sp.userData.beacon=!!beacon; sp.userData.fin= c===0xffffff; G.add(sp); JET.lights.push(sp); }
  // výzbroj: pod každým krídlom 3 rakety na pylónoch – pri trupe dlhšia a hrubšia (stredný dosah), vonku dve kratšie;
  // poradie odpaľovania: vonkajšie, stredné, vnútorné, striedavo vľavo / vpravo (jetFire)
  JET.stores=[];
  const pylM=new THREE.MeshLambertMaterial({ color:0x6d7376 });
  for(const [a,zc,big] of [[4.45,12.2,false],[3.5,11.65,false],[2.45,11.0,true]]) for(const sx of [1,-1]){
    const wyB=.02-(a-1.5)*.035-.07, r=big? .12 : .085, pl=big? 1.6 : 1.1, ph=.12;
    add(new THREE.BoxGeometry(.06,ph,pl),pylM,m=>m.position.set(sx*a,wyB-ph/2,Z(zc-.1)));
    const mg=jetMissileMesh(big,true); mg.position.set(sx*a,wyB-ph-r-.02,Z(zc)); G.add(mg);
    JET.stores.push({ g:mg, big, on:true }); }
  G.visible=false; G.userData.sat=true; scene.add(G); JET.group=G; JET.built=true;
}

// stíhačka namiesto auta (štart Tekovský Hrádok)
// shadery stíhačky, rakety, výbuchov, pary a hríbu sa skompilujú pri štarte (inak sa hra zasekne pri prvom výstrele / výbuchu / tresku)
function jetPrecompile(){
  if(!JET.built) return;
  const M={ g:jetMissileMesh(), pos:new THREE.Vector3(), dir:new THREE.Vector3(), on:false }; JET_MIS.list.push(M);
  const B=jetMakeBoom(); JET_MIS.booms.push(B); if(!JET_BOOM.B){ JET_BOOM.B=jetMakeBoom(); JET_BOOM.g=JET_BOOM.B.g; }   // bazén rakiet + výbuch havárie
  jetMisPuff(new THREE.Vector3());
  if(typeof mochBoomBuild==='function') mochBoomBuild();
  const show=[JET.group, JET.vapor, ...JET.wingVapor, ...JET.flames, M.g, B.g, JET_BOOM.g, JET_MIS.puffs[0], typeof BOOM!=='undefined'? BOOM.grp : null].filter(Boolean), was=show.map(o=>o.visible);
  show.forEach(o=>o.visible=true);
  try{ renderer.compile(scene,camera); } finally{ show.forEach((o,i)=>o.visible=was[i]); M.g.visible=false; B.g.visible=false; if(JET_BOOM.g) JET_BOOM.g.visible=false; JET_MIS.puffs[0].visible=false; if(typeof BOOM!=='undefined' && BOOM.grp) BOOM.grp.visible=false; }
}
// režim letu: arkáda (jednoduché lietanie) / simulácia (skutočné výkony, uhol nábehu, pád); voľba sa pamätá
function jetSetArcade(on){
  JET.arcade=!!on; try{ localStorage.setItem('levice3dJetArcade',on?'1':'0'); }catch(e){}
  if(JET.vel && !JET.ground) JET.vel.copy(_jF.set(0,0,1).applyQuaternion(JET.q)).multiplyScalar(JET.V);   // plynulé prepnutie za letu
  JET.aHold=undefined; JET_HUD.last=-1;
  showMsg(on? 'ARKÁDA – lieta sa za nosom, nepadá, pristáť sa dá kdekoľvek (X = simulácia)' : 'SIMULÁCIA – skutočné výkony, uhol nábehu, pád (X = arkáda)',2600);
}
function jetEnable(on){
  if(!JET.built) return;
  if(on && !JET.on && state==='drive' && CAR.leave){ JET.carLeft=true; CAR.leave(); }   // opustené vozidlo: zvuk rotora, zameriavač a dohľad vrtuľníka
  JET.on=on; JET.group.visible=on; if(carGroup) carGroup.visible=!on; if(CAR.extra) for(const o of CAR.extra) o.visible=!on;   // aj náves kamióna
  // stojan MiGu zostáva platný, aj keď sa lieta s L-39 – na ploche stojí a je to prekážka.
  // Pri štarte stíhačky sa naopak uvoľní (vzlieta priamo z neho, resp. z dráhy).
  if(on && JET.type!=='l39'){ JET.parkedMig=false;
    // L-39 práve lietané nie je – postavíme ho na jeho stojan (model aj kolízna plocha);
    // l39HomeStand si polohu MiGu odloží a vráti (L39.pos je ten istý objekt ako JET.pos)
    if(L39.built) l39HomeStand(); }
  // L-39: MiG-29 stojí na svojom stojane (aj keď predtým lietal) – je viditeľný a je to prekážka
  if(on && JET.type==='l39' && !JET.parkedMig) jetStandParked(true);
  const hint=document.getElementById('hint');   // nápoveda ovládania vpravo dole: pre stíhačku iná (pôvodnú si odloží)
  if(hint){ if(!JET.hintCar) JET.hintCar=hint.innerHTML;
    hint.innerHTML= on? '<b>PgUp / PgDn</b> – plyn · <b>L-Shift</b> – forsáž<br><b>W / S</b> alebo <b>↑ / ↓</b> – nos dole / hore<br><b>A / D</b> alebo <b>← / →</b> – náklon · <b>Q / E</b> – smerovka<br><b>Ctrl</b> / <b>B</b> – brzdy · <b>G</b> – podvozok · <b>R</b> – raketa · <b>V</b> – kanón GŠ-30 · <b>F</b> – klamné ciele (svetlice / chaff podľa rakety)<br><b>Medzerník</b> (drž pri cieli) – zámok rakety<br><b>J</b> – misie · <b>X</b> – arkáda / simulácia · <b>I</b> – kabína / zvonku · <b>C</b> – pohľad dozadu · <b>Tab</b> – mapa · <b>Myš</b> (drž a ťahaj) – rozhliadanie' : JET.hintCar; }
  document.body.classList.toggle('jet',on);
  const nb=document.getElementById('tNitro'); if(nb) nb.innerHTML= uiBtn('flame',on? 'Forsáž' : 'Nitro');
  const hb2=document.getElementById('tHand'); if(hb2) hb2.innerHTML= uiBtn('brake',on? 'Brzdy' : 'Ručná');   // panel vľavo dole: ukazovateľ plynu namiesto žltého pásu (levice-3d.html)
  // L-39 rakety ani klamné ciele nemá: na mobile mu ostane tlačidlo KLAPKY (posiela F) a PODVOZOK,
  // ZAMERAŤ sa skryje a z tlačidla RAKETA je KANÓN (F tam patrí klapkám).
  const l39=on && JET.type==='l39';
  document.body.classList.toggle('l39fly',l39);
  const fb=document.getElementById('tFlare');
  if(fb && fb._l39!==l39){ fb._l39=l39;
    fb.innerHTML= l39? uiBtn('flaps','Klapky','0/25/45°') : uiBtn('shield','Klamné','ciele · auto'); }
  // tlačidlo RAKETA v L-39 strieľa z kanóna GŠ-23 (medzerník; R je v L-39 vyváženie)
  const tf=document.getElementById('tFire');
  if(tf && tf._l39!==l39){ tf._l39=l39; tf.dataset.key= l39? 'Space' : 'KeyR'; tf.innerHTML= l39? uiBtn('aim','Kanón') : uiBtn('rocket','Raketa'); }
  // väčší dohľad v lietadle: dlaždice ďalej (hmla v jetUpdate podľa výšky), auto má pôvodné polomery
  if(!JET.tilesR) qualApply();
  TILES.R_LOAD= on? qual().jet : JET.tilesR[0]; TILES.R_KEEP= on? TILES.R_LOAD+300 : JET.tilesR[1];
  TILES.R_FULL=qualFull(on);   // 2,5–4 km zjednodušené dlaždice (terén, cesty, budovy, lesy)
  camera.far= on && !IS_TOUCH? 4500 : 4000; camera.updateProjectionMatrix();
  if(on){ jetReset(); if(audio.engGain && audio.ctx) audio.engGain.gain.setTargetAtTime(0,audio.ctx.currentTime,.05);
    // L-39: MiG-29 zostáva schovaný, lieta sa model z src/l39.js (zdieľa JET); nápoveda je jeho vlastná
    if(JET.type==='l39'){ JET.group.visible=!!JET.parkedMig; if(L39.group) L39.group.visible=true; l39Hint(); } }
  else { jetSound(0,false); jetCameraOff(); samClear(); if(JET_WARN.el) for(const k in JET_WARN.items) JET_WARN.items[k].classList.remove('on');
    jetStandParked(); }   // MiG-29 sa vráti na svoj stojan pred hangárom (je viditeľné lietadlo)
}
/* MiG-29 odstavený na stojane pred hangárom – stroj je viditeľný, aj keď sa s ním nelieta,
   aby na ploche stáli obe lietadlá (MiG vľavo, L-39 vpravo) aj keď k nim prídeš autom.
   Kým sa s MiGom nelieta, jeho fyzika nebeží – stojan je len postavenie modelu. Štart z menu
   („TEKOVSKÝ HRÁDOK“) aj jetReset stroj vždy postavia na dráhu, takže let to ničím nenaruší.
   force: volá jetEnable pri nastúpení do L-39, keď je JET.on už zapnuté (MiG treba odstaviť aj tak). */
const JET_GEARH_MIG=2.0;
function jetStandParked(force){
  if(!JET.built || state==='dev' || (!force && (JET.on || JET.crashT>0))) return;
  const s=(typeof LZT!=='undefined' && LZT.standMig)? LZT.standMig : (typeof letiskoSpawn==='function'? letiskoSpawn() : null);
  if(!s) return;
  // JET.pos, JET.q aj letový stav sú ZDIEĽANÉ s L-39 (L39.pos/L39.q) – stojan preto hodnoty po sebe vráti,
  // inak by odstavenie MiGu presunulo polohu, orientáciu aj stav druhého stroja.
  const px=JET.pos.x, py=JET.pos.y, pz=JET.pos.z, pq=JET.q.clone(), gh=JET.gearH,
        sv={ V:JET.V, thr:JET.thr, spool:JET.spool, gear:JET.gear, ground:JET.ground, sink:JET.sink },
        pv=JET.vel? JET.vel.clone() : null;
  JET.gearH=JET_GEARH_MIG;                          // výšku osi má vždy lietané lietadlo – tu MiG
  JET.pos.set(s.x, groundH(s.x,s.z)+JET.gearH, s.z);
  JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-s.h);
  JET.V=0; JET.thr=0; JET.spool=0; JET.gear=true; JET.ground=true; JET.sink=0;
  if(JET.vel) JET.vel.set(0,0,0);
  for(const p of JET.gearParts) p.visible=true;
  JET.parkedMig=true;                               // na stojane skutočne stojí – prekážka platí
  JET.group.visible=true; jetMesh(0); jetParkBox(s);
  JET.gearH=gh; Object.assign(JET,sv); if(pv) JET.vel.copy(pv);
  JET.pos.set(px,py,pz); JET.q.copy(pq);
}
/* Nastúpenie do MiGu z auta na stojane pred hangárom (kláves N, ako pri L-39) a vystúpenie po zastavení.
   jetEnable(true) postaví stroj na dráhu (jetReset) – tu ho vrátime na stojan, odkiaľ sa roluje na dráhu. */
function jetNear(){
  if(!JET.built || JET.on || state!=='drive' || !JET.parkedMig || typeof LZT==='undefined' || !LZT.standMig) return null;
  const s=LZT.standMig, d=Math.hypot(car.x-s.x, car.z-s.z);
  return d<15? { d } : null;
}
function jetEnter(){
  const s=typeof LZT!=='undefined'? LZT.standMig : null;
  if(!s || !JET.built || JET.on) return false;
  JET.type='mig'; JET.lim=null; JET.gearH=JET_GEARH_MIG;
  jetEnable(true);                                  // auto, kamera, zvuk, HUD; L-39 sa postaví na svoj stojan
  if(typeof L39_SIGN!=='undefined' && L39_SIGN.el) L39_SIGN.el.style.display='none';   // pozvánka na nastúpenie patrí len k autu
  JET.pos.set(s.x, groundH(s.x,s.z)+JET.gearH, s.z);
  JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-s.h);
  JET.cam.set(s.x-Math.cos(s.h)*30, JET.pos.y+8, s.z-Math.sin(s.h)*30);
  car.x=s.x; car.z=s.z; car.h=s.h; jetMesh(0);
  showMsg('MiG-29 – plyn PgUp, po ploche len pomaly na dráhu (mimo spevnenej plochy sa zlomí podvozok). Vystúpiš klávesom N po zastavení.',8000);
  return true;
}
// po vystúpení z lietadla späť do vozidla (až na jeho novom mieste): zameriavač, jazdec na BMX…
function jetCarBack(){ if(!JET.carLeft) return; JET.carLeft=false; if(!FOOT.on && CAR.enter) CAR.enter(); }
function jetExit(){
  if(!JET.on || JET.type==='l39') return false;
  if(!JET.ground || JET.V>2.5){ showMsg('Najprv úplne zastav (pod 9 km/h)',2500); return false; }
  _jF.set(0,0,1).applyQuaternion(JET.q);
  const x=JET.pos.x, z=JET.pos.z, h=Math.atan2(_jF.z,_jF.x);
  jetEnable(false);                                 // MiG sa vráti na stojan pred hangárom (jetStandParked)
  if(typeof l39GunClear==='function') l39GunClear();   // strely kanóna po vystúpení zmiznú
  placeCar(x-Math.sin(h)*9, z+Math.cos(h)*9, h); jetCarBack();    // auto 9 m nabok – mimo krídla
  showMsg(IS_TOUCH? 'Vystúpil si z MiG-29 – nastúpiš znova pri stojane tlačidlom ' : 'Vystúpil si z MiG-29 – nastúpiš znova pri stojane klávesom N',2600);
  return true;
}
// kolízna plocha odstaveného MiGu – auto do neho nenarazí (rovnaký vzor ako l39ParkBox)
function jetParkBox(p){
  if(JET.pb) return;
  const mk=(len,wid,off,id)=>{ const ch=Math.cos(p.h), sh=Math.sin(p.h), u={x:ch,z:sh}, v={x:-sh,z:ch};
    const c={ x:p.x+u.x*off, z:p.z+u.z*off };
    const pts=[[-len/2,-wid/2],[len/2,-wid/2],[len/2,wid/2],[-len/2,wid/2]].map(([a,b])=>({ x:c.x+u.x*a+v.x*b, z:c.z+u.z*a+v.z*b }));
    return { pts, cx:c.x, cz:c.z, area:len*wid, levels:0, lv:0, kind:'yes', type:'house', custom:'jet-park',
      id, jetPark:true, yT:groundH(c.x,c.z)+5.2, rad:Math.hypot(len,wid)/2+1.5, spec:off }; };
  JET.pb=[ mk(17,2.8,1,'jetParkFus'), mk(4.5,13.6,-2.5,'jetParkWing') ];
  for(const e of JET.pb){ WORLD.buildings.push(e); WORLD.bldGrid.add(e.cx,e.cz,e); }
}
function jetReset(){
  if(JET.type==='l39'){ l39Reset(); return; }   // L-39 má vlastné postavenie aj podvozok (src/l39.js)
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomEnd(); return; }   // R počas cutscény ju ukončí (mochBoomEnd zavolá jetReset znova)
  JET.reactor=null; JET.collapseT=0; for(const p of JET.noseParts||[]) p.visible=true;
  const s=letiskoSpawn(); if(!s) return;
  JET.pos.set(s.x, groundH(s.x,s.z)+JET.gearH, s.z); JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-s.h);
  JET.V=0; JET.thr=0; JET.ab=false; JET.gear=true; JET.ground=true; JET.sink=0; JET.crashT=0; JET.group.visible=true;
  for(const p of JET.gearParts) p.visible=true;
  jetRearm(); samReset();
  car.x=s.x; car.z=s.z; car.h=s.h; car.vx=car.vz=0; car.y=JET.pos.y-JET.gearH;
  JET.cam.set(s.x-Math.cos(s.h)*30, JET.pos.y+8, s.z-Math.sin(s.h)*30); JET.camOff=null; JET.superS=false; JET.vaporT=0; JET.shake=0; JET.spool=0; JET.abK=0; JET.abrk=0; JET.chuteT=0; jetChuteRemove(); if(JET.vel) JET.vel.set(0,0,0); JET.aHold=undefined;
  if(TILES.list.length) tilesEnsure(s.x,s.z,450);
  jetMesh(0); jetThrottleHud(); jetGearHud();
}
window.addEventListener('keydown',e=>{
  if((JET.on || wbdOn()) && (e.code==='PageUp' || e.code==='PageDown')) e.preventDefault();   // plyn – stránka sa neposúva
  if(!JET.on || state!=='drive' || e.repeat) return;
  if(JET.type==='l39'){                        // L-39: X a knipl číta l39Input spojitý stav, sem patria len prepínače
    if(e.code==='KeyG') l39GearToggle();
    else if(e.code==='KeyF') l39FlapCycle();
    else if(e.code==='KeyY') l39SasToggle();      // tlmiče zap/vyp (aj tlačidlo vpravo)
    else if(e.code==='KeyZ') l39ApSet(!L39AP.on);   // autopilot zap/vyp (aj tlačidlo AP na paneli)
    jetGearHud(); return; }
  if(e.code==='KeyX'){ jetSetArcade(!JET.arcade); return; }
  if(e.code==='KeyG' && !JET.ground){ JET.gear=!JET.gear; for(const p of JET.gearParts) p.visible=JET.gear; showMsg(JET.gear? 'Podvozok vysunutý' : 'Podvozok zasunutý',1000); }
  jetGearHud();
});
// mobil: popis tlačidla PODVOZOK podľa stavu (levice-3d.html #tGear)
function jetGearHud(){ const b=document.getElementById('tGear'), s=JET.gear? 'vysunutý' : 'zasunutý';
  if(b && b._s!==s){ b._s=s; b.innerHTML=uiBtn(JET.gear? 'gearDown' : 'gearUp','Podvozok',s); } }
const _jVh=new THREE.Vector3(), _jF=new THREE.Vector3(), _jU=new THREE.Vector3(), _jR=new THREE.Vector3(), _jQ=new THREE.Quaternion(), _jA=new THREE.Vector3();
function jetRot(ax,ay,az,ang,local){ _jQ.setFromAxisAngle(_jA.set(ax,ay,az),ang); if(local) JET.q.multiply(_jQ); else JET.q.premultiply(_jQ); }
// arkádový let: rýchlosť pozdĺž nosa, ťah − odpor − tiaž do kopca; pod pádovou rýchlosťou klesá a nos padá;
// v náklone koordinovaná zákruta (ω = g·tan φ / V); na zemi len nos hore od JET_VROT a riadenie predným kolesom
function jetUpdate(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomUpdate(dt); return; }
  jetMissilesUpdate(dt);
  if(typeof l39GunUpdate==='function') l39GunUpdate(dt);   // kanón GŠ-30-1 (kláves V, l39.js)
  samUpdate(dt);   // zakázaný priestor LZP1, PVO Mochoviec a svetlice (sam.js)
  if(JET.reactorHitT>0 && (JET.reactorHitT-=dt)<=0){ const b=JET.reactorHit; JET.reactorHit=null; mochBoomStart(b); return; }   // raketa v reaktore → cutscéna
  if(JET.collapseT>0){ jetNoseCollapseStep(dt); return; }
  if(JET.crashT>0){ JET.crashT-=dt; jetBoom(dt);
    if(JET.reactor && JET.crashT<1.4){ const b=JET.reactor; JET.reactor=null; JET.crashT=0; if(JET_BOOM.g) JET_BOOM.g.visible=false; mochBoomStart(b); return; }   // po ~2 s výbuchu cutscéna z Levíc
    if(JET.crashT<=0){ jetReset(); showMsg('Nová stíhačka na dráhe',1500); } jetSound(0,false); jetWarnings(dt); return; }   // výstrahy zhasnú
  const k=keys, stickY=(k['ArrowDown']||k['KeyS']?1:0)-(k['ArrowUp']||k['KeyW']?1:0)+(IS_TOUCH? -(TOUCH.up?1:0)+(TOUCH.down?1:0) : 0);   // + = nos hore
  const stickX=(k['ArrowRight']||k['KeyD']?1:0)-(k['ArrowLeft']||k['KeyA']?1:0)+(IS_TOUCH? TOUCH.steer : 0), rud=(k['KeyE']?1:0)-(k['KeyQ']?1:0);
  if(k['PageUp']) JET.thr=Math.min(1,JET.thr+dt*.6);
  if(k['PageDown']) JET.thr=Math.max(0,JET.thr-dt*.6);
  // motor sa roztáča s oneskorením (voľnobeh → plný plyn ~3 s, späť ~2 s); forsáž sa zapáli až pri plnom plyne, nábeh ~1 s
  JET.spool=JET.spool??0; JET.spool+=Math.max(-dt*.5,Math.min(dt*.32,JET.thr-JET.spool)); if(JET.arcade) JET.spool=JET.thr;   // arkáda: ťah hneď
  JET.ab=!!k['ShiftLeft'] && JET.spool>.85; JET.abK=Math.max(0,Math.min(1,(JET.abK||0)+(JET.ab? dt : -dt*2)));   // mobil: tlačidlo FORSÁŽ (pôvodne NITRO) posiela ľavý Shift
  const brake=k['ControlLeft']||k['ControlRight']||k['KeyB'];   // brzdy: Ctrl (medzerník = zameranie rakety)
  _jF.set(0,0,1).applyQuaternion(JET.q); _jU.set(0,1,0).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
  const eff=Math.max(.15,Math.min(1,JET.V/90));
  // ťah a parazitný odpor: plný plyn vyrovná odpor pri JET_VMAX, s forsážou pri JET_VAB (nad rýchlosťou zvuku)
  // riedší vzduch vo výške: menší odpor aj vztlak, slabší motor; arkáda (1,5× ťah) s polovičným vplyvom výšky – inak by v 11 km letela M 3
  const sg=jetAtm(JET.pos.y), sD=JET.arcade? Math.sqrt(sg) : sg, sk=Math.sqrt(sD);
  const v=JET.V, Tmil=JET.spool*JET_TMIL*sk*(1+JET_RAM_MIL*v), Tab=JET_TAB*sk*(1+JET_RAM_AB*v);
  // aerodynamické brzdy: tlačidlom bŕzd (vo vzduchu aj na zemi), odpor vzrastie ~2,2×
  JET.abrk=Math.max(0,Math.min(1,(JET.abrk||0)+(brake && JET.V>15? dt*1.6 : -dt*1.2)));
  const thrust=(Tmil+(Tab-Tmil)*JET.abK)*(JET.arcade? 1.5 : 1),   /* arkáda: svižnejšie zrýchlenie */ drag=JET_KD*sD*v*v*(1+jetWave(v/JET.aS))*(JET.gear?1.25:1)*(1+1.2*JET.abrk)+jetChuteDrag(dt);
  if(!JET.vel) JET.vel=new THREE.Vector3();
  const gH=groundH(JET.pos.x,JET.pos.z);
  if(JET.ground){
    JET.V+=(thrust-drag-9.81*_jF.y-(brake?7:.3)*Math.sign(JET.V))*dt; JET.V=Math.max(0,JET.V);
    // riadenie predným kolesom: smerovka (Q/E), keď nie je stlačená, aj náklon (A/D); natočenie kolesa až 55°, s rýchlosťou menej
    const sIn=rud||stickX, wheelA=sIn*.95*Math.max(.05,1-JET.V/25);
    if(JET.noseWheel) JET.noseWheel.rotation.y+=(-wheelA-JET.noseWheel.rotation.y)*Math.min(1,dt*8);
    const steer=JET.V*Math.tan(wheelA)/4.2*Math.min(1,JET.V/2);   // zatáčanie ako bicykel (rázvor ~4,2 m)
    jetRot(0,1,0,-steer*dt,false); _jF.set(0,0,1).applyQuaternion(JET.q);   // nový smer (inak by ho prepísal starý a riadenie by nezatáčalo)
    // nos: pri rozjazde sa dá zdvihnúť od JET_VROT, po dosadnutí ho knipel drží hore (aerodynamické brzdenie) do ~110 km/h;
    // pustený klesá pomaly na predné koleso; najviac 0,3 rad (inak chvost udrie o dráhu)
    const yaw=Math.atan2(_jF.x,_jF.z); let pitch=Math.asin(Math.max(-1,Math.min(1,_jF.y)));
    if(stickY>0 && (JET.V>(JET.arcade? 45 : JET_VROT) || (pitch>.02 && JET.V>30))) pitch=Math.min(.3,pitch+stickY*.45*dt); else pitch=Math.max(0,pitch-(stickY<0? .6 : .15)*dt);
    JET.q.setFromEuler(new THREE.Euler(-pitch,yaw,0,'YXZ'));
    _jF.set(0,0,1).applyQuaternion(JET.q);
    const hx=_jF.x, hz=_jF.z, hl=Math.hypot(hx,hz)||1;
    JET.pos.x+=hx/hl*JET.V*dt; JET.pos.z+=hz/hl*JET.V*dt;
    // mimo spevnenej plochy (dráha, rolovacie dráhy, plochy letiska, asfaltové cesty) na zemi: kolesá sa zaboria a stíhačka havaruje
    const onPaved=letiskoOnPaved(JET.pos.x,JET.pos.z) || jetOnRoad(JET.pos.x,JET.pos.z), onGrass=!onPaved && letiskoOnGrass(JET.pos.x,JET.pos.z);   // tráva letiska je bezpečná (väčšie valivé trenie)
    if(onGrass) JET.V=Math.max(0,JET.V-1.2*dt);
    if(!JET.arcade && JET.V>6 && !onPaved && !onGrass){ JET.offT=(JET.offT||0)+dt;
      if(JET.offT>.25){ JET.offT=0;
        if(JET.V*3.6<100){ jetNoseCollapse(); return; }          // pomaly: zlomí sa predné koleso, nevybuchne
        jetCrash('Havária – stíhačka zišla z dráhy'); return; } } else JET.offT=0;
    JET.alpha=pitch;
    // vzlet, keď vztlak pri uhle nábehu = sklon nosa prevýši tiaž
    if(stickY>0 && (JET.arcade? JET.V>55 && pitch>.05 : JET_KL*sg*JET.V*JET.V*jetCL(pitch)>9.81)){ JET.ground=false;   /* vzlet len keď pilot ťahá knipel (po dosadnutí neodskočí) */ JET.aHold=pitch; JET.vel.set(hx/hl*JET.V,.5,hz/hl*JET.V); showMsg('Vzlet. G zasunie podvozok',1600); }
    else JET.pos.y=groundH(JET.pos.x,JET.pos.z)+JET.gearH;
  } else if(JET.arcade){
    // ARKÁDA (ako prvý model): letí tam, kam mieri nos, náklon a výškovka sa navzájom neovplyvňujú (bez samovyrovnania), nepadá (pri malej rýchlosti len pomaly klesá),
    // pristáť sa dá na hocijakom rovnom teréne
    jetRot(1,0,0,-stickY*1.3*eff*dt,true);
    jetRot(0,0,1,stickX*2.4*eff*dt,true);
    jetRot(0,1,0,-rud*.6*eff*dt,true);
    _jF.set(0,0,1).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
    const bank=Math.asin(Math.max(-1,Math.min(1,-_jR.y))), horiz=Math.hypot(_jF.x,_jF.z), pitch=Math.asin(Math.max(-1,Math.min(1,_jF.y)));
    const w=Math.max(-.8,Math.min(.8,9.81*Math.tan(Math.max(-1.35,Math.min(1.35,bank)))/Math.max(50,JET.V)))*horiz;
    jetRot(0,1,0,-w*dt,false);
    _jF.set(0,0,1).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
    JET.V+=(thrust-drag-4.9*_jF.y)*dt; JET.V=Math.max(0,JET.V);                                    // tiaž len polovičná
    const sinkA=Math.max(0,55-JET.V)*.5; if(sinkA>0 && _jF.y>-.5) jetRot(_jR.x,_jR.y,_jR.z,-sinkA/55*.6*dt,false);
    JET.pos.addScaledVector(_jF,JET.V*dt); JET.pos.y-=sinkA*dt;
    JET.vel.copy(_jF).multiplyScalar(JET.V); JET.alpha=0;
    const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z), CEIL=satAvailable()? SAT.ceil : IS_TOUCH? 600 : 1000;
    if(agl>CEIL){ JET.pos.y-=Math.min(40,(agl-CEIL)*.8)*dt; if(_jF.y>0) jetRot(_jR.x,_jR.y,_jR.z,-Math.min(.6,(agl-CEIL)*.01)*dt,false); }
    const gh=groundH(JET.pos.x,JET.pos.z);
    if(JET.pos.y<gh+JET.gearH){
      const vs=-_jF.y*JET.V+sinkA, roll=Math.abs(Math.asin(Math.max(-1,Math.min(1,_jR.y))));
      if(JET.gear && vs<10 && roll<.6 && pitch>-.25){ JET.ground=true; JET.pos.y=gh+JET.gearH; JET.V*=Math.max(0,_jF.y>0? 1 : Math.cos(pitch));
        JET.q.setFromEuler(new THREE.Euler(-Math.max(0,Math.min(.3,pitch)),Math.atan2(_jF.x,_jF.z),0,'YXZ')); showMsg('Pristátie',1300); JET.chuteT=.5; }
      // tvrdý dotyk: pod 400 km/h s vysunutým podvozkom stíhačka odskočí (časť zvislej rýchlosti sa odrazí, trochu spomalí,
      // nos a krídla sa čiastočne vyrovnajú); nad 400 km/h alebo so zasunutým podvozkom = havária
      else if(JET.gear && JET.V*3.6<400){
        JET.pos.y=gh+JET.gearH+.05; JET.vel.y=Math.max(1.5,vs*.4); JET.vel.x*=.9; JET.vel.z*=.9; JET.V=JET.vel.length();
        const yaw=Math.atan2(_jF.x,_jF.z); JET.q.setFromEuler(new THREE.Euler(-Math.max(-.05,Math.min(.3,pitch)),yaw,0,'YXZ'));
        JET.aHold=undefined; JET.shake=Math.min(.8,vs*.06); thud(Math.min(1,vs/12)); showMsg('Tvrdé dosadnutie – odskok',1200); }
      else { jetCrash(JET.gear? 'Havária – náraz do zeme nad 400 km/h' : 'Havária – pristátie bez podvozku'); return; }
    }
    if(jetHitObstacle()) return;
  } else {
    // vo vzduchu: rýchlosť je samostatný vektor (nos môže mieriť inam ako let – uhol nábehu α). Sily: ťah pozdĺž nosa,
    // vztlak kolmo na let (∝ v²·CL(α)), parazitný + indukovaný odpor proti letu, tiaž. Riadenie ako fly-by-wire:
    // pustený knipel → stíhačka drží α pre 1 g (let rovno), potiahnutý → väčšie α (stúpa / zatáča ostrejšie), α je obmedzené
    if(Math.abs(JET.vel.length()-JET.V)>1) JET.vel.copy(_jF).multiplyScalar(JET.V);   // rýchlosť nastavená zvonka (testy, štart)
    const V=Math.max(1,JET.vel.length()), vh=_jVh.copy(JET.vel).divideScalar(V);   // nie _jA – ten prepisuje jetRot
    let alpha=Math.atan2(-vh.dot(_jU),vh.dot(_jF)); const beta=Math.atan2(vh.dot(_jR),vh.dot(_jF));
    // vyváženie: vo výške (> ~35 m) alebo nad ~400 km/h drží 1 g (let rovno ako fly-by-wire); nízko a pomaly drží uhol nábehu, ktorý nastavil pilot –
    // pri pristátí po potiahnutí nos ostane hore a stíhačka so stratou rýchlosti sama dosadne na hlavné kolesá
    const a1g=9.81*Math.sqrt(Math.max(0,1-vh.y*vh.y))/(JET_KL*sg*V*V);
    if(JET.aHold===undefined || stickY!==0) JET.aHold=alpha;
    const agl0=JET.pos.y-gH-JET.gearH;   // výška hlavných kolies nad zemou
    const kF=Math.max(0,Math.min(1,Math.max((V-80)/30,(agl0-12)/25))), aTrim=Math.min(JET_AMAX*.85, JET.aHold+(a1g-JET.aHold)*kF);   // α-hold len nízko a pomaly
    let noseUp=stickY*(.35+.8*kF)*eff;   // pri malej rýchlosti jemnejší knipel (vyrovnanie pri pristátí)
    if(alpha>JET_AMAX*.95 && noseUp>0) noseUp=0;   // obmedzovač uhla nábehu
    noseUp+=2.2*(aTrim-alpha)*eff;
    jetRot(1,0,0,-noseUp*dt,true);
    jetRot(0,0,1,stickX*2.6*eff*dt,true);
    jetRot(0,1,0,(-rud*.35-beta*3)*eff*dt,true);   // smerovka + smerová stabilita (nos za letom)
    _jF.set(0,0,1).applyQuaternion(JET.q); _jU.set(0,1,0).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
    alpha=Math.atan2(-vh.dot(_jU),vh.dot(_jF)); JET.alpha=alpha;
    const Lm=JET_KL*sg*V*V*jetCL(alpha), dI=JET_KI*(Lm/9.81)**2/Math.max(40,V)**2; JET.nLoad=Lm/9.81;   // preťaženie (výstrahy)
    const ld=new THREE.Vector3().copy(_jU).addScaledVector(vh,-_jU.dot(vh)); if(ld.lengthSq()>1e-6) ld.normalize();
    const acc=new THREE.Vector3().copy(_jF).multiplyScalar(thrust).addScaledVector(ld,Lm).addScaledVector(vh,-(drag+dI)); acc.y-=9.81;
    JET.vel.addScaledVector(acc,dt);
    JET.V=JET.vel.length();
    // strop nad terénom: 15 km so satelitným pohľadom (dopravné lietadlá letia do 12,2 km; tam sa dá dosiahnuť M 2,3) (satellite.js), bez neho ~1 km (vyššie by zem zmizla v hmle) – stíhačku mäkko stiahne dole
    const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z), CEIL=satAvailable()? SAT.ceil : IS_TOUCH? 600 : 1000;
    if(agl>CEIL){ JET.vel.y=Math.min(JET.vel.y,(CEIL-agl)*.8); if(_jF.y>0) jetRot(_jR.x,_jR.y,_jR.z,-Math.min(.6,(agl-CEIL)*.01)*dt,false);
      if(!JET.ceilMsg){ JET.ceilMsg=true; showMsg('Výškový strop '+CEIL+' m nad terénom',2200); } } else if(agl<CEIL*.75) JET.ceilMsg=false;
    JET.pos.addScaledVector(JET.vel,dt);
    // dotyk so zemou: pristátie na hlavné kolesá (podvozok, klesanie do ~5 m/s, malý náklon, nos nie pod obzorom) alebo havária
    const gh=groundH(JET.pos.x,JET.pos.z);
    if(JET.pos.y<gh+JET.gearH){
      const vs=-JET.vel.y, roll=Math.abs(Math.asin(Math.max(-1,Math.min(1,_jR.y)))), pitch=Math.asin(Math.max(-1,Math.min(1,_jF.y)));
      // pristátie: podvozok, klesanie < 5 m/s, malý náklon, nos nie pod obzorom (aj mimo dráhy – tam potom na zemi havaruje)
      if(JET.gear && JET.V*3.6<400 && vs<5 && roll<.5){   // nos príliš hore / dole či mierny náklon sa pri dosadnutí vyrovná (inak by stíhačka donekonečna odskakovala)
        JET.ground=true; JET.sink=0; JET.pos.y=gh+JET.gearH; JET.V=Math.hypot(JET.vel.x,JET.vel.z);
        JET.q.setFromEuler(new THREE.Euler(-Math.max(0,Math.min(.3,pitch)),Math.atan2(_jF.x,_jF.z),0,'YXZ'));   // krídla vodorovne, nos 0–17°
        showMsg(vs<1.5? 'Mäkké pristátie' : 'Pristátie',1300); JET.chuteT=.5; }
      // tvrdý dotyk: pod 400 km/h s vysunutým podvozkom stíhačka odskočí (časť zvislej rýchlosti sa odrazí, trochu spomalí,
      // nos a krídla sa čiastočne vyrovnajú); nad 400 km/h alebo so zasunutým podvozkom = havária
      else if(JET.gear && JET.V*3.6<400){
        JET.pos.y=gh+JET.gearH+.05; JET.vel.y=Math.max(1.5,vs*.4); JET.vel.x*=.9; JET.vel.z*=.9; JET.V=JET.vel.length();
        const yaw=Math.atan2(_jF.x,_jF.z); JET.q.setFromEuler(new THREE.Euler(-Math.max(-.05,Math.min(.3,pitch)),yaw,0,'YXZ'));
        JET.aHold=undefined; JET.shake=Math.min(.8,vs*.06); thud(Math.min(1,vs/12)); showMsg('Tvrdé dosadnutie – odskok',1200); }
      else { jetCrash(JET.gear? 'Havária – náraz do zeme nad 400 km/h' : 'Havária – pristátie bez podvozku'); return; }
    }
    if(jetHitObstacle()) return;
  }
  // zvuková bariéra: pri prekonaní tresk, otras a parný kužeľ (hysterézia, aby pri M ≈ 1 netreskalo stále); pre všetky režimy letu
  if(!JET.superS && jetMach()>1 && !JET.ground){ JET.superS=true; JET.vaporT=1.6; JET.shake=1; jetSfx('sonic',1); showMsg('Zvuková bariéra prekonaná. M 1',1800); }
  else if(JET.superS && JET.V<JET.aS-15) JET.superS=false;
  JET.vaporT=Math.max(0,(JET.vaporT||0)-dt); JET.shake=Math.max(0,(JET.shake||0)-dt*1.4);
  // svet okolo: dlaždice, chodci a ostatné moduly berú polohu „auta“ (bez rýchlosti – nikoho nezrazí)
  car.x=JET.pos.x; car.z=JET.pos.z; car.y=JET.pos.y-JET.gearH; car.h=Math.atan2(_jF.z,_jF.x); car.vx=car.vz=0;
  odo+=JET.V*dt;
  // hmla podľa výšky: dlaždice sú v lietadle postavené do TILES.R_LOAD (2,5 km), vo výške sa hmla odsúva až k nim
  if(scene.fog){ const alt=JET.pos.y-gH, k=Math.min(1,Math.max(0,alt-40)/300), F=TILES.R_LOAD-100;
    scene.fog.far=Math.min(F,1500+k*(F-1500)); scene.fog.near=500+k*(F*.45-500); }
  jetMesh(dt); jetSound(JET.spool,JET.ab); jetThrottleHud(); jetWarnings(dt);
}
// zrážka s budovou (výška z postavenej dlaždice), chladiacou vežou alebo komínom
// prekážka v bode: { kind:'bld'|'tower'|'chim', b } alebo null (budovy s výškou z dlaždice / areálu Mochoviec)
const _jQB=[];
function jetObstacleAt(x,y,z){
  _jQB.length=0; WORLD.bldGrid.query(x,z,_jQB);
  for(const b of _jQB){ if(b.yT===undefined || b.noRender || !b.pts || y-1>b.yT || (b.heliPark && !HELI.parked) || (b.l39Park && L39.state!=='parked') || (b.jetPark && !JET.parkedMig)) continue; if(pointInPoly(x,z,b.pts)) return { kind:'bld', b }; }
  if(typeof MOCH!=='undefined'){ for(const T of MOCH.towers) if(Math.hypot(x-T.x,z-T.z)<T.r*.75 && y<(T.gy||0)+T.h) return { kind:'tower' };
    for(const C of MOCH.chims) if(Math.hypot(x-C.x,z-C.z)<C.r+4 && y<groundH(C.x,C.z)+C.h) return { kind:'chim' }; }
  if(typeof farmObstacleAt==='function'){ const f=farmObstacleAt(x,y,z); if(f) return f; }   // kombajny, traktory a vlečky (farm.js)
  if(typeof jetVehObstacleAt==='function'){ const v=jetVehObstacleAt(x,y,z); if(v) return v; }   // autá, autobusy, vlaky (jet-lock.js)
  if(typeof powerObstacleAt==='function') return powerObstacleAt(x,y,z);   // stožiare a vodiče elektrických vedení
  return null;
}
function jetIsReactor(h){ return h && h.kind==='bld' && typeof MOCH_REACTOR_IDS!=='undefined' && MOCH_REACTOR_IDS.has(h.b.id); }
function jetHitObstacle(){
  const p=JET.pos, h=jetObstacleAt(p.x,p.y,p.z); if(!h) return false;
  if(h.kind==='bld') JET.pos.addScaledVector(_jF.set(0,0,1).applyQuaternion(JET.q),-(6+JET.V*.05));   // výbuch pred stenou (inak ho zakryje budova)
  if(jetIsReactor(h)){ jetCrash('Náraz do reaktorovej budovy'); JET.reactor=h.b; return true; }   // najprv výbuch stíhačky, potom cutscéna
  jetCrash(h.kind==='tower'? 'Havária – chladiaca veža' : h.kind==='chim'? 'Havária – komín' : h.kind==='wire'? 'Havária – náraz do elektrického vedenia' : h.kind==='ptower'? 'Havária – stožiar vysokého napätia' : h.kind==='veh'? (h.V.kind==='train'? 'Havária – náraz do vlaku' : h.V.kind==='bus'? 'Havária – náraz do autobusu' : h.V.kind==='truck'? 'Havária – náraz do kamióna' : 'Havária – náraz do auta') : h.kind==='farm'? (h.V.isCombine? 'Havária – náraz do kombajnu' : 'Havária – náraz do traktora') : 'Havária – náraz do budovy'); return true;
}
// ukazovateľ plynu v paneli vľavo dole (zvislý pás; na mobile vodorovný navrchu)
// mobil: posuvník plynu (levice-3d.html #thrSlider) – 0 % dole … 100 % hore, ťahom prstom; plyn ostane, kde ho pustíš.
// Forsáž má vlastné tlačidlo (ako nitro v aute)
const JET_SLIDER={ el:document.getElementById('thrSlider'), id:null };
(()=>{ const S=JET_SLIDER, el=S.el; if(!el) return;
  const set=e=>{ const r=el.getBoundingClientRect(), pad=17, v=Math.max(0,Math.min(1,1-(e.clientY-r.top-pad)/(r.height-2*pad))); if(wbdOn()){ WBD.thr=v; jetSliderHud(v,false); } else { JET.thr=v; jetThrottleHud(); } };   // ten istý posuvník majú aj dobové lietadlá (warbirds.js)
  el.addEventListener('pointerdown',e=>{ e.preventDefault(); if(S.id!==null) return; S.id=e.pointerId; el.setPointerCapture(S.id); set(e); });
  el.addEventListener('pointermove',e=>{ if(e.pointerId===S.id) set(e); });
  const up=e=>{ if(e.pointerId===S.id) S.id=null; };
  el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); })();
function jetSliderHud(thr, ab){
  const S=JET_SLIDER; if(!S.el || !S.el.offsetParent) return; if(thr===undefined){ thr=JET.thr; ab=JET.ab; }
  const pad=17, H=S.el.clientHeight, y=pad+(1-thr)*(H-2*pad);
  const kn=S.el.querySelector('.knob'), fl=S.el.querySelector('.fill');
  kn.style.top=y+'px'; kn.textContent=Math.round(thr*100); fl.style.height=Math.max(0,H-y-4)+'px'; S.el.classList.toggle('ab',!!ab);
}
const JET_HUD={ bar:document.getElementById('thrBar'), fill:document.getElementById('thrFill'), pct:document.getElementById('thrPct'), last:-1 };
function jetThrottleHud(){
  jetSliderHud();
  const arc=JET.type!=='l39' && JET.arcade;   // L-39 (src/l39.js) lieta len v simulácii – bez nálepky ARKÁDA
  const M=jetMach().toFixed(2), v=Math.round(JET.thr*100)+(JET.ab? 1000 : 0)+M+(JET.abrk>.5?'b':'')+JET_CHUTE.state+Math.round((JET.alpha||0)*57.3)+(arc?'A':''); if(v===JET_HUD.last || !JET_HUD.fill) return; JET_HUD.last=v;
  const p=Math.round(JET.thr*100)+'%'; JET_HUD.fill.style[IS_TOUCH? 'width' : 'height']=p;
  JET_HUD.bar.classList.toggle('ab',JET.ab); JET_HUD.pct.textContent=(arc? 'ARKÁDA · ' : '')+(JET.ab? 'FORSÁŽ' : Math.round(JET.thr*100)+' %')+' · M '+M.replace('.',',')+(JET.ground||arc? '' : ' · α '+Math.round((JET.alpha||0)*57.3)+'°')+(JET.abrk>.5? ' · BRZDY' : '')+(JET_CHUTE.state===1? ' · ' : '');
}
function jetMesh(dt){
  const G=JET.group; G.position.copy(JET.pos); G.quaternion.copy(JET.q);
  jetSurfaces(dt); jetNozzles(dt); if(typeof letiskoLightsUpdate==='function') letiskoLightsUpdate(dt);
  for(const P of JET.abrkParts||[]) P.g.rotation.x=P.up*(JET.abrk||0)*.85;   // klapky sa vyklopia hore / dole
  // para: transonická oblasť (M 0,93–1,08) + krátky záblesk pri prekonaní bariéry
  if(JET.vapor){ const M=jetMach(), tr=JET.ground? 0 : Math.exp(-(((M-1)/.06)**2)), o=Math.min(1,Math.max(tr,(JET.vaporT||0)/1.6));
    const on=o>.02; JET.vapor.visible=on; JET.vapor.material.opacity=o*.8; JET.vapor.scale.set(1+(1-o)*.25,1+(1-o)*.25,1);
    if(on) JET.vapor.material.map.offset.x+=dt*.6;   // prúžky sa pohybujú
    for(const w of JET.wingVapor){ w.visible=on; w.material.opacity=o*.9; } }
  for(const f of JET.flames){ f.visible=JET.ab; if(JET.ab){ const s=(.85+Math.random()*.3)*(f.userData.k||1); f.scale.set(s,s,.8+JET.thr*.4+Math.random()*.2); } }
  // svetlá automaticky (ako by ich prepínal pilot – polohy prepínačov podľa manuálu DCS MiG-29A):
  // navigačné: noc 100 %, súmrak / svitanie stlmené 10 %, deň vyp; pristávacie (len s podvozkom): pri rolovaní do ~60 km/h
  // len rolovacie, pri rozjazde, vzlete a pristávaní všetky
  const dl=typeof DN!=='undefined'? DN.L : 1, night=dl<.5;
  JET.navMode= dl<.35? 1 : dl<.6? 2 : 0;
  JET.landMode= !JET.gear? 0 : (JET.ground && JET.V<17)? 1 : 2;
  // majáky: výbojkový stroboskop, oba naraz – záblesk 50 ms každých 1,43 s (~42/min, zmerané z videa slovenského MiG-29AS),
  // svietia aj cez deň (kým stíhačka nie je zničená); pozičné svetlá v cykle 2 s (podľa videa MiG-29AS): biele na kýle 0–0,7 s,
  // konce krídel 0,7–1,2 s, potom 0,8 s nesvieti nič (režim 3 = blikanie všetkých naraz ostáva len v kóde)
  const nm=JET.navMode, now=performance.now(), strobe=(now%1430)<50, dim= nm===2? .3 : 1, pn=(now%2000)/1000;
  for(const l of JET.lights){
    if(l.userData.beacon){ l.visible=JET.crashT<=0 && strobe; l.material.opacity=1; continue; }
    const on= nm===3? (now%1000)<500 : l.userData.fin? pn<.7 : (pn>=.7 && pn<1.2);
    l.visible=nm>0 && on; l.material.opacity=dim; }
  // pristávacie svetlá: rolovacie = len jedno (ľavé), všetky = obe
  JET.landLights.forEach((l,i)=>{ l.visible=dl<.6 && JET.gear && JET.crashT<=0 && (JET.landMode===2 || (JET.landMode===1 && i===0)); });
}
// havária: výbuch (záblesk + dym), po 3,5 s nová stíhačka na dráhe
// výbuch: ohnivé gule (aditívne) a dym zo spritov; jeden pre haváriu stíhačky, ďalšie z bazéna pre rakety
let JET_PUFF_TEX=null;
function jetPuffTex(){ return JET_PUFF_TEX||(JET_PUFF_TEX=fxRadialTex(64,2,31,[[0,255,255,255,1],[1,255,255,255,0]])); }   // bez canvasu – v Safari šum (util.js fxPixelTex)
function jetMakeBoom(){
  const B={ g:new THREE.Group(), parts:[], t:9, k:1 }; B.g.userData.sat=true; scene.add(B.g); B.g.visible=false;
  for(let i=0;i<14;i++){ const fire=i<5, m=new THREE.SpriteMaterial({ map:jetPuffTex(), color:fire? 0xffa040 : 0x3a3633, transparent:true, depthWrite:false, blending:fire? THREE.AdditiveBlending : THREE.NormalBlending, fog:false });
    if(fire) m.userData.glow=true; const s=new THREE.Sprite(m); s.userData={ fire, dx:(Math.random()-.5)*2, dz:(Math.random()-.5)*2, up:4+Math.random()*8 }; B.g.add(s); B.parts.push(s); }
  return B;
}
function jetBoomStart(B,pos,k){ B.g.position.copy(pos); B.g.visible=true; B.t=0; B.k=k||1; jetBoomStep(B,0); }
function jetBoomStep(B,dt){
  if(!B.g.visible) return; B.t+=dt; const t=B.t, k=B.k;
  for(const s of B.parts){ const u=s.userData, sz=(u.fire? 6+t*30 : 4+t*14)*k; s.scale.set(sz,sz,1);
    s.position.set(u.dx*t*8*k, (u.up*t+(u.fire?0:t*t*2))*k, u.dz*t*8*k); s.material.opacity=u.fire? Math.max(0,1-t*1.2) : Math.max(0,.8-t*.22); }
  if(t>3.4) B.g.visible=false;
}
const JET_BOOM={ g:null, parts:[] };
function jetCrash(msg){
  JET.crashT=3.5; JET.group.visible=false; JET.V=0;
  if(JET.type==='l39' && typeof L39!=='undefined' && L39.group){ L39.group.visible=false; L39.stallT=0; }   // L-39 zmizne aj pri zostrelení PVO (sam.js volá priamo jetCrash)
  if(JET.vel) JET.vel.set(0,0,0);
  showMsg(msg,2500);
  if(!JET_BOOM.B){ JET_BOOM.B=jetMakeBoom(); JET_BOOM.g=JET_BOOM.B.g; }
  jetBoomStart(JET_BOOM.B, JET.pos, 1); jetSfx('boom',1);
}
function jetBoom(dt){ if(JET_BOOM.B) jetBoomStep(JET_BOOM.B,dt); }

/* ---------- rakety (R): odpálenie spod krídel striedavo, raketový motor zrýchľuje do 700 m/s, dymová stopa, zásah zeme,
   budovy, veže alebo komína = výbuch; zásah reaktorovej budovy Mochoviec → po 1,8 s cutscéna s hríbom ---------- */
const JET_MIS={ list:[], booms:[], puffs:[], sparks:[], si:0, pi:0, side:1, cd:0, geo:null };
// raketa: big = dlhšia a hrubšia (pylón pri trupe, 4 m), inak 2,9 m; onJet = visí na stíhačke (bez plameňa, nepridáva sa do scény)
function jetMissileMesh(big,onJet){
  const g=new THREE.Group(), body=new THREE.MeshLambertMaterial({ color:0xd9dbd6 }), dark=new THREE.MeshLambertMaterial({ color:0x3a3d40 });
  const L=big? 4.0 : 2.9, r=big? .12 : .09, h=L/2, k=big? 1.3 : 1;
  const tube=new THREE.CylinderGeometry(r,r,L,10); tube.rotateX(Math.PI/2); g.add(new THREE.Mesh(tube,body));
  const nose=new THREE.ConeGeometry(r,r*4.4,10); nose.rotateX(Math.PI/2); nose.translate(0,0,h+r*2.2); g.add(new THREE.Mesh(nose,dark));
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4;
    for(const [z,sz,d] of [[-h+.25,1,.42],[h-.45,.6,.3]]){   // zadné stabilizátory a predné kormidlá (krížom do X)
      const f=new THREE.Mesh(new THREE.BoxGeometry(.02,d*k*sz,.38*k*sz),dark); f.position.set(Math.sin(a)*(r+d*k*sz/2),Math.cos(a)*(r+d*k*sz/2),z); f.rotation.z=-a; g.add(f); } }
  if(onJet){ g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); return g; }
  const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb050, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); fm.userData.glow=true;
  const fl=new THREE.Sprite(fm); fl.position.z=-h-.25; fl.scale.set(2.6,2.6,1); g.add(fl);
  // jasný bod motora so stálou veľkosťou na obrazovke – raketu vidno aj ďaleko a v noci
  const pm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffd090, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, sizeAttenuation:false }); pm.userData.glow=true;
  const pt=new THREE.Sprite(pm); pt.position.z=-h-.35; pt.scale.set(.022,.022,1); g.add(pt);
  g.userData.sat=true; scene.add(g); return g;
}
function jetFire(){
  if(JET.type==='l39') return;                 // L-39 Albatros je cvičný stroj – rakety nemá
  if(!JET.on || JET.crashT>0 || (typeof BOOM!=='undefined' && BOOM.on) || JET_MIS.cd>0) return;
  const S=JET.stores.find(s=>s.on); if(!S){ if(!JET_MIS.emptyMsg){ JET_MIS.emptyMsg=true; showMsg(JET.arcade? 'Rakety minuté – nové o chvíľu' : 'Rakety minuté – pristaň a zastav',1800); } return; }
  JET_MIS.cd=.35; S.on=false; S.g.visible=false; JET_MIS.reload=0;
  _jF.set(0,0,1).applyQuaternion(JET.q);
  let M=JET_MIS.list.find(m=>!m.on && !!m.big===S.big); if(!M){ M={ g:jetMissileMesh(S.big), big:S.big, pos:new THREE.Vector3(), dir:new THREE.Vector3() }; JET_MIS.list.push(M); }
  M.on=true; M.t=0; M.V=JET.V+25; M.emit=0; M.tgt=JET_LOCK.locked? JET_LOCK.T : null; M.arm=!!(M.tgt && M.tgt.arm); M.rt=0;   // zamknutý cieľ – raketa ho sleduje
  JET.group.updateMatrixWorld(true); S.g.getWorldPosition(M.pos);   // štart presne z pylónu
  M.dir.copy(_jF); M.g.visible=true; M.g.position.copy(M.pos); M.g.quaternion.copy(JET.q);
  if(typeof misShotFired==='function') misShotFired();   // počet rakiet do hodnotenia misie
  jetSfx('launch',1); mpsLaunch(M,S.big? 'r27' : 'r73');
}
// nové rakety na pylóny: arkáda 5 s po vystrelení poslednej, simulácia po zastavení na zemi
// asfaltová cesta pod kolesami (všetky cesty okrem poľných; nie mostovka – stíhačka na zemi sleduje terén): os do pol šírky + 1,5 m
const _jRd=[];
function jetOnRoad(x,z){
  _jRd.length=0; WORLD.roadGrid.query(x,z,_jRd);
  for(const s of _jRd){ const r=s.road; if(!r || r.hw==='track' || r.deckH || r.bridge) continue;
    if(segClosest(x,z,s.ax,s.az,s.bx,s.bz).d<s.hw+1.5) return true; }
  return false;
}
function jetAtAirport(){ return letiskoOnPaved(JET.pos.x,JET.pos.z) || letiskoOnGrass(JET.pos.x,JET.pos.z); }
function jetRearm(){ for(const S of JET.stores||[]){ S.on=true; S.g.visible=true; }
  JET_MIS.emptyMsg=false; JET_MIS.reload=0; JET.flares=SAM_FLARES; JET.chaff=SAM_CHAFF; SAM.flareMsg=false;
  if(typeof L39_GUN!=='undefined') L39_GUN.nMig=L39_GUN.max;   // s raketami sa nabije aj kanón
}
function jetMissilesUpdate(dt){
  JET_MIS.cd=Math.max(0,JET_MIS.cd-dt);
  if(keys['KeyR'] && state==='drive' && JET_MIS.cd<=0) jetFire();   // podržané R / tlačidlo RAKETA = paľba (dotyk nemá opakovanie klávesu)
  if(!JET.ground) JET_MIS.roadMsg=false;
  if(JET.stores && JET.stores.some(s=>!s.on) && JET.crashT<=0){
    // arkáda: doplní za 5 s; simulácia: len po zastavení na letisku (na ceste raz upozorní)
    if(JET.arcade? !JET.stores.some(s=>s.on) && (JET_MIS.reload+=dt)>5 : JET.ground && JET.V<1 && jetAtAirport()){ jetRearm(); showMsg('Rakety doplnené',1200); }
    else if(!JET.arcade && JET.ground && JET.V<1 && !JET_MIS.roadMsg){ JET_MIS.roadMsg=true; showMsg('Rakety sa doplnia len na letisku',1800); } }
  for(const M of JET_MIS.list){ if(!M.on) continue;
    M.t+=dt; M.V=Math.min(700,M.V+(M.t>.25? 160 : 20)*dt);   // krátko padá, potom zapáli motor
    // navádzanie: po zapálení motora sa smer stáča k cieľu (najviac ~3 rad/s); slnko = bod ďaleko v smere slnka
    if(M.tgt && M.t>.25){ const tp=jetLockPos(M.tgt, JET_LOCK.q, M.pos);
      if(!tp) M.tgt=null;
      else { // nad pozemný cieľ mieri trochu vyššie a na konci sa strmo spustí (neprelieta nízko cez strechy)
        if(M.tgt.kind!=='sun' && !jetTgtAir(M.tgt) && M.tgt.kind!=='flare'){ const hd=Math.hypot(tp.x-M.pos.x,tp.z-M.pos.z); tp.y+=Math.min(90,Math.max(0,hd-120)*.3); }
        _jA.copy(tp).sub(M.pos).normalize(); const a=Math.acos(Math.max(-1,Math.min(1,M.dir.dot(_jA)))), mx=3*dt;
        if(a>1e-4) M.dir.lerp(_jA, Math.min(1,mx/a)).normalize();
        M.g.quaternion.setFromUnitVectors(_jU.set(0,0,1), M.dir); } }
    const step=M.V*dt, n=Math.max(1,Math.ceil(step/3)); let hit=null;
    for(let i=0;i<n && !hit;i++){ M.pos.addScaledVector(M.dir,step/n); if(M.t<.25) M.pos.y-=4*dt/n;
      const gh=groundH(M.pos.x,M.pos.z);
      if(M.pos.y<gh+.3){ M.pos.y=gh+.5; hit={ kind:'ground' }; } else hit=jetObstacleAt(M.pos.x,M.pos.y,M.pos.z);
      // navádzaná raketa: zásah pri priblížení k pohyblivému cieľu
      if(!hit && M.tgt && M.tgt.kind!=='sun' && jetLockPos(M.tgt, JET_LOCK.q) && JET_LOCK.q.distanceTo(M.pos)<(jetTgtAir(M.tgt)? 9 : 4.5)) hit={ kind:M.tgt.kind==='flare'? 'flare' : 'lockhit' };
      if(!hit && typeof misAirNear==='function' && (misAirNear(M.pos,8) || mpdAirNear(M.pos,8))) hit={ kind:'lockhit' }; }   // blízky zapaľovač aj bez zámku (missions.js)
    if(!hit && (M.t>(M.arm? 14 : 7) || !M.arm && !jetTgtAir(M.tgt) && !pointInPoly(M.pos.x,M.pos.z,WORLD.bounds||[{x:-1e9,z:-1e9},{x:1e9,z:-1e9},{x:1e9,z:1e9},{x:-1e9,z:1e9}]))){ M.on=false; M.g.visible=false; continue; }
    M.g.position.copy(M.pos);
    if((M.emit-=dt)<=0 && M.t>.2){ M.emit=.025; jetMisPuff(M.pos); }
    if(hit){ M.on=false; M.g.visible=false; JET_MIS.lastHit=hit.kind;
      if(hit.kind==='bld' || hit.kind==='tower' || hit.kind==='chim') M.pos.addScaledVector(M.dir,-4);   // výbuch pred stenou
      let B=JET_MIS.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); JET_MIS.booms.push(B); }
      mpsEnd(M,M.pos); jetBoomStart(B,M.pos,1.4); jetSfx('boom', Math.max(.25,1-Math.hypot(M.pos.x-JET.pos.x,M.pos.z-JET.pos.z)/3000));
      if(jetIsReactor(hit) && !JET.reactorHit){ JET.reactorHit=hit.b; JET.reactorHitT=1.8; showMsg('Zásah reaktorovej budovy',2000); }
      else { const w=jetWreckNear(M.pos.x,M.pos.y,M.pos.z); if(w) showMsg(JET_WRECK_MSG[w],1200); else if(hit.kind!=='ground' && hit.kind!=='flare') showMsg('Zásah',900); } }
  }
  for(const B of JET_MIS.booms) jetBoomStep(B,dt);
  for(const K of JET_MIS.sparks){ if(!K.visible) continue; const k=(K.userData.t+=dt)/.45; if(k>=1){ K.visible=false; continue; }
    const sz=1.4+k*1.6; K.scale.set(sz,sz,1); K.material.opacity=.9*(1-k); }
  for(const P of JET_MIS.puffs){ if(!P.visible) continue; const u=P.userData; u.t+=dt;
    const k=u.t/2.4; if(k>=1){ P.visible=false; continue; } const sz=1.6+k*7; P.scale.set(sz,sz,1); P.material.opacity=.55*(1-k); P.position.y+=dt*.6; }
}
function jetMisPuff(p){
  let P=JET_MIS.puffs[JET_MIS.pi];
  if(!P){ P=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xe6e6e2, transparent:true, depthWrite:false })); P.userData={ t:0, sat:true }; scene.add(P); JET_MIS.puffs.push(P); }
  JET_MIS.pi=(JET_MIS.pi+1)%400; P.position.copy(p); P.userData.t=0; P.visible=true; P.material.opacity=.55; P.scale.set(1.6,1.6,1);
  // žiariaca stopa plameňa za raketou (rýchlo dohasína) – v noci je dym tmavý, stopu vidno vďaka nej
  let K=JET_MIS.sparks[JET_MIS.si];
  if(!K){ const m=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xff9a40, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); m.userData.glow=true;
    K=new THREE.Sprite(m); K.userData={ t:0, sat:true }; scene.add(K); JET_MIS.sparks.push(K); }
  JET_MIS.si=(JET_MIS.si+1)%200; K.position.copy(p); K.userData.t=0; K.visible=true;
}
// zvuky: odpálenie (syčanie šumu), výbuch (hlboký šum s doznievaním)
function jetSfx(kind, vol){
  if(!audio.ctx || audio.muted) return;
  if(kind==='sonic') return jetSonicBoom(vol);
  const c=audio.ctx, len=kind==='boom'? 2.2 : 1.1, n=c.sampleRate*len|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); let last=0;
  for(let i=0;i<n;i++){ const t=i/c.sampleRate, w=Math.random()*2-1; last=kind==='boom'? last*.85+w*.15 : w;
    d[i]=last*(kind==='boom'? Math.exp(-t/.5)*Math.min(1,t/.01)*2.5 : Math.min(1,t/.03)*Math.exp(-t/.35)); }
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type=kind==='boom'? 'lowpass' : 'bandpass'; f.frequency.value=kind==='boom'? 260 : 1800; f.Q.value=.8;
  const g=c.createGain(); g.gain.value=(kind==='boom'? 1.1 : .35)*(vol||1); s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
// kamera za stíhačkou: pri rozhliadaní myšou obieha (look z main.js), mierne sa nakláňa s krídlami
function jetCamera(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomCamera(dt); return; }
  if(JET.crashT>0 && JET_BOOM.g){ ckpCrashCam(JET_BOOM.g.position); camera.lookAt(JET_BOOM.g.position); return; }   // pri havárii kamera stojí a pozerá na výbuch
  if(ckpOn()){ ckpCamera(dt); jetCameraSun(); return; }   // pohľad z kabíny (cockpit.js)
  if(CKP.was){ CKP.was=false; camera.fov=62+Math.min(16,JET.V*.06); }
  const F=_jF.set(0,0,1).applyQuaternion(JET.q), U=_jU.set(0,1,0).applyQuaternion(JET.q);
  const hd=Math.atan2(F.x,F.z)+look.yaw, cp=Math.cos(Math.asin(Math.max(-1,Math.min(1,F.y)))), dist=26*look.zoom;
  const tx=JET.pos.x-Math.sin(hd)*dist*cp, tz=JET.pos.z-Math.cos(hd)*dist*cp, ty=JET.pos.y-F.y*dist+6*look.zoom+look.pitch*15;
  if(!look.drag){ look.idle+=dt; if(look.idle>1.1){ const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  // uhladzuje sa len poloha kamery voči stíhačke (inak by pri 1 400 km/h zaostávala o desiatky metrov)
  if(!JET.camOff) JET.camOff=new THREE.Vector3(tx-JET.pos.x,ty-JET.pos.y,tz-JET.pos.z);
  const k=1-Math.pow(.0009,dt), O=JET.camOff; O.x+=(tx-JET.pos.x-O.x)*k; O.y+=(ty-JET.pos.y-O.y)*k; O.z+=(tz-JET.pos.z-O.z)*k;
  JET.cam.set(JET.pos.x+O.x,JET.pos.y+O.y,JET.pos.z+O.z);
  JET.cam.y=Math.max(JET.cam.y, groundH(JET.cam.x,JET.cam.z)+1.5);
  camera.position.copy(JET.cam);
  JET.camUp.lerp(_jA.set(0,1,0).lerp(U,.35).normalize(),Math.min(1,dt*3)); camera.up.copy(JET.camUp);
  // kamera lietadiel bez otrasov (na žiadosť používateľa) – JET.shake sa ráta ďalej, ale kameru nehýbe
  camera.lookAt(JET.pos.x+F.x*25, JET.pos.y+F.y*25+2, JET.pos.z+F.z*25);
  const fov=62+Math.min(16,JET.V*.06)+(JET.ab?4:0); camera.fov+=(fov-camera.fov)*.05;
  // bližšia rovina orezania podľa výšky kamery: pri dohľade 4 km a near 0,5 m nestačí presnosť hĺbky a vzdialené polia, cesty
  // a lesy preblikávajú (z-fighting); stíhačka je 26 m pred kamerou, takže near do 6 m nič neoreže
  const cagl=JET.cam.y-groundH(JET.cam.x,JET.cam.z); camera.near=Math.max(.5,Math.min(6,cagl*.3)); camera.updateProjectionMatrix();
  jetCameraSun();
}
function jetCameraSun(){ const cy=JET.pos.y; sun.position.set(JET.pos.x+DN.off.x,cy+DN.off.y,JET.pos.z+DN.off.z); sun.target.position.set(JET.pos.x,cy,JET.pos.z); }
function jetCameraOff(){ CKP.was=false; camera.up.set(0,1,0); camera.near=.5; camera.updateProjectionMatrix(); qualFogBase(); }
function jetFogReset(){ qualFogBase(); }
// zvuk motora: šum cez dolnú priepusť (hukot podľa plynu) + hlboké dunenie forsáže
function jetSound(thr, ab){
  if(!audio.ctx) return;
  const c=audio.ctx;
  if(!JET.snd){
    const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=b.getChannelData(0); let last=0;
    for(let i=0;i<d.length;i++){ const w=Math.random()*2-1; last=last*.6+w*.4; d[i]=last; }
    const mk=(type,f,q)=>{ const s=c.createBufferSource(); s.buffer=b; s.loop=true; const fl=c.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q;
      const g=c.createGain(); g.gain.value=0; s.connect(fl); fl.connect(g); g.connect(audio.master); s.start(); return { fl, g }; };
    JET.snd={ turb:mk('bandpass',900,1.2), roar:mk('lowpass',300,.7), ab:mk('lowpass',140,.9) };
  }
  const on=JET.on && state==='drive' && !audio.muted, t=c.currentTime, S=JET.snd;
  S.turb.g.gain.setTargetAtTime(on? .04+thr*.12 : 0, t, .2); S.turb.fl.frequency.setTargetAtTime(700+thr*1800, t, .3);
  S.roar.g.gain.setTargetAtTime(on? .08+thr*.3 : 0, t, .2); S.roar.fl.frequency.setTargetAtTime(220+thr*500, t, .3);
  S.ab.g.gain.setTargetAtTime(on&&ab? .55 : 0, t, ab? .08 : .3);
}
// zvukový tresk: dve N-vlny (od nosa a od chvosta, 0,1 s po sebe) – ostrý nástup, lineárny pokles, skok späť; + doznievajúce dunenie
function jetSonicBoom(vol){
  const c=audio.ctx, sr=c.sampleRate, n=sr*2.5|0, b=c.createBuffer(1,n,sr), d=b.getChannelData(0); let last=0;
  for(const t0 of [0,.1]){ const i0=t0*sr|0, L=.09*sr|0; for(let i=0;i<L;i++) d[i0+i]+=1-2*i/L; }
  for(let i=0;i<n;i++){ const t=i/sr, w=Math.random()*2-1; last=last*.97+w*.03; d[i]=d[i]*.9+last*6*Math.exp(-t/.8)*Math.min(1,t/.02); }
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1800;
  const g=c.createGain(); g.gain.value=1.3*(vol||1); s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}

// ovládacie plochy podľa vstupov (plynulo): krídelká (náklon), celopohyblivé stabilizátory (výška + diferenciálne pri náklone),
// smerovky (Q/E, na zemi aj riadenie). Kladná výchylka d = odtoková hrana hore (pri smerovke doprava); uhol okolo osi závesu = sx·d
function jetSurfaces(dt){
  const k=keys, live=JET.on && state==='drive' && JET.crashT<=0;
  const ip=live? (k['ArrowDown']||k['KeyS']?1:0)-(k['ArrowUp']||k['KeyW']?1:0)+(IS_TOUCH? -(TOUCH.up?1:0)+(TOUCH.down?1:0) : 0) : 0;
  const ir=live? (k['ArrowRight']||k['KeyD']?1:0)-(k['ArrowLeft']||k['KeyA']?1:0)+(IS_TOUCH? TOUCH.steer : 0) : 0;
  const iy=live? (k['KeyE']?1:0)-(k['KeyQ']?1:0) : 0, C=JET.cs, f=Math.min(1,dt*7);
  C.p+=(Math.max(-1,Math.min(1,ip))-C.p)*f; C.r+=(Math.max(-1,Math.min(1,ir))-C.r)*f; C.y+=(iy-C.y)*f;
  for(const S of JET.surf){ let d=0;
    if(S.kind==='ail') d=-S.sx*C.r*.38;
    else if(S.kind==='stab') d=C.p*.3-S.sx*C.r*.12;
    else d=C.y*.38;
    const ang= S.kind==='rud'? d : S.sx*d; if(Math.abs(ang-S.a)<1e-4) continue; S.a=ang; S.g.quaternion.setFromAxisAngle(S.axis,ang); }
}
// pohyblivé dýzy: pri voľnobehu pootvorené, s plynom sa zvierajú, pri forsáži sa naplno otvoria
function jetNozzles(dt){
  const sp=JET.spool??JET.thr, tgt= JET.ab? .53 : .46-.1*sp; JET.nozR+=(tgt-JET.nozR)*Math.min(1,dt*3); const R=JET.nozR;
  for(const N of JET.nozzles){ if(Math.abs((N.r||0)-R)<.002) continue; N.r=R;
    const a=N.m.geometry.attributes.position, p0=N.m.userData.p0;
    for(let i=0;i<a.count;i++){ const x=p0[i*3], y=p0[i*3+1], z=p0[i*3+2]; if(z<0){ const L=Math.hypot(x,y)||1; a.setXYZ(i,x/L*R,y/L*R,z); } }
    a.needsUpdate=true; N.m.geometry.computeVertexNormals(); N.rim.scale.set(R/.5,R/.5,1); }
  for(const f of JET.flames) f.userData.k=R/.5;
  // jas jadra: voľnobeh slabý žiar, s plynom silnie, pri forsáži naplno (jemné mihotanie)
  if(JET.coreM){ const tg= JET.ab? 1 : .14+.62*(JET.spool??JET.thr); JET.coreG=(JET.coreG??tg)+(tg-(JET.coreG??tg))*Math.min(1,dt*2.5);
    JET.coreM.color.setScalar(Math.min(1,JET.coreG*(.95+Math.random()*.08))); }
}

/* ---------- brzdiaci padák: po pristátí sa o 0,5 s vypustí z chvostového kužeľa (ak ide stíhačka rýchlejšie ako ~110 km/h),
   za 0,5 s sa nafúkne a brzdí (k·v²); pod ~25 km/h sa odhodí a ostane ležať na dráhe (zmizne po 20 s) ---------- */
const JET_CHUTE={ g:null, state:0, inf:0, t:0, lines:null }, Z_CHUTE_ATTACH=11.22-16.0;   // úchyt padáka: koniec chvostového kužeľa (z)
function jetChuteBuild(){
  const g=new THREE.Group(), R=3.1, tex=new THREE.CanvasTexture(texCanvas(128,32,(c,w,h)=>{ for(let i=0;i<8;i++){ c.fillStyle=i%2?'#f2f2ee':'#e8601c'; c.fillRect(i*w/8,0,w/8,h); } }));
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(R,24,10,0,Math.PI*2,0,Math.PI*.42),new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide }));
  canopy.rotation.x=-Math.PI/2; canopy.position.z=-R*.25; canopy.castShadow=true; g.add(canopy);   // vrchlík vzadu, otvor k stíhačke
  // šnúry od okraja vrchlíka k spoločnému bodu (pred vrchlíkom) a lano k stíhačke
  const rim=R*Math.sin(Math.PI*.42), rz=-R*.25+R*Math.cos(Math.PI*.42)*-1, pts=[];
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; pts.push(Math.cos(a)*rim,Math.sin(a)*rim,-R*.25-R*Math.cos(Math.PI*.42), 0,0,5); }
  pts.push(0,0,5, 0,-1.2,13);   // lano k úchytu na chvostovom kuželi
  const lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({ color:0x555555 })));
  g.visible=false; return g;
}
// odpor padáka (m/s²) + jeho stav: vypustenie po pristátí, nafukovanie, odhodenie
function jetChuteDrag(dt){
  const C=JET_CHUTE;
  if(JET.chuteT>0 && JET.ground){ JET.chuteT-=dt; if(JET.chuteT<=0 && JET.V>30 && C.state===0){
      if(!C.g) C.g=jetChuteBuild();
      JET.group.add(C.g); C.g.position.set(0,1.2,Z_CHUTE_ATTACH-13); C.g.rotation.set(0,0,0); C.g.visible=true; C.state=1; C.inf=0; showMsg('Brzdiaci padák',1200); } }   // vrchlík tesne nad zemou (os trupu je 2 m nad ňou)
  if(C.state===1){
    C.inf=Math.min(1,C.inf+dt/.5); const s=.15+.85*C.inf, w=1+Math.sin(performance.now()*.011)*.03;
    C.g.scale.set(s*w,s/w,.4+.6*C.inf); C.g.rotation.z=Math.sin(performance.now()*.004)*.05;
    if(JET.V<7 || !JET.ground){ // odhodenie: ostane v scéne na mieste, splaskne
      const wp=new THREE.Vector3(); C.g.getWorldPosition(wp); const wq=new THREE.Quaternion(); C.g.getWorldQuaternion(wq);
      JET.group.remove(C.g); C.g.userData.sat=true; C.g.userData.satL=false; scene.add(C.g); C.g.position.copy(wp); C.g.quaternion.copy(wq); C.state=2; C.t=0; }
    return 2.5e-3*JET.V*JET.V*C.inf; }   // pri 260 km/h ~13 m/s² (1,3 g), s rýchlosťou klesá (∝ v²)
  if(C.state===2){ C.t+=dt; const k=Math.min(1,C.t/1.5); C.g.scale.set(1+k*.3,Math.max(.08,1-k),Math.max(.15,1-k*.8));
    C.g.position.y=Math.max(groundH(C.g.position.x,C.g.position.z)+.2, C.g.position.y-dt*1.5); if(C.t>20){ jetChuteRemove(); } }
  return 0;
}
function jetChuteRemove(){ const C=JET_CHUTE; if(C.g){ if(C.g.parent) C.g.parent.remove(C.g); C.g.visible=false; } C.state=0; }

/* ---------- výstražný systém (len simulácia, vo vzduchu): panel výstrah hore v strede + zvukové signály (vlastné tóny).
   Červené (súrne, opakovaný rýchly tón): ŤAHAJ HORE (náraz do terénu do 6 s), PÁD (uhol nábehu blízko kritického / malá rýchlosť),
   PREŤAŽENIE (> 8 g). Oranžové (raz dvojtón): PODVOZOK (nízko, pomaly, klesá, podvozok hore), RÝCHLOSŤ PODVOZKA (podvozok dole
   nad 550 km/h), VÝŠKA (pod 60 m nad terénom bez podvozku). ---------- */
const JET_WARN={ el:null, items:{}, beepT:0, last:{}, sayT:0, voice:undefined };
const JET_WARN_DEF=[
  ['missile','RAKETA','r'], ['pullup','ŤAHAJ HORE','r'], ['stall','PÁD','r'], ['over_g','PREŤAŽENIE','r'], ['lzp','ZAKÁZANÝ PRIESTOR','r'],
  ['radar','RADAR','a'], ['lzpnear','LZP1 PRED TEBOU','a'], ['gear','PODVOZOK','a'], ['gearspd','RÝCHLOSŤ PODVOZKA','a'], ['alt','VÝŠKA','a'] ];
function jetWarnBuild(){
  const css=document.createElement('style'); css.textContent=
    '#jetWarn{position:fixed;left:50%;top:64px;transform:translateX(-50%);display:flex;gap:6px;z-index:7;pointer-events:none}'+
    'body.touch #jetWarn{top:96px}'+
    '#jetWarn .w{display:none;font:800 13px sans-serif;letter-spacing:.06em;padding:5px 10px;border-radius:5px;border:2px solid;background:rgba(10,8,6,.78)}'+
    '#jetWarn .w.on{display:block}'+
    '#jetWarn .w.r{color:#ff4636;border-color:#ff4636;animation:jwBlink .5s steps(2) infinite}'+
    '#jetWarn .w.a{color:#ffb020;border-color:#ffb020}'+
    '@keyframes jwBlink{50%{opacity:.25}}';
  document.head.appendChild(css);
  const el=document.createElement('div'); el.id='jetWarn'; document.body.appendChild(el); JET_WARN.el=el;
  for(const [k,txt,c] of JET_WARN_DEF){ const d=document.createElement('div'); d.className='w '+c; d.textContent=txt; el.appendChild(d); JET_WARN.items[k]=d; }
}
function jetWarnTone(freqs, dur, vol){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t=c.currentTime;
  freqs.forEach((f,i)=>{ const o=c.createOscillator(), g=c.createGain(); o.type='square'; o.frequency.value=f;
    const t0=t+i*dur; g.gain.setValueAtTime(0,t0); g.gain.linearRampToValueAtTime(vol,t0+.01); g.gain.setValueAtTime(vol,t0+dur*.8); g.gain.linearRampToValueAtTime(0,t0+dur);
    o.connect(g); g.connect(audio.master); o.start(t0); o.stop(t0+dur+.02); });
}
function jetWarnings(dt){
  if(!JET_WARN.el) jetWarnBuild();
  const air=JET.on && state==='drive' && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on), live=air && !(JET.arcade && JET.type!=='l39') && !JET.ground;   // L-39 arkádu nemá – nastavenie MiGu mu výstrahy nevypína
  const W={};
  if(air){ samWarn(W); mpdWarn(W); }   // raketa PVO, zakázaný priestor, radar – aj v arkáde a na zemi
  if(live){
    const LM=JET.lim||{ stall:220, g:8, gear:350, gearspd:550, amax:JET_AMAX };   // L-39 má iné medze (JET.lim)
    const kmh=JET.V*3.6, agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z)-JET.gearH, vy=JET.vel? JET.vel.y : 0;
    // náraz do terénu: čas do dotyku pri súčasnom klesaní (aj terén pred stíhačkou o 3 s)
    const F=_jF.set(0,0,1).applyQuaternion(JET.q), ax=JET.pos.x+F.x*JET.V*3, az=JET.pos.z+F.z*JET.V*3, aglA=JET.pos.y-groundH(ax,az)-JET.gearH;
    const tti= vy<-1? agl/-vy : 1e9, landing=JET.gear && kmh<LM.gear && vy>-6;
    W.pullup=!landing && (tti<6 || aglA<5+Math.max(0,-vy)*1.5);
    W.stall=(JET.alpha||0)>LM.amax*.85 || (kmh<LM.stall && agl>15);
    W.over_g=(JET.nLoad||0)>LM.g;
    W.gear=!JET.gear && agl<150 && kmh<LM.gear && vy<-1;
    W.gearspd=JET.gear && kmh>LM.gearspd;
    W.alt=!JET.gear && agl<60 && !W.pullup;
  }
  let red=false, newAmber=false;
  const lzpQuiet=typeof samAllDead==='function' && samAllDead(), mute=k=>lzpQuiet && (k==='lzp' || k==='lzpnear');   // PVO zničená – LZP1 len na HUD, bez tónu a hlasu
  for(const [k,,c] of JET_WARN_DEF){ const on=!!W[k]; JET_WARN.items[k].classList.toggle('on',on);
    if(on && c==='r' && !mute(k)) red=true; if(on && c==='a' && !mute(k) && !JET_WARN.last[k]){ const now=performance.now(); JET_WARN.ann=JET_WARN.ann||{};
      if(now-(JET_WARN.ann[k]||-1e9)>15000){ newAmber=true; JET_WARN.ann[k]=now; } }   // tá istá oranžová výstraha s tónom a hlasom najviac raz za 15 s
    JET_WARN.last[k]=on; }
  // zvuk: červené – rýchle pípanie (opakovane), oranžové – dvojtón pri vzniku
  JET_WARN.beepT-=dt;
  if(red && JET_WARN.beepT<=0){ JET_WARN.beepT=.42; jetWarnTone(W.missile? [1700,1700,1700] : W.pullup? [1250,1250] : W.stall? [880,700] : W.lzp && !lzpQuiet? [520,520] : [1000],W.missile? .07 : .11,.06); }
  if(!red) JET_WARN.beepT=0;
  if(newAmber) jetWarnTone([660,880],.16,.05);
  // hlas po slovensky: najsúrnejšia červená sa opakuje každé ~2,5 s, oranžová raz pri vzniku
  JET_WARN.sayT-=dt;
  const top=JET_WARN_DEF.find(([k,,c])=>c==='r' && W[k] && !mute(k));
  if(top && (JET_WARN.sayT<=0 || JET_WARN.lastTop!==top[0])){ JET_WARN.sayT=top[0]==='lzp'? 10 : 2.5; jetSayKey(top[0],true); }   // nová výstraha hneď, tá istá každé 2,5 s (zakázaný priestor každých 10 s)
  else if(!top && newAmber){ const a=JET_WARN_DEF.find(([k,,c])=>c==='a' && W[k] && !mute(k)); if(a) jetSayKey(a[0],false); }
  JET_WARN.lastTop=top? top[0] : null;
  if(!top && !Object.values(W).some(Boolean) && JET_WARN.speaking){ JET_WARN.speaking=false; try{ speechSynthesis.cancel(); }catch(e){} try{ JET_WARN.src && JET_WARN.src.stop(); }catch(e){} JET_WARN.sayT=0; }
}
const JET_WARN_SAY={ pullup:'Ťahaj hore! Ťahaj hore!', stall:'Pád! Pád!', over_g:'Preťaženie!', gear:'Podvozok!', gearspd:'Rýchlosť podvozka!', alt:'Výška!',
  missile:'Raketa! Raketa! Svetlice!', lzp:'Zakázaný priestor! Opusti priestor!', radar:'Radar!', lzpnear:'Pozor, zakázaný priestor!' };
// syntéza reči prehliadača: slovenský hlas (inak český); bez nich mlčí (len tóny) – anglický hlas by slovo skomolil
function jetSayVoice(){
  if(typeof speechSynthesis==='undefined') return null;
  const vs=speechSynthesis.getVoices(); if(!vs.length) return undefined;   // hlasy sa ešte načítavajú
  return vs.find(v=>/^sk/i.test(v.lang)) || vs.find(v=>/^cs/i.test(v.lang)) || null;
}
// nahraté hlásenia (data/voice-warnings.js, eSpeak NG) cez Web Audio; bez nich syntéza reči prehliadača
function jetSayKey(k, urgent){
  const D=window.LEVICE_VOICE_WARN; if(!D || !D[k] || !audio.ctx || audio.muted){ jetSay(JET_WARN_SAY[k],urgent); return; }
  const B=JET_WARN.buf||(JET_WARN.buf={});
  const play=()=>{ if(JET_WARN.src && urgent){ try{ JET_WARN.src.stop(); }catch(e){} }
    const c=audio.ctx, s=c.createBufferSource(); s.buffer=B[k]; const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1500; f.Q.value=.6;   // znie ako z prilby
    const g=c.createGain(); g.gain.value=1.6; s.connect(f); f.connect(g); g.connect(audio.master); s.start(); JET_WARN.src=s; JET_WARN.speaking=true; };
  if(B[k]) return play();
  if(B[k+'_l']) return; B[k+'_l']=true;
  const bin=atob(D[k].split(',')[1]), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  audio.ctx.decodeAudioData(u.buffer).then(b=>{ B[k]=b; play(); }).catch(()=>{});
}
function jetSay(text, urgent){
  if(audio.muted || typeof speechSynthesis==='undefined') return;
  if(JET_WARN.voice===undefined || JET_WARN.voice===null && !JET_WARN.voiceChecked){ const v=jetSayVoice(); if(v!==undefined){ JET_WARN.voice=v; JET_WARN.voiceChecked=true; } }
  if(!JET_WARN.voice) return;
  try{ if(urgent) speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text); u.voice=JET_WARN.voice; u.lang=JET_WARN.voice.lang; u.rate=urgent? 1.25 : 1.1; u.pitch=1.15; u.volume=.9;
    speechSynthesis.speak(u); JET_WARN.speaking=true; }catch(e){}
}

// zlomené predné koleso: stíhačka mimo dráhy pod 100 km/h – nos klesne na zem, rýchlo zastaví (dre o zem), po 2 s späť na letisko
function jetNoseCollapse(){
  JET.collapseT=2; JET.collapseK=0; JET.thr=0; JET.spool=Math.min(JET.spool||0,.2); JET.ab=false;
  for(const p of JET.noseParts||[]) p.visible=false;
  JET.shake=.7; if(typeof thud==='function') thud(.8); showMsg('Zlomené predné koleso. Späť na letisko…',2000);
}
function jetNoseCollapseStep(dt){
  JET.collapseT-=dt; JET.collapseK=Math.min(1,(JET.collapseK||0)+dt/.3);
  JET.V=Math.max(0,JET.V-22*dt);                                           // nos dre o zem
  const F=_jF.set(0,0,1).applyQuaternion(JET.q), hl=Math.hypot(F.x,F.z)||1, yaw=Math.atan2(F.x,F.z);
  JET.pos.x+=F.x/hl*JET.V*dt; JET.pos.z+=F.z/hl*JET.V*dt;
  // nos (7 m pred stredom) klesne o ~1,6 m: sklon −0,22 rad, stred trochu nižšie
  const pitch=-.22*JET.collapseK; JET.q.setFromEuler(new THREE.Euler(-pitch,yaw,0,'YXZ'));
  JET.pos.y=groundH(JET.pos.x,JET.pos.z)+JET.gearH-.3*JET.collapseK;
  JET.shake=Math.max(JET.shake||0, JET.V>3? .25 : 0); JET.shake=Math.max(0,JET.shake-dt*1.4);
  car.x=JET.pos.x; car.z=JET.pos.z; car.y=JET.pos.y-JET.gearH;
  jetMesh(dt); jetSound(JET.spool,false); jetThrottleHud(); jetWarnings(dt);
  if(JET.collapseT<=0){ jetReset(); showMsg('Nová stíhačka na dráhe',1500); }
}

// HUD stíhačky (len simulácia) podľa fotky z kokpitu MiG-29AS: pri okrajoch obrazovky rýchlosť (uzly) s Machom, pás kurzu, výška (stopy)
// a stupnica uhla nábehu; pri bode pred nosom (tam letia rakety) symbol lietadla, štvorček = kam naozaj letí (vektor letu),
// čiary sklonu zarovnané so skutočným horizontom; sklon a náklon ukazuje okrúhly umelý horizont pri pravom okraji (jetAdiDraw).
// Arkáda: len zelený prerušovaný obdĺžnik ako zameriavač.
const JET_SIGHT={ cv:null, g:null, w:0, h:0, on:false, mini:null, miniT:0, v:new THREE.Vector3(), d:new THREE.Vector3(), hd:new THREE.Vector3(), sd:new THREE.Vector3() };
function jetHudProject(dir,out){   // smer zo stredu kamery → bod na obrazovke (px), null ak je za kamerou
  JET_SIGHT.v.copy(camera.position).addScaledVector(dir,1000).project(camera);
  if(JET_SIGHT.v.z>1 || JET_SIGHT.v.z<-1) return null;
  out.x=(JET_SIGHT.v.x+1)/2*JET_SIGHT.w; out.y=(1-JET_SIGHT.v.y)/2*JET_SIGHT.h; return out;
}
// umelý horizont (okrúhly budík z kokpitu) pri pravom okraji: nebo/zem sa natáča podľa náklonu a posúva podľa sklonu (po 5°, čísla po 10°),
// pevný žltý symbol lietadla, stupnica náklonu na obvode (0, 10, 20, 30, 45, 60, 90°) s ukazovateľom smeru k oblohe, pod ním čísla
function jetAdiDraw(g,cx,cy,R,S,pitch,roll,font){
  const pd=pitch*180/Math.PI, k=R/40;   // 40° na polomer
  g.save(); g.shadowBlur=0;
  g.beginPath(); g.arc(cx,cy,R+7*S,0,Math.PI*2); g.fillStyle='rgba(18,20,23,.85)'; g.fill();
  g.save(); g.beginPath(); g.arc(cx,cy,R,0,Math.PI*2); g.clip();
  g.translate(cx,cy); g.rotate(-roll);
  const hy=pd*k; g.fillStyle='#3f8fd2'; g.fillRect(-2*R,-3*R,4*R,3*R+hy); g.fillStyle='#8b5a2e'; g.fillRect(-2*R,hy,4*R,3*R);
  g.strokeStyle='#fff'; g.fillStyle='#fff'; g.lineWidth=Math.max(1,1.3*S); g.font=font(Math.max(7.5,9*S)); g.textAlign='center'; g.textBaseline='middle';
  g.beginPath(); g.moveTo(-2*R,hy); g.lineTo(2*R,hy); g.stroke();
  for(let p=-90;p<=90;p+=5){ if(!p) continue; const y=hy-p*k; if(Math.abs(y)>R) continue; const w=(p%10? 7 : 16)*S;
    g.beginPath(); g.moveTo(-w,y); g.lineTo(w,y); g.stroke(); if(p%10===0 && p%20===0){ g.fillText(Math.abs(p),-w-Math.max(7,9*S),y); g.fillText(Math.abs(p),w+Math.max(7,9*S),y); } }   // na malom budíku len každá druhá desiatka
  // ukazovateľ smeru k oblohe (ide s horizontom)
  g.beginPath(); g.moveTo(0,-R+2*S); g.lineTo(-5*S,-R+11*S); g.lineTo(5*S,-R+11*S); g.closePath(); g.fillStyle='#ffd21a'; g.fill();
  g.restore();
  // stupnica náklonu na obvode (pevná)
  g.strokeStyle='#fff'; g.lineWidth=Math.max(1,1.4*S);
  g.beginPath(); for(const a of [-90,-60,-45,-30,-20,-10,0,10,20,30,45,60,90]){ const t=-Math.PI/2+a*Math.PI/180, L=(a%30===0? 7 : 4)*S;
    g.moveTo(cx+Math.cos(t)*R,cy+Math.sin(t)*R); g.lineTo(cx+Math.cos(t)*(R+L),cy+Math.sin(t)*(R+L)); } g.stroke();
  // pevný symbol lietadla
  g.strokeStyle='#ffd21a'; g.lineWidth=Math.max(2,3*S); g.beginPath();
  g.moveTo(cx-R*.62,cy); g.lineTo(cx-R*.22,cy); g.lineTo(cx-R*.12,cy+R*.1); g.moveTo(cx+R*.62,cy); g.lineTo(cx+R*.22,cy); g.lineTo(cx+R*.12,cy+R*.1); g.stroke();
  g.fillStyle='#ffd21a'; g.beginPath(); g.arc(cx,cy,2.5*S,0,Math.PI*2); g.fill();
  // čísla pod budíkom
  const rd=Math.round(roll*180/Math.PI), pr=Math.round(pd);
  g.fillStyle='rgba(130,255,90,.95)'; g.shadowColor='rgba(0,0,0,.55)'; g.shadowBlur=3; g.font=font(Math.max(10,11*S)); g.textAlign='center'; g.textBaseline='middle';
  g.fillText(`SKLON ${pr>0? '+' : ''}${pr}°`,cx,cy+R+Math.max(15,20*S));
  g.fillText(`NÁKLON ${Math.abs(rd)}°${rd>0? ' P' : rd<0? ' Ľ' : ''}`,cx,cy+R+Math.max(28,36*S));
  g.restore();
}
function jetHudDraw(){
  const show=JET.on && state==='drive' && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on) && !keys['KeyC'];
  if(!JET_SIGHT.cv){ if(!show) return;
    const cv=document.createElement('canvas'); cv.id='jetHud'; cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
    document.body.appendChild(cv); JET_SIGHT.cv=cv; JET_SIGHT.g=cv.getContext('2d'); }
  if(JET.type==='l39'){ l39HudDraw(JET_SIGHT.cv, JET_SIGHT.g); return; }   // L-39 kreslí pásmový HUD do tej istej plátna
  const H=JET_SIGHT, cv=H.cv, g=H.g;
  if(!show){ if(H.on){ g.clearRect(0,0,cv.width,cv.height); H.on=false; } return; }
  H.on=true;
  const dpr=Math.min(2,window.devicePixelRatio||1), W=window.innerWidth, Hh=window.innerHeight;
  if(cv.width!==Math.round(W*dpr) || cv.height!==Math.round(Hh*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(Hh*dpr); H.miniT=0; }
  H.w=W; H.h=Hh; g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,Hh);
  camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  _jF.set(0,0,1).applyQuaternion(JET.q); _jU.set(0,1,0).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
  const roll=Math.atan2(-_jR.y,_jU.y);
  // stred = bod 1 km pred nosom (rakety letia rovno z pylónov, posun pylónov sa na tú diaľku stratí)
  H.v.copy(JET.pos).addScaledVector(_jF,1000).project(camera);
  const S=Math.min(W,Hh)/720*1.3, C=S*.72;   // S = okraje, C = menší stred
  const col='rgba(130,255,90,.95)';
  g.strokeStyle=col; g.fillStyle=col; g.lineWidth=Math.max(1.3,1.6*S); g.shadowColor='rgba(0,0,0,.55)'; g.shadowBlur=3; g.textBaseline='middle';
  const font=n=>`600 ${Math.round(n)}px Consolas,"DejaVu Sans Mono",monospace`;
  const line=(x0,y0,x1,y1)=>{ g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke(); };
  const ok=H.v.z<=1, ax=(H.v.x+1)/2*W, ay=(1-H.v.y)/2*Hh;
  const locked=typeof jetLockDraw==='function' && jetLockDraw(g, C), red='rgba(255,40,30,.95)';
  g.save(); samHudDraw(g,W,Hh,S); g.restore();   // smer k raketám PVO, počet svetlíc
  misHudDraw(g,W,Hh,S);   // ciele misie (missions.js)
  alnHudDraw(g,W,Hh,S);   // menovky dopravných lietadiel (airliners.js)
  // kanón GŠ-30-1: zameriavací krúžok (dopad na 600 m s predsunom) a počet nábojov (l39.js)
  if(typeof l39GunSight==='function'){ g.save();
    l39GunSight(g,(x,y,z)=>{ _jA.set(x,y,z).project(camera); return _jA.z>1? null : { x:(_jA.x+1)/2*W, y:(1-_jA.y)/2*Hh }; },col,true);
    const nG=L39_GUN.nMig; g.fillStyle=nG===0? red : col; g.font=font(13*S); g.textAlign='center'; if(!ckpPanelLive()) g.fillText('GŠ-30  '+nG,W/2,Hh-70*S); g.restore(); }
  g.strokeStyle=col; g.fillStyle=col; g.lineWidth=Math.max(1.3,1.6*S);
  if(JET.arcade){ if(ok){ if(locked) g.strokeStyle=red; g.setLineDash([6*C,4*C]); g.strokeRect(ax-22*C,ay-15*C,44*C,30*C); g.setLineDash([]); } return; }
  if(ok){
    g.lineWidth=Math.max(1.2,1.6*C);
    // čiary sklonu po 10° (záporné čiarkovane, háčiky k horizontu), horizont dlhý – orezané na okolie stredu
    const hx=_jF.x, hz=_jF.z, hl=Math.hypot(hx,hz);
    if(hl>1e-3) H.hd.set(hx/hl,0,hz/hl); else H.hd.set(_jU.x,0,_jU.z).normalize().multiplyScalar(-Math.sign(_jF.y));
    H.sd.set(-H.hd.z,0,H.hd.x);
    const pA={x:0,y:0}, pB={x:0,y:0};
    g.save(); g.beginPath(); g.rect(ax-110*C,ay-110*C,230*C,220*C); g.clip(); g.font=font(11*C);
    for(let p=-90;p<=90;p+=10){
      const pr=p*Math.PI/180; H.d.copy(H.hd).multiplyScalar(Math.cos(pr)); H.d.y+=Math.sin(pr);
      if(!jetHudProject(H.d,pA)) continue;
      H.d.addScaledVector(H.sd,.02); if(!jetHudProject(H.d,pB)) continue;
      if(Math.hypot(pA.x-ax,pA.y-ay)>300*C) continue;
      let ux=pB.x-pA.x, uy=pB.y-pA.y; const ul=Math.hypot(ux,uy)||1; ux/=ul; uy/=ul;
      const half=(p===0? 110 : 40)*C, gap=(p===0? 14 : 16)*C, tick=(p>0? 6 : -6)*C;
      g.setLineDash(p<0? [6*C,4*C] : []); g.beginPath();
      for(const s of [-1,1]){ const x1=pA.x+ux*half*s, y1=pA.y+uy*half*s;
        g.moveTo(pA.x+ux*gap*s,pA.y+uy*gap*s); g.lineTo(x1,y1); if(p) g.lineTo(x1-uy*tick,y1+ux*tick); }
      g.stroke(); g.setLineDash([]);
      if(p){ g.save(); g.translate(pA.x+ux*(half+11*C),pA.y+uy*(half+11*C)); g.rotate(Math.atan2(uy,ux)); g.textAlign='center'; g.fillText(Math.abs(p),0,0); g.restore(); }
    }
    g.restore();
    // symbol lietadla (smer nosa = kam letia rakety): krídla s medzerou a zvislý kýl hore
    if(locked){ g.strokeStyle=red; g.fillStyle=red; }   // zamknutý cieľ – zameriavač červený
    line(ax-40*C,ay,ax-11*C,ay); line(ax+11*C,ay,ax+40*C,ay); line(ax,ay-4*C,ax,ay-26*C);
    g.beginPath(); g.arc(ax,ay,1.8*C,0,Math.PI*2); g.fill();
    g.strokeStyle=col; g.fillStyle=col;
    // vektor letu (štvorček): kam stíhačka naozaj letí – pri uhle nábehu je pod nosom
    if(JET.vel && JET.V>5 && !JET.ground){ H.d.copy(JET.vel).normalize();
      if(jetHudProject(H.d,pA)){ const q=7*C; g.strokeRect(pA.x-q,pA.y-q,2*q,2*q); } }
  }
  jetAdiDraw(g,W-46*S,Hh/2,32*S,S*.5,Math.asin(Math.max(-1,Math.min(1,_jF.y))),roll,font);
  // okraje obrazovky: vľavo hore rýchlosť, hore v strede kurz, vpravo hore výška (pred minimapou), vľavo pod rýchlosťou uhol nábehu
  if(H.miniT--<=0){ H.miniT=60; const m=document.getElementById('miniWrap'); H.mini=m? m.getBoundingClientRect() : null; }
  const mr=H.mini, miniLeft=mr && mr.width && mr.left<W/2;
  const lx=(miniLeft? mr.right : 0)+18*S, rx=(mr && mr.width && !miniLeft? mr.left : W)-18*S, ty=32*S;
  const M=jetMach(), kt=Math.round(JET.V*1.9438);
  g.textAlign='left'; g.font=font(11*S); g.fillText(M.toFixed(2),lx,ty-12*S);
  g.font=font(17*S); g.fillText(kt,lx,ty+6*S); const tw=g.measureText(kt).width; line(lx,ty+17*S,lx+tw,ty+17*S);
  const altM=JET.pos.y-(JET.gearH||2)+(typeof DEM!=='undefined' && DEM.ok? DEM.base-GEOID_N : 0);
  g.textAlign='right'; g.font=font(17*S); g.fillText(Math.round(altM*3.2808/10)*10,rx,ty+6*S);
  // pás kurzu (čísla = desiatky stupňov, ryska každých 5°), zárez v strede
  const hdg=((Math.atan2(_jF.x,-_jF.z)*180/Math.PI)+360)%360, k=2.6*S, hw=70*S, cx=W/2, hy=ty;
  g.save(); g.beginPath(); g.rect(cx-hw,hy-16*S,2*hw,32*S); g.clip(); g.font=font(13*S); g.textAlign='center';
  line(cx-hw,hy+8*S,cx+hw,hy+8*S);
  for(let d=Math.ceil((hdg-30)/5)*5; d<=hdg+30; d+=5){ const x=cx+(d-hdg)*k, D=((d%360)+360)%360;
    line(x,hy+8*S,x,hy+(D%10? 4 : 2)*S); if(D%10===0) g.fillText(D/10,x,hy-5*S); }
  g.restore();
  g.beginPath(); g.moveTo(cx,hy+9*S); g.lineTo(cx-4*S,hy+15*S); g.lineTo(cx+4*S,hy+15*S); g.closePath(); g.fill();
  // stupnica uhla nábehu −10…40° (kritický uhol 24°), ukazovateľ zo strany s číslom; mimo rozsahu sa zastaví na konci
  const aK=Math.min(4*S,(Hh*.5)/50), aX=lx+26*S, a0=ty+58*S+40*aK, alD=(JET.alpha||0)*180/Math.PI, al=Math.max(-10,Math.min(40,alD));
  line(aX,a0+10*aK,aX,a0-40*aK); g.font=font(10*S); g.textAlign='right';
  for(let a=-10;a<=40;a+=5){ line(aX-(a%10? 3 : 6)*S,a0-a*aK,aX,a0-a*aK); if(a%10===0) g.fillText(a,aX-9*S,a0-a*aK); }
  const ky=a0-JET_AMAX*180/Math.PI*aK; g.setLineDash([3*S,3*S]); line(aX,ky,aX+14*S,ky); g.setLineDash([]);   // kritický uhol
  g.beginPath(); g.moveTo(aX+2*S,a0-al*aK); g.lineTo(aX+10*S,a0-al*aK-5*S); g.lineTo(aX+10*S,a0-al*aK+5*S); g.closePath(); g.fill();
  g.textAlign='left'; g.font=font(11*S); g.fillText(Math.round(alD),aX+14*S,a0-al*aK);
  g.font=font(13*S); g.textAlign='center'; g.fillText('α',aX,a0-40*aK-14*S);
}
