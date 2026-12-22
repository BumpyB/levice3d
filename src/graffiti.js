'use strict';
// Levice 3D – graffiti na panelákoch sídliska Vinohrady (Levice): pezdá dosa, dyspo, sahr
// Písmená sú vlastné kreslené tvary (nie písmo zo súboru – hra je offline), nástrek sedí na prízemí pod oknami pivníc ako na fotkách.

// stred sídliska a polomer – rovnaké súradnice ako v monuments.js (vinohradyMark)
const GRF={ lat:48.2154082, lon:18.6240723, r:420, n:6, tags:['dosa','dyspo','sahr'], built:0 };
const GRF_TEX={};   // textúra pre každé pezdo a variant (kreslí sa raz)
const GRF_TW=512, GRF_TH=200;   // rozmer plátna; ploška má rovnaký pomer strán

// písmená na mriežke (jednotka u): šírka 3, x-výška od y=1,5 po základnú čiaru y=4, nadotiahnutie od 0, dotiahnutie po 5,2
// r = plné obdĺžniky [x,y,w,h], c = vnútorné otvory (kontrapunkty)
const GRF_GLYPH={
  d:{ r:[[2,0,1,4],[0,1.5,3,2.5]], c:[[1,2.3,1,.9]] },
  o:{ r:[[0,1.5,3,2.5]], c:[[1,2.3,1,.9]] },
  s:{ r:[[0,1.5,3,.75],[0,1.5,1,1.5],[0,2.4,3,.75],[2,2.4,1,1.6],[0,3.25,3,.75]], c:[] },
  a:{ r:[[0,1.5,3,.7],[2,1.5,1,2.5],[0,2.6,3,1.4]], c:[[1,3.0,1,.55]] },
  y:{ r:[[0,1.5,1,1.7],[2,1.5,1,3.7],[0,2.4,3,.8],[0,4.4,3,.8]], c:[] },
  p:{ r:[[0,1.5,1,3.7],[0,1.5,3,2.5]], c:[[1,2.3,1,.9]] },
  h:{ r:[[0,0,1,4],[0,1.5,3,1],[2,1.5,1,2.5]], c:[] },
  r:{ r:[[0,1.5,1,2.5],[0,1.5,3,.9]], c:[] }
};
// štýly: block = hranaté písmená (podľa fotiek „dosa“), bubble = zaoblené bubliny
// fill výplň, line tmavý obrys, edge vonkajší okraj, shade 3D tieň, wave farba vlniek vo výplni (alebo null)
const GRF_STYLE={
  'dosa0': { block:true,  fill:'#e9ebee', line:'#141414', edge:'#f2c230', shade:'#2b2b2b', wave:null },        // fotka 1: biela výplň, čierny obrys, žltý okraj
  'dosa1': { block:true,  fill:'#e8622a', line:'#141414', edge:'#2f74d0', shade:'#1d2a44', wave:'#f2c94c' },   // fotka 2: oranžová, modrý okraj, žlté vlnky
  'dyspo0':{ block:false, fill:'#33b5e5', line:'#10233a', edge:'#f4f4f4', shade:'#10233a', wave:null },
  'sahr0': { block:false, fill:'#b04fd0', line:'#1e0d26', edge:'#ff5fae', shade:'#1e0d26', wave:null }
};

function grfRR(g,x,y,w,h,r){   // obdĺžnik so zaoblenými rohmi (cesta)
  r=Math.max(0,Math.min(r,w/2,h/2));
  g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath();
}

// nástrek: všetky písmená jednou vrstvou naraz (tieň → okraj → obrys → výplň → vlnky → otvory), susedné písmená sa zlejú
function grfTexture(tag,variant){
  const key=tag+(variant||0), S=GRF_STYLE[key]||GRF_STYLE[tag+'0'];
  if(GRF_TEX[key]) return GRF_TEX[key];
  const W=GRF_TW, H=GRF_TH, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const g=cv.getContext('2d'), n=tag.length, ADV=3.2;
  const u=Math.min((W-24)/(n*ADV-.2+1.2), (H-16)/(5.2+1.2)), x0=(W-(n*ADV-.2)*u)/2, y0=(H-5.2*u)/2-.2*u;
  // každé písmeno trochu posunuté a natočené (živší tvar), rovnaké pre všetky vrstvy
  let sd=hashStr(key); const rnd=()=>((sd=(Math.imul(sd,1103515245)+12345)>>>0)/4294967296);
  const L=[]; for(let i=0;i<n;i++) L.push({ G:GRF_GLYPH[tag[i]], x:x0+i*ADV*u, y:y0+(rnd()-.5)*.5*u, a:(rnd()-.5)*.12 });
  const rad=S.block? .08*u : .55*u;
  const layer=(list,e,color,dx,dy)=>{ g.fillStyle=color; g.beginPath();
    for(const l of L){ if(!l.G) continue; const c=Math.cos(l.a), s=Math.sin(l.a), cx=l.x+1.5*u, cy=l.y+2.6*u;
      g.save(); g.setTransform(c,s,-s,c,cx+dx,cy+dy); g.translate(-1.5*u,-2.6*u);
      for(const R of l.G[list]) grfRR(g,R[0]*u-e,R[1]*u-e,R[2]*u+2*e,R[3]*u+2*e,rad+e);
      g.restore(); }
    g.fill(); };
  layer('r',.62*u,S.shade,.32*u,.32*u);   // 3D tieň vpravo dole
  layer('r',.62*u,S.edge,0,0);            // vonkajší okraj
  layer('r',.36*u,S.line,0,0);            // tmavý obrys
  layer('r',0,S.fill,0,0);                // výplň
  if(S.wave){   // vlnky len vo výplni: nakreslia sa na zvlášť plátno a orežú tvarom písmen
    const c2=document.createElement('canvas'); c2.width=W; c2.height=H; const m=c2.getContext('2d');
    m.strokeStyle=S.wave; m.lineWidth=.16*u;
    for(let k=0;k<2;k++){ m.beginPath(); for(let x=0;x<=W;x+=6){ const y=y0+(2.3+k*.9)*u+Math.sin(x/u*1.1+k*2.2)*.35*u; x? m.lineTo(x,y) : m.moveTo(x,y); } m.stroke(); }
    m.globalCompositeOperation='destination-in'; m.fillStyle='#fff'; m.beginPath();   // ponechá vlnky len v tvare výplne
    for(const l of L){ if(!l.G) continue; const c=Math.cos(l.a), s=Math.sin(l.a), cx=l.x+1.5*u, cy=l.y+2.6*u;
      m.save(); m.setTransform(c,s,-s,c,cx,cy); m.translate(-1.5*u,-2.6*u);
      for(const R of l.G.r) grfRR(m,R[0]*u,R[1]*u,R[2]*u,R[3]*u,rad);
      m.restore(); }
    m.fill(); g.drawImage(c2,0,0);
  }
  // lesk na bublinách: svetlý pásik pri hornej hrane dielov písmena
  if(!S.block){ g.fillStyle='rgba(255,255,255,.35)'; g.beginPath();
    for(const l of L){ if(!l.G) continue; const c=Math.cos(l.a), s=Math.sin(l.a), cx=l.x+1.5*u, cy=l.y+2.6*u;
      g.save(); g.setTransform(c,s,-s,c,cx,cy); g.translate(-1.5*u,-2.6*u);
      for(const R of l.G.r) if(R[3]>=.7) grfRR(g,(R[0]+.22)*u,(R[1]+.16)*u,(R[2]-.44)*u,.2*u,.1*u);   // pásik pri hornej hrane každého dielu, nie mimo písmena
      g.restore(); }
    g.fill(); }
  layer('c',.08*u,S.line,0,0);            // otvory v písmenách (tmavé)
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4;
  return GRF_TEX[key]=t;
}

// bod vnútri pôdorysu (párny/nepárny počet priesečníkov)
function grfInside(P,x,z){ let r=false;
  for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[i], b=P[j]; if((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) r=!r; }
  return r; }

// vonkajšia strana najdlhšej steny budovy: stred hrany, jednotkový vektor kolmo von a dĺžka
function grfWall(b){
  const P=b.pts; let best=null;
  for(let i=0;i<P.length;i++){
    const a=P[i], q=P[(i+1)%P.length], dx=q.x-a.x, dz=q.z-a.z, L=Math.hypot(dx,dz);
    if(L>=8 && (!best || L>best.L)) best={ L:L, a:a, q:q, dx:dx, dz:dz };
  }
  if(!best) return null;
  let nx=best.dz/best.L, nz=-best.dx/best.L;                                  // kolmica k hrane
  const mx=(best.a.x+best.q.x)/2, mz=(best.a.z+best.q.z)/2;
  if(grfInside(P,mx+nx*.5,mz+nz*.5)){ nx=-nx; nz=-nz; }                       // von z budovy (aj pri nekonvexnom pôdoryse)
  return { mx:mx, mz:mz, nx:nx, nz:nz, tx:best.dx/best.L, tz:best.dz/best.L, L:best.L };
}

// vyber paneláky v okolí sídliska – deterministicky podľa id, nie náhodne
function grfPick(){
  const c=project(GRF.lat,GRF.lon), list=[];
  for(const b of WORLD.buildings){
    if(!b.pts || b.noRender || b.custom || !b.lid || !(b.lid.h>=8) || b.area<300) continue;
    if(Math.hypot(b.cx-c.x,b.cz-c.z)>GRF.r) continue;
    if(buildingStyle(b,BLD_CEN)[0]!=='panel') continue;
    list.push({ b:b, k:hashStr(String(b.id)) });
  }
  list.sort((p,q)=>p.k-q.k);
  return list.slice(0,GRF.n).map(o=>o.b);
}

// jedno pezdo na stenu: na prízemí od 0,3 m nad terénom po spodok okien pivníc (~1,5 m), ako na fotkách
function grfPlace(b,tag,i){
  const W=grfWall(b); if(!W) return false;
  const h=1.3, w=h*GRF_TW/GRF_TH;                                         // 1,3 × 3,3 m, pomer strán podľa plátna
  const off=(i%2? -1 : 1)*Math.min(W.L*.25, Math.max(0,(W.L-w)/2-1));     // nie vždy presne v strede steny
  const cx=W.mx+W.tx*off, cz=W.mz+W.tz*off;
  let gy=-1e9; for(const s of [-.5,0,.5]) gy=Math.max(gy,groundH(cx+W.tx*w*s,cz+W.tz*w*s));   // najvyšší terén pod nástrekom – nezapadne do zeme
  const mat=new THREE.MeshLambertMaterial({ map:grfTexture(tag,(i/GRF.tags.length)|0), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
  mat.userData.shared=true;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h), mat);
  m.position.set(cx+W.nx*.06, gy+.3+h/2, cz+W.nz*.06);                    // tesne pred fasádou
  m.rotation.y=Math.atan2(W.nx,W.nz);                                     // lokálne +z = smer von zo steny (zozadu nevidno zrkadlovo)
  m.userData.noBatch=true; m.name='grf-'+tag;                             // označenie pre testy
  scene.add(m); GRF.built++; return true;
}

function grfBuild(){
  const L=grfPick();
  L.forEach((b,i)=>grfPlace(b,GRF.tags[i%GRF.tags.length],i));
  console.log('Graffiti: '+GRF.built+' pezdá na panelákoch');
}
