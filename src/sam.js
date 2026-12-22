'use strict';
// Levice 3D – zakázaný priestor LZP1 Mochovce a protivzdušná obrana elektrárne, svetlice stíhačky.
// LZP1 podľa AIP SR (ENR 5.1): kruh s polomerom 2 km, stred 48°15′33″ N 18°27′25″ E, od zeme po 5 000 ft AMSL (1 524 m n. m.), H24.
// Protivzdušná obrana je herná (v skutočnosti pri Mochovciach nie je): 4 batérie okolo priestoru – 2 radarové dlhého dosahu
// (zvislé kontajnery a radar, rakety navádzané odrazom radaru batérie) a 2 krátkeho dosahu s tepelným navádzaním (otočná veža).
// Po vlete do LZP1 a krátkom upozornení strieľajú na stíhačku. F (mobil ✨) vypustí naraz svetlice (proti tepelným raketám)
// aj chaff (proti radarovým). Úspech nie je istý: závisí od vzdialenosti rakety, forsáže, zákruty, letu kolmo na radar
// a s každou ďalšou dávkou na tú istú raketu klesá. Radarová raketa stratí navádzanie aj vtedy, keď radar batérie stíhačku nevidí
// (terén, let kolmo na radar nízko – „notch“). Batériu sa dá zničiť vlastnou raketou (zámok medzerníkom).
const LZP1={ lat:48.259167, lon:18.456944, r:2000, top:1524, x:0, z:0, ok:false };
const SAM={ sites:[], mis:[], flares:[], chaff:[], booms:[], jg:0, ci:0, built:false, inside:false, grace:0, hostT:0, hostile:false, flareCD:0, fi:0,
  jv:new THREE.Vector3(), jLast:new THREE.Vector3(), jOk:false, warnNear:false, launchMsgT:0 };
const SAM_MIN_AGL=30, SAM_CLEAR=3;   // minimálna výška cieľa nad terénom (odrazy od zeme), rezerva nad terénom na spojnici
const SAM_GRACE=4, SAM_HOSTILE=10, SAM_MAXAIR=2, SAM_FUZE=12, SAM_KILL=18;   // hrateľnosť: najviac 2 rakety naraz, menší zápalník a dosah výbuchu
const SAM_FLARES=30, SAM_CHAFF=30, SAM_SALVO_CD=.6;   // MiG-29: 2 výmetnice BVP-30-26M, spolu 60 nábojov (svetlice PPI-26 a chaff PPR-26)
// druhy batérií: rad = radarová dlhého dosahu, ir = krátkeho dosahu s tepelným navádzaním
// L, d = dĺžka a priemer rakety (rad ~ 48N6 systému S-300: 7,5 m × 0,515 m; ir ~ 9M37: 2,2 m × 0,12 m), ign = studený štart
// (raketu vyhodí plyn z kontajnera, motor sa zapáli až nad ním), smoke = veľkosť dymu, ammo = rakety na batérii (4 kontajnery / rúry)
const SAM_KIND={ rad:{ range:9000, ant:7, reload:7, vmax:1150, burn:4.5, acc:300, gmax:30, life:18, L:7.5, d:.515, ign:.45, smoke:1, ammo:4 },
                 ir:{ range:5500, ant:3.2, reload:5, vmax:750, burn:3, acc:350, gmax:24, life:12, L:2.2, d:.12, ign:0, smoke:.45, ammo:4 } };
const _sA=new THREE.Vector3(), _sB=new THREE.Vector3(), _sC=new THREE.Vector3(), _sUp=new THREE.Vector3(0,1,0);

function samInit(){
  if(LZP1.ok) return; const p=project(LZP1.lat,LZP1.lon); LZP1.x=p.x; LZP1.z=p.z; LZP1.ok=true;
}
// nadmorská výška bodu hry (výšky v hre sú relatívne k DEM.base)
function samAmsl(y){ return y+(typeof DEM!=='undefined' && DEM.ok? DEM.base-GEOID_N : 0); }
function samInLzp(x,y,z){ samInit(); return Math.hypot(x-LZP1.x,z-LZP1.z)<LZP1.r && samAmsl(y)<LZP1.top; }

/* ---------- modely: odpaľovacie zariadenie (podvozok 8×8, 4 kontajnery takmer zvislo) a radar s otočnou anténou ---------- */
function samMats(){
  if(SAM.mat) return SAM.mat;
  return SAM.mat={ olive:new THREE.MeshLambertMaterial({ color:0x55603a }), dark:new THREE.MeshLambertMaterial({ color:0x26282a }),
    tube:new THREE.MeshLambertMaterial({ color:0x6a7448 }), glass:new THREE.MeshLambertMaterial({ color:0x1d2a30 }),
    burnt:new THREE.MeshLambertMaterial({ color:0x1b1a18 }) };
}
function samChassis(g, L){
  const M=samMats(), body=new THREE.Mesh(new THREE.BoxGeometry(2.7,1.1,L),M.olive); body.position.set(0,1.45,0); g.add(body);
  const cab=new THREE.Mesh(new THREE.BoxGeometry(2.7,1.6,2.2),M.olive); cab.position.set(0,2.0,L/2-1.1); g.add(cab);
  const win=new THREE.Mesh(new THREE.BoxGeometry(2.4,.6,.05),M.glass); win.position.set(0,2.35,L/2+.01); g.add(win);
  const wg=new THREE.CylinderGeometry(.62,.62,.5,12); wg.rotateZ(Math.PI/2);
  const n=4; for(let i=0;i<n;i++) for(const s of [-1,1]){ const w=new THREE.Mesh(wg,M.dark); w.position.set(s*1.25,.62,L/2-1.4-i*(L-2.6)/(n-1)); g.add(w); }
}
function samLauncherModel(){
  const g=new THREE.Group(), M=samMats(); samChassis(g,11);
  const piv=new THREE.Group(); piv.position.set(0,2.1,-4.6); g.add(piv);
  const tg=new THREE.CylinderGeometry(.42,.42,7.5,12); tg.translate(0,3.75,0);
  const rounds=[];   // rakety v kontajneroch: po výstrele zmizne veko (prázdny kontajner je otvorený)
  for(const [x,z] of [[-.47,-.47],[.47,-.47],[-.47,.47],[.47,.47]]){ const t=new THREE.Mesh(tg,M.tube); t.position.set(x,0,z); piv.add(t);
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.44,.44,.08,12),M.dark); cap.position.set(x,7.5,z); piv.add(cap);
    rounds.push({ mesh:cap, at:new THREE.Vector3(x,4,z) }); }
  const frame=new THREE.Mesh(new THREE.BoxGeometry(2.2,.3,2.2),M.dark); frame.position.y=.15; piv.add(frame);
  piv.rotation.x=.12;                 // os y kontajnerov = takmer zvisle, mierne dozadu
  g.userData.piv=piv; g.userData.rounds=rounds; return g;
}
function samIrLauncherModel(){   // krátky dosah: podvozok s otočnou vežou, 4 rúry na ramenách po bokoch optického zameriavača
  const g=new THREE.Group(), M=samMats(); samChassis(g,7.5);
  const tur=new THREE.Group(); tur.position.set(0,2.0,-1.6); g.add(tur);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1,1.1,.6,14),M.olive); base.position.y=.3; tur.add(base);
  const eye=new THREE.Mesh(new THREE.BoxGeometry(.7,.8,.8),M.dark); eye.position.set(0,1,0); tur.add(eye);
  const piv=new THREE.Group(); piv.position.set(0,1.05,0); tur.add(piv);
  const tg=new THREE.CylinderGeometry(.14,.14,2.4,10); tg.rotateX(Math.PI/2);
  const rounds=[];   // rakety v rúrach: vystrelená rúra zmizne (prázdne rameno)
  for(const sx of [-1,1]){ const arm=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,1.2),M.dark); arm.position.set(sx*.55,0,0); arm.rotation.z=Math.PI/2; piv.add(arm);
    for(const [dx,dy] of [[0,.16],[0,-.16]]){ const t=new THREE.Mesh(tg,M.tube); t.position.set(sx*(.85+dx),dy,.2); piv.add(t);
      rounds.push({ mesh:t, at:new THREE.Vector3(sx*(.85+dx),dy,1.5) }); } }
  rounds.sort((a,b)=>b.at.y-a.at.y || a.at.x-b.at.x);   // vľavo hore, vpravo hore, vľavo dole, vpravo dole
  piv.rotation.x=-.35; g.userData.piv=piv; g.userData.tur=tur; g.userData.rounds=[rounds[0],rounds[1],rounds[2],rounds[3]]; return g;
}
function samRadarModel(){
  const g=new THREE.Group(), M=samMats(); samChassis(g,9);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.18,.24,4,8),M.dark); mast.position.set(0,4,-2); g.add(mast);
  const head=new THREE.Group(); head.position.set(0,6.1,-2); g.add(head);
  const ant=new THREE.Mesh(new THREE.BoxGeometry(4.2,2.6,.25),M.olive); ant.rotation.x=-.25; head.add(ant);
  const face=new THREE.Mesh(new THREE.BoxGeometry(3.9,2.3,.05),M.dark); face.position.z=.15; face.rotation.x=-.25; head.add(face);
  g.userData.head=head; return g;
}
// vodná plocha (OSM jazerá, nádrže) alebo rieka do 20 m – batéria nesmie stáť vo vode
function samInWater(x,z){
  for(const wa of WORLD.waterAreas||[]){
    if(!wa.bb){ let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const p of wa.pts){ a=Math.min(a,p.x); b=Math.min(b,p.z); c=Math.max(c,p.x); d=Math.max(d,p.z); } wa.bb=[a-25,b-25,c+25,d+25]; }
    if(x<wa.bb[0]||z<wa.bb[1]||x>wa.bb[2]||z>wa.bb[3]) continue;
    if(pointInPoly(x,z,wa.pts)) return true;
    for(let i=0;i<wa.pts.length;i++){ const p=wa.pts[i], q=wa.pts[(i+1)%wa.pts.length]; if(pointSegDist(x,z,p.x,p.z,q.x,q.z)<20) return true; } }
  if(WORLD.riverGrid){ const Q=[]; WORLD.riverGrid.query(x,z,Q); for(const r of Q) if(segClosest(x,z,r.ax,r.az,r.bx,r.bz).d<(r.hw||4)+20) return true; }
  return false;
}
// miesto batérie: rovné pole bez budov, ciest a vody, mimo areálu elektrárne
function samSpotOk(x,z){
  const B=[]; WORLD.bldGrid.query(x,z,B); if(B.length) return false;
  if(samInWater(x,z)) return false;
  const R=[]; WORLD.roadGrid.query(x,z,R); for(const s of R) if(segClosest(x,z,s.ax,s.az,s.bx,s.bz).d<(s.hw||4)+18) return false;
  if(typeof mochInPlant==='function' && mochInPlant(x,z)) return false;
  if(WORLD.bounds && !pointInPoly(x,z,WORLD.bounds)) return false;
  const h=groundH(x,z); for(const [dx,dz] of [[20,0],[-20,0],[0,20],[0,-20]]) if(Math.abs(groundH(x+dx,z+dz)-h)>2.2) return false;
  return true;
}
function samBuild(){
  SAM.built=true; samInit();
  // pri každom načítaní iné rozostavenie: celé pootočené, každá batéria ±20° a 2,2–3,2 km od stredu; druhy sa striedajú (obkľúčenie ostáva)
  const rot=Math.random()*360, kinds=Math.random()<.5? ['rad','ir'] : ['ir','rad'];
  for(let i=0;i<4;i++){
    const kind=kinds[i%2], K=SAM_KIND[kind]; let spot=null;
    for(let tr=0;tr<8 && !spot;tr++){   // bez voľného miesta (les, voda, obec) skúsi iný náhodný uhol a vzdialenosť – vždy 4 batérie
    const a=(rot+i*90+(Math.random()*40-20)*(1+tr*.5))*Math.PI/180, R0=2200+Math.random()*1000, b0=Math.random()*Math.PI*2;
    for(let r=0;r<=600 && !spot;r+=40) for(let k=0;k<12 && !spot;k++){ const b=b0+k/12*Math.PI*2, R=R0+(k%2? r : -r*.5);
      const x=LZP1.x+Math.cos(a)*R+Math.cos(b)*r*.6, z=LZP1.z+Math.sin(a)*R+Math.sin(b)*r*.6;
      const ry=Math.random()*Math.PI*2, c=Math.cos(ry), sn=Math.sin(ry);   // otočenie stanovišťa; radar stojí v (-16, 6) od vozidla
      if(samSpotOk(x,z) && (kind!=='rad' || samSpotOk(x-16*c+6*sn, z+16*sn+6*c))) spot={ x, z, ry }; } }
    if(!spot) continue;
    const S={ x:spot.x, z:spot.z, y:groundH(spot.x,spot.z), kind, K, alive:true, cd:2+Math.random()*3, track:0, ammo:K.ammo };
    S.g=new THREE.Group(); S.g.position.set(S.x,S.y,S.z); S.g.rotation.y=spot.ry; scene.add(S.g);
    if(kind==='rad'){ const L=samLauncherModel(); S.g.add(L); S.piv=L.userData.piv; S.pivRest=.12; S.rounds=L.userData.rounds;
      const R=samRadarModel(); R.position.set(-16,0,6); R.rotation.y=.5; S.g.add(R); S.head=R.userData.head;
      R.position.y=groundH(S.x+R.position.x,S.z+R.position.z)-S.y; }   // radar stojí na svojom teréne (otočenie skupiny je malá chyba)
    else { const L=samIrLauncherModel(); S.g.add(L); S.piv=L.userData.piv; S.tur=L.userData.tur; S.pivRest=-.35; S.rounds=L.userData.rounds; }
    S.g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.userData.mat0=o.material; } });
    SAM.sites.push(S); }
  console.log('PVO Mochovce: '+SAM.sites.length+' batérie ('+SAM.sites.map(S=>S.kind).join(', ')+')');
}

// priama viditeľnosť radar → stíhačka: terén (groundH) po ~50 m na spojnici + zakrivenie Zeme (refrakcia k = 4/3).
// Kopec alebo okraj údolia medzi nimi radar oslepí – nízky let za terénom je únik ako v skutočnosti.
function samLos(S, x,y,z){
  const ay=S.y+S.K.ant, d=Math.hypot(x-S.x,z-S.z), n=Math.max(2,Math.ceil(d/50)), Re=6371000*4/3;
  for(let i=1;i<n;i++){ const t=i/n, d1=d*t, px=S.x+(x-S.x)*t, pz=S.z+(z-S.z)*t;
    const ray=ay+(y-ay)*t-d1*(d-d1)/(2*Re);   // lúč klesá oproti zemi o výšku vydutia Zeme
    if(groundH(px,pz)+SAM_CLEAR>ray) return false; }
  return true;
}

/* ---------- model rakety PVO: telo, nos, krídelká, plameň (kužeľ + žiara + jasný bod so stálou veľkosťou na obrazovke) ---------- */
function samMissileMesh(K){
  const g=new THREE.Group(), r=K.d/2, L=K.L, h=L/2, M=samMats();
  const body=SAM.misBody||(SAM.misBody=new THREE.MeshLambertMaterial({ color:0xd6d8d0 }));
  const tube=new THREE.CylinderGeometry(r,r,L*.8,14); tube.rotateX(Math.PI/2); tube.translate(0,0,-L*.1); g.add(new THREE.Mesh(tube,body));
  const nose=new THREE.ConeGeometry(r,L*.2,14); nose.rotateX(Math.PI/2); nose.translate(0,0,h-L*.1); g.add(new THREE.Mesh(nose,body));
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4;
    for(const [z,sz,c] of [[-h+L*.07,1,L*.11],[h-L*.32,.5,L*.06]]){ const f=new THREE.Mesh(new THREE.BoxGeometry(.03*sz+.02,r*2.4*sz,c),M.dark);
      f.position.set(Math.sin(a)*r*(1+1.2*sz),Math.cos(a)*r*(1+1.2*sz),z); f.rotation.z=-a; g.add(f); } }
  const fl=new THREE.Group(); fl.position.z=-h; g.add(fl);
  const cm=new THREE.MeshBasicMaterial({ color:0xffc070, transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }); cm.userData.glow=true;
  const cone=new THREE.Mesh(new THREE.ConeGeometry(r*1.4,L*1.1,12,1,true),cm); cone.rotation.x=-Math.PI/2; cone.position.z=-L*.55; fl.add(cone);
  const gm=new THREE.SpriteMaterial({ map:samFlareTex(), color:0xffb060, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); gm.userData.glow=true;
  const glow=new THREE.Sprite(gm); glow.position.z=-r*2; fl.add(glow);
  const pm=new THREE.SpriteMaterial({ map:samFlareTex(), color:0xfff0d0, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, sizeAttenuation:false }); pm.userData.glow=true;
  const pt=new THREE.Sprite(pm); pt.scale.set(K.smoke>.5? .05 : .025, K.smoke>.5? .05 : .025,1); pt.position.z=-r*3; fl.add(pt);
  g.userData={ sat:true, fl, cone, glow }; g.traverse(o=>{ if(o.isMesh && o.material!==cm) o.castShadow=true; });
  scene.add(g); return g;
}

/* ---------- dym a žiara štartu a stopy: dva časticové systémy (inštancované štvorce otočené ku kamere, každý jedno volanie kreslenia), kruhový zásobník.
   Predtým THREE.Points – veľkosť bodu má GPU obmedzenú (Safari/Mac 64–511 px, na Retine 2× skôr), blízke obláčiky sa orezali na kopu malých krúžkov.
   Dym: normálne miešanie, v noci tmavší (DN.L); oheň: aditívny, krátko žijúce častice za tryskou a záblesk pri zapálení. ---------- */
const SAM_FX={ smoke:null, fire:null };
function samFxSystem(N, additive){
  const pos=new Float32Array(N*3), size=new Float32Array(N), alpha=new Float32Array(N), col=new Float32Array(N*3);
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]),3));   // rohy štvorca
  geo.setIndex([0,1,2, 0,2,3]);
  const ia=(a,n)=>{ const b=new THREE.InstancedBufferAttribute(a,n); b.setUsage(THREE.DynamicDrawUsage); return b; };
  geo.setAttribute('iPos',ia(pos,3)); geo.setAttribute('aSize',ia(size,1)); geo.setAttribute('aAlpha',ia(alpha,1)); geo.setAttribute('aCol',ia(col,3));
  geo.instanceCount=N;
  const mat=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:additive? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms:{ uTex:{ value:additive? samFlareTex() : jetPuffTex() }, uLight:{ value:1 },
      fogColor:{ value:new THREE.Color() }, fogNear:{ value:1e5 }, fogFar:{ value:2e5 } },
    vertexShader:'attribute vec3 iPos; attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying float vA; varying vec3 vC; varying float vD; varying vec2 vUv;'+
      'void main(){ vec4 mv=modelViewMatrix*vec4(iPos,1.0); mv.xy+=position.xy*aSize*0.5; vD=-mv.z; vA=aAlpha; vC=aCol; vUv=position.xy*0.5+0.5;'+   // aSize = priemer v metroch
      ' gl_Position= aAlpha<=0.0? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*mv; }',   // mŕtva častica mimo obrazovky
    fragmentShader:'uniform sampler2D uTex; uniform float uLight; uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vA; varying vec3 vC; varying float vD; varying vec2 vUv;'+
      'void main(){ vec4 t=texture2D(uTex, vUv); float f=smoothstep(fogNear,fogFar,vD); vec3 c=vC*'+(additive? '1.0' : 'uLight')+';'+
      (additive? 'gl_FragColor=vec4(c*t.a*vA*(1.0-f), 1.0);' : 'gl_FragColor=vec4(mix(c,fogColor,f), t.a*vA);')+' }' });
  if(additive) mat.blending=THREE.AdditiveBlending;
  mat.userData.glow=true;   // dnScanTint ho nestmavuje (noc rieši uLight)
  const P=new THREE.Mesh(geo,mat); P.frustumCulled=false; P.renderOrder=additive? 4 : 3; P.userData.sat=true; scene.add(P);
  return { P, geo, N, i:0, pos, size, alpha, col, vel:new Float32Array(N*3), age:new Float32Array(N).fill(1e9), life:new Float32Array(N), s0:new Float32Array(N), s1:new Float32Array(N), a0:new Float32Array(N), drag:new Float32Array(N), rise:new Float32Array(N), live:0 };
}
function samFxInit(){ if(!SAM_FX.smoke){ SAM_FX.smoke=samFxSystem(5000,false); SAM_FX.fire=samFxSystem(1000,true); } }
// častica: poloha, rýchlosť, veľkosť od–do (m), život (s), krytie, farba, odpor vzduchu (1/s), stúpanie (m/s²)
function samFxEmit(S, x,y,z, vx,vy,vz, s0,s1, life, a0, r,g,b, drag, rise){
  const i=S.i; S.i=(S.i+1)%S.N;
  S.pos[i*3]=x; S.pos[i*3+1]=y; S.pos[i*3+2]=z; S.vel[i*3]=vx; S.vel[i*3+1]=vy; S.vel[i*3+2]=vz;
  S.s0[i]=s0; S.s1[i]=s1; S.life[i]=life; S.age[i]=0; S.a0[i]=a0; S.col[i*3]=r; S.col[i*3+1]=g; S.col[i*3+2]=b; S.drag[i]=drag||0; S.rise[i]=rise||0;
}
function samFxStep(S, dt){
  let live=0;
  for(let i=0;i<S.N;i++){ if(S.age[i]>=S.life[i]){ if(S.alpha[i]!==0) S.alpha[i]=0; continue; }
    live++; const a=(S.age[i]+=dt), k=a/S.life[i], dr=Math.exp(-S.drag[i]*dt);
    S.vel[i*3]*=dr; S.vel[i*3+1]=S.vel[i*3+1]*dr+S.rise[i]*dt; S.vel[i*3+2]*=dr;
    S.pos[i*3]+=S.vel[i*3]*dt; S.pos[i*3+1]+=S.vel[i*3+1]*dt; S.pos[i*3+2]+=S.vel[i*3+2]*dt;
    S.size[i]=S.s0[i]+(S.s1[i]-S.s0[i])*Math.sqrt(Math.min(1,k));
    S.alpha[i]=k>=1? 0 : S.a0[i]*Math.min(1,a/.08)*(1-k)*(1-k*.3); }
  S.live=live; const at=S.geo.attributes;
  if(live || S.was){ at.iPos.needsUpdate=at.aSize.needsUpdate=at.aAlpha.needsUpdate=at.aCol.needsUpdate=true; }
  S.was=live>0; S.P.visible=live>0;
  const u=S.P.material.uniforms;
  u.uLight.value=typeof DN!=='undefined'? .22+.78*(DN.L??1) : 1;
  if(scene.fog){ u.fogColor.value.copy(scene.fog.color); u.fogNear.value=FARV.on? FARV.near : scene.fog.near; u.fogFar.value=fogFarView(); }
}
const SAM_SMOKE_C=[.86,.85,.82];
// mrak pri štarte: studený štart – oblak plynu z kontajnera dole okolo vozidla a stĺp; horúci štart – oblak dozadu
function samLaunchCloud(M, S){
  samFxInit(); const K=M.K, sm=SAM_FX.smoke, k=K.smoke, c=SAM_SMOKE_C, g=S.y;
  const n=Math.round(46*k);
  for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, v=(6+Math.random()*14)*Math.sqrt(k);
    samFxEmit(sm, S.x+Math.cos(a)*3*k, g+1+Math.random()*2, S.z+Math.sin(a)*3*k, Math.cos(a)*v, .5+Math.random()*2, Math.sin(a)*v,
      5*k, (18+Math.random()*12)*k, 6+Math.random()*4, .85, c[0],c[1],c[2], .55, .25); }   // prízemný prstenec, pomaly stúpa
  for(let i=0;i<Math.round(22*k);i++){ const t=Math.random();
    samFxEmit(sm, M.pos.x+(Math.random()-.5)*2, M.pos.y-t*8*k, M.pos.z+(Math.random()-.5)*2, (Math.random()-.5)*3, 2+Math.random()*4, (Math.random()-.5)*3,
      4*k, (12+Math.random()*8)*k, 5+Math.random()*3, .8, c[0],c[1],c[2], .6, .3); }   // stĺp nad kontajnerom
}
// zapálenie motora: záblesk a guľa plameňa a dymu
function samIgnite(M){
  samFxInit(); const K=M.K, k=K.smoke, f=SAM_FX.fire, sm=SAM_FX.smoke, c=SAM_SMOKE_C;
  for(let i=0;i<Math.round(14*k)+3;i++){ const v=8*k;
    samFxEmit(f, M.pos.x-M.dir.x*K.L*.6, M.pos.y-M.dir.y*K.L*.6, M.pos.z-M.dir.z*K.L*.6, (Math.random()-.5)*v-M.dir.x*12, (Math.random()-.5)*v-M.dir.y*12, (Math.random()-.5)*v-M.dir.z*12,
      3*k+1, (9+Math.random()*5)*k+2, .3+Math.random()*.25, .55, 1,.7,.36, 2.5, 0); }   // krátky záblesk pod raketou (aditívne – veľa naraz by splynulo do bielej gule)
  for(let i=0;i<Math.round(24*k)+3;i++){ const v=10*k;
    samFxEmit(sm, M.pos.x, M.pos.y, M.pos.z, (Math.random()-.5)*v-M.dir.x*20, (Math.random()-.5)*v-M.dir.y*20, (Math.random()-.5)*v-M.dir.z*20,
      5*k+1, (20+Math.random()*10)*k+3, 6+Math.random()*3, .9, c[0],c[1],c[2], .8, .3); }
}
// stopa za letiacou raketou (len kým horí motor): dym po ~8 m (rad) / 5 m (ir) a žiariaci chvost
function samTrail(M, x0,y0,z0){
  const K=M.K, k=K.smoke, sm=SAM_FX.smoke, f=SAM_FX.fire, c=SAM_SMOKE_C, step=(k>.5? 3 : 2)+M.V/(k>.5? 250 : 350), s0=step*1.4;   // rozostup podľa rýchlosti, obláčiky sa prekrývajú
  const dx=M.pos.x-x0, dy=M.pos.y-y0, dz=M.pos.z-z0, L=Math.hypot(dx,dy,dz);
  M.trailAcc=(M.trailAcc||0)+L; const back=K.L*.6;
  while(M.trailAcc>=step){ M.trailAcc-=step; const u=1-M.trailAcc/Math.max(L,1e-3);
    const x=x0+dx*u-M.dir.x*back, y=y0+dy*u-M.dir.y*back, z=z0+dz*u-M.dir.z*back;
    samFxEmit(sm, x,y,z, (Math.random()-.5)*2,(Math.random()-.5)*2+.5,(Math.random()-.5)*2, s0, s0+(9+Math.random()*5)*k+2, 8+Math.random()*4, .6, c[0],c[1],c[2], .5, .12);
    if(Math.random()<.5) samFxEmit(f, x,y,z, 0,0,0, 2.2*k+.8, .8*k+.3, .2, .8, 1,.62,.3, 0, 0); }
}

/* ---------- rakety PVO ---------- */
function samLaunch(S){
  const K=S.K; let M=SAM.mis.find(m=>!m.on && m.kind===S.kind);
  if(!M){ M={ g:samMissileMesh(K), kind:S.kind, pos:new THREE.Vector3(), dir:new THREE.Vector3(), vel:new THREE.Vector3() }; SAM.mis.push(M); }
  S.g.updateMatrixWorld(true); const wq=S.piv.getWorldQuaternion(new THREE.Quaternion());
  const rd=S.rounds[S.K.ammo-S.ammo]; S.ammo--; rd.mesh.visible=false;   // ďalší plný kontajner / rúra v poradí
  S.piv.localToWorld(M.pos.copy(rd.at));
  if(S.kind==='rad') M.dir.set(0,1,0).applyQuaternion(wq).normalize();   // zvislý štart z kontajnera
  else M.dir.set(0,0,1).applyQuaternion(wq).normalize();                 // šikmo z rúry, striedavo vľavo/vpravo
  if(S.ammo<=0) showMsg(S.kind==='rad'? '📡 Radarová batéria PVO vystrieľala všetky rakety' : '🎯 Batéria PVO krátkeho dosahu vystrieľala všetky rakety',1800);
  M.on=true; M.t=0; M.V=K.ign? 32 : 45; M.lit=!K.ign; M.trailAcc=0; M.tgt='jet'; M.emit=0; M.other=false; M.site=S; M.K=K; M.tries=0; M.lostT=0; M.g.visible=true; M.g.position.copy(M.pos); M.g.quaternion.setFromUnitVectors(_sA.set(0,0,1),M.dir);
  const d=M.pos.distanceTo(JET.pos); jetSfx('launch', Math.max(.2,1-d/5000));
  samLaunchCloud(M,S); if(M.lit) samIgnite(M);
  if(SAM.launchMsgT<=0){ showMsg('🚀 Odpálenie rakety PVO!',1300); SAM.launchMsgT=3; }
}
function samBoom(pos,k){
  let B=SAM.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); SAM.booms.push(B); }
  jetBoomStart(B,pos,k||1.2); jetSfx('boom', Math.max(.25,1-pos.distanceTo(JET.pos)/4000));
}
// cieľ rakety: stíhačka alebo svetlica → poloha a rýchlosť (null = cieľ stratený)
function samTgt(M){
  if(M.tgt==='jet'){ if(!JET.on || JET.crashT>0 || !JET.group.visible) return null; return { p:JET.pos, v:SAM.jv }; }
  if(M.tgt && M.tgt.on) return { p:M.tgt.pos, v:M.tgt.vel };
  return null;
}
function samMissileStep(M,dt){
  M.t+=dt;
  const K=M.K;
  if(!M.lit){ M.V=Math.max(8,M.V-14*dt); if(M.t>=K.ign){ M.lit=true; M.t0=M.t; samIgnite(M); } }   // studený štart: vyhodená plynom, spomaľuje, potom zapáli motor
  else M.V= M.t-(K.ign||0)<K.burn? Math.min(K.vmax, M.V+K.acc*dt) : Math.max(200, M.V-(.00012*M.V*M.V+6)*dt);   // motor, potom odpor
  const burning=M.lit && M.t-(K.ign||0)<K.burn;
  const fl=M.g.userData; fl.fl.visible=burning;
  if(burning){ const q=.85+Math.random()*.3, gs=K.d*14*q; fl.glow.scale.set(gs,gs,1); fl.cone.scale.set(q,.8+Math.random()*.45,q); }
  (M.prev||(M.prev=new THREE.Vector3())).copy(M.pos);   // poloha pred krokom (stopa)
  let T=samTgt(M); if(!T) M.tgt=null;
  // radarová raketa letí na odraz radaru batérie: bez kontaktu (batéria zničená, terén, notch) navádzanie stráca, po 1,2 s nadobro
  if(T && M.kind==='rad' && M.tgt==='jet'){ const S=M.site;
    if(S.alive && S.see) M.lostT=0;
    else if((M.lostT+=dt)>1.2){ M.tgt=null; T=null; showMsg('📡 Radarová raketa stratila navádzanie',1100); }
    else T=null; }   // krátky výpadok: letí rovno
  if(T && M.lit && M.t-(K.ign||0)>.25){
    _sA.copy(T.p).sub(M.pos); const d=_sA.length(), close=Math.max(250, M.V-T.v.dot(_sA)/Math.max(d,1)), tgo=Math.min(8,d/close);
    _sB.copy(T.p).addScaledVector(T.v,tgo*.85).sub(M.pos).normalize();   // predstih – mieri, kde cieľ bude
    const a=Math.acos(Math.max(-1,Math.min(1,M.dir.dot(_sB)))), w=M.t-(K.ign||0)<1.4 && !K.air? 2.6 : K.gmax*9.81*Math.min(1,M.V/700)/M.V;   // po štarte zo zeme rýchle natočenie (K.air = odpálená z lietadla, police-migs.js), potom do K.gmax g
    if(a>1e-4) M.dir.lerp(_sB, Math.min(1,w*dt/a)).normalize(); }
  M.vel.copy(M.dir).multiplyScalar(M.V);
  // blízky zápalník: najmenšia vzdialenosť k cieľu počas kroku (relatívny pohyb)
  let boom=false;
  if(T && M.t>1){ _sA.copy(M.pos).sub(T.p); _sB.copy(M.vel).sub(T.v).multiplyScalar(dt);
    const bb=_sB.lengthSq(), u=bb>1e-6? Math.max(0,Math.min(1,-_sA.dot(_sB)/bb)) : 0; _sC.copy(_sA).addScaledVector(_sB,u);
    if(_sC.length()<SAM_FUZE){ M.pos.addScaledVector(M.vel,u*dt); boom=true; } }
  if(!boom) M.pos.addScaledVector(M.vel,dt);
  if(!boom && M.pos.y<groundH(M.pos.x,M.pos.z)+.5){ M.pos.y=groundH(M.pos.x,M.pos.z)+1; boom=true; }
  if(!boom && M.t>K.life){ boom=true; }   // samodeštrukcia
  M.g.position.copy(M.pos); M.g.quaternion.setFromUnitVectors(_sA.set(0,0,1),M.dir);
  if(burning) samTrail(M,M.prev.x,M.prev.y,M.prev.z);
  if(boom){ M.on=false; M.g.visible=false; samBoom(M.pos, M.t>K.life? .8 : 1.3);
    if(JET.on && JET.crashT<=0 && JET.group.visible && M.pos.distanceTo(JET.pos)<SAM_KILL){
      jetCrash(M.tgt==='jet'? '💥 Zostrelený protilietadlovou raketou!' : '💥 Zostrelený – raketa vybuchla pri klamnom cieli príliš blízko!'); } }
}

/* ---------- klamné ciele: dávka = 2 svetlice + 2 chaff z chvosta. Svetlice horia ~4 s a padajú, chaff je oblak kovových pásikov,
   ktorý v prúde vzduchu hneď zastane a pomaly klesá (~5 s). Pravdepodobnosť odlákania rakety sa ráta raz za dávku. ---------- */
let SAM_FLARE_TEX=null;
function samFlareTex(){ return SAM_FLARE_TEX||(SAM_FLARE_TEX=fxRadialTex(64,1,31,[[0,255,255,255,1],[.25,255,240,200,.9],[.6,255,170,60,.35],[1,255,120,20,0]])); }   // bez canvasu – v Safari šum
function samFlareObj(){
  const g=new THREE.Group(); g.userData.sat=true;
  const m1=new THREE.SpriteMaterial({ map:samFlareTex(), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); m1.userData.glow=true;
  const m2=new THREE.SpriteMaterial({ map:samFlareTex(), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, sizeAttenuation:false }); m2.userData.glow=true;
  const glow=new THREE.Sprite(m1), core=new THREE.Sprite(m2); core.scale.set(.03,.03,1); g.add(glow); g.add(core); scene.add(g);
  return { g, glow, core, pos:new THREE.Vector3(), vel:new THREE.Vector3(), on:false, t:0, emit:0 };
}
// vzdialenosť rakety: zblízka neskoro (hľadač už cieľ drží, nestihne sa odkloniť), zďaleka svetlica dohorí skôr, než ju raketa uvidí
function samDecoyRange(d){ return d<300? .45 : d<600? .45+.55*(d-300)/300 : d<3000? 1 : Math.max(.4,1-(d-3000)/4000); }
// šanca, že dávka odláka raketu (strop 80 %)
function samDecoyChance(M, hasFlare, hasChaff){
  const d=M.pos.distanceTo(JET.pos), tire=Math.pow(.8,M.tries);   // hľadač sa „učí“: každá ďalšia dávka na tú istú raketu pomôže menej
  let p=0;
  if(M.kind==='ir' && hasFlare){
    const eng=JET.ab? .45 : JET.thr<.35? 1.3 : 1;   // forsáž = horúci prúd plynov, svetlica ho neprekryje; stiahnutý plyn pomôže
    const man=Math.max(.7,Math.min(1.5,.7+.1*SAM.jg));   // ostrá zákruta pri vypustení – svetlica sa od lietadla rýchlo vzdiali
    p=.5*samDecoyRange(d)*eng*man*tire; }
  if(M.kind==='rad' && hasChaff){
    const S=M.site, ux=JET.pos.x-S.x, uy=JET.pos.y-S.y, uz=JET.pos.z-S.z, ul=Math.hypot(ux,uy,uz)||1;
    const vr=Math.abs((SAM.jv.x*ux+SAM.jv.y*uy+SAM.jv.z*uz)/ul);   // radiálna rýchlosť voči radaru: kolmo na radar (notch) chaff najviac pomôže
    const notch=vr<60? 2.2 : vr<150? 1.4 : 1, agl=JET.pos.y-(JET.gearH||2)-groundH(JET.pos.x,JET.pos.z), low=agl<200? 1.3 : 1;
    p=.4*samDecoyRange(d)*notch*low*tire; }
  return Math.min(.9,p);
}
// F (mobil ✨): automatický program – podľa rakiet, ktoré práve letia na stíhačku: tepelná → svetlice, radarová → chaff,
// obe → oboje, žiadna → preventívne oboje. Jedno stlačenie = séria 2 párov s odstupom 0,15 s (podržanie = ďalšia séria).
function samFlareSalvo(){
  if(!JET.on || JET.crashT>0 || (typeof BOOM!=='undefined' && BOOM.on)) return;
  if(JET.flares===undefined){ JET.flares=SAM_FLARES; JET.chaff=SAM_CHAFF; }
  let ir=false, rad=false; for(const M of SAM.mis) if(M.on && M.tgt==='jet'){ if(M.kind==='ir') ir=true; else rad=true; }
  const none=!ir && !rad, f=(ir || none) && JET.flares>0, c=(rad || none) && JET.chaff>0;
  SAM.flareCD=SAM_SALVO_CD; SAM.flareReload=0;
  if(!f && !c){ if(!SAM.flareMsg){ SAM.flareMsg=true;
      showMsg(ir && !JET.flares? 'Svetlice minuté!' : rad && !JET.chaff? 'Chaff minutý!' : JET.arcade? 'Klamné ciele minuté – nové o chvíľu' : 'Klamné ciele minuté – doplnia sa na letisku',1600); } return; }
  SAM.cmQ=[{ t:0, f, c }, { t:.15, f, c }]; SAM.cmT=0;
}
// jeden pár z výmetníc hore na trupe medzi kýlmi (BVP-30-26M): náboje letia nahor a mierne do strán, potom padajú za stíhačkou
function samCmPair(wantF, wantC){
  const hasF=wantF && JET.flares>0, hasC=wantC && JET.chaff>0; if(!hasF && !hasC) return;
  if(hasF) JET.flares=Math.max(0,JET.flares-2);
  if(hasC) JET.chaff=Math.max(0,JET.chaff-2);
  const decF=[], decC=[];
  for(const s of [-1,1]){
    if(hasF){ let F=SAM.flares.find(f=>!f.on); if(!F){ if(SAM.flares.length>=40) F=SAM.flares[SAM.fi=(SAM.fi+1)%40]; else { F=samFlareObj(); SAM.flares.push(F); } }
      F.on=true; F.t=0; F.emit=0; F.g.visible=true;
      F.pos.set(s*.5,.85,-3.2).applyQuaternion(JET.q).add(JET.pos);
      F.vel.copy(SAM.jv).add(_sA.set(s*(4+Math.random()*3),16+Math.random()*4,-3).applyQuaternion(JET.q)); decF.push(F); }
    if(hasC){ let C=SAM.chaff.find(c=>!c.on); if(!C){ if(SAM.chaff.length>=30) C=SAM.chaff[SAM.ci=(SAM.ci+1)%30]; else { C=samChaffObj(); SAM.chaff.push(C); } }
      C.on=true; C.t=0; C.g.visible=true;
      C.pos.set(s*.35,.85,-3.4).applyQuaternion(JET.q).add(JET.pos);
      C.vel.copy(SAM.jv).add(_sA.set(s*3,12,-3).applyQuaternion(JET.q)); decC.push(C); }
  }
  for(const M of SAM.mis){ if(!M.on || M.tgt!=='jet' || M.t<.3) continue;
    const p=samDecoyChance(M,hasF,hasC); M.tries++;
    if(Math.random()<p){ if(M.kind==='ir'){ M.tgt=decF[Math.random()*decF.length|0]; showMsg('✨ Tepelná raketa odlákaná svetlicou',1200); }
      else { M.tgt=decC[Math.random()*decC.length|0]; showMsg('📡 Radarová raketa odlákaná chaffom',1200); } } }
  samFlarePop();
}
// chaff: oblak drobných kovových pásikov (body), trblieta sa, rozplýva sa
let SAM_CHAFF_GEO=null, SAM_CHAFF_MAT=null;
function samChaffObj(){
  if(!SAM_CHAFF_GEO){ const n=90, a=new Float32Array(n*3); for(let i=0;i<n;i++){ const u=Math.random()*2-1, t=Math.random()*Math.PI*2, r=Math.cbrt(Math.random());
      a[i*3]=Math.sqrt(1-u*u)*Math.cos(t)*r; a[i*3+1]=u*r*.6; a[i*3+2]=Math.sqrt(1-u*u)*Math.sin(t)*r; }
    SAM_CHAFF_GEO=new THREE.BufferGeometry(); SAM_CHAFF_GEO.setAttribute('position',new THREE.BufferAttribute(a,3)); }
  const m=new THREE.PointsMaterial({ color:0xdfe6ee, size:.35, transparent:true, depthWrite:false }); m.userData.glow=true;
  const g=new THREE.Points(SAM_CHAFF_GEO,m); g.userData.sat=true; g.frustumCulled=false; scene.add(g);
  return { g, pos:new THREE.Vector3(), vel:new THREE.Vector3(), on:false, t:0 };
}
function samChaffStep(C,dt){
  C.t+=dt; if(C.t>5.5){ C.on=false; C.g.visible=false; return; }
  C.vel.multiplyScalar(Math.exp(-4*dt)); C.vel.y=Math.max(C.vel.y-3*dt,-1.5); C.pos.addScaledVector(C.vel,dt);
  C.g.position.copy(C.pos); const r=1+C.t*7; C.g.scale.set(r,r,r);
  C.g.material.opacity=Math.max(0,1-C.t/5.5)*(.6+Math.random()*.4); C.g.material.size=.3+Math.random()*.15;
}
function samFlarePop(){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, n=c.sampleRate*.12|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++){ const t=i/c.sampleRate; d[i]=(Math.random()*2-1)*Math.exp(-t/.025); }
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type='highpass'; f.frequency.value=900;
  const g=c.createGain(); g.gain.value=.5; s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
function samFlareStep(F,dt){
  F.t+=dt; if(F.t>4.2){ F.on=false; F.g.visible=false; return; }
  F.vel.multiplyScalar(Math.exp(-2.2*dt)); F.vel.y-=9.81*dt; F.pos.addScaledVector(F.vel,dt);
  const gh=groundH(F.pos.x,F.pos.z); if(F.pos.y<gh+.3){ F.pos.y=gh+.3; F.vel.set(0,0,0); }
  F.g.position.copy(F.pos);
  const k=F.t<.15? F.t/.15 : F.t>3.4? Math.max(0,(4.2-F.t)/.8) : 1, fl=.8+Math.random()*.4;
  const sz=7*k*fl; F.glow.scale.set(sz,sz,1); F.glow.material.opacity=.9*k; F.core.material.opacity=k;
  if((F.emit-=dt)<=0 && F.t<3.6){ F.emit=.06; jetMisPuff(F.pos); }
}

/* ---------- hlavná aktualizácia (volá jetUpdate každú snímku, aj počas havárie) ---------- */
function samUpdate(dt){
  if(!JET.on) return;
  if(!SAM.built){ if(typeof WORLD==='undefined' || !WORLD.bldGrid) return; samBuild(); }
  if(dt<=0) return;
  // rýchlosť stíhačky z polohy (arkáda nemá JET.vel)
  if(SAM.jOk) SAM.jv.copy(JET.pos).sub(SAM.jLast).divideScalar(dt); else SAM.jv.set(0,0,0);
  if(SAM.jv.lengthSq()>1100*1100) SAM.jv.set(0,0,0);   // skok (reset na dráhu)
  // preťaženie zákruty (zmena smeru rýchlosti) – pre úspešnosť svetlíc
  if(SAM.jvPrev){ const a=_sA.copy(SAM.jv).sub(SAM.jvPrev).divideScalar(dt), v=SAM.jv.length();
    if(v>1){ const along=a.dot(SAM.jv)/v; SAM.jg+=(Math.sqrt(Math.max(0,a.lengthSq()-along*along))/9.81-SAM.jg)*Math.min(1,dt*4); } }
  else SAM.jvPrev=new THREE.Vector3();
  SAM.jvPrev.copy(SAM.jv);
  if(!SAM.jvS) SAM.jvS=SAM.jv.clone(); else SAM.jvS.lerp(SAM.jv,Math.min(1,dt*3));   // vyhladená rýchlosť (predpoveď vletu)
  SAM.jLast.copy(JET.pos); SAM.jOk=true;
  SAM.launchMsgT-=dt; SAM.flareCD-=dt; SAM.gap=(SAM.gap||0)-dt;
  const alive=JET.crashT<=0 && JET.group.visible && !(typeof BOOM!=='undefined' && BOOM.on);
  // vstup do LZP1: upozornenie, po SAM_GRACE s paľba; po opustení ešte SAM_HOSTILE s
  const inside=alive && !misCleared() && samInLzp(JET.pos.x,JET.pos.y-(JET.gearH||2),JET.pos.z);
  if(inside){ if(!SAM.inside){ SAM.inside=true; if(!SAM.hostile){ SAM.grace=SAM_GRACE; showMsg('⚠️ Vletel si do zakázaného priestoru LZP1 Mochovce – opusti ho!',2600); } }
    if(!SAM.hostile && (SAM.grace-=dt)<=0) SAM.hostile=true; SAM.hostT=SAM_HOSTILE; }
  else { SAM.inside=false; if(SAM.hostile && (SAM.hostT-=dt)<=0){ SAM.hostile=false; showMsg('PVO Mochovce prestala paľbu',1400); } }
  if(!alive){ SAM.inside=false; }
  // klamné ciele: F (podržanie = dávka každých 0,5 s); arkáda doplní 5 s po minutí
  // L-39 klamné ciele nemá (je to cvičný stroj) – F v ňom patrí klapkám, nie svetliciam
  if(keys['KeyF'] && state==='drive' && JET.on && JET.type==='mig' && SAM.flareCD<=0) samFlareSalvo();
  if(SAM.cmQ && SAM.cmQ.length){ SAM.cmT+=dt; while(SAM.cmQ.length && SAM.cmQ[0].t<=SAM.cmT){ const q=SAM.cmQ.shift(); if(JET.crashT<=0) samCmPair(q.f,q.c); } }   // séria párov
  if(JET.arcade && JET.type==='mig' && JET.flares!==undefined && JET.flares<=0 && JET.chaff<=0 && JET.crashT<=0 && (SAM.flareReload=(SAM.flareReload||0)+dt)>5){
    JET.flares=SAM_FLARES; JET.chaff=SAM_CHAFF; SAM.flareMsg=false; showMsg('✨ Svetlice a chaff doplnené',1100); }
  // batérie: radar sleduje, po 1,5 s sledovania odpálenie (najviac SAM_MAXAIR rakiet vo vzduchu)
  let inAir=0; for(const M of SAM.mis) if(M.on && M.tgt==='jet') inAir++;
  SAM.tracking=false;
  const agl=JET.pos.y-(JET.gearH||2)-groundH(JET.pos.x,JET.pos.z);
  for(const S of SAM.sites){
    const busy=SAM.mis.some(M=>M.on && M.site===S && M.tgt==='jet');   // navádza raketu – sleduje aj po skončení paľby
    const d=Math.hypot(JET.pos.x-S.x,JET.pos.z-S.z), near=d<6000 || (typeof SAT!=='undefined' && SAT.on);
    S.g.visible=Math.hypot(camera.position.x-S.x,camera.position.z-S.z)<6000;
    if(!S.alive) continue;
    // radar vidí stíhačku: v dosahu, aspoň SAM_MIN_AGL nad terénom (pod tým ju stratí v odrazoch od zeme) a v priamej viditeľnosti
    // (počíta sa každých 0,2 s – na 9 km ~180 vzoriek terénu)
    // radarová batéria (Doppler) navyše stratí cieľ, ktorý letí nízko kolmo na ňu – jeho odraz splynie s odrazmi od zeme (notch)
    let see=false;
    const d3=Math.hypot(d,JET.pos.y-S.y);
    if((SAM.hostile || busy) && alive && d3<S.K.range*1.3){
      if((S.losT=(S.losT||0)-dt)<=0){ S.losT=.2; S.los=samLos(S,JET.pos.x,JET.pos.y,JET.pos.z); }
      let notch=false;
      if(S.kind==='rad' && agl<600){ const vr=(SAM.jv.x*(JET.pos.x-S.x)+SAM.jv.y*(JET.pos.y-S.y)+SAM.jv.z*(JET.pos.z-S.z))/Math.max(1,d3); notch=Math.abs(vr)<35 && SAM.jv.length()>60; }
      see=agl>=SAM_MIN_AGL && S.los && !notch; }
    else S.los=false;
    if(S.quiet>0){ S.quiet-=dt; see=false; }   // vypnutý radar (misia Wild Weasel): nevidí a nenavádza
    S.see=see;
    const engage=see && SAM.hostile && d3<S.K.range;
    const yaw=Math.atan2(JET.pos.x-S.x,JET.pos.z-S.z)-S.g.rotation.y;
    if(engage || (see && busy)){ S.track+=dt; SAM.tracking=true; S.revealed=true;   // zapnutý radar / zameriavač prezradí polohu – odteraz je na mape
      if(S.head) S.head.rotation.y=yaw-S.head.parent.rotation.y;
      if(S.tur){ S.tur.rotation.y=yaw; S.piv.rotation.x=-Math.max(.15,Math.min(1.2,Math.atan2(JET.pos.y-S.y,d)+.08)); } }
    else { S.track=0; S.trackNeed=0; if(near && S.head) S.head.rotation.y+=dt*1.6; }
    S.cd-=dt;
    // batérie nestrieľajú naraz: medzi ľubovoľnými dvoma odpáleniami náhodne 2–5 s (SAM.gap), prvé sledovanie 1,5–3,5 s
    if(engage && S.track>(S.trackNeed||(S.trackNeed=1.5+Math.random()*2)) && S.cd<=0 && SAM.gap<=0 && inAir<SAM_MAXAIR && S.ammo>0){ samLaunch(S); inAir++; S.cd=S.K.reload+Math.random()*4; S.trackNeed=0; SAM.gap=2+Math.random()*3; }
  }
  // hláška pri strate radarového kontaktu (len keď ho predtým mal aspoň jeden radar)
  if(SAM.hostile && alive){ if(SAM.tracking) SAM.wasTracked=true; else if(SAM.wasTracked){ SAM.wasTracked=false; if(!SAM.sites.some(S=>S.quiet>0)) showMsg('📡 Radary PVO ťa stratili – drž sa nízko za terénom',1600); } }
  else SAM.wasTracked=false;
  for(const M of SAM.mis) if(M.on) samMissileStep(M,dt);
  for(const F of SAM.flares) if(F.on) samFlareStep(F,dt);
  for(const C of SAM.chaff) if(C.on) samChaffStep(C,dt);
  if(SAM_FX.smoke){ samFxStep(SAM_FX.smoke,dt); samFxStep(SAM_FX.fire,dt); }
  for(const B of SAM.booms) jetBoomStep(B,dt);
}
// stíhačka znova na dráhe: rakety a svetlice preč, batérie opravené a nabité, mier
function samReset(){
  for(const M of SAM.mis){ M.on=false; M.g.visible=false; }
  for(const F of SAM.flares){ F.on=false; F.g.visible=false; }
  for(const C of SAM.chaff){ C.on=false; C.g.visible=false; }
  for(const S of [SAM_FX.smoke,SAM_FX.fire]) if(S){ S.age.fill(1e9); samFxStep(S,0); }
  for(const S of SAM.sites){ S.quiet=0; S.strT=0; S.revealed=false; S.ammo=S.K.ammo; for(const r of S.rounds) r.mesh.visible=true; }   // nová stíhačka = batérie znova nabité
  for(const S of SAM.sites) if(!S.alive){ S.alive=true; S.g.traverse(o=>{ if(o.isMesh) o.material=o.userData.mat0; }); S.piv.rotation.x=S.pivRest; }
  SAM.cmQ=null; SAM.hostile=false; SAM.inside=false; SAM.hostT=0; SAM.jOk=false; SAM.nearUntil=0; if(SAM.jvS) SAM.jvS.set(0,0,0); SAM.flareMsg=false;
}
function samClear(){ samReset(); for(const S of SAM.sites) S.g.visible=false; for(const B of SAM.booms) B.g.visible=false; }

/* ---------- výstrahy, zámok a zničenie batérie, mapa, HUD ---------- */
// doplní výstrahy (jetWarnings) – platia v arkáde aj v simulácii
function samWarn(W){
  W.missile=SAM.mis.some(M=>M.on && M.tgt==='jet' && M.t>.3);
  W.lzp=SAM.inside;
  W.radar=!W.missile && SAM.tracking;
  // blízko priestoru: do 16 s by stíhačka vletela. Predpoveď z vyhladenej rýchlosti po 1 s a so zdržaním 3 s – pri lete
  // pozdĺž hranice alebo pri chvení rýchlosti výstraha inak stále zhasínala a znova sa zapínala (s tónom a hlasom)
  let near=false; samInit();
  const v=SAM.jvS||SAM.jv, now=performance.now()/1000;
  if(!SAM.inside && !misCleared() && Math.hypot(JET.pos.x-LZP1.x,JET.pos.z-LZP1.z)<LZP1.r+6000)
    for(let t=1;t<=16;t++){ if(samInLzp(JET.pos.x+v.x*t,JET.pos.y-(JET.gearH||2)+v.y*t,JET.pos.z+v.z*t)){ near=true; break; } }
  if(near) SAM.nearUntil=now+3;
  W.lzpnear=!SAM.inside && now<(SAM.nearUntil||0);
}
// všetky batérie zničené – priestor nikto nebráni, hlasové hlásenia LZP1 mlčia (do novej stíhačky, samReset)
function samAllDead(){ return SAM.built && SAM.sites.length>0 && SAM.sites.every(S=>!S.alive); }
function samLockTargets(L){ for(const S of SAM.sites) if(S.alive && S.g.visible && !(S.kind==='rad' && misIs('weasel'))) L.push({ kind:'sam', o:S }); }
function samWreckNear(x,y,z){
  let hit=false;
  for(const S of SAM.sites){ if(!S.alive || Math.hypot(x-S.x,z-S.z)>18 || y>S.y+14) continue;
    S.alive=false; S.revealed=true; hit=true; const M=samMats(); S.g.traverse(o=>{ if(o.isMesh) o.material=M.burnt; }); S.piv.rotation.x=S.kind==='rad'? .9 : .5;
    SAM.hostile=true; SAM.hostT=SAM_HOSTILE*2; }   // útok na batériu – ostatné strieľajú aj mimo LZP1
  return hit;
}
// minimapa / veľká mapa stíhačky (kontext posunutý do polohy auta, otočený o rot): kruh LZP1, batérie a rakety PVO
function samMapDraw(g,s,rot){
  samInit(); const x=(LZP1.x-car.x)*s, z=(LZP1.z-car.z)*s, r=LZP1.r*s;
  g.save(); g.fillStyle='rgba(220,30,30,.16)'; g.strokeStyle='rgba(200,20,20,.9)'; g.lineWidth=1.5; g.setLineDash([5,4]);
  g.beginPath(); g.arc(x,z,r,0,Math.PI*2); g.fill(); g.stroke(); g.setLineDash([]);
  g.translate(x,z+r*.55); g.rotate(-rot); g.font='700 9px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  g.lineWidth=3; g.strokeStyle='rgba(255,255,255,.85)'; g.strokeText('LZP1',0,0); g.fillStyle='#b01010'; g.fillText('LZP1',0,0); g.restore();
  // batérie PVO (len odhalené – po prvom zameraní stíhačky): radarová = štvorec (trojuholník je šípka stíhačky), krátky dosah (tepelné rakety) = kosoštvorec; pri sledovaní blikajú, bez rakiet len obrys, zničená = sivý krížik
  const blink=(performance.now()%500)<250;
  for(const S of SAM.sites){ if(!S.revealed) continue; const sx=(S.x-car.x)*s, sz=(S.z-car.z)*s;
    g.save(); g.translate(sx,sz); g.rotate(-rot); g.lineWidth=1.2;
    if(!S.alive){ g.strokeStyle='#555'; g.lineWidth=2; g.beginPath(); g.moveTo(-3.5,-3.5); g.lineTo(3.5,3.5); g.moveTo(3.5,-3.5); g.lineTo(-3.5,3.5); g.stroke(); g.restore(); continue; }
    const col=S.kind==='rad'? '#a80f0f' : '#ff8a00';
    g.fillStyle=S.track>0 && blink? '#ffffff' : col; g.strokeStyle='#2a0505'; g.beginPath();
    if(S.kind==='rad'){ g.rect(-4,-4,8,8); } else { g.moveTo(0,-4.5); g.lineTo(4,0); g.lineTo(0,4.5); g.lineTo(-4,0); }
    g.closePath();
    if(S.ammo>0) g.fill(); else { g.lineWidth=2; g.strokeStyle=S.track>0 && blink? '#ffffff' : col; }   // bez rakiet = len obrys (radar môže ďalej sledovať)
    g.stroke(); g.restore(); }
  g.fillStyle=(performance.now()%400)<200? '#ff2020' : '#ffffff';
  for(const M of SAM.mis){ if(!M.on) continue; g.beginPath(); g.arc((M.pos.x-car.x)*s,(M.pos.z-car.z)*s,2.6,0,Math.PI*2); g.fill(); }
}
// HUD: smer k raketám PVO (červené šípky po obvode stredu obrazovky) a počet svetlíc a chaffu
function samHudDraw(g,W,H,S){
  const R=Math.min(W,H)*.36, cx=W/2, cy=H/2, v=_sA;
  for(const M of SAM.mis){ if(!M.on || M.other) continue;   // other = letí na cudzie lietadlo (missions.js); aj odlákaná raketa – šípka zmizne až výbuchom pri svetlici / chaffe (alebo samodeštrukciou)
    const d=M.pos.distanceTo(JET.pos), km=(d/1000).toFixed(1).replace('.',',')+' km', red=(performance.now()%300)<150? 'rgba(255,40,30,.95)' : 'rgba(255,200,180,.9)';
    v.copy(M.pos).applyMatrix4(camera.matrixWorldInverse); const front=v.z<0, a=Math.atan2(-v.y,v.x), x=cx+Math.cos(a)*R, y=cy+Math.sin(a)*R;
    // raketa v zábere: značka priamo na nej. Šípka by pri rakete vpredu pri zemi mierila nadol, akoby letela zozadu.
    if(front){ v.copy(M.pos).project(camera); const px=(v.x+1)/2*W, py=(1-v.y)/2*H, q=11*S;
      if(px>q && px<W-q && py>q && py<H-q){ g.strokeStyle=red; g.lineWidth=2.2*S; g.beginPath(); g.moveTo(px,py-q); g.lineTo(px+q,py); g.lineTo(px,py+q); g.lineTo(px-q,py); g.closePath(); g.stroke();
        g.fillStyle='rgba(255,60,40,.95)'; g.font=`700 ${Math.round(11*S)}px Consolas,monospace`; g.textAlign='center'; g.fillText('RAKETA '+km,px,py-q-9*S); continue; } }
    g.save(); g.translate(x,y); g.rotate(a); g.fillStyle=red;
    g.beginPath(); g.moveTo(14*S,0); g.lineTo(-6*S,-9*S); g.lineTo(-6*S,9*S); g.closePath(); g.fill(); g.restore();
    g.fillStyle='rgba(255,60,40,.95)'; g.font=`700 ${Math.round(11*S)}px Consolas,monospace`; g.textAlign='center';
    const tx=cx+Math.cos(a)*(R-30*S), ty=cy+Math.sin(a)*(R-24*S); g.fillText(km,tx,ty); if(_sB.set(0,0,1).applyQuaternion(JET.q).dot(_sC.copy(M.pos).sub(JET.pos))<0) g.fillText('ZOZADU',tx,ty-13*S); }
  const n=JET.flares??SAM_FLARES, c=JET.chaff??SAM_CHAFF;
  g.fillStyle=n&&c? 'rgba(130,255,90,.95)' : 'rgba(255,90,60,.95)'; g.font=`600 ${Math.round(12*S)}px Consolas,monospace`; g.textAlign='center';
  if(!ckpPanelLive()) g.fillText('SVETLICE '+n+' · CHAFF '+c, cx, H-(IS_TOUCH? 150 : 40)*S);
}
