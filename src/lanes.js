// ================================================================
//  Jazdné pruhy podľa OSM (data/lanes.js, tools/lanes.py): skutočná šírka vozovky, čiary medzi pruhmi, odbočovacie šípky, cyklopruhy
//  a poloha NPC v pravom pruhu. Vzhľad značenia podľa ortofota ZBGIS (Ľ. Štúra pri Lidli): medzi smermi plná čiara, medzi pruhmi
//  toho istého smeru prerušovaná, cyklopruh oddelený krátkymi čiarkami a pri križovatke zelený.
//  Odhad: šírka pruhu 3,3 m (diaľnica 3,75 m) a cyklopruhu 1,8 m – OSM ich neuvádza.
// ================================================================
'use strict';
const LANE_W=3.3, LANE_CYC=1.8;

// { n, f, b, w šírka pruhu, half polovica jazdných pruhov, hw polovica vozovky, ow, cyc, rb, nomark, tf, tb } alebo null (bežná cesta podľa triedy)
function laneInfo(r){
  if(r._ln!==undefined) return r._ln;
  if(r.id===POK.ID) return r._ln={ n:2, f:1, b:1, w:LANE_W, half:LANE_W, hw:POK.HW, ow:false, cyc:false, rb:false, nomark:false, side:true };   // pozdĺžne státie po oboch stranách (pokrok.js)
  const D=window.LEVICE_LANES && LEVICE_LANES[r.id]; if(!D || r.hw==='track' || r.hw==='busway') return r._ln=null;
  const [n,f,b,tf,tb,fl]=D, cls=HW_CLASS[r.hw]||3, ow=!b && f===n, cyc=!!(fl&1), rb=!!(fl&2), mw=r.hw==='motorway', w=mw? 3.75 : LANE_W;
  let half=n*w/2, hw;
  if(rb && n<2) hw=cls;                                                    // objazd s jedným pruhom: šírka, s ktorou počíta ostrov (roundabouts.js)
  else if(ow && n===1) hw=Math.min(cls,(RANK[r.hw]??9)<=4? 2.9 : cls);       // jednopruhový nájazd / pás
  else if(ow || n>=3) hw=half+(cyc? LANE_CYC : mw? 1.4 : .5);
  else{ hw=cls+(cyc? LANE_CYC-.3 : 0); half=cyc? hw-LANE_CYC : hw; }         // obojsmerná cesta s dvomi pruhmi: šírka podľa triedy
  return r._ln={ n, f, b, w, half, hw, ow, cyc, rb, nomark:!!(fl&4), tf, tb };
}
// polovičná šírka vozovky – používajú ju všetky moduly namiesto HW_CLASS[r.hw]
function roadHW(r){ const L=laneInfo(r); return L? L.hw : HW_CLASS[r.hw]; }
// odsadenie stredu pravého pruhu od osi cesty v smere jazdy; null = odhad podľa šírky ako doteraz
function roadLane(r){ const L=r && laneInfo(r); if(!L) return null; if(L.side) return L.w/2; if(L.ow) return L.n>1? L.half-L.w/2 : 0; return L.n>=3? L.half-L.w/2 : null; }

// koniec cesty, na ktorý priamo nadväzuje širšia (viac pruhov): posledných 16 m sa plynule rozšíri, inak by mala vozovka schod
function laneTaper(r,hw,ew,B,E,inT,hf){
  for(const rev of [false,true]){ const P=rev? r.pts.slice().reverse() : r.pts, a=P[0], b=P[1], l=Math.hypot(b.x-a.x,b.z-a.z)||1, ux=(b.x-a.x)/l, uz=(b.z-a.z)/l; if(!inT(a.x,a.z)) continue;
    let W=hw; for(const s of WORLD.roadGrid.query(a.x,a.z,[])){ if(s.road===r || !s.road || s.hw<=W+.3 || !laneInfo(s.road) && !laneInfo(r)) continue; const d0=Math.hypot(s.ax-a.x,s.az-a.z), d1=Math.hypot(s.bx-a.x,s.bz-a.z); if(Math.min(d0,d1)>.6) continue;
      const k=d0<d1? 1 : -1, m=Math.hypot(s.bx-s.ax,s.bz-s.az)||1; if(k*((s.bx-s.ax)*ux+(s.bz-s.az)*uz)/m<-.93) W=s.hw; }
    if(W<=hw+.3) continue; const Q=[a], H=[W]; let c=0; const T=16;
    for(let i=1;i<P.length && c<T;i++){ const p=P[i-1], q=P[i], L=Math.hypot(q.x-p.x,q.z-p.z), n=Math.max(1,Math.ceil(L/4)); for(let k=1;k<=n && c<T;k++){ const s=Math.min(L/n,T-c); c+=s; const t=Math.min(1,((k-1)*L/n+s)/L); Q.push({ x:p.x+(q.x-p.x)*t, z:p.z+(q.z-p.z)*t }); H.push(W+(hw-W)*Math.min(1,c/T)); } }
    if(Q.length<2) continue; if(E) addRibbon(E,Q,H.map(h=>h+ew),ROAD_Y,hf); addRibbon(B,Q,H,ROAD_Y,hf); } }

/* ---- značenie ---- */
// plocha z trojuholníkov v súradniciach (a dopredu, c vpravo) od bodu x,z v smere dx,dz
function laneTri(B,x,z,dx,dz,P,hf){ const v=P.map(([a,c])=>[x+dx*a-dz*c, z+dz*a+dx*c]), k=B.pos.length/3;
  if((v[1][0]-v[0][0])*(v[2][1]-v[0][1])-(v[1][1]-v[0][1])*(v[2][0]-v[0][0])>0) v.reverse();   // predná strana hore
  for(const p of v) B.pos.push(p[0],hf(p[0],p[1])+ROAD_Y,p[1]); B.idx.push(k,k+1,k+2); }
function laneStroke(B,x,z,dx,dz,a,b,t,hf){ const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, na=-(b[1]-a[1])/l*t, nc=(b[0]-a[0])/l*t;
  const p=[a[0]+na,a[1]+nc], q=[a[0]-na,a[1]-nc], r=[b[0]+na,b[1]+nc], s=[b[0]-na,b[1]-nc]; laneTri(B,x,z,dx,dz,[p,q,r],hf); laneTri(B,x,z,dx,dz,[q,s,r],hf); }
function laneArrow(B,x,z,dx,dz,kind,hf){
  if(kind.includes('s')){ laneStroke(B,x,z,dx,dz,[-2.2,0],[.9,0],.09,hf); laneTri(B,x,z,dx,dz,[[.8,-.36],[.8,.36],[2.3,0]],hf); }
  for(const [k,s] of [['l',-1],['r',1]]) if(kind.includes(k)){ const a=kind.includes('s')? -1.3 : .1; if(a>0) laneStroke(B,x,z,dx,dz,[-2.2,0],[a+.05,0],.09,hf);
    laneStroke(B,x,z,dx,dz,[a,0],[a+.75,s*.5],.09,hf); laneTri(B,x,z,dx,dz,[[a+1.15,s*.3],[a+.35,s*.75],[a+1.35,s*1.1]],hf); } }
// čiary, šípky a cyklopruhy jednej cesty; false = cesta nemá údaje (stredovú čiaru kreslí scene.js podľa triedy)
function laneMarks(r, marks, green, inT, nearXing, hf){
  const L=laneInfo(r), rank=RANK[r.hw]??5; if(!L) return false;
  if(L.side){ pokMarks(marks,inT,(x,z)=>nearXing(x,z,4),hf); return true; }
  if(L.nomark || L.rb && L.n<2 || L.n<2) return true;                        // jeden pruh: žiadna čiara v strede
  if(!L.ow && L.n===2 && !L.cyc) return false;
  const q=[], crossed=(x,z,dx,dz)=>{ q.length=0; WORLD.roadGrid.query(x,z,q); return q.some(s=>{ if(s.road===r || s.rank>7) return false; const l=Math.hypot(s.bx-s.ax,s.bz-s.az)||1;
    return Math.abs((s.bx-s.ax)*dx+(s.bz-s.az)*dz)/l<.75 && pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw+1; }); };
  const line=(o,period,hl,t)=>walkPolyline(r.pts,period,period/2,(x,z,dx,dz)=>{ if(!inT(x,z) || nearXing(x,z,L.hw+2) && nearXingAxis(x,z,dx,dz) || crossed(x,z,dx,dz)) return; addQuad(marks,x-dz*o,z+dx*o,dx,dz,hl,t,ROAD_Y,hf); });
  // prechod pre chodcov leží na osi: čiara sa preruší len v jeho páse (±3,6 m pozdĺž cesty)
  function nearXingAxis(x,z,dx,dz){ return WORLD.xingGrid.query(x,z,[]).some(c=>Math.abs((c.x-x)*dx+(c.z-z)*dz)<3.6 && Math.abs(-(c.x-x)*dz+(c.z-z)*dx)<L.hw); }
  if(L.ow || L.n>=3) for(let k=1;k<L.n;k++){ const o=-L.half+k*L.w; if(!L.ow && L.f && k===L.b) line(o,3,1.52,.07); else line(o,r.hw==='motorway'? 12 : 6,r.hw==='motorway'? 3 : 1.5,.07); }
  else if(rank<=4) line(0,9,1.5,.1);
  if(L.cyc){ for(const s of [-1,1]) line(s*(L.half+.12),1.1,.28,.13);
    let len=0; for(let i=1;i<r.pts.length;i++) len+=Math.hypot(r.pts[i].x-r.pts[i-1].x,r.pts[i].z-r.pts[i-1].z); let at=0;                // zelený povrch pri koncoch úseku (križovatky)
    walkPolyline(r.pts,2,1,(x,z,dx,dz)=>{ at+=2; if(Math.min(at,len-at)>16 || !inT(x,z)) return; for(const s of [-1,1]) addQuad(green,x-dz*s*(L.half+LANE_CYC/2+.1),z+dx*s*(L.half+LANE_CYC/2+.1),dx,dz,1.02,LANE_CYC/2-.12,ROAD_Y,hf); }); }
  // odbočovacie šípky pred koncom úseku, dve za sebou
  const arrows=(t,rev)=>{ const pts=rev? r.pts.slice().reverse() : r.pts, ls=t.split('|'); let len=0; for(let i=1;i<pts.length;i++) len+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);
    for(const back of [13,33]){ if(len-back<5) break; let s=len-back; for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], l=Math.hypot(b.x-a.x,b.z-a.z); if(s>l){ s-=l; continue; }
      const dx=(b.x-a.x)/l, dz=(b.z-a.z)/l, x=a.x+dx*s, z=a.z+dz*s; if(inT(x,z) && !crossed(x,z,dx,dz)) ls.forEach((k,j)=>{ if(!k) return;
        const o= L.ow? -L.half+(j+.5)*L.w : rev? (L.half-L.b*L.w)+(j+.5)*L.w : (L.b*L.w-L.half)+(j+.5)*L.w; laneArrow(marks,x-dz*o,z+dx*o,dx,dz,k,hf); }); break; } } };
  if(L.tf) arrows(L.tf,false); if(L.tb) arrows(L.tb,true);
  return true;
}
