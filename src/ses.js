'use strict';
// Levice 3D – závod SES Tlmače (Slovenské energetické strojárne; časť areálu dnes patrí Tatravagónke) podľa fotiek z Wikimedia Commons
// („SES Tlmače 2023a“, „SES Tlmače 2023b“, „SES Tlmače – panoramio“) a ortofota ZBGIS:
//  - výrobné haly: pôdorys z OSM, výšky častí z LLS (vyššie časti vystupujú nad halu ako samostatné bloky), biely vlnitý plech,
//    tmavé pásy priemyselných okien, vysoké bloky s červenými pásmi medzi oknami a červenými nárožiami, svetlíky na strechách
//  - administratívna budova: prízemie + 9 pásov okien, plné biele schodisko s mätovým štítom, strojovňa a nadstavba
//    s anténami, modrý nápis „ses tlmače“ na streche, tri vlajky pred budovou
//  - komín 121 m (výška z OSM): betón, navrchu červeno-biele pruhy
//  - autobusová stanica pred závodom: prístrešky ako na AS Levice (busShelterRows v trains.js) na mieste dvoch prístreškov z LLS
//  - okrúhly presklený pavilón pred administratívnou budovou
//  - plastika „výrez kotla“ pri železničnom priecestí (fotka od používateľa, poloha z ortofota)
// Rovnakým kódom sa stavajú aj haly bývalej Textilky v Leviciach (Levitex, dnes priemyselný park) – fotky zvonka sa nenašli,
// tvary, výšky a svetlíky sú z ortofota ZBGIS a LLS, fasády všeobecné (sivý plech, pás okien) – farby sú odhad
const SES={ grp:null, nHall:0, nTex:0 };
// obrys areálu: landuse=industrial „Tatravagónka Tlmače“ (OSM 149944873)
const SES_AREA_LL=[[48.2902263,18.5429808],[48.2903984,18.5428654],[48.2906979,18.5437846],[48.2908599,18.5436652],[48.2909378,18.5440821],
  [48.2914128,18.5437774],[48.2914619,18.5437238],[48.291253,18.5430625],[48.2911736,18.5428495],[48.2910656,18.5424661],[48.2909164,18.5419565],
  [48.2907555,18.5413837],[48.2910096,18.5406267],[48.2915349,18.5402678],[48.2931847,18.5389802],[48.2949726,18.5377592],[48.2958856,18.5372718],
  [48.2959826,18.5375957],[48.295898,18.5377393],[48.2963222,18.5427291],[48.2940824,18.5442909],[48.2935546,18.5457883],[48.2931984,18.5463173],
  [48.2919415,18.5481186],[48.2913174,18.548574],[48.2914014,18.5490999],[48.2905633,18.5496479],[48.2894911,18.5497198],[48.2879069,18.5507993],
  [48.2864805,18.5463402],[48.2889561,18.5445958],[48.2900167,18.5438503],[48.2900767,18.5440555],[48.2903516,18.5438245],[48.2901112,18.5430629]];
const SES_ADMIN_ID=51978634, SES_PAVILION_ID=51978637;
const SES_CHIMNEY=[48.2892367,18.5495413,121];   // OSM 369403122, height=121
// plastika kotla: miesto označené používateľom na ortofote – SV od priecestia SP0764, východne od trate, severne od cesty
// pri parkovisku (dlhý úzky tieň na SZ); čelo k ceste (na juh)
const SES_KOTOL={ lat:48.290782, lon:18.540988, fx:-.05, fz:.999 };
// autobusová stanica „Tlmače, aut. st. Tatravagónka“: osi dvoch prístreškov z LLS (herné metre, konce radu)
const SES_BUS_ROWS=[[[-4328.5,-8248.5],[-4311.5,-8196.2]], [[-4357.7,-8242.2],[-4336.3,-8195]]];
const SES_RED=0xa23a30, SES_WHITE=0xe8e8e3;
// hlavná hala (fotka od používateľa, pohľad z cesty od JZ): vysoký blok aj dlhá nízka hala celé červené, len tmavé pásy okien
const SES_MAIN_RED={ 162033779:1 };   // jediná červená budova (vysoký blok s nízkou halou), podľa fotky z cesty
// Textilka Levice (Levitex): obrys hál podľa ortofota (bez obytných domov na východe a domov s červenými strechami na severe)
const TEX_AREA_LL=[[48.204603,18.5977],[48.204696,18.59896],[48.205491,18.59994],[48.205491,18.60092],[48.203575,18.6019],[48.203107,18.60274],
  [48.203107,18.60484],[48.201893,18.60512],[48.201519,18.60512],[48.201425,18.60316],[48.201051,18.60078],[48.201332,18.5977]];
// strechy podľa ortofota: dlhá západná hala má široké priečne svetlíky, veľká východná hala mriežku malých svetlíkov
const TEX_ROOF={ 58388831:'trans', 58380348:'grid', 58382291:'grid', 58387992:'grid', 1373182093:'grid', 58398151:'grid' };
let SES_POLY=null, TEX_POLY=null;
function texInArea(x,z){
  if(x<-300 || x>500 || z<1100 || z>1760) return false;
  if(!TEX_POLY) TEX_POLY=TEX_AREA_LL.map(q=>project(q[0],q[1]));
  return pointInPoly(x,z,TEX_POLY);
}
// world.js: budovám v týchto areáloch nechá jednotlivé časti LLS (b.sesParts)
function factoryKeepParts(x,z){ return sesInArea(x,z) || texInArea(x,z); }
function sesInArea(x,z){
  if(x<-4700 || x>-3500 || z<-8950 || z>-7600) return false;
  if(!SES_POLY) SES_POLY=SES_AREA_LL.map(q=>project(q[0],q[1]));
  return pointInPoly(x,z,SES_POLY);
}
// po bldInit: budovy areálu, administratívnu budovu a pavilón kreslí ses.js (nie všeobecný kód dlaždíc)
function sesMark(){
  for(const b of WORLD.buildings){
    if(b.custom || b.noRender || !b.pts) continue;
    if(b.id===SES_ADMIN_ID) b.custom='ses-admin';
    else if(b.id===SES_PAVILION_ID) b.custom='ses-pavilion';
    else if(b.area<60 || /^(house|residential|apartments|detached|garage|garages|roof|church|chapel)$/.test(b.kind||'')) continue;
    else if(sesInArea(b.cx,b.cz)) b.custom='ses-hall';
    else if(texInArea(b.cx,b.cz) && !bldIsChimney(b)){ b.custom='ses-hall'; b.factory='tex'; }   // komín Textilky ostáva (bldEmitChimney)
  }
}

/* ---------- pomocné funkcie stavby (bufre ako budovy Mochoviec: mochMeshBuf / mochQuad / mochBufMesh) ---------- */
function sesCcw(pts){ return polyArea(pts)<0? pts.slice().reverse() : pts; }   // jedno poradie → vonkajšia normála steny = (dz, 0, −dx)
function sesFlat(B,pts,y,col,uvf){   // vodorovná plocha (strecha) – trojuholníky natočené nahor
  const tri=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
  for(const t of tri){ const A=pts[t[0]], Bq=pts[t[1]], C=pts[t[2]], up=((Bq.x-A.x)*(C.z-A.z)-(Bq.z-A.z)*(C.x-A.x))<0;
    for(const q of up? [A,Bq,C] : [A,C,Bq]){ B.pos.push(q.x,y,q.z); B.nrm.push(0,1,0); const uv=uvf? uvf(q) : [q.x/6,q.z/6]; B.uv.push(uv[0],uv[1]); B.col.push(col.r,col.g,col.b); } }
}
function sesBox(B,cx,cz,ux,uz,hu,hv,y0,y1,col){   // kváder natočený podľa osi (ux,uz), polovičné rozmery hu × hv
  const nx=-uz, nz=ux, P=[[-hu,-hv],[hu,-hv],[hu,hv],[-hu,hv]].map(([u,v])=>({ x:cx+ux*u+nx*v, z:cz+uz*u+nz*v }));
  for(let i=0;i<4;i++){ const a=P[i], c=P[(i+1)%4], dx=c.x-a.x, dz=c.z-a.z, l=Math.hypot(dx,dz)||1; let n=[dz/l,0,-dx/l];
    if(n[0]*((a.x+c.x)/2-cx)+n[2]*((a.z+c.z)/2-cz)<0) n=[-n[0],0,-n[2]];
    mochQuad(B,a,c,y0,y1,n,0,l/4,y0/4,y1/4,col); }
  sesFlat(B,P,y1,col);
}
const sesLerp=(a,c,t)=>({ x:a.x+(c.x-a.x)*t, z:a.z+(c.z-a.z)*t });
// deterministický generátor (rovnaký vzhľad pri každom štarte)
function sesRnd(seed){ let s=seed>>>0||1; return ()=>((s=Math.imul(s^(s>>>15),2246822507)+1013904223>>>0)/4294967296); }

/* ---------- textúry ---------- */
function sesSkyTex(){   // strecha haly: sivá lepenka s pásmi svetlíkov (pás každých 14 m pozdĺž dlhej osi)
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#8c8c87'; g.fillRect(0,0,w,h);
    for(let i=0;i<300;i++){ g.fillStyle='rgba(0,0,0,'+(Math.random()*.06)+')'; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*6,2); }
    g.fillStyle='#d8dbd8'; g.fillRect(0,50,w,28); g.fillStyle='rgba(90,95,100,.35)'; for(let x=0;x<w;x+=8) g.fillRect(x,50,1,28);
    g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,78,w,3); }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function sesTexTransTex(){   // Textilka, západná hala: široké biele priečne svetlíky (ortofoto) – pás cez väčšinu šírky
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#8f918e'; g.fillRect(0,0,w,h);
    for(let i=0;i<300;i++){ g.fillStyle='rgba(0,0,0,'+(Math.random()*.06)+')'; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*6,2); }
    g.fillStyle='#eceeec'; g.fillRect(0,40,w,50); g.fillStyle='rgba(120,125,130,.4)'; for(let x=0;x<w;x+=10) g.fillRect(x,40,1,50);
    g.fillStyle='rgba(0,0,0,.3)'; g.fillRect(0,90,w,4); }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function sesTexGridTex(){   // Textilka, východná hala: tmavosivá strecha s mriežkou malých svetlíkov
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#6f7477'; g.fillRect(0,0,w,h);
    for(let i=0;i<300;i++){ g.fillStyle='rgba(0,0,0,'+(Math.random()*.07)+')'; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*6,2); }
    g.fillStyle='#d6dadb'; g.fillRect(44,48,40,26); g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(44,74,40,3); }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// pásové okná administratívnej budovy: jedna dlaždica = 24 m × 3 podlažia (3 m), 60 okien – v noci každé svieti náhodne;
// parapet svetlosivý, okná tmavé, niektoré so žalúziami
function sesRibbonTex(){
  const t=new THREE.CanvasTexture(texCanvas(1024,384,(g,w,h)=>{ g.fillStyle='#b9bdbc'; g.fillRect(0,0,w,h);
    for(let i=0;i<2200;i++){ g.fillStyle='rgba(0,0,0,'+(Math.random()*.05)+')'; g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,2+Math.random()*10); }
    const n=20, pw=w/n, R=sesRnd(7);
    for(let r=0;r<3;r++){ const y0=r*128+40, y1=r*128+112;
      g.fillStyle='#4e5558'; g.fillRect(0,y0-3,w,y1-y0+6);
      for(let i=0;i<n;i++){ const x=i*pw+4, ww=pw-8, blind=R()<.3;
        const gr=g.createLinearGradient(x,y0,x+ww,y1); gr.addColorStop(0,blind? '#a9b5b3' : '#34444c'); gr.addColorStop(1,blind? '#8e9a99' : '#55707a');
        g.fillStyle=gr; g.fillRect(x,y0,ww,y1-y0); g.fillStyle='rgba(40,46,48,.9)'; g.fillRect(x+ww/2-1,y0,2,y1-y0);
        facWinMark(g,x,y0,ww,y1-y0); }
      g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,y1+3,w,2); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// presklený pavilón: jedna dlaždica = jedna stena 16-uholníka; modré rámy, dve tabule, modrý pás navrchu
function sesPavTex(){
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#2b56b0'; g.fillRect(0,0,w,h);
    for(let i=0;i<2;i++){ const x=6+i*60, y=30, ww=56, hh=92; const gr=g.createLinearGradient(x,y,x+ww,y+hh);
      gr.addColorStop(0,'#5d7383'); gr.addColorStop(.5,'#9fb4bf'); gr.addColorStop(1,'#3d4e5a'); g.fillStyle=gr; g.fillRect(x,y,ww,hh); facWinMark(g,x,y,ww,hh,true); }
    g.fillStyle='#ffffff'; g.fillRect(0,4,w,2); g.fillStyle='#e9eef4'; g.fillRect(0,124,w,4); }));
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function sesTextTex(txt, w, h, px, col){   // nápis na priehľadnom pozadí
  const t=new THREE.CanvasTexture(texCanvas(w,h,g=>{ g.fillStyle=col; g.font='700 '+px+'px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,w/2,h/2+px*.04); }));
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function sesChimTex(){   // komín: betón, navrchu červená – biela – červená – biela (fotky 2023a, panoramio)
  const t=new THREE.CanvasTexture(texCanvas(32,1024,(g,w,h)=>{ g.fillStyle='#b4b0a8'; g.fillRect(0,0,w,h);
    for(let i=0;i<500;i++){ g.fillStyle='rgba(60,55,50,'+(Math.random()*.08)+')'; g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,2+Math.random()*20); }
    for(let y=0;y<h;y+=8.5) { g.fillStyle='rgba(0,0,0,.05)'; g.fillRect(0,y,w,1); }   // pracovné škáry betónovania
    const bh=h*.046; ['#c2402f','#f1f0ec','#c2402f','#f1f0ec'].forEach((c,i)=>{ g.fillStyle=c; g.fillRect(0,i*bh,w,bh); }); }));
  t.wrapS=THREE.RepeatWrapping; t.repeat.set(3,1); return t;
}

/* ---------- výrobné haly ---------- */
// výška haly: najnižšia z veľkých častí LLS (≥ 5 % plochy); vyššie časti (bloky) sa postavia zvlášť nad halu
function sesHallParts(b){
  const P=(b.sesParts||[]).filter(L=>L.area>=8 && L.h>=2.5), big=P.filter(L=>L.area>=.05*b.area);
  const Hf= big.length? Math.min(...big.map(L=>L.h)) : P.length? Math.max(...P.map(L=>L.h)) : mochBldHeight(b);
  return { Hf:Math.max(3,Hf), ups:P.filter(L=>L.h>Hf+2.5 && L.area>=20) };
}
// stena a→c od yb (pri c ybC) po yt: pásy okien (absolútne výšky), medzi nimi plech, voliteľne červený pás pod každým oknom,
// pri vysokých blokoch červené nárožia
function sesHallWall(K,a,c,n,yb,ybC,yt,S){
  const len=Math.hypot(c.x-a.x,c.z-a.z); if(len<.05) return;
  const e=S.corner && len>20? Math.min(5,len*.12) : 0, segs= e? [[0,e,true],[e,len-e,false],[len-e,len,true]] : [[0,len,false]];
  for(const [s0,s1,solid] of segs){
    const A=sesLerp(a,c,s0/len), C=sesLerp(a,c,s1/len), sl=s1-s0, ya=yb+(ybC-yb)*s0/len, yc=yb+(ybC-yb)*s1/len, u0=s0/4, u1=s1/4;
    if(solid || sl<3){ mochQuad(K.P,A,C,ya,yt,n,u0,u1,ya/4,yt/4,solid? S.trim : S.body,ya,yc); continue; }
    let y=null; const yMin=Math.max(ya,yc)+.3;
    const plate=(y0,y1,col)=>{ if(y1-y0<.02) return; if(y===null){ mochQuad(K.P,A,C,ya,y1,n,u0,u1,ya/4,y1/4,col,yc,y1); } else mochQuad(K.P,A,C,y0,y1,n,u0,u1,y0/4,y1/4,col); y=y1; };
    for(const [w0,w1] of S.bands){ if(w0<yMin || w1>yt-S.fas) continue;
      if(S.stripe && w0-1.1>(y===null? yMin : y)+.15){ plate(y,w0-1.1,S.body); plate(w0-1.1,w0-.35,S.trim); plate(w0-.35,w0,S.body); }
      else plate(y,w0,S.body);
      mochQuad(K.W,A,C,w0,w1,n,0,Math.max(1,Math.round(sl/6)),0,1,K.one); y=w1; }
    if(S.top && yt-S.top>(y===null? yMin : y)){ plate(y,yt-S.top,S.body); plate(yt-S.top,yt,S.trim); } else plate(y,yt,S.body);
  }
}
function sesHall(K,b){
  const pts=sesCcw(b.pts), { Hf, ups }=sesHallParts(b), hs=hashStr(String(b.id)), office=b.kind==='office';
  let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const Hmax=Math.max(Hf,...ups.map(L=>L.h)), yT=g1+Hf;
  b.yT=g1+Hmax;   // zrážka so stíhačkou (jet.js)
  // vzhľad podľa fotky z cesty: červená je len hlavná budova (vysoký blok + nízka hala pred ním), ostatné haly celé biele
  const tex=b.factory==='tex' || b.factory==='sport', main=!tex && SES_MAIN_RED[b.id], redBody=main;
  // Textilka: svetlosivý / biely / béžový plech, tmavší modrosivý pás pod strechou, jeden pás okien (odhad – bez fotiek)
  const body= tex? K.texBody[hs%K.texBody.length] : redBody? K.red : K.white, trim= tex? K.texTrim : main? K.red : K.white;
  const bands=[];
  if(office) for(let y=g1+1.1; y<g1+Hmax; y+=3.4) bands.push([y,y+1.6]);
  else if(tex) bands.push(Hf>=7? [g1+3.4,g1+5.2] : [g1+1.2,g1+2.6]);
  else if(Hf>=7) for(let y=g1+3.2; y<g1+Hmax; y+=6.4) bands.push([y,y+3]);
  else bands.push([g1+1.2,g1+2.6]);
  const style=H=>({ body, trim, bands, stripe:false, corner:false, top:tex && !office? 1.2 : 0, fas:office? .8 : Math.max(1.4,Math.min(5,H*.16)) });
  // hala (celý pôdorys OSM) s betónovým soklom
  const S0=style(Hf);
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], dx=c.x-a.x, dz=c.z-a.z, l=Math.hypot(dx,dz); if(l<.05) continue;
    const n=[dz/l,0,-dx/l], pa=Math.min(groundH(a.x,a.z)+.8,g1+.8), pc=Math.min(groundH(c.x,c.z)+.8,g1+.8);
    mochQuad(K.C,a,c,g0-.8,pa,n,0,l/4,0,(pa-g0+.8)/4,K.one,g0-.8,pc);
    sesHallWall(K,a,c,n,pa,pc,yT,S0); }
  const rs=tex? TEX_ROOF[b.id] : null, big=(b.area>2500 && !office && b.factory!=='sport') || rs, o=big? footprintOBB(pts,b.area) : null;
  const ru=q=>q.x*o.ux+q.z*o.uz, rv=q=>-q.x*o.uz+q.z*o.ux;
  if(rs==='trans') sesFlat(K.T, pts, yT, K.roof, q=>[rv(q)/14,ru(q)/19]);          // priečne svetlíky každých 19 m
  else if(rs==='grid') sesFlat(K.G, pts, yT, K.roof, q=>[ru(q)/12,rv(q)/9]);       // mriežka malých svetlíkov 12 × 9 m
  else sesFlat(big? K.S : K.R, pts, yT, K.roof, o? q=>[ru(q)/14,rv(q)/14] : null);
  // vyššie bloky z LLS: steny od strechy haly nahor (pod ňou ich zakrýva hala), vlastná strecha
  for(const L of ups){ const lp=sesCcw(L.pts), yU=g1+L.h, S=style(L.h);
    for(let i=0;i<lp.length;i++){ const a=lp[i], c=lp[(i+1)%lp.length], dx=c.x-a.x, dz=c.z-a.z, l=Math.hypot(dx,dz); if(l<.05) continue;
      sesHallWall(K,a,c,[dz/l,0,-dx/l],yT,yT,yU,S); }
    sesFlat(K.R,lp,yU,K.roof);
    sesRoofUnits(K,lp,L.area,yU,hs+7); }
  if(Hf>=6) sesRoofUnits(K,pts,b.area,yT,hs);
}
// vzduchotechnika na streche (fotky: rad skriniek na vysokom bloku)
function sesRoofUnits(K,pts,area,y,seed){
  if(area<1200) return;
  const o=footprintOBB(pts,area); if(!o) return;
  const R=sesRnd(seed), n=Math.min(6,1+Math.floor(area/3500));
  for(let k=0,t=0;k<n && t<40;t++){ const u=(R()*2-1)*(o.a-5), v=(R()*2-1)*(o.b-5), x=o.cx+o.ux*u-o.uz*v, z=o.cz+o.uz*u+o.ux*v;
    if(!pointInPoly(x,z,pts) || !pointInPoly(x+o.ux*4,z+o.uz*4,pts) || !pointInPoly(x-o.ux*4,z-o.uz*4,pts)) continue;
    sesBox(K.P,x,z,o.ux,o.uz,1.7+R()*1.2,1.1+R()*.5,y,y+1.6+R()*.9,K.unit); k++; }
}

/* ---------- administratívna budova ---------- */
function sesAdmin(K,b){
  const pts=sesCcw(b.pts), o=footprintOBB(pts,b.area); if(!o) return;
  let ux=o.ux, uz=o.uz; if(ux<0){ ux=-ux; uz=-uz; }             // u → SV (schodisko je na JZ konci), v → juh (čelo k ceste a stanici)
  const vx=-uz, vz=ux, W=(u,v)=>({ x:o.cx+ux*u+vx*v, z:o.cz+uz*u+vz*v });
  const L=pts.map(p=>({ u:(p.x-o.cx)*ux+(p.z-o.cz)*uz, v:(p.x-o.cx)*vx+(p.z-o.cz)*vz }));
  const vr=u=>{ let lo=1e9, hi=-1e9; for(let i=0;i<L.length;i++){ const a=L[i], c=L[(i+1)%L.length]; if(a.u===c.u || (a.u-u)*(c.u-u)>0) continue;
    const v=a.v+(c.v-a.v)*(u-a.u)/(c.u-a.u); lo=Math.min(lo,v); hi=Math.max(hi,v); } return [lo,hi]; };
  let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const GF=4.2, FL=3, NF=9, yR=g1+GF+NF*FL, yT=yR+.7, uMin=-o.a, Lu=2*o.a, uCore=uMin+8;
  b.yT=yT+6;
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], dx=c.x-a.x, dz=c.z-a.z, l=Math.hypot(dx,dz); if(l<.05) continue;
    const n=[dz/l,0,-dx/l], nu=n[0]*ux+n[2]*uz, au=L[i].u, cu=L[(i+1)%L.length].u;
    mochQuad(K.C,a,c,g0-.8,g1+.4,n,0,l/4,0,.3,K.one);
    if(nu<-.8 && Math.max(au,cu)<uMin+4){   // štít schodiska: dole biely, vyššie mätový
      mochQuad(K.W,a,c,g1+.4,g1+GF-.5,n,0,Math.max(1,Math.round(l/6)),0,1,K.one);
      mochQuad(K.A,a,c,g1+GF-.5,g1+GF+3*FL,n,0,l/4,0,1,K.white); mochQuad(K.A,a,c,g1+GF+3*FL,yT,n,0,l/4,0,1,K.mint); continue; }
    // časť steny pri schodisku je plná (biela), zvyšok pásové okná
    const cuts=[0,1]; if((au-uCore)*(cu-uCore)<0) cuts.splice(1,0,(uCore-au)/(cu-au));
    for(let k=0;k+1<cuts.length;k++){ const A=sesLerp(a,c,cuts[k]), C=sesLerp(a,c,cuts[k+1]), sl=l*(cuts[k+1]-cuts[k]), um=au+(cu-au)*(cuts[k]+cuts[k+1])/2;
      if(sl<.05) continue;
      mochQuad(K.W,A,C,g1+.4,g1+GF-.5,n,0,Math.max(1,Math.round(sl/6)),0,1,K.one);   // presklené prízemie
      mochQuad(K.A,A,C,g1+GF-.5,g1+GF,n,0,sl/4,0,.2,K.white);
      if(um<uCore) mochQuad(K.A,A,C,g1+GF,yT,n,0,sl/4,0,1,K.white);
      else { for(let f=0;f<NF;f+=3){ const y=g1+GF+f*FL; mochQuad(K.B,A,C,y,y+3*FL,n,0,sl/24,0,1,K.one); }
        mochQuad(K.A,A,C,yR,yT,n,0,sl/4,0,.2,K.white); } } }
  sesFlat(K.R,pts,yT,K.roof);
  // strojovňa nad schodiskom, nadstavba (vľavo nižšia s oknami, vpravo vyššia) – na severnej časti strechy
  const box=(u0,u1,v0,v1,y0,y1,col)=>{ const c=W((u0+u1)/2,(v0+v1)/2); sesBox(K.A,c.x,c.z,ux,uz,(u1-u0)/2,(v1-v0)/2,y0,y1,col); };
  const vc=vr(uMin+4); box(uMin+.4,uMin+6,vc[0]+.5,vc[0]+7,yT,yT+2.3,K.beige);
  const p0=uMin+.39*Lu, p1=uMin+.62*Lu, p2=uMin+.8*Lu, vp=vr((p0+p2)/2)[0];
  box(p0,p1,vp+1.2,vp+11.5,yT,yT+3.2,K.white); box(p1,p2,vp+1.2,vp+12.5,yT,yT+4.6,K.white);
  { const A=W(p0,vp+11.5), C=W(p1,vp+11.5); mochQuad(K.W,A,C,yT+1.2,yT+2.4,[vx,0,vz],0,Math.max(1,Math.round((p1-p0)/6)),0,1,K.one); }
  // antény: stožiare s panelmi na nadstavbe a na strojovni
  const R=sesRnd(51978634);
  const mast=(u,v,y0,h)=>{ const c=W(u,v); sesBox(K.A,c.x,c.z,ux,uz,.09,.09,y0,y0+h,K.steel);
    for(let k=0;k<3;k++){ const a=k/3*Math.PI*2+R(), px=c.x+Math.cos(a)*.28, pz=c.z+Math.sin(a)*.28; sesBox(K.A,px,pz,Math.cos(a),Math.sin(a),.07,.17,y0+h-1.7,y0+h-.2,K.white); } };
  for(let k=0;k<7;k++){ const u=p0+1.5+k*(p2-p0-3)/6, top=u>p1? yT+4.6 : yT+3.2; mast(u,vp+3+R()*6,top,2.6+R()*2.6); }
  mast(uMin+3,vc[0]+3,yT+2.3,3.2);
  // nápis „ses tlmače“ na streche nad čelom (pri schodisku), menší na strojovni; vlajky pred budovou
  const sign=(tex,u,v,y,w,h,ny)=>{ const m=new THREE.MeshLambertMaterial({ map:tex, transparent:true, alphaTest:.4, depthWrite:true });
    m.userData.glow=false;
    for(const back of [0,1]){ const pl=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m), c=W(u,v); pl.position.set(c.x,y,c.z);
      pl.rotation.y=Math.atan2(vx,vz)+(back? Math.PI : 0)+(ny||0); K.grp.add(pl); } };
  const us=uMin+.27*Lu, vs=vr(us)[1];
  sign(sesTextTex('ses tlmače',1024,160,132,'#1f3f93'),us,vs-.4,yT+1.5,15,2.35);
  sign(sesTextTex('ses tlmače',512,96,74,'#1f3f93'),uMin+3.2,vc[0]+7.3,yT+.9,4.2,.8);
  const fM=new THREE.MeshLambertMaterial({ color:0x1f4fa8, side:THREE.DoubleSide }), vF=vr(uMin+.66*Lu)[1]+11;
  for(let k=0;k<3;k++){ const c=W(uMin+.62*Lu+k*2.6,vF), gy=groundH(c.x,c.z); sesBox(K.A,c.x,c.z,ux,uz,.06,.06,gy,gy+8.5,K.steel);
    const f=new THREE.Mesh(new THREE.PlaneGeometry(1.1,2.6),fM); f.position.set(c.x+ux*.6,gy+7.1,c.z+uz*.6); f.rotation.y=Math.atan2(vx,vz); K.grp.add(f); }
}

/* ---------- okrúhly presklený pavilón (fotka 2023b) ---------- */
function sesPavilion(K,b){
  let r=0; for(const p of b.pts) r+=Math.hypot(p.x-b.cx,p.z-b.cz); r/=b.pts.length;
  const N=16, P=[]; for(let k=0;k<N;k++){ const a=-k/N*Math.PI*2; P.push({ x:b.cx+Math.cos(a)*r, z:b.cz+Math.sin(a)*r }); }
  const pts=sesCcw(P), g=groundH(b.cx,b.cz); b.yT=g+4.6;
  for(let i=0;i<N;i++){ const a=pts[i], c=pts[(i+1)%N], dx=c.x-a.x, dz=c.z-a.z, l=Math.hypot(dx,dz), n=[dz/l,0,-dx/l];
    mochQuad(K.A,a,c,g-.5,g+.5,n,0,l/4,0,.25,K.white); mochQuad(K.V,a,c,g+.5,g+3.3,n,0,1,0,1,K.one);
    mochQuad(K.A,a,c,g+3.3,g+4.3,n,0,l/4,0,.25,K.blue); mochQuad(K.A,a,c,g+4.3,g+4.6,n,0,l/4,0,.1,K.white); }
  sesFlat(K.R,pts,g+4.6,K.roof);
}

/* ---------- stavba ---------- */
// zlúčené siete budov jedného areálu (skupina so stredom c0, za hmlou sa skryje – FOG_CULL)
function sesGroup(L, c0, cullR){
  const K={ A:mochMeshBuf(), P:mochMeshBuf(), W:mochMeshBuf(), C:mochMeshBuf(), R:mochMeshBuf(), S:mochMeshBuf(), T:mochMeshBuf(), G:mochMeshBuf(), B:mochMeshBuf(), V:mochMeshBuf(),
    grp:new THREE.Group(), one:new THREE.Color(1,1,1), white:new THREE.Color(SES_WHITE), red:new THREE.Color(0xb23c36), roof:new THREE.Color(0xc4c2bc),
    unit:new THREE.Color(0xcfd1cf), mint:new THREE.Color(0xa9d6c4), beige:new THREE.Color(0xd8cdb6), steel:new THREE.Color(0xb7bcc0), blue:new THREE.Color(0x2350a6),
    texBody:[0xd3d6d5,0xe4e4df,0xcfcabd].map(c=>new THREE.Color(c)), texTrim:new THREE.Color(0x5d6b78) };
  for(const b of L){
    if(b.custom==='ses-admin') sesAdmin(K,b);
    else if(b.custom==='ses-pavilion') sesPavilion(K,b);
    else { sesHall(K,b); if(b.factory==='tex') SES.nTex++; else SES.nHall++; }
  }
  const conc=mochTex('concrete',1,1);
  const add=(B,mat)=>{ if(!B.pos.length) return; for(let i=0;i<B.pos.length;i+=3){ B.pos.a[i]-=c0.x; B.pos.a[i+2]-=c0.z; } K.grp.add(mochBufMesh(B,mat)); };
  add(K.P,new THREE.MeshLambertMaterial({ map:mochPlateTex(), vertexColors:true }));
  add(K.A,new THREE.MeshLambertMaterial({ vertexColors:true }));   // hladká omietka (administratívna budova, pavilón)
  add(K.W,mochWinMat(mochTex('windows',1,1),false));
  add(K.C,new THREE.MeshLambertMaterial({ map:conc, vertexColors:true }));
  add(K.R,new THREE.MeshLambertMaterial({ map:conc, vertexColors:true }));
  if(K.S.pos.length) add(K.S,new THREE.MeshLambertMaterial({ map:sesSkyTex() }));
  if(K.T.pos.length) add(K.T,new THREE.MeshLambertMaterial({ map:sesTexTransTex() }));
  if(K.G.pos.length) add(K.G,new THREE.MeshLambertMaterial({ map:sesTexGridTex() }));
  if(K.B.pos.length) add(K.B,new THREE.MeshLambertMaterial({ map:sesRibbonTex() }));
  if(K.V.pos.length) add(K.V,new THREE.MeshLambertMaterial({ map:sesPavTex() }));
  for(const ch of K.grp.children) if(!ch.isMesh || !ch.geometry.attributes.color){ ch.position.x-=c0.x; ch.position.z-=c0.z; }   // nápisy a vlajky (svetové súradnice)
  K.grp.position.set(c0.x,0,c0.z); K.grp.userData.cullR=cullR; scene.add(K.grp); FOG_CULL.push(K.grp);
  return K.grp;
}
/* ---------- plastika kotla pri priecestí (fotka od používateľa) ----------
   výrez kotla ~4 × 3 × 13,5 m: modrý plášť (boky a zadná stena), tmavý oceľový rám (rohové stĺpy, predné stĺpy s priečkou),
   vpredu zväzok hrdzavých zvislých rúr s obručami, nad ním tenké rúrky a vodorovný kolektor s prírubami, ktorý presahuje
   napravo; navrchu hrdzavá skriňa z vlnitého plechu a tmavé potrubie; dole modrá rímsa a podstavec s rúrkami; betónový sokel */
function sesMergeGeo(list){   // [geometria, Matrix4] → jedna neindexovaná geometria (pozícia, normála, uv)
  const pos=[], nrm=[], uv=[], nm=new THREE.Matrix3(), v=new THREE.Vector3();
  for(const [g0,m] of list){ const g=g0.index? g0.toNonIndexed() : g0, P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv; nm.getNormalMatrix(m);
    for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(m); pos.push(v.x,v.y,v.z); v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize(); nrm.push(v.x,v.y,v.z); uv.push(U? U.getX(i) : 0, U? U.getY(i) : 0); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeBoundingSphere(); return g;
}
function sesRustTubeTex(){   // hrdzavá rúra: oranžovohnedá so svetlým pruhom, šmuhy, dve obruče
  const t=new THREE.CanvasTexture(texCanvas(64,256,(g,w,h)=>{ g.fillStyle='#a8684a'; g.fillRect(0,0,w,h);
    for(let i=0;i<160;i++){ g.fillStyle=Math.random()<.5? 'rgba(70,35,20,.25)' : 'rgba(210,150,110,.2)'; g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,4+Math.random()*30); }
    g.fillStyle='rgba(225,215,205,.75)'; g.fillRect(26,0,8,h);                  // svetlý pruh (zvarový spoj / odraz)
    for(const y of [.38,.66]){ g.fillStyle='#6e4030'; g.fillRect(0,h*y,w,5); } }));
  return t;
}
function buildSesKotol(){
  const P=project(SES_KOTOL.lat,SES_KOTOL.lon), gy=groundH(P.x,P.z), W=4, D=3, H=13.5;
  const L={ blue:[], dark:[], rust:[], tube:[], brown:[], grey:[], conc:[] }, m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler();
  const box=(k,x0,x1,y0,y1,z0,z1)=>{ const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0); L[k].push([g,new THREE.Matrix4().makeTranslation((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)]); };
  const cyl=(k,x,y,z,r,len,rx,rz,seg)=>{ const g=new THREE.CylinderGeometry(r,r,len,seg||12); e.set(rx||0,0,rz||0); q.setFromEuler(e);
    L[k].push([g,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(1,1,1))]); };
  const hw=W/2, hd=D/2;
  box('conc',-hw-.4,hw+.4,-.4,.25,-hd-.4,hd+.4);                                     // betónový sokel
  // modrý plášť: boky, zadná stena, horná predná stena (za rámom)
  box('blue',-hw,-hw+.08,.25,H-.3,-hd,hd); box('blue',hw-.08,hw,.25,H,-hd,hd); box('blue',-hw,hw,.25,H-.3,-hd,-hd+.08);
  box('blue',-hw+.08,hw-.08,8.6,H-.6,.5,.6);
  box('blue',-hw,hw,1.0,1.45,-hd,1.3);                                               // rímsa pod rúrami
  box('blue',-hw+.08,hw-.08,.25,1.0,-hd,.7);                                         // podstavec (ustúpený)
  box('blue',-.62,-.18,11.9,H-.05,-.3,.75);                                          // svetlejší výstupok navrchu
  // tmavý oceľový rám
  for(const sx of [-1,1]) for(const sz of [-1,1]) box('dark',sx*hw-.09,sx*hw+.09,.25,sx<0? H-.3 : H,sz*hd-.09,sz*hd+.09);
  for(const x of [-1.35,.95]) box('dark',x-.08,x+.08,.25,10.35,1.62,1.78);           // predné stĺpy
  box('dark',-1.45,hw,10.2,10.4,1.6,1.8); box('dark',-hw,-1.35,10.2,10.4,1.6,1.8);     // priečka
  for(const sx of [-1,1]) box('dark',sx*hw-.07,sx*hw+.07,10.2,10.4,-hd,1.8);          // bočné priečky k zadným stĺpom
  // zväzok zvislých rúr (14) s hornými a dolnými hlavicami
  for(let i=0;i<14;i++){ const x=-1.68+i*3.5/13; cyl('tube',x,5.03,.95,.125,7.15,0,0,10); cyl('rust',x,8.62,.95,.13,.08,0,0,10); }
  // tenké rúrky nad zväzkom a vodorovný kolektor s prírubami (presahuje napravo)
  for(let i=0;i<7;i++) cyl('grey',-1.2+i*.36,9.45,.72,.045,1.7,0,0,6);
  for(const y of [9.15,9.95]) cyl('grey',-.2,y,.78,.045,3.2,0,Math.PI/2,6);
  cyl('blue',1.55,9.6,.6,.36,1.9,0,Math.PI/2,16);
  for(const x of [1.15,1.6,2.05]) cyl('blue',x,9.6,.6,.5,.1,0,Math.PI/2,18);
  cyl('grey',2.52,9.6,.6,.3,.08,0,Math.PI/2,16);
  // navrchu: hrdzavá skriňa z vlnitého plechu, tmavé potrubie, modrá rúrka
  box('rust',-.18,1.06,11.5,13.2,-.45,.55);
  box('brown',-.92,.08,10.35,11.95,.6,1.15); box('brown',-.92,.08,11.6,11.95,.1,.6);
  cyl('blue',.25,10.85,.85,.2,.95,0,0,12);
  // podstavec: rúrky v slučkách, okrúhle otvory
  for(const y of [.45,.72]) cyl('grey',-.05,y,.85,.04,3.6,0,Math.PI/2,6);
  for(let i=0;i<6;i++) cyl('grey',-1.6+i*.62,.6,.85,.035,.6,0,0,6);
  cyl('dark',-1.78,9.35,.62,.2,.06,Math.PI/2,0,14); cyl('dark',-1.78,.62,.72,.2,.06,Math.PI/2,0,14);
  cyl('grey',hw+.05,.7,.4,.16,.12,0,Math.PI/2,12);
  // materiály, zlúčenie (7 sietí), skupina natočená čelom k ceste
  const plate=mochPlateTex();
  const M={ blue:new THREE.MeshLambertMaterial({ color:0x8eaabb }), dark:new THREE.MeshLambertMaterial({ color:0x2b2f31 }),
    rust:new THREE.MeshLambertMaterial({ map:plate, color:0x9c6448 }), tube:new THREE.MeshLambertMaterial({ map:sesRustTubeTex() }),
    brown:new THREE.MeshLambertMaterial({ color:0x4a3429 }), grey:new THREE.MeshLambertMaterial({ color:0xa9b5bc }), conc:new THREE.MeshLambertMaterial({ map:mochTex('concrete',1,1) }) };
  const G=new THREE.Group();
  for(const k in L){ if(!L[k].length) continue; const mesh=new THREE.Mesh(sesMergeGeo(L[k]),M[k]); mesh.castShadow=k!=='conc'; mesh.receiveShadow=true; G.add(mesh); }
  G.position.set(P.x,gy,P.z); G.rotation.y=Math.atan2(SES_KOTOL.fx,SES_KOTOL.fz); G.userData.cullR=12; scene.add(G); FOG_CULL.push(G);
  // kolízia (auto aj stíhačka)
  const fx=SES_KOTOL.fx, fz=SES_KOTOL.fz, rx=fz, rz=-fx, a=hw+.4, b=hd+.4;
  const pts=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>({ x:P.x+rx*u+fx*v, z:P.z+rz*u+fz*v }));
  const kb={ pts, cx:P.x, cz:P.z, area:4*a*b, levels:0, lv:0, kind:'yes', type:'house', custom:'ses-kotol', id:'sesKotol', yT:gy+H };
  WORLD.buildings.push(kb); WORLD.bldGrid.add(P.x,P.z,kb);
}
function buildSes(){
  const all=WORLD.buildings.filter(b=>/^ses-/.test(b.custom||''));
  SES.grp=sesGroup(all.filter(b=>!b.factory), project(48.2905,18.5445), 900); SES.grp.userData.sat=SES.grp.userData.farv=true;   // haly vidno z diaľky aj zo satelitu (satellite.js)

  const tl=all.filter(b=>b.factory==='tex'); if(tl.length) SES.texGrp=sesGroup(tl, project(48.2033,18.6014), 450);
  const sp=all.filter(b=>b.factory==='sport'); for(const b of sp) sesGroup([b], { x:b.cx, z:b.cz }, 120);   // zimný štadión (sports.js)
  // komín (samostatne – je vidieť zďaleka aj v satelitnom pohľade); kolízia ako budova s výškou (auto aj stíhačka)
  const C=project(SES_CHIMNEY[0],SES_CHIMNEY[1]), H=SES_CHIMNEY[2], gy=groundH(C.x,C.z), rb=4.2, rt=2.3;
  const ch=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,H,28,1,true),new THREE.MeshLambertMaterial({ map:sesChimTex() }));
  ch.position.set(C.x,gy+H/2-.5,C.z); ch.castShadow=true; ch.userData.sat=true; scene.add(ch);
  const cap=new THREE.Mesh(new THREE.CircleGeometry(rt,20),new THREE.MeshLambertMaterial({ color:0x3c4043 })); cap.rotation.x=-Math.PI/2; cap.position.set(C.x,gy+H-.5,C.z); cap.userData.sat=true; scene.add(cap);
  const pb={ pts:[0,1,2,3,4,5,6,7].map(k=>({ x:C.x+Math.cos(-k/8*Math.PI*2)*rb, z:C.z+Math.sin(-k/8*Math.PI*2)*rb })), cx:C.x, cz:C.z, area:3*rb*rb, levels:0, lv:0,
    kind:'chimney', type:'column', custom:'ses-chimney', id:'sesChim', yT:gy+H, rad:rb+1 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(C.x,C.z,pb);
  buildSesKotol();   // plastika kotla pri priecestí
  // autobusová stanica: prístrešky ako na AS Levice
  busShelterRows(SES_BUS_ROWS.map(([a,c])=>{ const dx=c[0]-a[0], dz=c[1]-a[1], l=Math.hypot(dx,dz); return { cx:(a[0]+c[0])/2, cz:(a[1]+c[1])/2, ux:dx/l, uz:dz/l, len:l }; }), 12, 7);
  console.log('SES Tlmače: '+SES.nHall+' hál, administratívna budova, pavilón, komín '+H+' m, 2 rady prístreškov AS; Textilka Levice: '+SES.nTex+' hál');
}
