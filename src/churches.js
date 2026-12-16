'use strict';
// Kostoly a kaplnky (OSM building=church|chapel|basilica): vlastný parametrický model namiesto všeobecnej budovy.
// Pôdorys a natočenie z OSM (obdĺžnik OBB), výšky z LLS (b.lid – hlavná časť a vyššie časti = veže), poloha veže:
// z LLS, inak na konci osi bližšie k ceste (priečelie). Loď so sedlovou strechou a vysokými oknami s oblúkom, užšie
// presbytérium s trojbokým záverom, hranolová veža s hodinami a zvukovými oknami: katolícke kostoly barokovou bannou
// s lucernou, reformované / evanjelické štíhlou ihlou; navrchu kríž. Kaplnky: malá loď a sanktusník.
// Farby a tvar podľa fotiek (Wikimedia Commons) pre vybrané kostoly v CHURCH_PHOTO (podľa id OSM), ostatné podľa názvu
// (vierovyznanie) a odtieňa z id. Nápisy sa nekreslia. Kreslí sa raz pri štarte (staticBuild → zlúčenie sietí).
const CHURCH_WALLS=[0xf3efe4,0xf1e6c8,0xeee0b4,0xf4f1ea,0xe8d6a8];
const CHURCH_ROOFS=[0x9c4a34,0x8a4434,0x5a5c60,0x6e4a3c];
// podľa fotiek: wall/roof/spire = farby, helm = 'banna' | 'ihla' | 'ihlan', towers = počet veží v priečelí (ak LLS nemá), flip = priečelie na vzdialenejšom konci od cesty
const CHURCH_PHOTO={
  58380726:{ wall:0xe6c98c, roof:0x8a9095, spire:0x3a3d41, helm:'banna', towers:2, flip:true },   // Levice, sv. Michala (priečelie k SV, nie k bližšej ceste): dve veže v priečelí, sivý plech (LV-St. Mich. church-1)
  58381059:{ wall:0xecd17c, roof:0xa24a32, spire:0xa63b2d, helm:'banna' },             // Levice, sv. Jozefa: žltý, červená banňa (Church of Saint Joseph, Levice)
  58388734:{ wall:0xe8dbbe, spire:0x3d4045, helm:'ihla' },                              // Levice, evanjelický a. v. (Levice-Evan. church-1)
  58398306:{ wall:0xf4f3ee, roof:0x5f6266, spire:0x3f4347, helm:'banna' },             // Levice, kalvínsky: biely, tmavá banňa (LV-Ref. church-back1)
  58997928:{ wall:0xc98660, roof:0x4f7a6a, spire:0x3f4447, helm:'ihlan', towers:2 },   // Hronský Beňadik, bazilika: gotická, dve západné veže (LLS aj fotka), zelená strecha (Slovakia50)
  58894540:{ wall:0x8f8672, roof:0x5e5a54, tower:0xf3f1ea, spire:0x3b3d40, helm:'banna' },   // Kalinčiakovo, románsky kostolík: kamenná loď, biela veža (Hontvarsány templom)
  95993638:{ wall:0xeae6da, roof:0x9a4a36, spire:0x4a4a4a, helm:'ihlan' },              // Starý Tekov (Starý Tekov kostol 01)
  96888283:{ wall:0xf1efe8, roof:0x6a4a3e, spire:0x2f3236, helm:'banna' },              // Nový Tekov (Újbars)
  96949133:{ wall:0xe6cf9c, roof:0xa4543a, spire:0x5c5046, helm:'ihlan' },              // Jur nad Hronom (Garamszentgyörgy)
  58798290:{ wall:0xa89c86, roof:0xc06a3e, spire:0x8a4a36, helm:'banna' },              // Kalná nad Hronom, reformovaný: neomietnutý kameň (Kálna, ref. templom)
  58797790:{ wall:0xead9a6, roof:0x8a4a3a, spire:0x5f7f92, helm:'ihla' },               // Kalná nad Hronom, sv. Petra a Pavla (Kálna-cat church)
  169997990:{ wall:0xdcd9d2, roof:0x8d8a84, spire:0x9a9a96, helm:'banna' },             // Dolná Seč (Alsószecse)
  101172459:{ wall:0xf3f2ee, roof:0x7a4438, spire:0x6a6c70, helm:'ihlan' },             // Mýtne Ludany
  148988197:{ wall:0xeddc7c, roof:0x4c3a34, spire:0x3a302c },                             // Horný Pial, žltá kaplnka
  96946391:{ wall:0xb8a88c, roof:0x6f675a, spire:0x7a7266 },                              // Ondrejovce, kaplnka
};
const CH={ n:0, mats:{} };

function churchesMark(){
  for(const b of WORLD.buildings){ if(b.custom || !b.pts || !/^(church|chapel|basilica|cathedral)$/.test(b.kind||'')) continue;
    if(!b.obb) b.obb=footprintOBB(b.pts,b.area); if(!b.obb) continue;
    b.custom='church'; }
}
// materiály: omietka s oknami (plátno – okná sa v noci rozsvietia cez facWinMark), hladká omietka, strecha, plech veže
function churchMat(key, make){ return CH.mats[key]||(CH.mats[key]=make()); }
function churchWindowTex(){
  return churchMat('wtex',()=>{ const cv=texCanvas(128,256,(g,w,h)=>{ plaster(g,w,h,'#ffffff');
      g.fillStyle='rgba(0,0,0,.08)'; g.fillRect(0,0,6,h); g.fillRect(w-6,0,6,h);   // lizény na okrajoch poľa
      const x=44, y=h*.16, ww=40, hh=h*.52;
      g.fillStyle='#e9e4d8'; g.beginPath(); g.moveTo(x-5,y+hh+5); g.lineTo(x-5,y+ww/2); g.arc(x+ww/2,y+ww/2,ww/2+5,Math.PI,0); g.lineTo(x+ww+5,y+hh+5); g.closePath(); g.fill();   // šambrána
      const gr=g.createLinearGradient(0,y,0,y+hh); gr.addColorStop(0,'#55697a'); gr.addColorStop(1,'#2c3843');
      g.fillStyle=gr; g.beginPath(); g.moveTo(x,y+hh); g.lineTo(x,y+ww/2); g.arc(x+ww/2,y+ww/2,ww/2,Math.PI,0); g.lineTo(x+ww,y+hh); g.closePath(); g.fill();
      facWinMark(g,x,y+4,ww,hh-4);
      g.strokeStyle='rgba(220,220,210,.6)'; g.lineWidth=2; for(let k=1;k<4;k++){ g.beginPath(); g.moveTo(x,y+ww/2+k*(hh-ww/2)/4); g.lineTo(x+ww,y+ww/2+k*(hh-ww/2)/4); g.stroke(); }
      g.beginPath(); g.moveTo(x+ww/2,y); g.lineTo(x+ww/2,y+hh); g.stroke(); });
    const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return t; });
}
function churchClockTex(){
  return churchMat('clock',()=>{ const cv=texCanvas(128,128,g=>{ g.clearRect(0,0,128,128);
      g.fillStyle='#2b2b2b'; g.beginPath(); g.arc(64,64,62,0,Math.PI*2); g.fill(); g.fillStyle='#f4f1e8'; g.beginPath(); g.arc(64,64,55,0,Math.PI*2); g.fill();
      g.fillStyle='#2b2b2b'; for(let k=0;k<12;k++){ const a=k/12*Math.PI*2; g.fillRect(64+Math.cos(a)*46-3,64+Math.sin(a)*46-3,6,6); }
      g.strokeStyle='#1d1d1d'; g.lineCap='round'; g.lineWidth=6; g.beginPath(); g.moveTo(64,64); g.lineTo(64,30); g.stroke(); g.lineWidth=5; g.beginPath(); g.moveTo(64,64); g.lineTo(90,72); g.stroke(); });
    return new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, alphaTest:.4 }); });
}
// zbierač trojuholníkov pre jeden materiál (jeden kostol) → BufferGeometry
function chBuf(){ return { p:[], n:[], u:[] }; }
function chTri(B,a,b,c,n,ua,ub,uc){ B.p.push(...a,...b,...c); for(let k=0;k<3;k++) B.n.push(...n); B.u.push(...ua,...ub,...uc); }
function chQuad(B,a,b,c,d,n,uv){ chTri(B,a,b,c,n,uv[0],uv[1],uv[2]); chTri(B,a,c,d,n,uv[0],uv[2],uv[3]); }
function chNormal(a,b,c){ const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]; const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]], l=Math.hypot(...n)||1; return n.map(x=>x/l); }
function chMesh(B,mat){ if(!B.p.length) return null; const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));
  const m=new THREE.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; }
// zvislé steny okolo polygónu (body v poradí), normála von od ťažiska; uMul = m na opakovanie textúry, v = (y−y0)/vH
function chWalls(B,pts,y0,y1,uMul,vH){ let cx=0,cz=0; for(const p of pts){ cx+=p.x; cz+=p.z; } cx/=pts.length; cz/=pts.length; let u=0;
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<1e-3) continue;
    let n=[(c.z-a.z)/L,0,-(c.x-a.x)/L]; const mx=(a.x+c.x)/2-cx, mz=(a.z+c.z)/2-cz; if(n[0]*mx+n[2]*mz<0) n=n.map(x=>-x);
    const k=Math.max(1,Math.round(L/uMul)), v1=vH? (y1-y0)/vH : 1;
    chQuad(B,[a.x,y0,a.z],[c.x,y0,c.z],[c.x,y1,c.z],[a.x,y1,a.z],n,[[0,0],[k,0],[k,v1],[0,v1]]); u+=L; }
}
function churchBuild(b, pp){
  const o=b.obb, ux=o.ux, uz=o.uz, vx=-uz, vz=ux, P=(u,v,y)=>[o.cx+ux*u+vx*v, y, o.cz+uz*u+vz*v], Q=(u,v)=>({ x:o.cx+ux*u+vx*v, z:o.cz+uz*u+vz*v });
  const hs=hashStr(String(b.id)), name=b.name||'', prot=/reform|evanj|kalv/i.test(name), chapel=b.kind==='chapel' || b.area<70;
  const A=o.a, W=o.b; let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z)); const y0=g0-.6;
  const LD=b.lid, ltw=LD? LD.towers : [];
  const wallHex=pp.wall||CHURCH_WALLS[hs%CHURCH_WALLS.length], roofHex=pp.roof||(prot? CHURCH_ROOFS[(hs>>>3)%2] : CHURCH_ROOFS[(hs>>>3)%CHURCH_ROOFS.length]);
  const spireHex=pp.spire||(prot? 0x4a4f54 : [0x4d7a66,0x3f4448,0x5a6b5e][(hs>>>5)%3]);
  const wm=churchMat('w'+wallHex,()=>new THREE.MeshLambertMaterial({ map:churchWindowTex(), color:wallHex, side:THREE.DoubleSide }));
  const pm=churchMat('p'+wallHex,()=>new THREE.MeshLambertMaterial({ color:wallHex, side:THREE.DoubleSide }));
  const rm=churchMat('r'+roofHex,()=>new THREE.MeshLambertMaterial({ color:roofHex, side:THREE.DoubleSide }));
  const sm=churchMat('s'+spireHex,()=>new THREE.MeshLambertMaterial({ color:spireHex, side:THREE.DoubleSide }));
  const tm= pp.tower? churchMat('p'+pp.tower,()=>new THREE.MeshLambertMaterial({ color:pp.tower, side:THREE.DoubleSide })) : pm, BT=chBuf();   // veža inej farby než loď (Kalinčiakovo)
  const gold=churchMat('gold',()=>new THREE.MeshLambertMaterial({ color:0xd8b04a })), dark=churchMat('dark',()=>new THREE.MeshLambertMaterial({ color:0x2a2c2e }));
  const BW=chBuf(), BP=chBuf(), BR=chBuf();
  // --- výšky ---
  const pitch=Math.tan(52*Math.PI/180);
  let towerTop= ltw.length? g0+ltw[0].h : 0;
  let E= chapel? Math.min(4.2,2.6+W*.4) : Math.max(5.5,Math.min(11,W*.55+3));
  if(LD && !chapel){ const ridgeGuess=E+W*pitch*.5;
    if(ltw.length) E=Math.max(5,Math.min(13,LD.h-W*pitch*.5));           // hlavná časť LLS = loď (hrebeň)
    else if(LD.h>ridgeGuess+6) towerTop=g0+LD.h;                          // jediná časť LLS je veža (najvyšší bod)
    else E=Math.max(5,Math.min(13,LD.h-W*pitch*.5)); }
  const yE=g0+E, ridge=yE+W*pitch;
  // --- veža: z LLS (prvá vyššia časť), inak na konci osi bližšie k ceste ---
  const towers=[]; let front=1;
  if(!chapel){
    if(ltw.length){ for(const t of ltw.slice(0,pp.towers||2)){ const c=centroid(t.pts), s=Math.sqrt(t.area); const du=(c.x-o.cx)*ux+(c.z-o.cz)*uz, dv=(c.x-o.cx)*vx+(c.z-o.cz)*vz;
        towers.push({ u:du, v:dv, s:Math.max(3,Math.min(9,s)), top:g0+t.h }); }
      front= towers[0].u>=0? 1 : -1; }
    else { let best=null; for(const s of [1,-1]){ const c=Q(s*A,0), nr=nearestRoad(c.x,c.z), d=nr? nr.d : 1e9; if(!best||d<best.d) best={ s, d }; } front= pp.flip? -best.s : best.s;
      const ts=Math.min(W*1.2,7.5,A*.6), top=towerTop || (ridge+Math.max(6,ts*1.4));
      const nT=pp.towers||1; for(let k=0;k<nT;k++){ const v= nT>1? (k? 1 : -1)*(W-ts/2) : 0; towers.push({ u:front*(A-ts/2+.4), v, s:ts, top }); } }
  }
  // --- loď a presbytérium ---
  const PL= chapel? 0 : Math.min(2*A*.26, 2*W*.95), Wp=W*.74, uF=front*A, uM=-front*(A-PL), uB=-front*A;
  const nave=[Q(uF,-W),Q(uM,-W),Q(uM,W),Q(uF,W)];
  chWalls(BW,nave,y0,yE,4,yE-y0);
  // sedlová strecha lode s presahom, štíty
  const ov=.35, rS=(u0,u1,hw,ye,yr,cap0,cap1)=>{ const a=[P(u0,-hw-ov,ye-ov*pitch),P(u1,-hw-ov,ye-ov*pitch),P(u1,0,yr),P(u0,0,yr)], c=[P(u1,hw+ov,ye-ov*pitch),P(u0,hw+ov,ye-ov*pitch),P(u0,0,yr),P(u1,0,yr)];
    chQuad(BR,...a,chNormal(a[0],a[1],a[2])[1]<0? chNormal(a[0],a[2],a[1]) : chNormal(a[0],a[1],a[2]),[[0,0],[1,0],[1,1],[0,1]]);
    chQuad(BR,...c,chNormal(c[0],c[1],c[2])[1]<0? chNormal(c[0],c[2],c[1]) : chNormal(c[0],c[1],c[2]),[[0,0],[1,0],[1,1],[0,1]]);
    for(const [u,on] of [[u0,cap0],[u1,cap1]]) if(on){ const t=[P(u,-hw,ye),P(u,hw,ye),P(u,0,yr)], n=[ux*Math.sign(u-(u0+u1)/2),0,uz*Math.sign(u-(u0+u1)/2)]; chTri(BP,t[0],t[1],t[2],n,[0,0],[1,0],[.5,1]); } };
  rS(uF+front*ov, uM, W, yE, ridge, true, PL<=0);
  if(PL>0){
    // presbytérium s trojbokým záverom (polygón: obdĺžnik + skosené rohy na konci)
    const ch=Wp*.55, yEp=yE-.4, rp=yEp+Wp*pitch*.9;
    const pr=[Q(uM,-Wp),Q(uB+front*ch,-Wp),Q(uB,-Wp+ch),Q(uB,Wp-ch),Q(uB+front*ch,Wp),Q(uM,Wp)];
    chWalls(BW,pr,y0,yEp,4,yEp-y0);
    rS(uM+front*.2, uB+front*ch, Wp, yEp, rp, false, false);
    // valba nad záverom: tri plochy do konca hrebeňa
    const top=P(uB+front*ch,0,rp), e=[P(uB+front*ch,-Wp-ov,yEp-ov*pitch),P(uB-front*ov,-Wp+ch,yEp-ov*pitch),P(uB-front*ov,Wp-ch,yEp-ov*pitch),P(uB+front*ch,Wp+ov,yEp-ov*pitch)];
    for(let k=0;k<3;k++){ let n=chNormal(e[k],e[k+1],top); if(n[1]<0) n=n.map(x=>-x); chTri(BR,e[k],e[k+1],top,n,[0,0],[1,0],[.5,1]); }
    const gt=[P(uM,-W,yE),P(uM,W,yE),P(uM,0,ridge)]; chTri(BP,gt[0],gt[1],gt[2],[-ux*front,0,-uz*front],[0,0],[1,0],[.5,1]);   // štít lode nad presbytériom
  }
  // --- veže ---
  let topMax=ridge;
  for(const T of towers){
    const s=T.s/2, helm= pp.helm || (prot? 'ihla' : 'banna'), spH= helm==='ihla'? T.s*2.4 : helm==='ihlan'? T.s*1.2 : T.s*1.9;
    let yC=Math.max(ridge+3, T.top-spH); if(T.top<=0) yC=ridge+Math.max(6,T.s*1.4);
    const sq=[Q(T.u-s,T.v-s),Q(T.u+s,T.v-s),Q(T.u+s,T.v+s),Q(T.u-s,T.v+s)];
    chWalls(BT,sq,y0,yC,4,0);
    // rímsa, zvukové okná (tmavé) a hodiny na každej stene
    const cor=new THREE.Mesh(new THREE.BoxGeometry(T.s+.5,.45,T.s+.5),tm); cor.position.set(...P(T.u,T.v,yC)); cor.rotation.y=Math.atan2(ux,uz); cor.castShadow=true; scene.add(cor);
    const cm=churchClockTex();
    for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.atan2(ux,uz), nx=Math.sin(a), nz=Math.cos(a), c=P(T.u,T.v,0);
      const lv=new THREE.Mesh(new THREE.BoxGeometry(T.s*.32,T.s*.55,.08),dark); lv.position.set(c[0]+nx*(s+.03),yC-T.s*.45,c[2]+nz*(s+.03)); lv.rotation.y=a; scene.add(lv);
      const ck=new THREE.Mesh(new THREE.CircleGeometry(T.s*.27,20),cm); ck.position.set(c[0]+nx*(s+.05),yC-T.s*1.15,c[2]+nz*(s+.05)); ck.rotation.y=a; scene.add(ck); }
    // strecha veže
    let tip;
    if(helm==='banna'){   // baroková banňa: zvonová kupola, lucerna, menšia banka a ihla
      const r=s*1.02, h=spH, pr=[[r,0],[r*1.02,h*.06],[r*.78,h*.22],[r*.42,h*.34],[r*.3,h*.4],[r*.3,h*.52],[r*.36,h*.56],[r*.4,h*.62],[r*.28,h*.7],[r*.12,h*.76],[r*.06,h*.8],[.05,h]].map(([x,y])=>new THREE.Vector2(x,y));
      const g=new THREE.LatheGeometry(pr,16); const m=new THREE.Mesh(g,sm); m.position.set(...P(T.u,T.v,yC+.2)); m.castShadow=true; scene.add(m); tip=yC+.2+h; }
    else { const g=new THREE.ConeGeometry(s*1.05,spH,4); g.rotateY(Math.PI/4); const m=new THREE.Mesh(g,sm); m.position.set(...P(T.u,T.v,yC+.2+spH/2)); m.rotation.y=Math.atan2(ux,uz); m.castShadow=true; scene.add(m); tip=yC+.2+spH; }
    // kríž
    const c=P(T.u,T.v,tip), v1=new THREE.Mesh(new THREE.BoxGeometry(.12,1.8,.12),gold); v1.position.set(c[0],tip+.9,c[2]); scene.add(v1);
    const h1=new THREE.Mesh(new THREE.BoxGeometry(.9,.12,.12),gold); h1.position.set(c[0],tip+1.25,c[2]); h1.rotation.y=Math.atan2(vx,vz); scene.add(h1);
    topMax=Math.max(topMax,tip+1.8);
  }
  // kaplnka: sanktusník (malá vežička na hrebeni pri priečelí)
  if(chapel){ const c=P(front*A*.6,0,ridge), g=new THREE.ConeGeometry(.55,2.2,6), m=new THREE.Mesh(g,sm); m.position.set(c[0],ridge+1.0,c[2]); scene.add(m);
    const v1=new THREE.Mesh(new THREE.BoxGeometry(.08,.9,.08),gold); v1.position.set(c[0],ridge+2.5,c[2]); scene.add(v1); topMax=ridge+3; }
  chMesh(BW,wm); chMesh(BP,pm); chMesh(BT,tm); chMesh(BR,rm);
  b.yT=Math.max(ridge,yE); b.yG=g0; b.chTop=topMax; CH.n++;
}
function buildChurches(){
  for(const b of WORLD.buildings){ if(b.custom!=='church') continue;
    try{ churchBuild(b, CHURCH_PHOTO[b.id]||{}); }catch(e){ console.warn('Kostol '+b.id+': '+e.message); } }
  console.log('Kostoly: '+CH.n);
}

// --- Kláštor Hronský Beňadik (opátstvo pri bazilike) podľa fotiek z Commons a ortofota ---
// Krídla kláštora (OSM building=monastery) kreslí všeobecný kód ako historickú budovu (b.manor: renesančné okná so
// šambránou, bosáž v prízemí ako opátske krídlo, valbová škridlová strecha, výšky z LLS) – nie ako panelák.
// Navyše: okrúhle delové bašty (JV a J, omietka s odhaleným kameňom a strieľňami, nízka kužeľová strecha),
// kamenné hradby z OSM (barrier=city_wall) a severná brána (historic=city_gate) – kameň s tehlovým oblúkom.
const HB_ABBEY={
  wings:{ 58997268:0xeee6d2, 58997640:0xe2cfa6, 58997734:0xeee6d2 },   // opátske a JV krídlo svetlé, západné krídlo (sýpka) okrové
  gate:1339960925,
  bastions:[ { x:-3082, z:-14279, r:6.5, wing:58997268 }, { x:-3133, z:-14232, r:7, wing:58997640 } ],   // stred podľa ortofota (herné m)
  walls:[   // © OpenStreetMap contributors (cesty 116940482, 116940483, 255475703, 1339960926)
    [48.3447159,18.5585336,48.3448818,18.5584092,48.3450665,18.5582844,48.3451299,18.5582310,48.3451470,18.5581844,48.3452160,18.5576699,48.3452379,18.5574304,48.3452096,18.5569919],
    [48.3439882,18.5577241,48.3439793,18.5577269,48.3440360,18.5578991,48.3440877,18.5580647,48.3445540,18.5585717],
    [48.3452231,18.5568688,48.3451137,18.5567652,48.3450361,18.5567007,48.3449207,18.5566463,48.3447101,18.5565705,48.3445824,18.5565637,48.3444803,18.5565888,48.3443012,18.5567444,48.3442994,18.5567169,48.3442865,18.5566914,48.3442637,18.5566793,48.3442428,18.5566854,48.3442259,18.5567041,48.3442178,18.5567417,48.3442232,18.5567725,48.3442424,18.5567974,48.3441133,18.5569209,48.3440019,18.5570829,48.3439584,18.5571903,48.3439433,18.5573995,48.3439590,18.5576000,48.3439793,18.5577269],
    [48.3442424,18.5567974,48.3442669,18.5568000,48.3442923,18.5567806,48.3443012,18.5567444] ],
  n:0
};
function abbeyMark(){
  for(const b of WORLD.buildings){
    const c=HB_ABBEY.wings[b.id]; if(c!==undefined && !b.custom){ b.manor=true; b.wallHex=c; HB_ABBEY.n++;
      if(b.lid) b.lid={ ...b.lid, rs:'hipped', rh:Math.min(7,b.lid.h*.4), across:false }; }   // strecha ako na fotkách (odhad z LLS by dal ~13 m)
    if(b.id===HB_ABBEY.gate) b.custom='hb-gate'; }
}
// lomový kameň hradieb (2 × 2 m na opakovanie)
function abbeyStoneCanvas(w,h,base){ return texCanvas(w,h,g=>{ g.fillStyle=base||'#948f86'; g.fillRect(0,0,w,h);
  const cols=['#c4bfb4','#b5afa4','#a8a298','#cdc8bd','#b0aa9f','#bdb6aa'];
  let y=0; while(y<h){ const hh=Math.min(h-y,10+(Math.random()*12|0)); let x=-(Math.random()*16|0);
    while(x<w){ const ww=Math.min(w-x,14+(Math.random()*26|0)); g.fillStyle=cols[(Math.random()*cols.length)|0]; g.fillRect(x+2,y+2,ww-3,hh-3); x+=ww; }
    y+=hh; }
  for(let i=0;i<w*h/30;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.07)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*w,Math.random()*h,2,2); } }); }
function abbeyTex(key, make, rx){ return churchMat('hbt'+key,()=>{ const t=new THREE.CanvasTexture(make()); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; if(rx) t.repeat.x=rx; return t; }); }
function buildHbAbbey(){
  const B0=WORLD.buildings.find(b=>b.id===58997928); if(!B0) return;
  // hradby: kameň 5 m nad terénom, hrúbka 1 m; otvor, kde ich pretína cesta
  const roads=[]; for(const r of WORLD.roads){ if(!r.pts.some(q=>Math.hypot(q.x-B0.cx,q.z-B0.cz)<300)) continue;
    const hw=(HW_CLASS[r.hw]||3); for(let i=0;i+1<r.pts.length;i++) roads.push({ a:r.pts[i], b:r.pts[i+1], hw }); }
  const roadD=(x,z)=>{ let bd=1e9; for(const s of roads) bd=Math.min(bd, pointSegDist(x,z,s.a.x,s.a.z,s.b.x,s.b.z)-s.hw); return bd; };
  const stoneM=churchMat('hbStone',()=>new THREE.MeshLambertMaterial({ map:abbeyTex('stone',()=>abbeyStoneCanvas(128,128)), side:THREE.DoubleSide }));
  const WB=chBuf(), WH=5, T=.5;
  for(const W of HB_ABBEY.walls){ const pts=[]; for(let i=0;i<W.length;i+=2) pts.push(project(W[i],W[i+1]));
    for(let i=0;i+1<pts.length;i++){ const a=pts[i], c=pts[i+1], dx=c.x-a.x, dz=c.z-a.z, len=Math.hypot(dx,dz); if(len<.1) continue;
      const n=Math.max(1,Math.ceil(len/3)), ux=dx/len, uz=dz/len, pl=len/n;
      for(let k=0;k<n;k++){ const A={ x:a.x+dx*k/n, z:a.z+dz*k/n }, C={ x:a.x+dx*(k+1)/n, z:a.z+dz*(k+1)/n }, mx=(A.x+C.x)/2, mz=(A.z+C.z)/2;
        if(roadD(mx,mz)<.6) continue;
        const ga=groundH(A.x,A.z), gc=groundH(C.x,C.z), yb=Math.min(ga,gc)-1, u0=k*pl/2, u1=u0+pl/2;
        for(const sd of [-1,1]){ const ox=uz*T*sd, oz=-ux*T*sd;
          chQuad(WB,[A.x+ox,yb,A.z+oz],[C.x+ox,yb,C.z+oz],[C.x+ox,gc+WH,C.z+oz],[A.x+ox,ga+WH,A.z+oz],[uz*sd,0,-ux*sd],[[u0,0],[u1,0],[u1,(gc+WH-yb)/2],[u0,(ga+WH-yb)/2]]); }
        chQuad(WB,[A.x+uz*T,ga+WH,A.z-ux*T],[C.x+uz*T,gc+WH,C.z-ux*T],[C.x-uz*T,gc+WH,C.z+ux*T],[A.x-uz*T,ga+WH,A.z+ux*T],[0,1,0],[[u0,0],[u1,0],[u1,.5],[u0,.5]]);
        WORLD.bldGrid.add(mx,mz,{ pts:[{x:A.x+uz*T,z:A.z-ux*T},{x:C.x+uz*T,z:C.z-ux*T},{x:C.x-uz*T,z:C.z+ux*T},{x:A.x-uz*T,z:A.z+ux*T}],
          cx:mx, cz:mz, area:pl*2*T, levels:0, type:'barrier', noRender:true, id:'hbwall'+Math.round(mx)+'_'+Math.round(mz), rad:pl/2+1, yT:Math.max(ga,gc)+WH }); } } }
  chMesh(WB,stoneM);
  // delové bašty: valec z omietky s odhaleným kameňom a strieľňami, navrchu nízka kužeľová škridlová strecha
  const basM=churchMat('hbBas',()=>new THREE.MeshLambertMaterial({ map:abbeyTex('bastion',()=>texCanvas(256,256,g=>{ plaster(g,256,256,'#d8cdb6');
      for(let i=0;i<26;i++){ const x=Math.random()*256, y=Math.random()*256, rw=8+Math.random()*30, rh=5+Math.random()*16;   // opadaná omietka
        g.fillStyle=['#a89e8e','#9c9182','#b4a894','#a2765e'][i%4]; g.beginPath(); g.ellipse(x,y,rw,rh,Math.random(),0,7); g.fill(); }
      for(const [x,y] of [[40,70],[168,70],[104,190],[232,190]]){ g.fillStyle='#e6dccb'; g.beginPath(); g.moveTo(x-17,y+22); g.lineTo(x-17,y); g.arc(x,y,17,Math.PI,0); g.lineTo(x+17,y+22); g.fill();
        g.fillStyle='#4a4038'; g.beginPath(); g.moveTo(x-12,y+18); g.lineTo(x-12,y); g.arc(x,y,12,Math.PI,0); g.lineTo(x+12,y+18); g.fill(); }   // strieľňa vo výklenku
      g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,0,256,5); }),4) }));
  const roofM=churchMat('hbRoof',()=>new THREE.MeshLambertMaterial({ map:BLD_TEX[10], color:0xa4503a }));
  for(const S of HB_ABBEY.bastions){ const wb=WORLD.buildings.find(b=>b.id===S.wing); if(wb) bldProps(wb);
    let gl=1e9, gh=-1e9; for(let k=0;k<16;k++){ const a=k/16*Math.PI*2, g=groundH(S.x+Math.cos(a)*S.r,S.z+Math.sin(a)*S.r); gl=Math.min(gl,g); gh=Math.max(gh,g); }
    const yt=Math.max(gh+5, wb && wb.yT? wb.yT-3.2 : gh+9), yb=gl-.6, H=yt-yb;
    const cyl=new THREE.Mesh(new THREE.CylinderGeometry(S.r,S.r*1.04,H,28,1,true), basM); cyl.position.set(S.x,yb+H/2,S.z); cyl.castShadow=cyl.receiveShadow=true; scene.add(cyl);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(S.r+.45,2.4,28,1,true), roofM); cap.position.set(S.x,yt+1.2,S.z); cap.castShadow=true; scene.add(cap);
    const pb={ pts:[0,1,2,3,4,5,6,7].map(i=>({ x:S.x+Math.cos(i*Math.PI/4)*S.r, z:S.z+Math.sin(i*Math.PI/4)*S.r })), cx:S.x, cz:S.z, area:Math.PI*S.r*S.r, levels:0, type:'barrier', noRender:true, id:'hbbast'+Math.round(S.x), rad:S.r+1, yT:yt+2.4 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(S.x,S.z,pb); }
  // severná brána: kamenná veža, prejazd s tehlovým oblúkom (otvor tam, kde ju pretína cesta – G.passages), nad ním reliéf a dve okienka
  const G=WORLD.buildings.find(b=>b.id===HB_ABBEY.gate);
  if(G){ const pts=G.pts; let g0=1e9, g1=-1e9; for(const p of pts){ const h=groundH(p.x,p.z); g0=Math.min(g0,h); g1=Math.max(g1,h); }
    const yb=g0-.6, yt=g1+8.5, q=(G.passages||[])[0];
    const ow= q? Math.min(1.9,q.hw-.25) : 1.9, SB=chBuf(), TB=chBuf();
    const gy= q? Math.min(groundH(q.ax,q.az),groundH(q.bx,q.bz)) : g0, ys=gy+2.7;   // pätka oblúka
    const decalM=churchMat('hbGateD',()=>new THREE.MeshLambertMaterial({ transparent:true, alphaTest:.5, side:THREE.DoubleSide, map:new THREE.CanvasTexture(texCanvas(256,128,g=>{ g.clearRect(0,0,256,128);
        g.fillStyle='#ece6d8'; g.fillRect(100,20,56,76); g.fillStyle='#d8b54a'; g.fillRect(106,26,44,64); g.fillStyle='#7a9ab8'; g.fillRect(118,40,20,44); g.fillStyle='#e9d9b0'; g.fillRect(122,30,12,10);   // reliéf
        for(const x of [28,190]){ g.fillStyle='#6f8fa0'; g.fillRect(x,30,40,52); g.fillStyle='#2b2f33'; g.fillRect(x+5,35,30,42); g.fillStyle='#6f8fa0'; for(let k=1;k<4;k++) g.fillRect(x+5+k*7.5,35,2,42); } })) }));
    const brickM=churchMat('hbBrick',()=>new THREE.MeshLambertMaterial({ color:0xa5533a, side:THREE.DoubleSide })), darkM=churchMat('hbTun',()=>new THREE.MeshLambertMaterial({ map:abbeyTex('stone',()=>abbeyStoneCanvas(128,128)), color:0x8a847a, side:THREE.DoubleSide }));
    const faceU=[];   // pre steny s prejazdom: poloha otvoru pozdĺž steny
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
      const ex=(c.x-a.x)/L, ez=(c.z-a.z)/L, nx=ez, nz=-ex; let uo=null;
      if(q) for(const e of [[q.ax,q.az],[q.bx,q.bz]]){ const u=(e[0]-a.x)*ex+(e[1]-a.z)*ez, d=Math.abs((e[0]-a.x)*nx+(e[1]-a.z)*nz); if(d<.6 && u>ow+.3 && u<L-ow-.3) uo=u; }
      if(uo===null){ chQuad(SB,[a.x,yb,a.z],[c.x,yb,c.z],[c.x,yt,c.z],[a.x,yt,a.z],[nx,0,nz],[[0,0],[L/2,0],[L/2,(yt-yb)/2],[0,(yt-yb)/2]]); continue; }
      // stena s otvorom: tvar v rovine steny (u pozdĺž, v = výška) s oblúkovým otvorom
      const sh=new THREE.Shape(); sh.moveTo(0,yb); sh.lineTo(uo-ow,yb); sh.lineTo(uo-ow,ys); sh.absarc(uo,ys,ow,Math.PI,0,true); sh.lineTo(uo+ow,yb); sh.lineTo(L,yb); sh.lineTo(L,yt); sh.lineTo(0,yt); sh.lineTo(0,yb);
      const sp=sh.extractPoints(16).shape, tr=THREE.ShapeUtils.triangulateShape(sp,[]), W=(v)=>[a.x+ex*v.x, v.y, a.z+ez*v.x];
      for(const f of tr) chTri(SB,W(sp[f[0]]),W(sp[f[1]]),W(sp[f[2]]),[nx,0,nz],[sp[f[0]].x/2,sp[f[0]].y/2],[sp[f[1]].x/2,sp[f[1]].y/2],[sp[f[2]].x/2,sp[f[2]].y/2]);
      faceU.push({ a, ex, ez, nx, nz, uo });
      // tehlový oblúk (pás 0,35 m okolo otvoru, kúsok pred stenou) a reliéf s okienkami nad ním
      const ring=new THREE.Mesh(new THREE.RingGeometry(ow,ow+.38,16,1,0,Math.PI), brickM), o=.04;
      ring.position.set(a.x+ex*uo+nx*o, ys, a.z+ez*uo+nz*o); ring.rotation.y=Math.atan2(nx,nz); scene.add(ring);
      for(const s of [-1,1]){ const pil=new THREE.Mesh(new THREE.PlaneGeometry(.38,ys-gy), brickM); pil.position.set(a.x+ex*(uo+s*(ow+.19))+nx*o, gy+(ys-gy)/2, a.z+ez*(uo+s*(ow+.19))+nz*o); pil.rotation.y=Math.atan2(nx,nz); scene.add(pil); }
      const dc=new THREE.Mesh(new THREE.PlaneGeometry(4.6,2.3), decalM); dc.position.set(a.x+ex*uo+nx*.05, ys+ow+1.9, a.z+ez*uo+nz*.05); dc.rotation.y=Math.atan2(nx,nz); scene.add(dc); }
    // klenutý tunel prejazdu medzi dvoma otvormi
    if(faceU.length===2){ const [F1,F2]=faceU, P1={ x:F1.a.x+F1.ex*F1.uo, z:F1.a.z+F1.ez*F1.uo }, P2={ x:F2.a.x+F2.ex*F2.uo, z:F2.a.z+F2.ez*F2.uo };
      const dx=P2.x-P1.x, dz=P2.z-P1.z, Lt=Math.hypot(dx,dz)||1, sx=-dz/Lt, sz=dx/Lt, N=12;
      const Y=(k)=>{ const t=k/N*Math.PI; return [Math.cos(t)*ow, ys+Math.sin(t)*ow]; };
      for(const s of [-1,1]) chQuad(TB,[P1.x+sx*ow*s,yb,P1.z+sz*ow*s],[P2.x+sx*ow*s,yb,P2.z+sz*ow*s],[P2.x+sx*ow*s,ys,P2.z+sz*ow*s],[P1.x+sx*ow*s,ys,P1.z+sz*ow*s],[-sx*s,0,-sz*s],[[0,0],[Lt/2,0],[Lt/2,(ys-yb)/2],[0,(ys-yb)/2]]);
      for(let k=0;k<N;k++){ const [h0,y0]=Y(k), [h1,y1]=Y(k+1);
        chQuad(TB,[P1.x+sx*h0,y0,P1.z+sz*h0],[P2.x+sx*h0,y0,P2.z+sz*h0],[P2.x+sx*h1,y1,P2.z+sz*h1],[P1.x+sx*h1,y1,P1.z+sz*h1],[0,-1,0],[[0,k*.25],[Lt/2,k*.25],[Lt/2,(k+1)*.25],[0,(k+1)*.25]]); } }
    const top=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
    for(const f of top) chTri(SB,[pts[f[0]].x,yt,pts[f[0]].z],[pts[f[1]].x,yt,pts[f[1]].z],[pts[f[2]].x,yt,pts[f[2]].z],[0,1,0],[0,0],[1,0],[0,1]);
    chMesh(SB,stoneM); chMesh(TB,darkM); G.yT=yt; G.yG=g0; }
  console.log('Kláštor Hronský Beňadik: krídla '+HB_ABBEY.n+', bašty '+HB_ABBEY.bastions.length+(G?', brána':''));
}
