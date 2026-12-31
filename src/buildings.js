'use strict';
// Levice 3D – budovy (fasády, strechy, lidar), obchody a benzínky
/* --- budovy: procedurálne fasády podľa typu budovy + šikmé škridlové strechy na domoch ---
   Textúry sa kreslia pri spustení (nič sa nesťahuje). Jedna textúra = jedno pole fasády
   (šírka „bay" × výška poschodia); farbu omietky dodáva farba vrcholov (vynásobí sa s textúrou). */
const BSTY={   // bay = šírka opakovaného poľa (m), gf = výška prízemia, fh = poschodie, par = atika nad posledným poschodím
  house:  { bay:4.2, gf:3.0, fh:2.9, par:.3,  up:0, gr:1, pm:0, pv:[.05,.15] },   // pm/pv = textúra a hladký pás pre atiku
  panel:  { bay:7.2, gf:2.8, fh:2.8, par:.7,  up:2, gr:3, pm:2, pv:[.93,.96] },
  town:   { bay:3.4, gf:4.0, fh:3.3, par:.7,  up:4, gr:5, pm:4, pv:[.05,.15] },
  ind:    { bay:12,  gf:4.5, fh:4.0, par:.6,  up:6, gr:7, pm:6, pv:[.05,.15] },
  garage: { bay:3.0, gf:2.5, fh:2.5, par:.25, up:8, gr:8, pm:8, pv:[.90,.98] },
  manor:  { bay:3.6, gf:3.8, fh:3.6, par:.4,  up:11, gr:12, pm:11, pv:[.04,.12] },
  barn:   { bay:4,   gf:3.0, fh:3.0, par:.25, up:15, gr:15, pm:15, pv:[.90,.98] },  // maštaľ / sklad družstva (coop.js)
  retail: { bay:6,   gf:6.2, fh:4.2, par:.9,  up:14, gr:14, pm:14, pv:[.05,.15] }   // veľká predajňa: plechový obklad   // renesančný kaštieľ / historické budovy hradu
};
const M_FLAT=9, M_TILE=10, M_GATE=16, M_WAVE=17;   // M_GATE = štít maštale s vrátami, M_WAVE = vlnitá krytina
let BLD_TEX=null;     // textúry budov (používa ich aj hrad)
// poloha okna na plátne vlastnej fasády (stanica, vežiaky, Kľačany…) → v noci náhodne svieti (dnPatchFacades, daynight.js)
function facWinMark(g,x,y,w,h,shop){ if(w>1 && h>1) (g.canvas._win||(g.canvas._win=[])).push([x,y,w,h,!!shop]); }
function texCanvas(w,h,draw){ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; draw(cv.getContext('2d'),w,h); return cv; }
function plaster(g,w,h,c){ g.fillStyle=c||'#f3f2ef'; g.fillRect(0,0,w,h);
  for(let i=0;i<w*h/45;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*w,Math.random()*h,2,2); } }
// okno: tieň špalety, sklo s odleskom, rám, priečky, parapet
function win(g,x,y,w,h,o){
  o=o||{};
  { const k=g._k||1; (g.canvas._win||(g.canvas._win=[])).push([x*k,y*k,w*k,h*k,!!o.light]); }   // poloha okna – maska nočných okien (daynight.js)
  g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x-3,y-3,w+6,h+5);
  const gr=g.createLinearGradient(x,y,x+w*.6,y+h);
  gr.addColorStop(0,o.light?'#9db3c6':'#8198ae'); gr.addColorStop(.45,o.light?'#566b7f':'#46586a'); gr.addColorStop(1,'#26313d');
  g.fillStyle=gr; g.fillRect(x,y,w,h);
  g.fillStyle='rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x+w*.2,y); g.lineTo(x+w*.55,y); g.lineTo(x+w*.15,y+h); g.lineTo(x,y+h); g.lineTo(x,y+h*.6); g.fill();
  if(o.curtain){ g.fillStyle='rgba(235,228,215,.55)'; g.fillRect(x+3,y+3,w*.22,h-6); g.fillRect(x+w-3-w*.22,y+3,w*.22,h-6); }
  g.strokeStyle=o.frame||'#fbfbf8'; g.lineWidth=o.fw||4;
  g.strokeRect(x,y,w,h);
  g.lineWidth=(o.fw||4)*.75; g.beginPath();
  for(let c=1;c<(o.cols||2);c++){ const xx=x+w*c/(o.cols||2); g.moveTo(xx,y); g.lineTo(xx,y+h); }
  if(o.transom){ const yy=y+h*o.transom; g.moveTo(x,yy); g.lineTo(x+w,yy); }
  g.stroke();
  if(o.sill!==false){ g.fillStyle='#e4e1db'; g.fillRect(x-6,y+h+2,w+12,6); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x-6,y+h+8,w+12,3); }
}
function buildingTextures(){
  const T=[];
  // 0 rodinný dom – poschodie (4,2 × 2,9 m)
  T[0]=texCanvas(256,256,(g)=>{ plaster(g,256,256); win(g,90,57,76,124,{curtain:true}); });
  // 1 rodinný dom – prízemie so soklom
  T[1]=texCanvas(256,256,(g)=>{ plaster(g,256,256); win(g,90,57,76,124,{curtain:true});
    g.fillStyle='#b9b1a4'; g.fillRect(0,216,256,40); g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,214,256,3); });
  // 2 panelák – poschodie (2 polia: okno + lodžia, 7,2 × 2,8 m), škáry panelov
  T[2]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#f5f5f3');
    win(g,43,37,170,137,{cols:3,frame:'#fdfdfd'});
    g.fillStyle='#3d4148'; g.fillRect(290,18,190,238);                                  // lodžia
    win(g,312,40,70,120,{cols:1,sill:false}); g.fillStyle='#2a3038'; g.fillRect(392,40,64,195);   // okno + balkónové dvere
    g.fillStyle='#e9e6df'; g.fillRect(284,160,202,96); g.fillStyle='rgba(0,0,0,.12)'; for(let x=290;x<486;x+=14) g.fillRect(x,164,2,88);  // zábradlie
    g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); g.fillRect(0,0,3,256); g.fillRect(256,0,2,256); });
  // 3 panelák – prízemie: malé okná pivníc a sokel
  T[3]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#f5f5f3');
    for(const x of [40,150,296,406]) win(g,x,60,70,56,{cols:1,sill:false});
    g.fillStyle='#a9a59d'; g.fillRect(0,200,512,56); g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); g.fillRect(0,0,3,200); });
  // 4 mestský dom – poschodie (3,4 × 3,3 m): vysoké okno, rímsa
  T[4]=texCanvas(256,256,(g)=>{ plaster(g,256,256);
    g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(0,0,256,9); g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(0,9,256,4);
    g.fillStyle='rgba(0,0,0,.08)'; g.fillRect(70,24,116,8);                            // nadokenná rímsa
    win(g,79,39,98,147,{transom:.3,curtain:true}); });
  // 5 mestský dom – prízemie (3,4 × 4,0 m): výklad, pás pre nápis, kamenný sokel
  T[5]=texCanvas(256,320,(g)=>{ plaster(g,256,320);
    g.fillStyle='rgba(0,0,0,.42)'; g.fillRect(8,30,240,36); g.fillStyle='rgba(255,255,255,.45)'; g.fillRect(40,44,176,8);
    win(g,30,80,196,208,{light:true,cols:3,transom:.18,sill:false,frame:'#3a3d42',fw:6});
    g.fillStyle='#aaa498'; g.fillRect(0,288,256,32); });
  // 6 hala – horná časť: vlnitý plech + pás okien (12 × 4 m)
  T[6]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#eceeee');
    for(let x=0;x<512;x+=8){ g.fillStyle='rgba(0,0,0,.09)'; g.fillRect(x,0,3,256); g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(x+4,0,2,256); }
    win(g,24,60,464,52,{cols:8,sill:false,frame:'#d8dcde'}); });
  // 7 hala – prízemie: rolovacia brána + dvere
  T[7]=texCanvas(512,288,(g)=>{ plaster(g,512,288,'#eceeee');
    for(let x=0;x<512;x+=8){ g.fillStyle='rgba(0,0,0,.09)'; g.fillRect(x,0,3,288); g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(x+4,0,2,288); }
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(36,44,178,244); g.fillStyle='#d4d7d9'; g.fillRect(42,50,166,238);
    g.fillStyle='rgba(0,0,0,.14)'; for(let y=56;y<288;y+=10) g.fillRect(42,y,166,3);
    g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(380,150,50,138); g.fillStyle='#8d949a'; g.fillRect(384,154,42,134); });
  // 8 garáž (3 × 2,5 m): plechová brána
  T[8]=texCanvas(128,128,(g)=>{ plaster(g,128,128,'#ecebe8');
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(10,24,108,104); g.fillStyle='#d9dadb'; g.fillRect(14,28,100,100);
    g.fillStyle='rgba(0,0,0,.12)'; for(let x=18;x<114;x+=7) g.fillRect(x,28,2,100);
    g.fillStyle='#8b8f93'; g.fillRect(58,78,12,4); });
  // 9 plochá strecha: lepenka / štrk
  T[9]=texCanvas(256,256,(g)=>{ g.fillStyle='#cfcfcc'; g.fillRect(0,0,256,256);
    for(let i=0;i<5000;i++){ const v=150+Math.random()*90|0; g.fillStyle=`rgba(${v},${v},${v-6},.5)`; g.fillRect(Math.random()*256,Math.random()*256,2,2); }
    g.fillStyle='rgba(0,0,0,.12)'; for(let y=0;y<256;y+=64) g.fillRect(0,y,256,2); });
  // 10 škridla (2 × 2 m): rady oblých škridiel
  T[10]=texCanvas(256,256,(g)=>{ g.fillStyle='#e9e3dc'; g.fillRect(0,0,256,256);
    for(let r=0;r<6;r++){ const y=r*256/6, h=256/6, off=(r%2)*16;
      for(let x=-32;x<256+32;x+=32){ const xx=x+off, gr=g.createLinearGradient(xx,0,xx+32,0);
        gr.addColorStop(0,'rgba(0,0,0,.20)'); gr.addColorStop(.45,'rgba(255,255,255,.18)'); gr.addColorStop(1,'rgba(0,0,0,.26)');
        g.fillStyle=gr; g.beginPath(); g.moveTo(xx+1,y); g.lineTo(xx+31,y); g.lineTo(xx+31,y+h-6); g.quadraticCurveTo(xx+16,y+h+4,xx+1,y+h-6); g.fill(); }
      g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,y+h-4,256,4); } });
  // 11 kaštieľ – poschodie (3,6 × 3,6 m): renesančné okno s kamennou šambránou, rímsa
  T[11]=texCanvas(256,256,(g)=>{ plaster(g,256,256,'#f6f4ef');
    g.fillStyle='rgba(120,100,75,.10)'; g.fillRect(0,0,256,14); g.fillStyle='rgba(0,0,0,.16)'; g.fillRect(0,14,256,3);
    g.fillStyle='rgba(125,105,80,.22)'; g.fillRect(70,40,116,168); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(64,36,128,6);
    win(g,82,52,92,144,{cols:2,transom:.32,curtain:true}); });
  // 12 kaštieľ – prízemie (3,6 × 3,8 m): menšie okno, bosáž (kvádre) v sokli
  T[12]=texCanvas(256,272,(g)=>{ plaster(g,256,272,'#f6f4ef');
    g.fillStyle='rgba(125,105,80,.22)'; g.fillRect(76,46,104,130); win(g,88,58,80,106,{cols:2,curtain:true});
    g.fillStyle='#cfc6b4'; g.fillRect(0,206,256,66);
    g.fillStyle='rgba(0,0,0,.22)'; for(let y=206;y<272;y+=22){ g.fillRect(0,y,256,3); for(let x=((y-206)/22%2)*32;x<256;x+=64) g.fillRect(x,y,3,22); } });
  // 14 plechový obklad predajne (6 × 4,2 m): zvislé lamely, vodorovné škáry
  T[14]=texCanvas(256,256,(g)=>{ g.fillStyle='#f3f4f5'; g.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=16){ g.fillStyle='rgba(0,0,0,.07)'; g.fillRect(x,0,2,256); g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(x+3,0,1,256); }
    g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,84,256,2); g.fillRect(0,170,256,2); });
  // 13 lomový kameň hradných múrov (2 × 2 m)
  T[13]=texCanvas(256,256,(g)=>{ g.fillStyle='#8f877b'; g.fillRect(0,0,256,256);
    const cols=['#d9d1c3','#cbc2b1','#bfb4a1','#ddd6c9','#c6bba8','#b4a996','#d2c8b5'];
    let y=0; while(y<256){ const h=Math.min(256-y, 14+(Math.random()*16|0)); let x=-(Math.random()*20|0);
      while(x<256){ const w=Math.min(256-x, 22+(Math.random()*40|0));
        g.fillStyle=cols[(Math.random()*cols.length)|0]; g.fillRect(x+2,y+2,w-3,h-3);
        g.fillStyle='rgba(255,255,255,.10)'; g.fillRect(x+2,y+2,w-3,2); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x+2,y+h-3,w-3,2);
        x+=w; }
      y+=h; }
    for(let i=0;i<3500;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.06)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*256,Math.random()*256,2,2); }
    for(let i=0;i<40;i++){ g.fillStyle='rgba(70,80,50,.10)'; g.beginPath(); g.arc(Math.random()*256,Math.random()*256,4+Math.random()*10,0,7); g.fill(); } });
  // 15 maštaľ družstva – dlhá stena (4 × 3 m): nízke široké okno, ošúchaná omietka, zašpinený sokel
  const barnWall=(g,w,h)=>{ plaster(g,w,h,'#f1efe9');
    for(let i=0;i<26;i++){ g.fillStyle='rgba(95,85,70,'+(.03+Math.random()*.05)+')'; g.fillRect(Math.random()*w,h*.16+Math.random()*h*.3,2+Math.random()*9,h*(.2+Math.random()*.5)); }   // zatečené pásy
    const gr=g.createLinearGradient(0,h*.6,0,h); gr.addColorStop(0,'rgba(90,78,60,0)'); gr.addColorStop(1,'rgba(90,78,60,.5)'); g.fillStyle=gr; g.fillRect(0,h*.6,w,h*.4);
    g.fillStyle='rgba(120,112,100,.75)'; g.fillRect(0,h-22,w,22); };
  T[15]=texCanvas(256,192,(g)=>{ barnWall(g,256,192); win(g,84,52,88,46,{cols:3,frame:'#8d8a82',fw:3,sill:false}); });
  // 16 maštaľ – štít cez celú šírku: plechové posuvné vráta a malé dvere
  T[16]=texCanvas(512,160,(g)=>{ barnWall(g,512,160); g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(178,30,156,130); g.fillStyle='#7f8a86'; g.fillRect(183,35,146,125);
    g.fillStyle='rgba(0,0,0,.16)'; for(let x=183;x<329;x+=9) g.fillRect(x,35,3,125); g.fillStyle='rgba(0,0,0,.45)'; g.fillRect(255,35,3,125); g.fillStyle='#55585a'; g.fillRect(150,26,212,5);
    g.fillStyle='rgba(120,62,30,.22)'; g.fillRect(183,120,146,40); g.fillStyle='#5e4a3a'; g.fillRect(404,62,38,98); });
  // 17 vlnitá krytina (eternit / plech), 2 × 2 m: vlny po spáde, presahy tabúľ
  T[17]=texCanvas(128,128,(g)=>{ g.fillStyle='#ecebe8'; g.fillRect(0,0,128,128);
    for(let x=0;x<128;x+=16){ const gr=g.createLinearGradient(x,0,x+16,0); gr.addColorStop(0,'rgba(0,0,0,.26)'); gr.addColorStop(.5,'rgba(255,255,255,.2)'); gr.addColorStop(1,'rgba(0,0,0,.26)'); g.fillStyle=gr; g.fillRect(x,0,16,128); }
    g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,124,128,4); g.fillRect(0,60,128,3);
    for(let i=0;i<220;i++){ g.fillStyle=Math.random()<.5? 'rgba(70,75,55,.12)' : 'rgba(255,255,255,.1)'; g.fillRect(Math.random()*128,Math.random()*128,3,4); } });
  bdTextures(T);   // vlastné okná, dvere a vchody (bld-detail.js)
  return T.map((cv,i)=>{ const t=new THREE.CanvasTexture(cv);
    t.wrapS=THREE.RepeatWrapping; t.wrapT=BD.front.has(i)?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; });
}
// najmenší obdĺžnik okolo pôdorysu (natočený podľa niektorej steny)
function footprintOBB(pts, area){
  let best=null;
  for(let i=0;i<pts.length;i++){
    const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.5) continue;
    const ux=(c.x-a.x)/L, uz=(c.z-a.z)/L; let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const p of pts){ const u=p.x*ux+p.z*uz, v=-p.x*uz+p.z*ux; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A) best={A,ux,uz,u0,u1,v0,v1};
  }
  if(!best) return null;
  const o=best, um=(o.u0+o.u1)/2, vm=(o.v0+o.v1)/2, du=(o.u1-o.u0)/2, dv=(o.v1-o.v0)/2;
  const cx=um*o.ux-vm*o.uz, cz=um*o.uz+vm*o.ux;
  // dlhá os = os hrebeňa
  return du>=dv ? { cx,cz, ux:o.ux, uz:o.uz, a:du, b:dv, fill:area/o.A } : { cx,cz, ux:-o.uz, uz:o.ux, a:dv, b:du, fill:area/o.A };
}
// pôdorys posunutý o d dovnútra (null, ak sa pri takom posune zrúti – úzke krídlo)
function insetPolygon(pts, d){
  const n=pts.length, out=[];
  for(let i=0;i<n;i++){
    const a=pts[(i-1+n)%n], p=pts[i], b=pts[(i+1)%n];
    let e0x=p.x-a.x, e0z=p.z-a.z, e1x=b.x-p.x, e1z=b.z-p.z; const l0=Math.hypot(e0x,e0z)||1, l1=Math.hypot(e1x,e1z)||1;
    e0x/=l0; e0z/=l0; e1x/=l1; e1z/=l1;
    const n0x=-e0z, n0z=e0x, n1x=-e1z, n1z=e1x, k=1+n0x*n1x+n0z*n1z;     // vnútorné normály (pôdorys má kladnú plochu)
    if(k<.25) return null;
    out.push({ x:p.x+(n0x+n1x)*d/k, z:p.z+(n0z+n1z)*d/k });
  }
  for(let i=0;i<n;i++){ const a=pts[i], b=pts[(i+1)%n], c=out[i], e=out[(i+1)%n];
    if((e.x-c.x)*(b.x-a.x)+(e.z-c.z)*(b.z-a.z) <= 0) return null; }   // hrana sa otočila → krídlo je užšie ako 2d
  return polyArea(out)>1 ? out : null;
}
function buildingStyle(b, cen){
  if(b.manor) return ['manor', b.lv||2];
  if(b.shop) return ['retail', b.lv||1];
  const k=b.kind||'yes', A=b.area, lv=b.lv, o=b.obb, w=o?2*o.b:0, l=o?2*o.a:0, dc=Math.hypot(b.cx-cen.x,b.cz-cen.z);
  if(b.farm && A>=60 && !(b.farm===1 && k==='shed')){   // družstvo (coop.js): maštale a sklady, nie bytovky; malý uzavretý domček v areáli = kancelária / váha
    if(k==='yes' && b.farm===1 && A<190 && w && l/w<1.6 && lv<3) return ['house',1];
    return (w>18 || (b.lid && b.lid.h>9.5)) ? ['ind',1] : ['barn',1]; }
  if(/^(garage|garages|carport|shed|roof|farm_auxiliary)$/.test(k) || (k==='yes' && A<32)) return ['garage',1];
  if(/^(industrial|warehouse|service|manufacture|hangar)$/.test(k)) return ['ind',lv||1];
  if(k==='yes' && b.lid && b.lid.h>25 && (b.lid.towers.length || A>800)) return ['ind',lv||1];   // vysoká stavba bez typu s vežami / veľká (silá, mlyn) – nie panelák
  if(/^(house|detached|semidetached_house|terrace|bungalow|residential)$/.test(k)) return ['house',lv||(A<140?1:2)];
  if(k==='apartments') return (lv>=4||(!lv&&A>300)) ? ['panel',lv||(A>700?8:5)] : ['town',lv||3];
  if(k==='office' && b.lid && b.lid.h>25) return ['panel',lv||8];   // administratívna výšková budova (Slovenská sporiteľňa v Leviciach) – nie meštiansky dom s rímsami
  if(/^(retail|commercial|office|civic|public|school|hospital|hotel|kindergarten|government|church|chapel|university|college)$/.test(k)) return ['town',lv||(A>500?3:2)];
  if(lv>=4) return ['panel',lv];                                  // „yes": odhad podľa tvaru, veľkosti a polohy
  if(A<260) return ['house',lv||(A<140?1:2)];
  if(w>=9 && w<=16 && l>=24) return dc>2600 && (!b.lid || b.lid.h<9.5) ? ['house',lv||1] : ['panel',lv||5];   // v obciach bez doloženej výšky to bytovka nie je (škola, kultúrny dom, hospodárska budova)
  if(A>700) return dc<450 ? ['town',lv||3] : ['ind',lv||1];        // veľká budova v centre = obchodný / kultúrny dom
  return dc<550 ? ['town',lv||3] : ['house',lv||2];
}
function bldInit(){
  // železničná stanica: malý objekt z lidaru tesne pri budove = presklený vstup (kreslí ho buildStation na jeho mieste)
  const stB=WORLD.buildings.find(b=>b.kind==='train_station' && /Levice/.test(b.name||''));
  if(stB) for(const b of WORLD.buildings){ if(b===stB || !/^lls/.test(String(b.id)) || b.area>80) continue;
    let d=1e9; for(let i=0;i<stB.pts.length;i++){ const a=stB.pts[i], c=stB.pts[(i+1)%stB.pts.length]; d=Math.min(d, pointSegDist(b.cx,b.cz,a.x,a.z,c.x,c.z)); }
    if(d<7){ b.noRender=true; b.ghost=true; if(!stB.vestibule || b.area>stB.vestibule.A) stB.vestibule={ x:b.cx, z:b.cz, A:b.area }; } }
  // vežiaky pri Tureckom rade (vlastné fasády: buildTowerBlocks)
  { const T=project(48.219023,18.59964); for(const b of WORLD.buildings) if(b.lid && b.lid.h>40 && b.area>200 && b.area<500 && Math.hypot(b.cx-T.x,b.cz-T.z)<80) b.vez=true; }
  // Dom kultúry Družba (časti z LLS pri Námestí hrdinov: buildDruzba) a pamätník na námestí (buildSquare)
  { const A=project(48.220695,18.607799);
    for(const b of WORLD.buildings) if(!b.noRender && Math.hypot(b.cx-A.x,b.cz-A.z)<24 && (/^lls/.test(String(b.id)) || b.area<120)) b.druzba=true;
    let bd=110; for(const l of WORLD.landmarks) if(l.kind==='memorial'){ const c=centroid(l.pts), d=Math.hypot(c.x-A.x,c.z-A.z); if(d<bd){ bd=d; WORLD.squareC=c; } } }
  BLD_TEX=buildingTextures();
  BLD_MATS=BLD_TEX.map(t=>{ const m=new THREE.MeshLambertMaterial({ map:t, vertexColors:true }); m.userData.shared=true; return m; });
  BLD_ARR=bldArrayMat(); if(BLD_ARR) zimPatch(BLD_ARR,'R');   // sneh na strechách (winter.js)
  BLD_CEN=WORLD.cen0 || WORLD.fountain || (WORLD.castle? {x:WORLD.castle.cx, z:WORLD.castle.cz} : {x:0,z:0});
  // kostol v Hronských Kľačanoch má vlastný model (buildKlacanyChurch)
  { const K=project(48.24065,18.5708); for(const b of WORLD.buildings) if(b.kind==='church' && /Božského Srdca/.test(b.name||'') && Math.hypot(b.cx-K.x,b.cz-K.z)<1500) b.custom='klacany'; }
  // ďalšie stavby v Kľačanoch podľa fotiek (buildKlacanyLandmarks): OSM id, obecný úrad = časť z LLS (v OSM nie je)
  { const ids={ 58793854:'klc-duo', 58793622:'klc-coop', 58793570:'klc-school', 754903571:'klc-zst' };
    for(const b of WORLD.buildings) if(ids[b.id]) b.custom=ids[b.id];
    const U=project(48.240927,18.569618); let ub=null, ud=8;
    for(const b of WORLD.buildings){ if(!/^lls/.test(String(b.id)) || b.area<300) continue; const d=Math.hypot(b.cx-U.x,b.cz-U.z); if(d<ud){ ud=d; ub=b; } }
    if(ub) ub.custom='klc-urad'; }
  for(const b of WORLD.buildings) if(b.id===DESKA_ID) b.custom='deska-bar';   // Deska bar – vlastný model (buildDeskaBar)
  // Tesco na Tureckom rade: halu kreslí buildTesco (landmarks.js); LLS časti pred/za halou sú jej pavilón a rampa
  for(const b of WORLD.buildings) if(b.id===TESCO_ID) b.custom='tesco';
  { const V=project(48.223436,18.597402);                                     // vstupný pavilón (LLS)
    for(const b of WORLD.buildings){ if(!/^lls/.test(String(b.id))) continue;
      if(b.area<130 && Math.hypot(b.cx-V.x,b.cz-V.z)<7) b.custom='tesco-vestibule';
      else if(b.area>150 && b.area<260 && Math.hypot(b.cx+167.6,b.cz+894.7)<10) b.custom='tesco-dock';
      else if(b.area<70 && Math.hypot(b.cx+219.8,b.cz+792.6)<7) b.custom='tesco-annex'; } }
  // Hypernova za Tescom (stav z r. 2002 – 2008): halu kreslí buildHypernova (landmarks.js).
  // b.namSigns = žiadne súčasné obchodné tabule (Möbelix a i.), na fasáde je len logo Hypernova.
  for(const b of WORLD.buildings) if(b.id===HYPERNOVA_ID){ b.custom='hypernova'; b.namSigns=true; }
  { const H=WORLD.buildings.find(q=>q.id===HYPERNOVA_ID);
    if(H) for(const b of WORLD.buildings){ if(!/^lls/.test(String(b.id)) || b.custom || b.area>170) continue;
      let d=1e9; for(let i=0;i<H.pts.length;i++){ const a=H.pts[i], c=H.pts[(i+1)%H.pts.length];
        d=Math.min(d, pointSegDist(b.cx,b.cz,a.x,a.z,c.x,c.z)); }
      if(d<8) b.custom='hypernova-annex'; } }        // LLS časti: zastrešenie vstupu, pás pri vstupe, prístrešok rampy
  for(const b of WORLD.buildings){
    if(b.kind==='train_station' && /Levice/.test(b.name||'') && b.lid){   // železničná stanica: valbová strecha, odkvap ~7,7 m (fasádu dokreslí buildStation)
      b.station=true; b.lid={ ...b.lid, rs:'hipped', rh:Math.max(2.5, Math.min(4, b.lid.h-7.6)), across:false }; }
    if(!bldListed(b) || b.canopy) continue;
    // budova pod nadjazdom: len po spodok mostovky, príliš nízku vynechaj (aj kolízie ju potom vynechajú)
    let g1=-1e9; for(const p of b.pts) g1=Math.max(g1,groundH(p.x,p.z));
    b.ceil=bridgeCeiling(b.pts,b.cx,b.cz);
    if(b.ceil<g1+2.4) b.ghost=true;
  }
}
// budovy, ktoré kreslí všeobecný kód (zrúcaniny a rotundu kreslí buildCastle(), plaváreň, vežiaky… vlastné funkcie)
function bldListed(b){ return !b.noRender && !b.custom && !b.ruin && !b.rotunda && !b.pool && !b.vez && !b.poli && !b.druzba; }
let BLD_MATS=null, BLD_CEN=null;
// všetky textúry budov ako vrstvy jedného poľa (WebGL2) → budovy dlaždice sú jedna sieť s jedným materiálom, jedno volanie kreslenia
// namiesto jedného na každú textúru (v meste 130–260 volaní za snímku + tiene). Vrstvu určuje atribút aLay, v alfe je maska okien
// (0 stena, 128 okno, 255 výklad) – v noci svietia rovnako ako pri dnPatchBuildings (daynight.js), ktorý ostáva pre BLD_MATS.
let BLD_ARR=null;
function bldArrayMat(){
  if(!renderer.capabilities.isWebGL2) return null;
  const W=512, H=IS_TOUCH? 320 : 512, n=BLD_TEX.length, data=new Uint8Array(W*H*4*n), cv=texCanvas(W,H,()=>{}), g=cv.getContext('2d',{ willReadFrequently:true });
  BLD_TEX.forEach((t,l)=>{ const im=t.image; g.imageSmoothingQuality='high'; g.drawImage(im,0,0,W,H);
    const d=g.getImageData(0,0,W,H).data, kx=W/im.width, ky=H/im.height, o=l*W*H*4; for(let i=3;i<d.length;i+=4) d[i]=0;
    for(const [x,y,w,h] of im._win||[]){ const x0=Math.max(0,Math.round((x-2)*kx)), x1=Math.min(W,Math.round((x+w+2)*kx)), y1=Math.min(H,Math.round((y+h+2)*ky));   // rám okna leží v hĺbke spolu so sklom, v noci nesvieti
      for(let j=Math.max(0,Math.round((y-2)*ky));j<y1;j++) for(let i=x0;i<x1;i++) d[(j*W+i)*4+3]=48; }
    for(const [x,y,w,h,shop] of im._win||[]){ const x1=Math.min(W,Math.round((x+w-4)*kx)), y1=Math.min(H,Math.round((y+h-4)*ky));
      for(let j=Math.max(0,Math.round((y+4)*ky));j<y1;j++) for(let i=Math.max(0,Math.round((x+4)*kx));i<x1;i++) d[(j*W+i)*4+3]=shop? 255 : 128; }
    for(let j=0;j<H;j++) data.set(d.subarray((H-1-j)*W*4,(H-j)*W*4), o+j*W*4); });   // riadky zdola (pole textúr sa neprevracia)
  const tex=new THREE.DataTexture2DArray(data,W,H,n); tex.format=THREE.RGBAFormat; tex.type=THREE.UnsignedByteType; tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.generateMipmaps=true; tex.anisotropy=BLD_TEX[0].anisotropy; tex.needsUpdate=true;
  const m=new THREE.MeshLambertMaterial({ vertexColors:true }); m.userData.shared=true; m.name='budovy';
  m.onBeforeCompile=sh=>{ sh.uniforms.uBldTex={ value:tex }; sh.uniforms.uDnNight=DN.uNight;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aLay; varying vec3 vBuv; varying vec3 vDnW; varying vec3 vBnW;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvBuv=vec3(uv,aLay); vDnW=(modelMatrix*vec4(transformed,1.0)).xyz; vBnW=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uBldTex; uniform float uDnNight; varying vec3 vBuv; varying vec3 vDnW; varying vec3 vBnW;\n'+bdGlsl(W,H))
      .replace('#include <map_fragment>',`float bl=floor(vBuv.z+.5); vec3 bu=vec3(vBuv.xy,bl); if(vBuv.z-bl>.1) bu.y=max(bu.y,.012);   // prízemie: pod soklom sa textúra neopakuje
  vec4 bt=${ IS_TOUCH? 'texture(uBldTex,bu)' : 'bdSample(uBldTex,bu,vDnW,normalize(vBnW),cameraPosition,vec3(.93))' }; diffuseColor.rgb*=bt.rgb;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uDnNight>.01 && bt.a>.35){ vec2 blk=floor(vDnW.xz/23.0);
    float h=fract(sin(dot(vec4(floor(vBuv.xy),blk),vec4(12.9898,78.233,37.719,4.581)))*43758.5453), p=bt.a>.75? .85 : .34;
    if(h<p) totalEmissiveRadiance+=uDnNight*(h<p*.72? vec3(1.0,.78,.46) : vec3(.72,.82,1.0))*.9; }`); };
  return m;
}
const BLD_PAL=[0xf1e8d4,0xf3dfae,0xe8c88f,0xf3f1ea,0xdfe6cd,0xefcdb2,0xe3b489,0xdbe1e4,0xf6ebc6,0xd9c8b0,0xcbd8bf,0xe7d1c6,0xeec08f,0xe9e2d4,0xc9bca8,0xf2e3c2];   // omietky rodinných domov (odhad – bežné odtiene)
const BLD_PANEL_PAL=[0xf0efe9,0xe6e3dc,0xd9dde0,0xeadfca,0xd6e0d6,0xe8d7cf];
const BLD_ROOFS=[0xa4503a,0x8e4636,0x7c4f40,0xb05c42,0x6f5e58,0x5e5a58];
const _bWall=new THREE.Color(), _bRoof=new THREE.Color(), _bWall2=new THREE.Color(), _bEave=new THREE.Color();
function bTri(B,p,q,r,n,uvp,uvq,uvr,C){ B.pos.push(...p,...q,...r); B.uv.push(...uvp,...uvq,...uvr);
  for(let k=0;k<3;k++){ B.nrm.push(n[0],n[1],n[2]); B.col.push(C.r,C.g,C.b); } }
// stena a→c medzi výškami ya–yb s mapovaním textúry u0..u1, va..vb
function bWallQuad(B,a,c,ya,yb,u1,va,vb,n,C){
  const a0=[a.x,ya,a.z], a1=[a.x,yb,a.z], c0=[c.x,ya,c.z], c1=[c.x,yb,c.z];
  bTri(B,a0,c1,c0,n,[0,va],[u1,vb],[u1,va],C); bTri(B,a0,a1,c1,n,[0,va],[0,vb],[u1,vb],C); }
// „výlevka" – geometria sa zahodí (bldProps len dopočíta výšky budovy)
const BLD_SINK=(()=>{ const nop={ push(){} }; return { pos:nop, nrm:nop, uv:nop, col:nop }; })();
// výšky budovy (yT, yG, canopyY…) aj keď jej dlaždica ešte nie je postavená (obchody, stanica)
function bldProps(b){ if(b._props || !bldListed(b)) return; bldEmit(b, ()=>BLD_SINK); b._props=true; }
// geometria budov jednej dlaždice → siete s materiálom na každú textúru; po ~40 tis. vrcholoch nová sieť
// (menšie nahrávanie do grafiky naraz → bez zásekov počas jazdy)
function* buildBuildingsTile(t){
  BD.lite=!!t.lite;
  const fresh=()=>BLD_TEX.map(()=>({pos:[],nrm:[],uv:[],col:[]}));
  let parts=fresh(), n=0, own=[];      // own: ktoré vrcholy patria ktorej budove (ruins.js)
  const bucket=(b,m)=>parts[m];
  const flush=()=>{
    const total=parts.reduce((s,B)=>s+B.pos.length/3,0); if(!total) return;
    const geo=new THREE.BufferGeometry(), P=new Float32Array(total*3), N=new Float32Array(total*3), U=new Float32Array(total*2), C=new Float32Array(total*3), Y=BLD_ARR? new Float32Array(total) : null;
    let start=0; const at=[];
    parts.forEach((B,m)=>{ at[m]=start; const cnt=B.pos.length/3; if(!cnt) return;
      P.set(B.pos,start*3); N.set(B.nrm,start*3); U.set(B.uv,start*2); C.set(B.col,start*3); if(Y) Y.fill(BD.front.has(m)? m+.25 : m,start,start+cnt); else geo.addGroup(start,cnt,m); start+=cnt; });
    if(Y) geo.setAttribute('aLay',new THREE.BufferAttribute(Y,1));
    geo.setAttribute('position',new THREE.BufferAttribute(P,3)); geo.setAttribute('normal',new THREE.BufferAttribute(N,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(U,2)); geo.setAttribute('color',new THREE.BufferAttribute(C,3));
    geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,BLD_ARR||BLD_MATS); if(Y) mesh.customDepthMaterial=bdDepthMat(); mesh.castShadow=true; mesh.receiveShadow=true; if(own.length) mesh.userData.bld=new Map(own.map(([b,R])=>[b,R.map(([m,s,e])=>[at[m]+s,at[m]+e])])); own=[]; sceneAdd(mesh);
    parts=fresh();
  };
  for(const b of t.blds){
    if(b.ruined || b.cutout) continue;      // zrútená alebo prerazená, tá má vlastnú sieť (ruins.js)
    const len=MEM_SMALL? null : parts.map(B=>B.pos.length/3);
    BD.lite=!!t.lite; bldEmit(b,bucket); b._props=true;
    if(len){ const R=[]; parts.forEach((B,m)=>{ const e=B.pos.length/3; if(e>len[m]) R.push([m,len[m],e]); }); if(R.length) own.push([b,R]); }
    if(parts.reduce((s,B)=>s+B.pos.length,0)>120000){ yield; flush(); yield; }
    else if(++n%2===0 || b.area>900) yield;
  }
  flush();
}
// kostol bez lidaru (dediny): štvorcová veža na konci lode bližšie k ceste, ihlan (ako veže z LLS: pts, h nad terénom, rs, rh)
function bldChurchTower(b, eave){
  if(!/^(church|chapel)$/.test(b.kind||'') || !b.obb) return [];
  const o=b.obb, tw=Math.min(2*o.b*.6, b.kind==='chapel'? 3.5 : 6.5), vx=-o.uz, vz=o.ux;
  if(o.a<tw) return [];
  let best=null;
  for(const s of [1,-1]){ const cx=o.cx+o.ux*s*(o.a-tw/2), cz=o.cz+o.uz*s*(o.a-tw/2), nr=nearestRoad(cx,cz), d=nr? nr.d : 1e9;
    if(!best || d<best.d) best={ cx, cz, d }; }
  const h=tw/2, pts=[[-h,-h],[h,-h],[h,h],[-h,h]].map(([u,v])=>({ x:best.cx+o.ux*u+vx*v, z:best.cz+o.uz*u+vz*v }));
  if(polyArea(pts)<0) pts.reverse();
  const top=eave+(b.kind==='chapel'? 5 : 10);
  return [{ pts, h:top+(b.kind==='chapel'? 3 : 7), rs:'pyramidal', rh:b.kind==='chapel'? 3 : 7 }];
}
// jedna budova: steny, strecha, veže, prejazdy (bucket(b, materiál) = kam pridať trojuholníky)
// vysoká, štíhla a kompaktná časť LLS bez typu (pôdorys ~ kruh, výška ≥ 4× priemer pôdorysu) = komín
function bldIsChimney(b){
  if(b._chim!==undefined) return b._chim;
  const L=b.lid, o=b.obb; let r=false;
  if(L && !b.custom && !b.vez && !b.druzba && (b.kind||'yes')==='yes' && b.area<120 && L.h>=40 && L.h>=4*Math.sqrt(b.area) && o && o.b/o.a>.6) r=true;
  return b._chim=r;
}
// tehlový komín: zužujúci sa 16-boký valec, tmavší pás a koruna navrchu
function bldEmitChimney(b, B, C){
  let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z));
  const N=16, r0=Math.sqrt(b.area/Math.PI)*.85, r1=r0*.55, y0=g0-.5, yT=g0+b.lid.h, yB=yT-3.2;
  const ring=(y)=>{ const t=(y-y0)/(yT-y0), r=r0+(r1-r0)*t, out=[]; for(let i=0;i<=N;i++){ const a=i/N*Math.PI*2; out.push({ x:b.cx+Math.cos(a)*r, z:b.cz+Math.sin(a)*r, a }); } return out; };
  const band=(ya,yb,hex)=>{ C.setHex(hex); const A=ring(ya), Z=ring(yb);
    for(let i=0;i<N;i++){ const a=A[i], c=A[i+1], am=(a.a+c.a)/2, n=[Math.cos(am),0,Math.sin(am)], u0=i/N*6, u1=(i+1)/N*6;
      const a0=[a.x,ya,a.z], c0=[c.x,ya,c.z], a1=[Z[i].x,yb,Z[i].z], c1=[Z[i+1].x,yb,Z[i+1].z];   // poradie ako bWallQuad – stena smeruje von
      bTri(B,a0,c1,c0,n,[u0,ya/4],[u1,yb/4],[u1,ya/4],C); bTri(B,a0,a1,c1,n,[u0,ya/4],[u0,yb/4],[u1,yb/4],C); } };
  band(y0,yB-5,0x9c5f48); band(yB-5,yB-3.8,0x6e4234); band(yB-3.8,yB,0x9c5f48); band(yB,yT,0x3b302c);
  C.setHex(0x1c1a19); const T=ring(yT);                                   // tmavý otvor navrchu
  for(let i=0;i<N;i++) bTri(B,[b.cx,yT-.05,b.cz],[T[i+1].x,yT,T[i+1].z],[T[i].x,yT,T[i].z],[0,1,0],[0,0],[0,0],[0,0],C);
  b.yT=yT; b.yG=g0;
}
function bldEmit(b, bucket){
  const tri=bTri, wallQuad=bWallQuad, wall=_bWall, roof=_bRoof, cen=BLD_CEN, palette=BLD_PAL, panelPal=BLD_PANEL_PAL, roofs=BLD_ROOFS, dry=bucket(b,0)===BLD_SINK;
  {
    const pts=b.pts, hs=hashStr(String(b.id));
    if(!b.obb) b.obb=footprintOBB(pts,b.area);
    if(b.canopy){   // prístrešok (napr. nad čerpacou stanicou) / lávka: doska na stĺpikoch, pod ňou voľno
      let gl=1e9, gh=-1e9; for(const p of pts){ const h=groundH(p.x,p.z); gl=Math.min(gl,h); gh=Math.max(gh,h); }
      const y1=gh+(b.kind==='bridge'?5.2:4.6), y2=y1+.45; roof.setHex(0xcfd2d4); wall.setHex(0xe9e9e6); b.canopyY=y1-.2;
      const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){ let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,y2,p.z],[q.x,y2,q.z],[r.x,y2,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof);
        tri(R,[p.x,y1,p.z],[r.x,y1,r.z],[q.x,y1,q.z],[0,-1,0],[p.x/8,p.z/8],[r.x/8,r.z/8],[q.x/8,q.z/8],roof); }
      for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<1e-4) continue;
        wallQuad(bucket(b,BSTY.ind.up),a,c,y1,y2,L/12,.95,.99,[(c.z-a.z)/L,0,-(c.x-a.x)/L],wall); }
      if(b.kind!=='bridge') for(const p of pts.length<=8? pts : []){     // stĺpiky v rohoch
        const ix=b.cx-p.x, iz=b.cz-p.z, il=Math.hypot(ix,iz)||1, px=p.x+ix/il*.6, pz=p.z+iz/il*.6, g=groundH(px,pz), Wb=bucket(b,BSTY.ind.up);
        for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const fx=px+nx*.15, fz=pz+nz*.15;   // 4 steny stĺpika 0,3 × 0,3 m
          wallQuad(Wb,{x:fx+nz*.15,z:fz-nx*.15},{x:fx-nz*.15,z:fz+nx*.15},g-.3,y1,.05,.95,.99,[nx,0,nz],wall); }
      }
      return;
    }
    if(bldIsChimney(b)){ bldEmitChimney(b, bucket(b,M_FLAT), wall); return; }   // továrenský komín z LLS (Textilka) – nie fasáda paneláku
    if(coopIsTank(b)){ coopEmitTank(b, bucket(b,M_FLAT), wall); return; }      // silo / nádrž (coop.js)
    let [st,lv]=buildingStyle(b,cen); const S=BSTY[st], barn=st==='barn', farmR=b.farm && (barn || st==='ind') && b.area<=3000;
    let g0=groundH(b.cx,b.cz), g1=g0; for(const p of pts){ const gh=groundH(p.x,p.z); if(gh<g0) g0=gh; if(gh>g1) g1=gh; }
    // budova pod nadjazdom: len po spodok mostovky, príliš nízku vynechaj (b.ghost určí bldInit)
    const ceil=b.ceil!==undefined? b.ceil : bridgeCeiling(pts,b.cx,b.cz);
    if(b.ghost) return;
    let gf=Math.min(st==='ind' && b.area>1500 ? 7 : S.gf, ceil-g1-S.par);
    if(ceil<Infinity) lv=Math.max(1, Math.min(lv, 1+Math.floor((ceil-g1-gf-S.par)/S.fh)));
    // LLS: odkvap vo výške z lidaru (výška hrebeňa nad najnižším terénom − výška strechy), počet podlaží podľa nej
    // zložitá strecha (kostol, kaštieľ…): šikmá strecha s odhadnutou výškou, jej vrch = najvyšší bod z lidaru
    const LD= ceil===Infinity? b.lid : null; let Lrs=LD? LD.rs : null, Lrh=LD? LD.rh : 0;
    if(LD && farmR && LD.h>15){ Lrs='flat'; Lrh=Math.min(1.5,Lrh); }   // silo / mlyn v družstve: rozdiel výšok častí nie je šikmá strecha
    if(LD && Lrs==='unknown'){ const o0=b.obb;
      if(farmR && o0){ Lrs='gabled'; Lrh=Math.min(LD.h*.4, (o0.b+.4)*Math.tan(17*Math.PI/180)); }    // maštale a haly družstiev: nízka sedlová strecha
      else if(!o0 || st==='panel' || st==='ind' || st==='retail' || b.area>3000){ Lrs='flat'; Lrh=1; }   // veľké budovy: technika na streche, odkvap o kúsok nižšie
      else { const steep=/^(church|chapel|cathedral|synagogue)$/.test(b.kind||'') || st==='manor';
        Lrh=Math.min(LD.h*(steep?.5:.4), Math.min(o0.b+.4,10)*Math.tan((steep?52:38)*Math.PI/180));
        Lrs= steep || (hs>>>12)%5<3 ? 'hipped' : 'gabled'; } }
    const Lp= LD && Lrs!=='flat' && Lrs!=='skillion';
    let yE=null;
    if(LD){ yE=Math.max(g1+2.2, g0+LD.h-(Lp||Lrs==='flat'? Lrh : Lrh/2));
      lv=barn? 1 : Math.max(1, Math.round((yE-g1-gf-(Lp?.25:S.par))/S.fh)+1); }
    const o=b.obb, pitched= b.atrium? false : LD? !!(Lp && o && o.fill>.6) : ceil===Infinity && o && ((o.fill>.72 && 2*o.b>=4 && 2*o.b<=16 && (st==='house' || (st==='town' && b.area<500 && lv<=3))) || (farmR && o.fill>.72) || (st==='manor' && o.fill>.85));
    // nepravidelný pôdorys (L, U, bašty): strecha so sklonom po celom obvode, hore plošina
    let inset=null, insetD=0, rp=pts;
    if(!pitched && !b.atrium && ceil===Infinity && pts.length<=60 && (LD? Lp : (st==='house' || st==='manor' || (st==='town' && b.area<900 && lv<=3)))){
      for(const tol of [.6,1.2,2]){                    // zjednodušený obrys strechy (bez drobných zubov)
        rp=rdp(pts.concat([pts[0]]),tol); rp.pop(); if(rp.length<3 || polyArea(rp)<=0){ rp=pts; continue; }
        for(const d of [6,5,4.5,4,3.5,3,2.5,2]){ inset=insetPolygon(rp,d); if(inset){ insetD=d; break; } }
        if(inset) break;
      }
    }
    const pitchedF=pitched || (!LD && !inset && st==='manor' && o && o.fill>.55);   // kaštieľ: radšej valba nad obdĺžnikom než plochá strecha
    const y0=g0-.6; let yG=g1+gf, yP=yG+(lv-1)*S.fh, yT=yP+((pitchedF||inset)?.25:S.par);
    if(yE!==null){ yT=yE; yP=yT-((pitchedF||inset)?.25:S.par);     // podlažia sa mierne natiahnu/stiahnu na skutočnú výšku
      if(lv===1 || yP<yG+1.5){ lv=1; yG=Math.max(g1+1.6, Math.min(yP, g1+gf+1.5)); yP=yG; gf=yG-g1; } }
    wall.setHex(st==='panel'? panelPal[hs%panelPal.length] : st==='manor'? [0xf4efe3,0xf1e9d6,0xf6f2e9][hs%3] : st==='retail'? (brandOf(b.shop).wall||0xe6e6e3) : palette[hs%palette.length]);
    b.yT=yT; b.yG=yG;
    if(st==='garage' && hs%3) wall.setHex(0xd8d6d0);
    if(b.station) wall.setHex(0xf1e7d3);
    if(b.wallHex) wall.setHex(b.wallHex);   // pevná farba (areál Mochoviec, Vinohrady)
    const w2= b.wallHex2!==undefined && lv>2? _bWall2.setHex(b.wallHex2) : null;   // dvojfarebný panelák: horné poschodia inou farbou (sídlisko Vinohrady)
    const kW= w2? Math.max(1,Math.min(lv-2,Math.round(lv*b.split2)-1)) : 0, yS= w2? yG+kW*(yP-yG)/(lv-1) : 0;
    // steny: prízemie (+ sokel pod terénom), poschodia, atika
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<1e-4) continue;
      const n=[dz/L,0,-dx/L], nb=Math.max(L<S.bay*.45?L/S.bay:1, Math.round(L/S.bay));   // celé polia na každej stene
      // otvor pre prejazd (cesta pretína túto stenu)
      let op=null;
      for(const q of b.passages||[]){
        const den=(q.bx-q.ax)*dz-(q.bz-q.az)*dx; if(Math.abs(den)<1e-9) continue;
        const t=((a.x-q.ax)*dz-(a.z-q.az)*dx)/den, u=((a.x-q.ax)*(q.bz-q.az)-(a.z-q.az)*(q.bx-q.ax))/den;
        if(t<-.05||t>1.05||u<0||u>1) continue;
        const ql=Math.hypot(q.bx-q.ax,q.bz-q.az)||1, sin=Math.abs(((q.bx-q.ax)*dz-(q.bz-q.az)*dx)/(ql*L))||1, w=q.hw/sin/L;
        op={ u0:Math.max(0,u-w), u1:Math.min(1,u+w), top:q.hw<=2.6? 3.45+q.hw : 4.85 };   // klenba / rovný preklad
      }
      const P=t=>({ x:a.x+dx*t, z:a.z+dz*t });
      if(!op && b.twr && b.twr.has(i)){ estTowerWall(b,bucket,b.twr.get(i),a,c,L,n,y0,yG,gf,yS,yT,(yP-yG)/Math.max(1,lv-1),lv,wall,w2); continue; }   // schodisková veža paneláka (estates.js)
      if(!op && st==='panel' && lv>=5 && estGable(b,n,L,hs)){ const gC=b.gableHex? _bEave.setHex(b.gableHex) : wall; if(w2){ wallQuad(bucket(b,M_FLAT),a,c,y0,yS,L/8,.1,.1+(yS-y0)/8,n,gC); wallQuad(bucket(b,M_FLAT),a,c,yS,yT,L/8,.1+(yS-y0)/8,.1+(yT-y0)/8,n,w2); } else wallQuad(bucket(b,M_FLAT),a,c,y0,yT,L/8,.1,.1+(yT-y0)/8,n,gC); continue; }   // štít bez okien
      if(op){
        for(const [s0,s1] of [[0,op.u0],[op.u1,1]]) if(s1-s0>1e-3){
          const pa=P(s0), pc=P(s1), f=s1-s0;
          wallQuad(bucket(b,S.gr),pa,pc,y0,yG,nb*f,1-(yG-y0)/gf,1,n,wall);
          if(lv>1) wallQuad(bucket(b,S.up),pa,pc,yG,yP,nb*f,0,lv-1,n,wall);
          wallQuad(bucket(b,S.pm),pa,pc,yP,yT,nb*f,S.pv[0],S.pv[1],n,wall);
        }
        const pa=P(op.u0), pc=P(op.u1), f=op.u1-op.u0, yo=Math.min(groundH(pa.x,pa.z),groundH(pc.x,pc.z))+op.top;
        if(yo<yG) wallQuad(bucket(b,S.gr),pa,pc,yo,yG,nb*f,1-(yG-yo)/gf,1,n,wall);
        if(lv>1) wallQuad(bucket(b,S.up),pa,pc,Math.max(yG,yo),yP,nb*f,0,lv-1,n,wall);
        wallQuad(bucket(b,S.pm),pa,pc,yP,yT,nb*f,S.pv[0],S.pv[1],n,wall);
        continue;
      }
      if(barn && L>6 && Math.abs(n[0]*o.ux+n[2]*o.uz)>.8) wallQuad(bucket(b,M_GATE),a,c,y0,yG,1,1-(yG-y0)/gf,1,n,wall);   // štít s vrátami
      else bdGround(b,bucket,st,S,hs,i,a,c,L,n,nb,y0,yG,gf,wall,lv);
      if(w2){ wallQuad(bucket(b,S.up),a,c,yG,yS,nb,0,kW,n,wall); wallQuad(bucket(b,S.up),a,c,yS,yP,nb,kW,lv-1,n,w2); }
      else if(lv>1) wallQuad(bucket(b,st==='house' && hs&8? M_HOUSE2U : S.up),a,c,yG,yP,nb,0,lv-1,n,wall);
      wallQuad(bucket(b,S.pm),a,c,yP,yT,nb,S.pv[0],S.pv[1],n,(pitchedF||inset) && !BD.lite? _bEave.copy(w2||wall).multiplyScalar(.7) : w2||wall);   // tieň pod odkvapom
    }
    if(!dry && st==='town' && yT-g1>4) bdCornice(b,bucket,pts,yT-((pitchedF||inset)? .16 : .02),wall);
    // klenutý tunel prejazdu (pri hrade z lomového kameňa)
    for(const q of dry? [] : b.passages||[]){
      const L=Math.hypot(q.bx-q.ax,q.bz-q.az), ux=(q.bx-q.ax)/L, uz=(q.bz-q.az)/L, w=q.hw, arch=w<=2.6;
      const sh=new THREE.Shape(), W=w+.65, H=Math.min(yG-g0+1.5, 6.2);
      sh.moveTo(-W,-1.2); sh.lineTo(-w,-1.2);
      if(arch){ sh.lineTo(-w,3.4); sh.absarc(0,3.4,w,Math.PI,0,true); } else { sh.lineTo(-w,4.8); sh.lineTo(w,4.8); }
      sh.lineTo(w,-1.2); sh.lineTo(W,-1.2); sh.lineTo(W,H); sh.lineTo(-W,H); sh.lineTo(-W,-1.2);
      const geo=new THREE.ExtrudeGeometry(sh,{ depth:L+.4, bevelEnabled:false, curveSegments:12 });
      let gy=1e9; for(let k=0;k<=4;k++) gy=Math.min(gy,groundH(q.ax+(q.bx-q.ax)*k/4,q.az+(q.bz-q.az)*k/4));
      const m=new THREE.Mesh(geo, b.manor||b.ruin? new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xd8d1c4 }) : new THREE.MeshLambertMaterial({ color:0xd9d4ca }));
      m.matrixAutoUpdate=false;
      m.matrix.makeBasis(new THREE.Vector3(uz,0,-ux), new THREE.Vector3(0,1,0), new THREE.Vector3(ux,0,uz)).setPosition(q.ax-ux*.2, gy, q.az-uz*.2);
      m.castShadow=true; m.receiveShadow=true; sceneAdd(m);
    }
    if(pitchedF){
      // šikmá strecha nad obdĺžnikom pôdorysu (s presahom): valbová alebo sedlová
      roof.setHex(b.roofHex!==undefined? b.roofHex : b.station? 0x6a3a2c : st==='manor'? 0xa4503a : roofs[(hs>>>4)%roofs.length]);   // b.roofHex: farba z ortofota (kasárne)
      // LLS: výška strechy, valba/sedlo/ihlan a smer hrebeňa (pozdĺž alebo naprieč) z lidaru
      const X=LD&&LD.across&&LD.rs!=='unknown', ov=.4, A=(X?o.b:o.a)+ov, Bw=(X?o.a:o.b)+ov, ux=X?-o.uz:o.ux, uz=X?o.ux:o.uz, vx=-uz, vz=ux;
      const pitch= st==='manor'? Math.min(44*Math.PI/180, Math.atan(6.5/Bw)) : farmR? 17*Math.PI/180 : (st==='town'?40:34+(hs>>>8)%9)*Math.PI/180;
      const rh=LD? Lrh : Bw*Math.tan(pitch), hip=LD? Lrs!=='gabled' : farmR? false : st==='manor' || (hs>>>12)%5<3 || A-Bw<1;
      const ra=LD&&Lrs==='pyramidal'? 0 : hip? Math.max(0,A-Bw) : A, yr=yT+rh;
      const P=(u,v,y)=>[o.cx+ux*u+vx*v, y, o.cz+uz*u+vz*v];
      const c1=P(-A,-Bw,yT), c2=P(A,-Bw,yT), c3=P(A,Bw,yT), c4=P(-A,Bw,yT), r1=P(-ra,0,yr), r2=P(ra,0,yr);
      const R=bucket(b,farmR? M_WAVE : M_TILE), sl=Math.hypot(Bw,rh); if(!dry) bdPitched(b,bucket,st,hs,o,ux,uz,A,Bw,ra,yT,yr,farmR);
      const face=(pts3,uvs)=>{   // n-uholník (vejár), normála smerom nahor
        const [p,q,r]=pts3, e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], e2=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
        let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
        const flip=n[1]<0; if(flip) n=n.map(x=>-x);
        for(let k=1;k<pts3.length-1;k++){ if(flip) tri(R,pts3[0],pts3[k+1],pts3[k],n,uvs[0],uvs[k+1],uvs[k],roof); else tri(R,pts3[0],pts3[k],pts3[k+1],n,uvs[0],uvs[k],uvs[k+1],roof); } };
      // dlhé strany (lichobežníky / obdĺžniky): u pozdĺž odkvapu, v hore po spáde (2 m na opakovanie)
      face([c1,c2,r2,r1],[[-A/2,0],[A/2,0],[ra/2,sl/2],[-ra/2,sl/2]]);
      face([c3,c4,r1,r2],[[A/2,0],[-A/2,0],[-ra/2,sl/2],[ra/2,sl/2]]);
      if(hip){ const sh=Math.hypot(A-ra,rh);   // valby na koncoch
        face([c2,c3,r2],[[-Bw/2,0],[Bw/2,0],[0,sh/2]]); face([c4,c1,r1],[[-Bw/2,0],[Bw/2,0],[0,sh/2]]); }
      else{                                       // štíty (omietka)
        const W=bucket(b,S.up), gt=(p,q,r,nn)=>tri(W,p,q,r,nn,[0,barn?.91:.08],[1,barn?.91:.08],[.5,barn?.97:.12],wall);
        gt(c2,c3,r2,[ux,0,uz]); gt(c4,c1,r1,[-ux,0,-uz]);
        gt(c2,r2,c3,[ux,0,uz]); gt(c4,r1,c1,[-ux,0,-uz]);       // obojstranne (poradie vrcholov nezávisí od natočenia)
      }
    }else if(inset){
      // strecha po obvode: od odkvapu po posunutý pôdorys + plošina
      roof.setHex(b.roofHex!==undefined? b.roofHex : b.station? 0x6a3a2c : st==='manor'? 0xa4503a : roofs[(hs>>>4)%roofs.length]);   // b.roofHex: farba z ortofota (kasárne)
      const R=bucket(b,farmR? M_WAVE : M_TILE), rise=LD? Lrh : insetD*Math.tan((st==='manor'?40:36)*Math.PI/180), yt2=yT+rise, ov=.35;
      const out=insetPolygon(rp,-ov)||rp, sl=Math.hypot(insetD+ov,rise); if(!dry) bdHip(b,bucket,st,hs,out,rp,inset,yT,yt2,farmR);
      for(let i=0;i<rp.length;i++){
        const j=(i+1)%rp.length, p0=[out[i].x,yT,out[i].z], p1=[out[j].x,yT,out[j].z], q1=[inset[j].x,yt2,inset[j].z], q0=[inset[i].x,yt2,inset[i].z];
        const e1=[p1[0]-p0[0],0,p1[2]-p0[2]], e2=[q0[0]-p0[0],q0[1]-p0[1],q0[2]-p0[2]];
        let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
        const L=Math.hypot(e1[0],e1[2])/2, Lq=Math.hypot(q1[0]-q0[0],q1[2]-q0[2])/2, du=(L-Lq)/2;
        const uv=[[0,0],[L,0],[du+Lq,sl/2],[du,sl/2]], P=[p0,p1,q1,q0];
        const T=n[1]>=0? [[0,1,2],[0,2,3]] : [[0,2,1],[0,3,2]]; if(n[1]<0) n=n.map(x=>-x);
        for(const t of T) tri(R,P[t[0]],P[t[1]],P[t[2]],n,uv[t[0]],uv[t[1]],uv[t[2]],roof);
      }
      const faces=THREE.ShapeUtils.triangulateShape(inset.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){
        let p=inset[f[0]], q=inset[f[1]], r=inset[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,yt2,p.z],[q.x,yt2,q.z],[r.x,yt2,r.z],[0,1,0],[p.x/2,p.z/2],[q.x/2,q.z/2],[r.x/2,r.z/2],roof);
      }
    }else{
      // plochá strecha
      if(b.roofHex!==undefined) roof.setHex(b.roofHex); else roof.copy(wall).lerp(_bEave.setHex(0xb4b5b4),st==='garage'? .5 : .75).multiplyScalar(st==='garage'?.62:.78);   // lepenka / plech, omietky len nádych
      if(!dry) bdFlatRoof(b,bucket,st,hs,pts,yT,wall,lv); if(!dry && b.stairs) estTowerRoof(b,bucket,yT,wall,w2);
      const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){
        let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,yT,p.z],[q.x,yT,q.z],[r.x,yT,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof);
      }
    }
    // LLS: výrazne vyššie časti (veže kostolov, komíny) – hranol od strechy po odkvap veže a ihlan / plochý vrch
    for(const t of LD? LD.towers : bldChurchTower(b, yT-g0)){
      const tp=t.pts, yb=yT-.3, tR=g0+t.h, tP=/^(gabled|hipped|pyramidal)$/.test(t.rs) && t.rh>=.8, tE=Math.max(yb+1, tR-(tP? t.rh : 0));
      for(let i=0;i<tp.length;i++){ const a=tp[i], c=tp[(i+1)%tp.length], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<1e-4) continue;
        wallQuad(bucket(b,S.up),a,c,yb,tE,Math.max(1,Math.round(L/S.bay)),0,(tE-yb)/S.fh,[dz/L,0,-dx/L],wall); }
      if(tP){   // ihlan z obrysu do vrcholu nad stredom (vysoké veže tmavý plech)
        roof.setHex(t.h>22? 0x56625c : roofs[(hs>>>4)%roofs.length]);
        const R=bucket(b,M_TILE), tc=centroid(tp), ap=[tc.x,Math.max(tR,tE+.5),tc.z];
        for(let i=0;i<tp.length;i++){ const a=tp[i], c=tp[(i+1)%tp.length], p=[a.x,tE,a.z], q=[c.x,tE,c.z];
          const e1=[q[0]-p[0],0,q[2]-p[2]], e2=[ap[0]-p[0],ap[1]-p[1],ap[2]-p[2]];
          let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
          const L=Math.hypot(e1[0],e1[2])/2, sl=Math.hypot(...e2)/2;
          if(n[1]>=0) tri(R,p,q,ap,n,[0,0],[L,0],[L/2,sl],roof); else tri(R,p,ap,q,n.map(x=>-x),[0,0],[L/2,sl],[L,0],roof); }
      }else{
        roof.copy(wall).multiplyScalar(.78);
        const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(tp.map(p=>new THREE.Vector2(p.x,p.z)),[]);
        for(const f of faces){ let p=tp[f[0]], q=tp[f[1]], r=tp[f[2]];
          if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
          tri(R,[p.x,tE,p.z],[q.x,tE,q.z],[r.x,tE,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof); }
      }
    }
  }
}

// stromy z leteckého laserového skenovania (DMP 1.0 – vysoká vegetácia): skutočná poloha a veľkosť koruny;
// bez dát (LEVICE_TREES) náhradné rozmiestnenie podľa OSM (stromy, stromoradia, lesy, parky…)
// + stromy dedín okolia (LEVICE_REGION_TREES, súradnice od ox,oz; v meste platia mestské)
function lidarTrees(){   // vracia generátor (jeden znovu použitý objekt) – 1,36 mil. dočasných objektov zbytočne dvíhalo špičku pamäte pri načítaní
  const dec=function*(d,city){ if(!d||!d.b64) return;
    const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
    const n=d.n, xs=new Int16Array(u.buffer.slice(0,2*n)), zs=new Int16Array(u.buffer.slice(2*n,4*n)), rs=u.subarray(4*n,5*n), o={ x:0, z:0, r:0 }, ox=d.ox||0, oz=d.oz||0;
    for(let i=0;i<n;i++){ const x=ox+xs[i]*d.unit, z=oz+zs[i]*d.unit; if(city || !inCity(x,z)){ o.x=x; o.z=z; o.r=rs[i]/10; yield o; } } };
  if(!window.LEVICE_TREES || !window.LEVICE_TREES.b64) return null;
  return (function*(){ yield* dec(window.LEVICE_TREES,true); yield* dec(window.LEVICE_REGION_TREES,false); })();
}
// Všetky stromy mapy (~660 tis.) v typovaných poliach – 17 B na strom namiesto samostatného objektu (~110 B + upratovanie pamäte).
// Po tilesInit sú zoradené podľa dlaždíc (t.tr0 … t.tr0+t.trN). Objekty { x, z, type, s, r, cr } vznikajú až s dlaždicou (treesTileOn)
// a s ňou aj zaniknú; v WORLD.treeGrid (zrážky) sú preto len stromy postavených dlaždíc.
const TREE_TYPES=['leaf','conifer','fruit','bush','poplar','poplar'], TREE_R=[.3,.3,.3,0,.3,.4], TREE_GONE=255;   // 5 = vysadený topoľ (hrubší kmeň)
const TREES={ n:0, x:null, z:null, s:null, cr:null, type:null, sorted:false };
function treesAdd(x,z,type,s,cr){
  const T=TREES; if(!T.x || T.n===T.x.length){ const cap=T.x? T.n*2 : 65536;
    for(const k of ['x','z','s','cr','type']){ const a=new (k==='type'? Uint8Array : Float32Array)(cap); if(T[k]) a.set(T[k]); T[k]=a; } }
  const i=T.n++; T.x[i]=x; T.z[i]=z; T.s[i]=s; T.cr[i]=cr||0; T.type[i]=type;
}
function treesSort(){   // volá tilesInit – zoradenie podľa dlaždíc (počítaním)
  const T=TREES, n=T.n; for(const t of TILES.list){ t.tr0=0; t.trN=0; } if(!n) return;
  const L=TILES.list, at=new Uint32Array(n), pos=new Uint32Array(L.length+1); L.forEach((t,k)=>{ t._k=k; });
  for(let i=0;i<n;i++){ const k=at[i]=tileAt(T.x[i],T.z[i])._k; pos[k+1]++; }
  for(let k=0;k<L.length;k++){ L[k].trN=pos[k+1]; pos[k+1]+=pos[k]; L[k].tr0=pos[k]; L[k]._k=0; }
  const to=new Uint32Array(n); for(let i=0;i<n;i++) to[i]=pos[at[i]]++;
  for(const k of ['x','z','s','cr','type']){ const a=T[k], b=new a.constructor(n); for(let i=0;i<n;i++) b[to[i]]=a[i]; T[k]=b; }
  T.sorted=true;
}
// vyhodí stromy v obdĺžniku, pre ktoré hit(x,z) platí (čistiny okolo pamiatok, areály) – pred stavbou dlaždíc aj po nej
function treesClear(x0,x1,z0,z1,hit){
  const T=TREES, run=(a,b)=>{ for(let i=a;i<b;i++){ const x=T.x[i], z=T.z[i]; if(x>=x0 && x<=x1 && z>=z0 && z<=z1 && hit(x,z)) T.type[i]=TREE_GONE; } };
  if(T.sorted) tilesInRect(x0,x1,z0,z1,t=>{ run(t.tr0,t.tr0+t.trN); if(t.trees) t.trees=t.trees.filter(o=>!hit(o.x,o.z)); }); else run(0,T.n);
  if(WORLD.treeGrid) WORLD.treeGrid.removeIn(x0,x1,z0,z1,o=>hit(o.x,o.z));
}
function treesClearNear(x,z,r){ treesClear(x-r,x+r,z-r,z+r,(a,b)=>Math.hypot(a-x,b-z)<=r); }
// zrazený strom si pamätá, že leží (knock.js) – po novej stavbe dlaždice sa použije ten istý objekt
function treesKeepFallen(t,list){ for(const F of KNOCK.fallen) if(F.tile===t){ const i=list.findIndex(o=>o.x===F.o.x && o.z===F.o.z); if(i>=0) list[i]=F.o; } return list; }
function treesTileOn(t){
  const T=TREES, L=[]; for(let i=t.tr0;i<t.tr0+t.trN;i++){ const k=T.type[i]; if(k===TREE_GONE || waterInStream(T.x[i],T.z[i])) continue;   // v koryte potoka by strom visel
    L.push({ x:T.x[i], z:T.z[i], type:TREE_TYPES[k], s:T.s[i], r:TREE_R[k], cr:T.cr[i] }); }
  t.trees=treesKeepFallen(t,L); for(const o of t.trees) if(o.r) WORLD.treeGrid.add(o.x,o.z,o);
}
function treesTileOff(t){   // volá tileUnload; les (t.fspots) sa pri ďalšej stavbe vygeneruje rovnaký (pevné semienko)
  if(!t.trees && !t.fspots) return; t.trees=null; t.fspots=null;
  WORLD.treeGrid.removeIn(t.x0,t.x0+TILE_SIZE,t.z0,t.z0+TILE_SIZE,o=>tileAt(o.x,o.z)===t);
}
async function buildTrees(){
  const w=WORLD, TI={ leaf:0, conifer:1, fruit:2, bush:3 };
  const add=(x,z,type,s,cr)=>{ if(isFree(x,z,type==='bush'?.6:1.0)) treesAdd(x,z,TI[type],s,cr); };
  const lid=lidarTrees();
  if(lid){
    // druh podľa OSM plochy, v ktorej strom stojí (cintorín – tuje a smreky, záhradky a sady – ovocné, les – zmiešaný)
    const zones=[];
    for(const p of w.parks||[]) if(/^(cemetery|allotments)$/.test(p.kind)) zones.push(p);
    for(const wd of w.woods||[]) zones.push(wd);
    // zóny v mriežke 250 m – stromov okolia sú státisíce, prechádzať pri každom všetky lesy by trvalo dlho
    const ZC=250, zg=new Map();
    for(const zn of zones){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of zn.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); } zn.bb=[x0,x1,z0,z1];
      for(let i=Math.floor(x0/ZC);i<=Math.floor(x1/ZC);i++) for(let j=Math.floor(z0/ZC);j<=Math.floor(z1/ZC);j++){ const k=(i+8192)*16384+j+8192; let a=zg.get(k); if(!a) zg.set(k,a=[]); a.push(zn); } }
    // číselný kľúč – zoneAt sa volá pre každý z 1,36 mil. stromov
    const zoneAt=(x,z)=>{ const a=zg.get((Math.floor(x/ZC)+8192)*16384+Math.floor(z/ZC)+8192); if(a) for(const zn of a){ const b=zn.bb; if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]&&pointInPolyBands(x,z,zn.pb||(zn.pb=polyBands(zn.pts,20)))) return zn.kind; } return null; };
    let nT=0;
    for(const t of lid){
      if(++nT%60000===0 && typeof bootYield==='function') await bootYield();   // počas načítania nech prehliadač spracuje kliky
      if(t.x<w.minX+3||t.x>w.maxX-3||t.z<w.minZ+3||t.z>w.maxZ-3) continue;
      const k=zoneAt(t.x,t.z), rnd=Math.random();
      if(k && k!=='cemetery' && k!=='allotments' && !inCity(t.x,t.z)) continue;   // mimo mesta les z OSM kreslí forest.js – strom by bol dvakrát
      let type= t.r<1.2? 'bush'
        : k==='cemetery'? (rnd<.5?'conifer':'leaf')
        : k==='allotments'||k==='orchard'? (t.r<2.6&&rnd<.7?'fruit':'leaf')
        : k==='wood'||k==='forest'? (rnd<.2?'conifer':'leaf')
        : (rnd<.07?'conifer':'leaf');
      const s= type==='bush'? t.r/1.15 : type==='fruit'? t.r/(2.8*.62) : type==='conifer'? t.r/2.1 : t.r/2.8;
      add(t.x,t.z,type,s,t.r);
    }
  } else {
    const CAP=4200, add0=(x,z,type,s)=>{ if(TREES.n<CAP) add(x,z,type,s); };
    const fill=(pts,per,type,maxN)=>{   // náhodne v polygóne: 1 strom na `per` m²
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
      const n=Math.min(maxN, Math.round(Math.abs(polyArea(pts))/per));
      for(let i=0,tries=0;i<n && tries<n*5;tries++){
        const x=x0+Math.random()*(x1-x0), z=z0+Math.random()*(z1-z0);
        if(x<w.minX+5||x>w.maxX-5||z<w.minZ+5||z>w.maxZ-5||!pointInPoly(x,z,pts)) continue;
        i++; add0(x,z, typeof type==='function'? type() : type, .75+Math.random()*.5); } };
    for(const t of w.trees||[]) add0(t.x,t.z,'leaf',.95+Math.random()*.3);
    for(const r of w.treeRows||[]) walkPolyline(r.pts,7,3,(x,z)=>add0(x,z,'leaf',.8+Math.random()*.3));
    for(const wd of w.woods||[]){   // lesy skôr než parky, aby ich nevyčerpal limit
      if(wd.kind==='scrub'||wd.kind==='heath') fill(wd.pts, 30, ()=>Math.random()<.8?'bush':'leaf', 500);
      else if(wd.kind==='orchard') fill(wd.pts, 45, 'fruit', 400);
      else fill(wd.pts, 40, ()=>Math.random()<.78?'leaf':'conifer', 900);
    }
    const PER={ park:150, garden:230, village_green:260, recreation_ground:420, cemetery:100, grass:700, allotments:170 };
    for(const p of w.parks||[]){ const per=PER[p.kind]; if(!per) continue;
      fill(p.pts, per, p.kind==='cemetery'? ()=>Math.random()<.5?'conifer':'leaf' : p.kind==='allotments'? 'fruit' : 'leaf', 400); }
  }
  w.treeGrid=makeGrid(20);
  roadPoplars();   // vysoké topole popri Tlmačskej ceste
  // modely (metre): kmeň, guľatá koruna listnáča, ihličnan, ovocný strom, krík
  const trunkGeo=new THREE.CylinderGeometry(.16,.26,3.4,5,1,true); trunkGeo.translate(0,1.7,0);
  const crownGeo=new THREE.IcosahedronGeometry(2.8,0); crownGeo.scale(1,.85,1); crownGeo.translate(0,5.5,0);
  const coneGeo=new THREE.ConeGeometry(2.1,7.6,7); coneGeo.translate(0,5.2,0);
  const bushGeo=new THREE.IcosahedronGeometry(1.15,0); bushGeo.scale(1,.75,1); bushGeo.translate(0,.75,0);
  const leafMat=new THREE.MeshPhongMaterial({ color:0xffffff, flatShading:true, shininess:4 });
  // skutočná guľa jedného stromu – guľu všetkých stromov dlaždice z nej počíta imCullOn (predtým umelých 320 m → stromy sa mimo záberu neorezali)
  const sph=g=>{ const c=g.clone(); c.computeBoundingSphere(); c.userData.shared=true; return c; };
  leafMat.userData.shared=true;
  const poplarGeo=new THREE.IcosahedronGeometry(1,1); poplarGeo.scale(1.7,10.5,1.7); poplarGeo.translate(0,14.5,0);   // stĺpovitá koruna topoľa (~4–25 m)
  // kmeň je súčasť siete koruny (aTr = 1 → farba kmeňa namiesto farby koruny): polovica volaní kreslenia stromov, aj v tieňoch
  const withTrunk=(crown,sx,sy,trunk)=>{ const a=crown.index? crown.toNonIndexed() : crown, n=a.attributes.position.count, g=new THREE.BufferGeometry();
    let b=null, nb=0; if(sx){ b=(trunk||trunkGeo).toNonIndexed(); b.scale(sx,sy,sx); nb=b.attributes.position.count; }
    for(const k of ['position','normal']){ const A=new Float32Array((n+nb)*3); A.set(a.attributes[k].array); if(b) A.set(b.attributes[k].array,n*3); g.setAttribute(k,new THREE.BufferAttribute(A,3)); }
    g.setAttribute('aTr',new THREE.BufferAttribute(new Float32Array(n+nb).fill(1,n),1)); return sph(g); };
  leafMat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aTr;')
    .replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if(aTr>.5) vColor.xyz=vec3(.435,.298,.18);\n#endif\n vLf=vec4(position,aTr);');   // 0x6f4c2e
    // lístie: škvrny svetla a tieňa v troch rovinách, spodok koruny tmavší; kmeň s pozdĺžnou kôrou
    sh.uniforms.uSt={ value:stTexture() }; sh.vertexShader=sh.vertexShader.replace('attribute float aTr;','attribute float aTr; varying vec4 vLf;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uSt; varying vec4 vLf;').replace('#include <color_fragment>',`#include <color_fragment>
  if(vLf.w>.5) diffuseColor.rgb*=.72+.56*texture2D(uSt,vec2(atan(vLf.z,vLf.x)*.9,vLf.y*.05)).g;
  else { float n=(texture2D(uSt,vLf.xy*.17).g+texture2D(uSt,vLf.zy*.17+.37).g+texture2D(uSt,vLf.xz*.17+.71).g)/3.0, f=(texture2D(uSt,vLf.xy*.9).g+texture2D(uSt,vLf.zy*.9).g)*.5;
    diffuseColor.rgb*=(.45+1.1*n)*(.62+.76*f); }`); };
  TREE_KIT={ crown:withTrunk(crownGeo,1,1), cone:withTrunk(coneGeo,1,1), bush:withTrunk(bushGeo,0), poplar:withTrunk(poplarGeo,1.3,2.55), leafMat };
  TREE_KIT.near=TREE_KIT;
  if(!IS_TOUCH){ // tvary pre najbližšie dlaždice: hrčovitá koruna, smrek z troch poschodí vetiev (tieň vrhá jednoduchý tvar)
    const lump=(g,k,cy)=>{ const p=g.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i)-cy, z=p.getZ(i), l=Math.hypot(x,y,z)||1, a=x/l, b=y/l, c=z/l, f=1+k*(Math.sin(a*5.1+c*3.7+1)*Math.cos(b*4.3-a*2.9)+.6*Math.sin(c*8.3+b*6.1)); p.setXYZ(i,x*f,cy+y*f,z*f); } g.computeVertexNormals(); return g; };
    const c=new THREE.IcosahedronGeometry(2.85,1); c.scale(1,.86,1); c.translate(0,5.5,0); lump(c,.13,5.5);
    const b=new THREE.IcosahedronGeometry(1.17,1); b.scale(1,.76,1); b.translate(0,.75,0); lump(b,.12,.75);
    const tiers=[[2.15,3.1,2.95],[1.72,2.9,4.9],[1.2,3.0,7.4]].map(([r,h,y])=>{ const g=new THREE.ConeGeometry(r,h,9).toNonIndexed(); g.translate(0,y,0); return g; }), P=[], N=[]; for(const g of tiers){ P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); }
    const con=new THREE.BufferGeometry(); con.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); con.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    TREE_KIT.near={ crown:withTrunk(c,1,1), cone:withTrunk(con,1,1), bush:withTrunk(b,0), poplar:TREE_KIT.poplar }; }
  { // jednoduché tvary pre vzdialené dlaždice (treesFarLod v shadows.js): o niečo širšie, aby silueta zostala rovnako plná
    const T=new THREE.CylinderGeometry(.18,.28,3.4,3,1,true); T.translate(0,1.7,0); const ball=(r,sy,y,n)=>{ const g=new THREE.SphereGeometry(r*1.1,5,n); g.scale(1,sy/1.06,1); g.translate(0,y,0); return g; };
    const cone=new THREE.ConeGeometry(2.2,7.6,5,1,true); cone.translate(0,5.2,0); const pop=ball(1,1,0,3); pop.translate(0,0,0); pop.scale(1.7,10.5,1.7); pop.translate(0,14.5,0);
    TREE_KIT.low={ crown:withTrunk(ball(2.8,.85,5.5,2),1,1,T), cone:withTrunk(cone,1,1,T), bush:withTrunk(ball(1.15,.75,.75,2),0), poplar:withTrunk(pop,1.3,2.55,T) }; }
  zimKits();   // zimné tvary bez lístia (winter.js)
  const cnt=[0,0,0,0,0,0]; for(let i=0;i<TREES.n;i++) cnt[TREES.type[i]]++;
  console.log('Stromy'+(lid?' (DMP 1.0)':' (OSM)')+': '+TREES.n+' ('+['leaf','conifer','fruit','bush'].map(t=>t+' '+cnt[TI[t]]).join(', ')+')');
}
let TREE_KIT=null;
// stromoradie vysokých topoľov po oboch stranách Tlmačskej cesty mimo mesta: skutočné stromy DMP 1.0 pri ceste sa
// premenia na topole, procedurálne (~10 m) len tam, kde reálny strom nie je
function roadPoplars(){
  // len stromy v obdĺžniku okolo Tlmačskej cesty (nearestRoad pre státisíce stromov okolia trvalo sekundy)
  let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9;
  for(const r of WORLD.roads) if(r.name==='Tlmačská cesta') for(const p of r.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
  x0-=20; x1+=20; z0-=20; z1+=20;
  const T=TREES, G=makeGrid(20);   // stromy okolo cesty (realNear)
  for(let i=0;i<T.n;i++){ const x=T.x[i], z=T.z[i]; if(x<x0 || x>x1 || z<z0 || z>z1) continue;
    if(T.type[i]!==3 && T.cr[i]) G.add(x,z,{ x, z });
    if(inCity(x,z) || T.type[i]===3 || T.type[i]===1) continue;
    const nr=nearestRoad(x,z); if(nr && nr.seg.road && nr.seg.road.name==='Tlmačská cesta' && nr.d<15){ T.type[i]=4; T.s[i]=.85+Math.min(1,(T.cr[i]||2.5)/4.5)*.3; } }
  const near=[], realNear=(x,z)=>{ G.query(x,z,near); for(const o of near) if(Math.hypot(o.x-x,o.z-z)<9) return true; return false; };
  let rs=7; const rnd=()=>{ rs=(rs*16807)%2147483647; return rs/2147483647; };
  for(const r of WORLD.roads){ if(r.name!=='Tlmačská cesta' || !r.rural) continue;
    const off=(roadHW(r)||4)+3.2;
    for(const sd of [1,-1]) walkPolyline(r.pts, 10, rnd()*10, (x,z,dx,dz)=>{
      if(rnd()<.12) return;                                                        // medzery v stromoradí
      const px=x-dz*off*sd+(rnd()-.5)*1.2, pz=z+dx*off*sd+(rnd()-.5)*1.2;
      if(realNear(px,pz)) return;                                                  // tu stojí skutočný strom z DMP 1.0
      const nr=nearestRoad(px,pz); if(nr && nr.seg.road!==r && nr.d<nr.seg.hw+5) return;   // križovatka / iná cesta
      if(!isFree(px,pz,2)) return;
      treesAdd(px,pz,5,.85+rnd()*.3,2); });
  }
}
// otočenie, výška a farba stromu sa rátajú až pri stavbe dlaždice, zo semienka podľa polohy – strom vyzerá vždy rovnako
// (uložené pri každom z ~660 tis. stromov zaberali desiatky MB a spomaľovali upratovanie pamäte)
function treeLook(t){
  const R=seededRnd(Math.round(t.x*64)*73856093^Math.round(t.z*64)*19349663), rot=R()*6.28, sy=.92+R()*.22;
  return { rot, sy, col: t.type==='leaf'||t.type==='fruit'? [.24+R()*.08,.42+R()*.1,.27+R()*.1]
    : t.type==='conifer'? [.3+R()*.06,.38,.2+R()*.07] : t.type==='poplar'? [.2+R()*.05,.38+R()*.08,.3+R()*.06]
    : [.25+R()*.07,.4,.28+R()*.08] };
}
// stromy jednej dlaždice: InstancedMesh-e v skupine so stredom v strede dlaždice
function buildTreesTile(t){
  if(!TREE_KIT) return; if(!t.trees) treesTileOn(t); const list=t.trees; if(!list.length) return;
  const K=TREE_KIT, cx=t.x0+TILE_SIZE/2, cz=t.z0+TILE_SIZE/2, cy=groundH(cx,cz);
  const cnt=f=>list.filter(f).length, grp=new THREE.Group(); grp.position.set(cx,cy,cz);
  const mk=(geo,mat,n)=>{ if(!n) return null; const m=new THREE.InstancedMesh(geo,mat,n); m.userData.n=0; grp.add(m); return m; };   // tieň vrhajú kópie blízkych stromov (shadows.js)
  const crowns=mk(K.crown,K.leafMat,cnt(t=>t.type==='leaf'||t.type==='fruit')),
        cones=mk(K.cone,K.leafMat,cnt(t=>t.type==='conifer')), bushes=mk(K.bush,K.leafMat,cnt(t=>t.type==='bush')), poplars=mk(K.poplar,K.leafMat,cnt(t=>t.type==='poplar'));
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), s=new THREE.Vector3(), p=new THREE.Vector3(), col=new THREE.Color(), up=new THREE.Vector3(0,1,0);
  let parts=null;
  const put=(im,c)=>{ const i=im.userData.n++; im.setMatrixAt(i,m4); if(c) im.setColorAt(i,c); parts.push({ im, i }); };
  const reg=[];
  for(const t of list){ parts=[];
    const k=t.type==='fruit'&&!t.cr? t.s*.62 : t.s, V=t.col? t : treeLook(t);   // les (forest.js) má vzhľad uložený
    q.setFromAxisAngle(up,V.rot); p.set(t.x-cx,groundH(t.x,t.z)-.1-cy,t.z-cz); s.set(k,k*V.sy,k); m4.compose(p,q,s);
    col.setHSL(V.col[0],V.col[1],V.col[2]);
    put(t.type==='leaf'||t.type==='fruit'? crowns : t.type==='conifer'? cones : t.type==='poplar'? poplars : bushes, col);
    if(t.r) reg.push([t,parts,p.clone()]);   // stromy s kmeňom (kolízia) sa dajú zraziť
  }
  if(typeof knockRegister==='function') for(const [t,ps,pv] of reg) knockRegister(t,'tree',ps,pv);
  for(const im of [crowns,cones,bushes,poplars]) if(im){ im.count=im.userData.n; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; imCullOn(im); }   // za kamerou sa nekreslia
  treeShadowAdd(grp,[['crown',crowns],['cone',cones],['bush',bushes],['poplar',poplars]].filter(q=>q[1]));
  t.group.add(grp); (t.lod||(t.lod=[])).push(grp);   // ďaleko sa skryje (tilesLod)
}

/* --- obchody a benzínky: vzhľad podľa značky (farby a nápis, nie logá) --- */
// sign: [pozadie, písmo, doplnková farba pásikov]
const BRANDS=[
  { re:/tesco/i,        text:'TESCO',        wall:0xf1f3f5, band:0x0a4ea2, sign:['#ffffff','#0a4ea2','#e2231a'] },
  { re:/kaufland/i,     text:'Kaufland',     wall:0xe9eaec, band:0xe10915, sign:['#e10915','#ffffff'] },
  { re:/lidl/i,         text:'LIDL',         wall:0xeef0f2, band:0x0050aa, sign:['#0050aa','#fff000','#e60a14'] },
  { re:/billa/i,        text:'BILLA',        wall:0xf3f1ea, band:0xffe500, sign:['#ffe500','#e30613'] },
  { re:/biedronka/i,    text:'Biedronka',    wall:0xf2f2f2, band:0xe2001a, sign:['#ffffff','#e2001a','#2a8a3b'] },
  { re:/tempo/i,        text:'TEMPO',        wall:0xf0efe9, band:0xd9261c, sign:['#d9261c','#ffffff'] },
  { re:/coop|jednota/i, text:'COOP Jednota', wall:0xf0efe9, band:0xd9261c, sign:['#ffffff','#d9261c','#2f8f3a'] },
  { re:/nitrazdroj/i,   text:'NITRAZDROJ',   wall:0xf0efe9, band:0x2f7d32, sign:['#2f7d32','#ffffff'] },
  { re:/jysk/i,         text:'JYSK',         wall:0xeceeef, band:0x0a3d8f, sign:['#0a3d8f','#ffffff'] },
  { re:/m.belix/i,      text:'Möbelix',      wall:0xeeeeee, band:0xd6001c, sign:['#ffffff','#d6001c'] },
  { re:/nay/i,          text:'NAY',          wall:0xeeeeee, band:0x111111, sign:['#ffd400','#111111'] },
  { re:/merkury/i,      text:'MERKURY',      wall:0xeeeeee, band:0x1f5fa8, sign:['#1f5fa8','#ffffff'] },
  { re:/tedi/i,         text:'TEDi',         wall:0xeeeeee, band:0x1f4e9c, sign:['#ffd200','#1f4e9c'] },
  { re:/slovnaft|slovbenz/i, text:'SLOVBENZ', band:0xffcc00, sign:['#ffcc00','#1b1d21'], fuel:true },   // v dátach OSM je Slovnaft, v hre sa volá Slovbenz
  { re:/omv/i,          text:'OMV',          band:0xf4f6f8, sign:['#ffffff','#003a78','#7ab51d'], fuel:true },
  { re:/shell/i,        text:'Shell',        band:0xfbce07, sign:['#fbce07','#dd1d21'], fuel:true },
  { re:/orlen/i,        text:'ORLEN',        band:0xe30613, sign:['#e30613','#ffffff'], fuel:true },
];
const BRAND_DEF={ wall:0xe8e8e6, band:0x34495e, sign:['#2c3e50','#ffffff'] };
function brandOf(p){
  const s=(p.brand||'')+' '+(p.name||'');
  return BRANDS.find(b=>b.re.test(s)) || Object.assign({ text:(p.name||p.brand||'').toUpperCase() }, BRAND_DEF);
}
// atlas nápisov: veľké (512×128) a malé tabule (256×48) v jednom plátne 2048×2048
function signAtlas(){
  const cv=document.createElement('canvas'); cv.width=2048; cv.height=2048;
  const g=cv.getContext('2d'); let big=0, small=0;
  const fit=(text,maxW,size,weight)=>{ let s=size; do{ g.font=`${weight} ${s}px "Segoe UI", Arial, sans-serif`; s-=2; } while(g.measureText(text).width>maxW && s>10); };
  return { cv,
    // veľký nápis značky, vracia UV obdĺžnik
    big(br){ if(big>=64) return null; const x=(big%4)*512, y=Math.floor(big/4)*128; big++;
      const [bg,fg,ac]=br.sign;
      g.fillStyle=bg; g.fillRect(x,y,512,128);
      if(ac){ g.fillStyle=ac; g.fillRect(x,y+104,512,10); g.fillRect(x,y+118,512,6); }
      g.fillStyle=fg; g.textAlign='center'; g.textBaseline='middle'; fit(br.text,470,92,800); g.fillText(br.text,x+256,y+(ac?56:64));
      return [x/2048, 1-(y+128)/2048, (x+512)/2048, 1-y/2048]; },
    // cenový pylón benzínky (512×128 slot = vrchná časť s názvom + ceny)
    // cenová tabuľa pylónu (ilustračné ceny)
    price(br){ if(big>=64) return null; const x=(big%4)*512, y=Math.floor(big/4)*128; big++;
      g.fillStyle='#1b1d21'; g.fillRect(x,y,512,128); g.strokeStyle=br.sign[0]==='#ffffff'?br.sign[1]:br.sign[0]; g.lineWidth=8; g.strokeRect(x+4,y+4,504,120);
      g.textBaseline='middle'; [['95','1,62'],['D','1,55'],['LPG','0,79']].forEach(([k,v],i)=>{ const cx=x+20+i*164;
        g.font='700 34px "Segoe UI", Arial, sans-serif'; g.textAlign='left'; g.fillStyle='#ffffff'; g.fillText(k,cx,y+40);
        g.font='800 44px "Segoe UI", Arial, sans-serif'; g.fillStyle='#ffd23f'; g.fillText(v,cx,y+88); });
      return [x/2048, 1-(y+128)/2048, (x+512)/2048, 1-y/2048]; },
    // malá tabuľa obchodu (spodná polovica atlasu)
    small(text,bg,fg,cross){ if(small>=8*21) return null; const x=(small%8)*256, y=1024+Math.floor(small/8)*48; small++;
      g.fillStyle=bg; g.fillRect(x,y,256,48); g.strokeStyle='rgba(255,255,255,.55)'; g.lineWidth=2; g.strokeRect(x+2,y+2,252,44);
      let tx=x+128;
      if(cross){ g.fillStyle='#ffffff'; g.fillRect(x+12,y+19,24,10); g.fillRect(x+19,y+12,10,24); tx=x+142; }
      g.fillStyle=fg; g.textAlign='center'; g.textBaseline='middle'; fit(text,cross?200:236,30,700); g.fillText(text,tx,y+25);
      return [x/2048, 1-(y+48)/2048, (x+256)/2048, 1-y/2048]; } };
}
function buildShopDetails(){
  const W=WORLD; if(!W.pois || !W.pois.length) return;
  const A=signAtlas();
  const S={ pos:[], uv:[] }, C={ pos:[], col:[] }, G=[];     // nápisy (atlas), farebné pásy/telesá, sklo
  const col=new THREE.Color();
  const sq=(B,p,ww,hh,nx,nz,uvr,y)=>{ // zvislá tabuľa so stredom p, lícom k (nx,nz); text ide zľava doprava pri pohľade spredu
    const u=nz, v=-nx;                                   // „doprava" pre diváka, ktorý hľadí na líce
    const a=[p.x-u*ww/2+nx*.12, y, p.z-v*ww/2+nz*.12], b=[p.x+u*ww/2+nx*.12, y, p.z+v*ww/2+nz*.12];
    const a1=[a[0],y+hh,a[2]], b1=[b[0],y+hh,b[2]];
    B.pos.push(...a,...b,...b1, ...a,...b1,...a1);
    if(uvr){ const [u0,v0,u1,v1]=uvr; B.uv.push(u0,v0,u1,v0,u1,v1, u0,v0,u1,v1,u0,v1); }
  };
  const box=(cx,cz,dx,dz,a,t,y0,y1,c)=>{ const nx=-dz, nz=dx, P=(u,w,y)=>[cx+dx*u+nx*w, y, cz+dz*u+nz*w];
    const cs=[[-a,-t],[a,-t],[a,t],[-a,t]];
    for(let i=0;i<4;i++){ const [u0,w0]=cs[i], [u1,w1]=cs[(i+1)%4]; const q=[P(u1,w1,y0),P(u0,w0,y0),P(u0,w0,y1),P(u1,w1,y1)];
      C.pos.push(...q[0],...q[1],...q[2], ...q[0],...q[2],...q[3]); for(let k=0;k<6;k++) C.col.push(c.r,c.g,c.b); }
    const q=[P(-a,-t,y1),P(-a,t,y1),P(a,t,y1),P(a,-t,y1)]; C.pos.push(...q[0],...q[1],...q[2], ...q[0],...q[2],...q[3]); for(let k=0;k<6;k++) C.col.push(c.r,c.g,c.b); };
  const band=(a,c,nx,nz,y0,y1,colr)=>{   // farebný pás tesne pred stenou a→c
    const o=.07, p=[a.x+nx*o,y0,a.z+nz*o], q=[c.x+nx*o,y0,c.z+nz*o], p1=[p[0],y1,p[2]], q1=[q[0],y1,q[2]];
    C.pos.push(...p,...q1,...q, ...p,...p1,...q1); for(let k=0;k<6;k++) C.col.push(colr.r,colr.g,colr.b); };
  const roadDist=(x,z)=>{ const nr=nearestRoad(x,z); return nr? nr.d : 999; };
  const parkDist=(x,z)=>{ let d=999; for(const pv of W.paved){ const c=pv.cx!==undefined? pv : Object.assign(pv,centroid(pv.pts)); d=Math.min(d,Math.hypot(c.x-x,c.z-z)); } return d; };
  let nBig=0, nSmall=0, nFuel=0;
  // --- veľké predajne: pás vo farbe značky, presklený vchod k parkovisku, nápisy ---
  for(const b of W.buildings){
    const p=b.shop; if(!p || b.yT===undefined || b.namSigns) continue;
    const br=brandOf(p), pts=b.pts, top=b.yT;
    // vonkajšie normály stien (pôdorys má kladnú plochu → normála = (dz,-dx))
    const walls=[];
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.5) continue;
      const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2;
      walls.push({ a, c, L, nx, nz, mx, mz, ux:(c.x-a.x)/L, uz:(c.z-a.z)/L });
      band(a,c,nx,nz,top-1.5,top+.25,col.setHex(br.band));
    }
    // vstup: najdlhšia stena smerom k parkovisku / ceste
    const score=w=>w.L - .25*Math.min(parkDist(w.mx+w.nx*20,w.mz+w.nz*20), roadDist(w.mx+w.nx*20,w.mz+w.nz*20)*1.5);
    const ws=walls.filter(w=>w.L>=8).sort((x,y)=>score(y)-score(x));
    ws.slice(0,2).forEach((w,k)=>{
      const g0=groundH(w.mx,w.mz), sh=Math.min(2.6, w.L*.6/4), sw=sh*4;           // nápis 4:1, max. 10,4 × 2,6 m
      const uvr=b.ownLogo? null : A.big(br); if(uvr){ sq(S,{x:w.mx,z:w.mz},sw,sh,w.nx,w.nz,uvr,top-sh+.35); (b.signs||(b.signs=[])).push({ x:w.mx, z:w.mz, nx:w.nx, nz:w.nz, y:top }); }
      if(k===0){ const gw=Math.min(w.L*.5,14); G.push({ x:w.mx, z:w.mz, ux:w.ux, uz:w.uz, nx:w.nx, nz:w.nz, w:gw, y:g0-.05, h:3.6 }); }
    });
    nBig++;
  }
  // --- benzínky: farebné prestrešenie, stojany, cenový pylón ---
  for(const p of W.pois){
    if(p.kind!=='fuel' || p.fuelOk) continue;                     // stanice s vlastným modelom stavia fuel.js
    const br=brandOf(p); nFuel++;
    let cb=p.canopy;
    // bez prestrešenia v dátach → vlastné 18 × 11 m pri ceste
    const nr=nearestRoad(p.x,p.z); let ux=1, uz=0; if(nr){ const s=nr.seg, L=Math.hypot(s.bx-s.ax,s.bz-s.az)||1; ux=(s.bx-s.ax)/L; uz=(s.bz-s.az)/L; }
    let cx=p.x, cz=p.z, ca=9, cw=5.5, cy;
    if(cb){ const o=cb.obb||footprintOBB(cb.pts,cb.area); cx=o.cx; cz=o.cz; ux=o.ux; uz=o.uz; ca=o.a; cw=o.b; cy=cb.canopyY; }
    else{ if(nr){ const dx=p.x-nr.x, dz=p.z-nr.z, d=Math.hypot(dx,dz)||1; const off=Math.max(0, nr.seg.hw+9-d); cx=p.x+dx/d*off; cz=p.z+dz/d*off; }
      const nx=-uz, nz=ux; let g=groundH(cx,cz); for(const [u,w] of [[-ca,-cw],[ca,-cw],[ca,cw],[-ca,cw]]) g=Math.max(g,groundH(cx+ux*u+nx*w,cz+uz*u+nz*w));
      cy=g+4.8; box(cx,cz,ux,uz,ca,cw,cy,cy+.9,col.setHex(br.band));                                    // strecha prestrešenia
      for(const [u,w] of [[-ca+1,-cw+1],[ca-1,-cw+1],[ca-1,cw-1],[-ca+1,cw-1]]) box(cx+ux*u+nx*w, cz+uz*u+nz*w, ux,uz,.18,.18,g-.3,cy,col.setHex(0xdfe2e5)); }
    const nx=-uz, nz=ux;
    // nápisy na oboch dlhých stranách prestrešenia
    for(const s of [1,-1]){ const uvr=A.big(br); if(!uvr) break;
      const sw=Math.min(ca*1.2, 10), m={ x:cx+nx*cw*s, z:cz+nz*cw*s };
      sq(S,m, Math.min(sw,3.4), .85, nx*s, nz*s, uvr, (cy||groundH(cx,cz)+4.8)+.03); }
    if(cb){ // pás prestrešenia vo farbe značky
      const o=cb.pts; for(let i=0;i<o.length;i++){ const a=o[i], c=o[(i+1)%o.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
        band(a,c,(c.z-a.z)/L,-(c.x-a.x)/L,cb.canopyY,cb.canopyY+.95,col.setHex(br.band)); } }
    // stojany pod prestrešením
    const np=Math.max(1,Math.min(3,Math.floor(ca*2/6)));
    for(let k=0;k<np;k++){ const u=(k-(np-1)/2)*6, x=cx+ux*u, z=cz+uz*u, g=groundH(x,z);
      box(x,z,nx,nz,.55,.3,g,g+1.75,col.setHex(0xf2f3f4)); box(x,z,nx,nz,.57,.32,g+1.75,g+2.05,col.setHex(br.band));
      const pb={ pts:[[-.6,-.35],[.6,-.35],[.6,.35],[-.6,.35]].map(([a,t])=>({ x:x+nx*a+ux*t, z:z+nz*a+uz*t })), cx:x, cz:z, area:.8, levels:0, type:'pump', pump:true, noRender:true, id:-7000-nFuel*10-k, rad:1.5 };
      W.buildings.push(pb); W.bldGrid.add(x,z,pb); }
    // cenový pylón pri ceste
    if(nr){ const dx=cx-nr.x, dz=cz-nr.z, d=Math.hypot(dx,dz)||1, tx=nr.x+dx/d*(nr.seg.hw+3.2), tz=nr.z+dz/d*(nr.seg.hw+3.2), g=groundH(tx,tz);
      box(tx,tz,ux,uz,1.25,.25,g-.3,g+6.6,col.setHex(br.band));
      const ub=A.big(br), up=A.price(br);
      for(const s of [1,-1]){ const fx=-uz*s, fz=ux*s, m={ x:tx+fx*.2, z:tz+fz*.2 };
        if(ub) sq(S,m,2.3,.58,fx,fz,ub,g+5.7);
        if(up) sq(S,m,2.3,.58,fx,fz,up,g+4.9); }
      const pb={ pts:[[-.8,-.3],[.8,-.3],[.8,.3],[-.8,.3]].map(([a,t])=>({ x:tx+ux*a-uz*t, z:tz+uz*a+ux*t })), cx:tx, cz:tz, area:1, levels:0, type:'pylon', noRender:true, id:-7500-nFuel, rad:1.5 };
      W.buildings.push(pb); W.bldGrid.add(tx,tz,pb); }
  }
  // --- menšie obchody: tabuľa s názvom nad vchodom (na stene, ktorá je najbližšie k bodu obchodu) ---
  const SC={ pharmacy:['#1f8a3c','#ffffff',1], bank:['#173a6a','#ffffff'], chemist:['#ffffff','#c8102e'], bakery:['#7a4a22','#ffe7c2'], pastry:['#7a4a22','#ffe7c2'],
    clothes:['#222831','#ffffff'], shoes:['#222831','#ffffff'], jewelry:['#2b2116','#f3d27a'], optician:['#0f4c75','#ffffff'], florist:['#2e6b2e','#ffffff'],
    butcher:['#8b1e1e','#ffffff'], hairdresser:['#5b2a6b','#ffffff'], post_office:['#ffcc00','#003a78'], convenience:['#ffffff','#2b6e2b'] };
  const placedSigns=new Map();
  for(const p of W.pois){
    const b=p.host; if(p.kind==='fuel' || !b || b.shop===p || b.noRender || b.yT===undefined || b.namSigns) continue;
    if(b.shop && brandOf(b.shop).re && brandOf(p).text===brandOf(b.shop).text) continue;
    const name=(p.name||p.brand||'').trim(); if(!name) continue;
    // najbližšia stena
    let best=null;
    for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<2.2) continue;
      const q=segClosest(p.x,p.z,a.x,a.z,c.x,c.z); if(!best||q.d<best.d) best={ ...q, a, c, L, i }; }
    if(!best) continue;
    const ux=(best.c.x-best.a.x)/best.L, uz=(best.c.z-best.a.z)/best.L, nx=uz, nz=-ux;
    const w=Math.min(best.L-.4, Math.max(1.8, name.length*.24)), h=w/256*48*1.35;
    let t=((best.x-best.a.x)*ux+(best.z-best.a.z)*uz); t=Math.max(w/2+.2, Math.min(best.L-w/2-.2, t));
    // viac obchodov v jednom dome: tabule vedľa seba, prípadne v druhom rade (bez prekrývania)
    const key=b.id+':'+best.i, used=placedSigns.get(key)||[]; let row=-1;
    for(let r=0;r<3 && row<0;r++) for(let k=0;k<40;k++){ const tt=t+(k%2?1:-1)*Math.ceil(k/2)*.5; if(tt<w/2+.2||tt>best.L-w/2-.2) continue;
      if(used.every(o=>o.r!==r || tt+w/2+.15<o.t0 || tt-w/2-.15>o.t1)){ t=tt; row=r; break; } }
    if(row<0) continue;
    used.push({ t0:t-w/2, t1:t+w/2, r:row }); placedSigns.set(key,used);
    const m={ x:best.a.x+ux*t, z:best.a.z+uz*t }, gy=groundH(m.x,m.z);
    const [bg,fg,cross]=SC[p.kind]||['#26323f','#ffffff'];
    const uvr=A.small(name,bg,fg,cross); if(!uvr) break;
    const y=Math.min(b.yT-h-.3, Math.max(gy+2.5, (b.yG||gy+3)-h-.25))-row*(h+.15);
    sq(S,m,w,h,nx,nz,uvr,y); nSmall++; p.signAt={ x:m.x, z:m.z, nx, nz, y };
  }
  // --- siete ---
  const tex=new THREE.CanvasTexture(A.cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(S.pos.length){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(S.pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(S.uv,2));
    scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({ map:tex, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }))); }
  if(C.pos.length){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(C.pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C.col,3)); g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 })); m.castShadow=true; scene.add(m); }
  if(G.length){ const pos=[]; for(const q of G){ const a=[q.x-q.ux*q.w/2+q.nx*.09, q.y, q.z-q.uz*q.w/2+q.nz*.09], b=[q.x+q.ux*q.w/2+q.nx*.09, q.y, q.z+q.uz*q.w/2+q.nz*.09];
      pos.push(...a,...b,b[0],q.y+q.h,b[2], ...a,b[0],q.y+q.h,b[2],a[0],q.y+q.h,a[2]); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g,new THREE.MeshPhongMaterial({ color:0x2b4256, specular:0xbcd0e0, shininess:90, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }))); }
  console.log('Obchody: '+nBig+' veľkých predajní, '+nSmall+' tabúľ, '+nFuel+' benzínok');
}
