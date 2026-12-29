'use strict';
// Levice 3D – parkovisko pri Levickom hrade (hpk*): 37 státí v oblúku medzi hradbami a Hviezdoslavovou
/* Podklady od používateľa: výkres návrhu (situácia so zameraním, kríže po 50 m = 370 px) a fotka hotového stavu od vjazdu k rotunde.
   Výkres je na mapu usadený podľa osi Kittenbergerovej ulice; roh hradieb a busta Kittenbergera z neho vychádzajú do 2 m od polohy v hre.
   Podľa fotky: asfalt, státia oddelené radmi žulových kociek, zapustený žulový obrubník, vonku pás trávy a záhon s fialovými trvalkami,
   pri rotunde kamene. Podľa výkresu: počet státí, lampy a dve lavičky na strane hradieb.
   Odhad: tvar lavičiek, rastliny v záhone, šírka záhonu, vyrovnanie terénu, obsadenosť státí. Lampy majú tvar pouličných lámp hry (skutočné sú nižšie). */
const HPK_WAY=155885766, HPK_N=37;                      // služobná cesta z OSM, ktorá vedie stredom parkoviska
const HPK_OUT=[[95,318],[150,277],[215,235],[300,198],[400,170],[480,160],[560,162],[640,178],[700,197],[750,217],[790,232]];      // vonkajší okraj (px výkresu)
const HPK_IN=[[145,375],[200,342],[260,312],[340,280],[420,257],[500,247],[560,250],[620,263],[680,285],[740,303],[828,318]];      // okraj pri hradbách
const HPK_MOUTH=[[848,321],[868,334],[868,246],[846,262],[806,262]];                                                               // vjazd z Kittenbergerovej
const HPK_AXIS=[[152,339],[200,315],[300,270],[400,236],[500,222],[560,225],[620,238],[680,260],[740,279],[805,290]];                // os jazdného pruhu
const HPK_LAMPS=[[163,374],[255,322],[355,284],[458,258],[565,261],[640,281]], HPK_BENCH=[[225,340],[605,270]];
const HPK={ pts:null, out:null, inn:null, dem:null };

// bod výkresu → svet
function hpkPt(q){ const a=(q[0]-820)/7.4, b=(q[1]-300)/7.4; return { x:231.6+a*.72-b*.69, z:-553+a*.69+b*.72 }; }
// hladká krivka cez body, vzorky po ~d metroch
function hpkCurve(L, d){
  const P=L.map(hpkPt), out=[P[0]]; for(let i=0;i<P.length-1;i++){ const p0=P[i-1]||P[i], p1=P[i], p2=P[i+1], p3=P[i+2]||p2, n=Math.max(1,Math.round(Math.hypot(p2.x-p1.x,p2.z-p1.z)/d));
    for(let k=1;k<=n;k++){ const t=k/n, f=c=>.5*(2*p1[c]+(p2[c]-p0[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t*t+(3*p1[c]-p0[c]-3*p2[c]+p3[c])*t*t*t); out.push({ x:f('x'), z:f('z') }); } } return out;
}
// bod vo vzdialenosti s pozdĺž krivky a normála vpravo od smeru
function hpkAt(L, s){ let i=1; for(;i<L.length-1;i++){ const l=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z); if(s<=l) break; s-=l; } const a=L[i-1], b=L[i], l=Math.hypot(b.x-a.x,b.z-a.z)||1, ux=(b.x-a.x)/l, uz=(b.z-a.z)/l; return { x:a.x+ux*s, z:a.z+uz*s, nx:-uz, nz:ux }; }
const hpkLen=L=>L.reduce((s,p,i)=>i? s+Math.hypot(p.x-L[i-1].x,p.z-L[i-1].z) : 0,0);
function hpkShape(){ if(HPK.pts) return; HPK.out=hpkCurve(HPK_OUT,2); HPK.inn=hpkCurve(HPK_IN,2); HPK.pts=HPK.out.concat(HPK_MOUTH.slice().reverse().map(hpkPt),HPK.inn.slice().reverse()); }
function hpkDist(x, z){ const P=HPK.pts; if(pointInPoly(x,z,P)) return 0; let d=1e9; for(let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length]; d=Math.min(d,pointSegDist(x,z,a.x,a.z,b.x,b.z)); } return d; }

// pred buildWorld: služobná cesta dostane os jazdného pruhu z výkresu; koniec pri Kittenbergerovej (spoločný uzol) ostáva
function hpkPatchRoads(osm){
  const e=osm.elements.find(q=>q.id===HPK_WAY && q.geometry); if(!e) return; const last=e.geometry[e.geometry.length-1];
  e.geometry=hpkCurve(HPK_AXIS,6).map(p=>({ lat:CENTER.lat-p.z/M_LAT, lon:CENTER.lon+p.x/M_LON })).concat([last]);
}
// po buildWorld: šírka pruhu 6 m a plocha parkoviska (povrch kreslí stParkTile, státia sú dané tu)
function hpkMark(){
  hpkShape(); for(const r of WORLD.roads) if(r.id===HPK_WAY){ r.noEdge=true; r._ln={ n:2, f:1, b:1, w:3, half:3, hw:3, ow:false, cyc:false, rb:false, nomark:true, tf:null, tb:null }; }      // bez krajnice: uprostred plochy by bola čiara
  for(const s of WORLD.roadSegs) if(s.road && s.road.id===HPK_WAY) s.hw=3;
  const L=HPK.out, T=hpkLen(L), w=T/HPK_N, bays=[]; for(let k=0;k<HPK_N;k++){ const q=hpkAt(L,(k+.5)*w); bays.push({ x:q.x+q.nx*2.6, z:q.z+q.nz*2.6, nx:q.nx, nz:q.nz, d:.4 }); }
  WORLD.paved.push({ pts:HPK.pts, park:true, bays }); HPK.bays=bays;
}
// štart pri hrade: náhodné státie, predkom do uličky; čo sa do státia nezmestí (autobus, kamión s návesom, hasiči, kombajn), stojí v uličke smerom k výjazdu
function hpkSpawn(){
  if(!HPK.bays) return null; const K=CAR_MODELS[carKey] && CAR_MODELS[carKey].kit; if(!K || K.hl<=2.9 && K.hw<=1.25){ const b=HPK.bays[Math.random()*HPK.bays.length|0]; return { x:b.x, z:b.z, h:Math.atan2(b.nz,b.nx) }; }
  const A=hpkCurve(HPK_AXIS,2), T=hpkLen(A), q=hpkAt(A,T*(.35+Math.random()*.4)); return { x:q.x, z:q.z, h:Math.atan2(-q.nx,q.nz) };
}
// kamera za autom, ktoré stojí predkom do uličky, by bola v korunách aleje: v rade státí je bližšie, po vyjazde sa vzdiali (updateCamera)
function hpkCam(){
  if(!HPK.bays || car.x<150 || car.x>245 || car.z<-630 || car.z>-545) return 1; let b=null, m=81; for(const q of HPK.bays){ const d=(q.x-car.x)**2+(q.z-car.z)**2; if(d<m){ m=d; b=q; } } if(!b) return 1;
  const s=k=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); }, out=(car.x-b.x)*b.nx+(car.z-b.z)*b.nz, al=Math.cos(car.h)*b.nx+Math.sin(car.h)*b.nz; return 1-.45*s((8-out)/7)*s((al-.2)/.5);
}
// terén pod plochou: pozdĺžny sklon ostane, hrbole a priečny svah zmiznú (mriežka 8 m, okolo sa prelína do pôvodného)
function hpkLevel(){
  if(!DEM.ok) return; hpkShape(); const A=hpkCurve(HPK_AXIS,2), n=A.length; let Y=A.map(p=>groundH(p.x,p.z)); const y1=Y[n-1];
  for(let k=0;k<60;k++) Y=Y.map((y,i)=>i===n-1? y1 : (Y[Math.max(0,i-1)]+2*y+Y[i+1])/4);
  const S=DEM.step, set=[]; for(let j=0;j<DEM.n;j++){ const z=DEM.z0+j*S; if(z<-640 || z>-530) continue; for(let i=0;i<DEM.n;i++){ const x=DEM.x0+i*S; if(x<140 || x>250) continue;
    const d=hpkDist(x,z); if(d>11) continue; let m=1e9, b=0; A.forEach((p,k)=>{ const q=Math.hypot(p.x-x,p.z-z); if(q<m){ m=q; b=k; } }); const k=d<4? 1 : 1-(d-4)/7, c=j*DEM.n+i; set.push([c,DEM.H[c]+(Y[b]-DEM.H[c])*k]); } }
  for(const [c,h] of set) DEM.H[c]=h;
}
// stromy nesmú stáť v asfalte, v záhone ani v lampe
function hpkClear(){ for(let x=150;x<=242;x+=2.5) for(let z=-628;z<=-540;z+=2.5) if(pointInPoly(x,z,HPK.pts)) artClear(x,z,2.4); const L=HPK.out, T=hpkLen(L); for(let s=1;s<T;s+=2.5){ const q=hpkAt(L,s); artClear(q.x-q.nx*3.4,q.z-q.nz*3.4,1.3); } }
// lampy na strane hradieb mieria nad plochu (stavia ich dnInitLamps)
function hpkLamps(){ return HPK_LAMPS.map(q=>{ const p=hpkPt(q), a=HPK.inn.reduce((m,o)=>Math.hypot(o.x-p.x,o.z-p.z)<Math.hypot(m.x-p.x,m.z-p.z)? o : m), t=HPK.out.reduce((m,o)=>Math.hypot(o.x-a.x,o.z-a.z)<Math.hypot(m.x-a.x,m.z-a.z)? o : m), l=Math.hypot(t.x-p.x,t.z-p.z), ax=(t.x-p.x)/l, az=(t.z-p.z)/l; return { x:p.x, z:p.z, ax, az, rx:p.x+ax*3, rz:p.z+az*3 }; }); }

// trvalky sú v zime odstrihnuté (volá zimSet)
function hpkSeason(){ if(HPK.fl) HPK.fl.visible=!ZIM.on; }
function hpkBuild(){
  const tex=artSettTex().clone(); tex.needsUpdate=true; tex.wrapS=tex.wrapT=THREE.RepeatWrapping; const Y=ROAD_Y+.012, arr=L=>L.map(p=>[p.x,p.z]);
  // obrubník a rady kociek medzi státiami; textúra má 16 kociek na 1,6 m
  const B=sqrBuf(), O=HPK.out, T=hpkLen(O), w=T/HPK_N, sh=(L,o)=>L.map((p,i)=>{ const a=L[Math.max(0,i-1)], b=L[Math.min(L.length-1,i+1)], l=Math.hypot(b.x-a.x,b.z-a.z)||1; return [p.x-(b.z-a.z)/l*o,p.z+(b.x-a.x)/l*o]; });
  sqrStrip(B,sh(O,.12),.15,.15,Y,1.6); sqrStrip(B,sh(HPK.inn,-.12),.15,.15,Y,1.6); { const a=O[0], b=HPK.inn[0]; sqrLine(B,[a.x,a.z],[b.x,b.z],.15,Y); }
  for(let k=1;k<=HPK_N;k++){ const q=hpkAt(O,Math.min(T-.01,k*w)); sqrStrip(B,[[q.x+q.nx*.2,q.z+q.nz*.2],[q.x+q.nx*2.7,q.z+q.nz*2.7],[q.x+q.nx*5.2,q.z+q.nz*5.2]],.08,.08,Y,1.6); }
  sqrFlat(B,sqrGroundMat(tex,0xffffff,4),6);
  // záhon za pásom trávy: mulč a trsy trvaliek (sivozelené listy, fialové kvety)
  const bed=[]; for(let s=T*.04;s<T*.93;s+=2){ const q=hpkAt(O,s); bed.push([q.x-q.nx*3.4,q.z-q.nz*3.4]); } const M=sqrBuf(); sqrStrip(M,bed,1.3,1.3,.05,1); sqrFlat(M,zimPatch(sqrGroundMat(null,0x5b4030,1),'G'),3);
  const r=artRnd(37), P=[], C=[], N=[], leaf=[[.36,.45,.27],[.44,.53,.38],[.30,.42,.22]], bloom=[[.50,.38,.68],[.58,.36,.62],[.45,.42,.72]], tri=(a,b,c,u,v)=>{ for(const [p,k] of [[a,u],[b,u],[c,v]]){ P.push(...p); C.push(...k); N.push(0,1,0); } };
  for(let i=0;i<(IS_TOUCH? 170 : 420);i++){ const q=hpkAt(O,T*(.05+.87*r())), o=2.3+r()*2.2, x=q.x-q.nx*o, z=q.z-q.nz*o, y=groundH(x,z)+.03, H=.45+r()*.65, g=leaf[r()*3|0], f=bloom[r()*3|0];
    for(let k=0;k<6;k++){ const a=k*1.047+r(), h=H*(.7+r()*.4), R=.16+r()*.22, ex=x+Math.cos(a)*R, ez=z+Math.sin(a)*R, c=Math.cos(a+1.57)*.09, s=Math.sin(a+1.57)*.09;
      tri([x-c,y,z-s],[x+c,y,z+s],[ex,y+h,ez],g,g); tri([ex-c*.9,y+h*.62,ez-s*.9],[ex+c*.9,y+h*.62,ez+s*.9],[ex,y+h*1.12,ez],f,f); } }
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); G.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); const fl=new THREE.Mesh(G,new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide })); fl.receiveShadow=true; fl.userData.noBatch=true; const W=new THREE.Group(); W.userData.noBatch=true; W.add(fl); scene.add(W); HPK.fl=fl; hpkSeason();
  // lavičky čelom k ploche a kamene pri rotunde
  const K={ conc:vmMat('hpkC',0xb9b6ae), wood:vmMat('hpkW',0x8a6442) }; for(const q of HPK_BENCH){ const p=hpkPt(q), a=HPK.out.reduce((m,o)=>Math.hypot(o.x-p.x,o.z-p.z)<Math.hypot(m.x-p.x,m.z-p.z)? o : m); sqrBench(p.x,p.z,Math.atan2(a.x-p.x,a.z-p.z),K); }
  const st=vmMat('hpkS',0xa39b8c,{ flatShading:true }), a=O[0], b=HPK.inn[0]; for(let i=0;i<9;i++){ const t=.05+i*.11, R=.35+r()*.4, x=a.x+(b.x-a.x)*t-1.6-r()*1.2, z=a.z+(b.z-a.z)*t-.4+r()*.8, m=new THREE.Mesh(new THREE.DodecahedronGeometry(R),st); m.position.set(x,groundH(x,z)+R*.35,z); m.rotation.set(r()*3,r()*3,0); m.scale.y=.75; m.castShadow=m.receiveShadow=true; scene.add(m); sqrSolid(sqrRect(x,z,0,R*.8,R*.8),.6,-9700-i); }
}
