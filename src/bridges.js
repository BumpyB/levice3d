'use strict';
// Levice 3D – mosty a nadjazdy
/* --- mosty a nadjazdy: DMR je terén bez mostov → mostovka ide priamo medzi koncami mosta --- */
function prepareBridges(){
  const W=WORLD; W.bridges=[]; W.bridgeGrid=makeGrid(40); W.ramps=[];
  const items=[...W.roads.filter(r=>r.bridge).map(r=>({ r, hw:roadHW(r)||3, rail:false })),
               ...W.rails.filter(r=>r.bridge).map(r=>({ r, hw:2.6, rail:true }))];
  if(!items.length) return;
  for(const it of items){   // os mosta s bodmi každých 5 m (výškový profil sa počíta v bodoch)
    const P=[it.r.pts[0]];
    for(let i=1;i<it.r.pts.length;i++){ const a=it.r.pts[i-1], b=it.r.pts[i], n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/5));
      for(let k=1;k<=n;k++) P.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); }
    it.r.pts=P;
  }
  const endsOf=r=>[r.pts[0], r.pts[r.pts.length-1]];
  const touch=(a,b)=>endsOf(a.r).some(p=>endsOf(b.r).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.5));
  const par=items.map((_,i)=>i), find=i=>par[i]===i? i : (par[i]=find(par[i]));
  for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++) if(touch(items[i],items[j])) par[find(i)]=find(j);
  const comps=new Map(); items.forEach((it,i)=>{ const c=find(i); if(!comps.has(c)) comps.set(c,[]); comps.get(c).push(it); });
  for(const r of W.roads) r._p0=r.pts;   // pôvodné poradie bodov (smer jednosmerky z OSM) – nájazdy ho môžu otočiť
  const C=[];
  for(const list of comps.values()){
    // konce mosta: konce úsekov, ktoré nenadväzujú na iný úsek toho istého mosta (tam je násyp / breh)
    const ends=[];
    for(const it of list) for(const p of endsOf(it.r))
      if(!list.some(o=>o!==it && endsOf(o.r).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.5))) ends.push({ x:p.x, z:p.z, h:groundH(p.x,p.z) });
    if(!ends.length) for(const it of list) ends.push({ x:it.r.pts[0].x, z:it.r.pts[0].z, h:groundH(it.r.pts[0].x,it.r.pts[0].z) });
    // nadjazd: nad železnicou musí byť mostovka ~7,2 m (podjazdná výška 6,3 m + doska), nad cestou 5,6 m;
    // DMR mostné rampy na pilieroch neobsahuje → výška z prekážok pod mostom
    const req=[], nearEnd=(x,z)=>ends.some(e=>Math.hypot(x-e.x,z-e.z)<6);
    for(const it of list){ if(it.rail) continue;
      for(let i=1;i<it.r.pts.length;i++){ const a=it.r.pts[i-1], b=it.r.pts[i], L=Math.hypot(b.x-a.x,b.z-a.z);
        for(let t=0;t<=L;t+=3){ const x=a.x+(b.x-a.x)*t/L, z=a.z+(b.z-a.z)*t/L; if(nearEnd(x,z)) continue;
          // koľaje pod mostom (stačí blízkosť – trať v OSM často končí tesne pri moste)
          if(W.rails.some(rr=>!rr.bridge && rr.pts.some((q,k)=>k && pointSegDist(x,z,rr.pts[k-1].x,rr.pts[k-1].z,q.x,q.z)<4))) req.push({ x, z, h:groundH(x,z)+7.2 });
          else if(W.roadGrid.query(x,z,[]).some(q=>!(q.road&&q.road.bridge) && pointSegDist(x,z,q.ax,q.az,q.bx,q.bz)<q.hw)) req.push({ x, z, h:groundH(x,z)+5.6 });
        } } }
    C.push({ list, ends, req, path:bridgePath(list,endsOf), roadOnly:list.every(it=>!it.rail),
             half:Math.max(...list.map(it=>it.rail? 3 : it.hw+1.6)) });
  }
  // cestné mosty + priľahlé cesty (nájazdy) → jeden plynulý pozdĺžny profil; terén pri nájazdoch sa doň zarovná
  ruralBridgeEmbankments(C);   // okolie: násypy pri koncoch mostov (DEM 25 m ich nemá → mostovka by padala do údolia)
  const chains=rampChains(C);
  bridgeRoadsKeepDir(W);
  if(chains.length) reindexRoads();
  shapeTerrain(chains);
  // konce nájazdov (na ne musí mostovka nadviazať presne)
  const rampEnds=makeGrid(20); for(const ch of chains) for(const r of ch.ramps) for(const k of [0,r.pts.length-1]) rampEnds.add(r.pts[k].x,r.pts[k].z,{ r, k });
  for(const c of C){
    const { list, ends, req }=c;
    const deckIDW=(x,z)=>{ let sw=0, sh=0, h=-1e9;
      for(const e of ends){ const d=Math.hypot(x-e.x,z-e.z); if(d<.05){ h=e.h; break; } sw+=1/(d*d); sh+=e.h/(d*d); }
      if(h<-1e8) h=sh/sw;
      let need=-1e9; for(const q of req) need=Math.max(need, q.h-.05*Math.hypot(x-q.x,z-q.z));
      let cap=1e9;   for(const e of ends) cap=Math.min(cap, e.h+.05*Math.hypot(x-e.x,z-e.z));
      return Math.max(h, Math.min(need,cap), groundH(x,z)); };
    // most mimo reťaze (železničný, rozvetvený): hladký profil len po dĺžke mosta, konce na teréne
    if(!c.inChain && c.path){
      const P=c.path.pts, n=P.length, S=[0]; for(let i=1;i<n;i++) S.push(S[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
      const lo=P.map((p,i)=>bridgeLow(c, P, i));
      lo[0]=groundH(P[0].x,P[0].z); lo[n-1]=groundH(P[n-1].x,P[n-1].z);
      const h=upperHull(S, lo);
      for(let pass=0;pass<6;pass++){ const g=h.slice(); for(let i=1;i<n-1;i++){ let sw=0, sv=0;
          for(let j=Math.max(0,i-4);j<=Math.min(n-1,i+4);j++){ sw++; sv+=g[j]; } h[i]=Math.max(lo[i], sv/sw); } h[0]=lo[0]; h[n-1]=lo[n-1]; }
      c.path.write(h);
    }
    const B={ items:list, ends }; W.bridges.push(B); c.B=B;
    for(const it of list){
      const r=it.r; if(!r.deckH) r.deckH=r.pts.map(p=>deckIDW(p.x,p.z)); r.bridgeObj=B;
      if(!it.rail){ const m=r.pts[r.pts.length>>1]; if(!inCity(m.x,m.z,60)) ruralDeckProfile(c, r, rampEnds); }
      for(let i=0;i<r.pts.length-1;i++){
        const a=r.pts[i], b=r.pts[i+1], sg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, ha:r.deckH[i], hb:r.deckH[i+1], hw:it.hw, rail:it.rail, B };
        const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/15));
        for(let k=0;k<=n;k++) W.bridgeGrid.add(a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, sg);
      }
    }
  }
  // nájazdy: výška vozovky z profilu (auto, autobusy aj chodci idú po nej, nie po zvlnenom teréne)
  for(const ch of chains) for(const r of ch.ramps){
    const B=ch.comps[0].B, hw=roadHW(r)||3; r.bridgeObj=B; W.ramps.push(r);
    for(let i=0;i<r.pts.length-1;i++){
      const a=r.pts[i], b=r.pts[i+1], sg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, ha:r.deckH[i], hb:r.deckH[i+1], hw, rail:false, ramp:true, B };
      const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/15));
      for(let k=0;k<=n;k++) W.bridgeGrid.add(a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, sg);
    }
  }
  console.log('Mosty: '+W.bridges.length+' ('+items.length+' úsekov), plynulých nájazdov '+W.ramps.length+' v '+chains.length+' líniách, max. výška nad terénom '+
    Math.max(...items.flatMap(it=>it.r.pts.map((p,i)=>it.r.deckH[i]-groundH(p.x,p.z)))).toFixed(1)+' m');
}
// mostovka mosta mimo mesta: konce = nájazd (ak je), inak výška cesty tesne za mostom (aspoň terén pod koncom), medzi nimi priamka
// zdvihnutá nad spodnú hranicu (terén pod mostom, podjazdná výška) hornou obálkou a vyhladená – bez schodu na konci (IDW dával
// rovinu s prudkým zlomom pri konci)
function ruralDeckProfile(c, r, rampEnds){
  const P=r.pts, n=P.length; if(n<2) return;
  const attached=p=>rampEnds? rampEnds.query(p.x,p.z,[]).find(o=>Math.hypot(o.r.pts[o.k].x-p.x,o.r.pts[o.k].z-p.z)<1.5) : null;
  // nájazd pri konci mosta zdvihnúť na novú výšku konca (plynulo na 30 m), aby nebol schod
  const liftRamp=(o,hNew)=>{ const R=o.r, d0=R.deckH[o.k], dh=hNew-d0; if(dh<=.02) return;
    let acc=0; const idx=o.k? [...R.pts.keys()].reverse() : [...R.pts.keys()];
    idx.forEach((i,j)=>{ if(j) acc+=Math.hypot(R.pts[i].x-R.pts[idx[j-1]].x,R.pts[i].z-R.pts[idx[j-1]].z); if(acc<30){ const t=acc/30; R.deckH[i]+=dh*(1-t*t*(3-2*t)); } }); };
  const out=(a,b)=>{ const l=Math.hypot(a.x-b.x,a.z-b.z)||1, x=a.x+(a.x-b.x)/l*4, z=a.z+(a.z-b.z)/l*4, nr=nearestRoad(x,z);
    return nr && nr.d<8 && nr.seg.road && nr.seg.road.deckH && nr.seg.road!==r? deckAtRoad(nr.seg.road,x,z) : groundH(x,z); };
  const S=[0]; for(let i=1;i<n;i++) S.push(S[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
  // spodná hranica: terén v osi (+0,15 m) a podjazdná výška; bočný sklon hrubého DEM 25 m sa neráta (dvíhal by most nad cestu za ním)
  const lo=P.map(p=>{ let h=groundH(p.x,p.z)+.15; for(const q of c.req) if(Math.hypot(q.x-p.x,q.z-p.z)<3.5) h=Math.max(h,q.h); return h; }), aA=attached(P[0]), aB=attached(P[n-1]);
  // koniec: aspoň spodná hranica mosta pri konci (bez skoku dole k terénu); pripojený nájazd sa zdvihne k nemu
  const hA= aA? Math.max(r.deckH[0], lo[Math.min(1,n-1)]-.3) : Math.max(groundH(P[0].x,P[0].z), out(P[0],P[1]));
  const hB= aB? Math.max(r.deckH[n-1], lo[Math.max(0,n-2)]-.3) : Math.max(groundH(P[n-1].x,P[n-1].z), out(P[n-1],P[n-2]));
  if(aA) liftRamp(aA,hA); if(aB) liftRamp(aB,hB);
  lo[0]=hA; lo[n-1]=hB;
  const hull=upperHull(S, lo);
  const h=S.map((s2,i)=>Math.max(hA+(hB-hA)*s2/(S[n-1]||1), hull[i]));   // horná obálka je konkávna → bez priehlbín aj bez zubov
  r.deckH=h;
}
// najnižšia povolená výška mostovky v bode i osi P: terén pod celou šírkou mosta + prekážky pod mostom
function bridgeLow(c, P, i){
  const n=P.length, p=P[i], q=P[Math.min(n-1,i+1)], o=P[Math.max(0,i-1)], l=Math.hypot(q.x-o.x,q.z-o.z)||1, nx=-(q.z-o.z)/l, nz=(q.x-o.x)/l;
  let h=-1e9; for(const f of [-1,-.5,0,.5,1]) h=Math.max(h, groundH(p.x+nx*c.half*f, p.z+nz*c.half*f)+.15);
  for(const q2 of c.req) if(Math.hypot(q2.x-p.x,q2.z-p.z)<3.5) h=Math.max(h,q2.h);
  return h;
}
// horná konvexná obálka bodov (S, lo) – lineárne medzi vrcholmi obálky
function upperHull(S, lo){
  const n=S.length, hull=[];
  for(let i=0;i<n;i++){ while(hull.length>=2){ const o=hull[hull.length-2], q=hull[hull.length-1];
      if((S[q]-S[o])*(lo[i]-lo[o])-(lo[q]-lo[o])*(S[i]-S[o])>=0) hull.pop(); else break; } hull.push(i); }
  const h=new Array(n);
  for(let k=0;k<hull.length-1;k++){ const i0=hull[k], i1=hull[k+1];
    for(let i=i0;i<=i1;i++) h[i]=lo[i0]+(lo[i1]-lo[i0])*(S[i1]>S[i0]? (S[i]-S[i0])/(S[i1]-S[i0]) : 0); }
  if(n===1) h[0]=lo[0];
  return h;
}
const RAMP_LEN=45;   // dĺžka nájazdu na každej strane mosta (m)
// most → reťaz: nájazd · most (· cesta · ďalší most …) · nájazd; dlhšie cesty sa na konci nájazdu rozdelia
// mimo mesta je terén z hrubého DEM (25 m) bez násypov: konce mosta ležia v údolí a mostovka/nájazd by kopírovali jeho dno.
// Pre každý cestný most mimo mesta: profil terénu po osi mosta predĺženej o 100 m na oboch koncoch; priehlbiny pri koncoch
// (vyšší terén na oboch stranách) sa vyplnia so sklonom 5 % – terén okolia pod predĺžením (nie pod mostom) sa zdvihne.
// nájazdy a zvyšky ciest za nimi majú body v poradí línie mosta – vráti im pôvodný smer cesty (jednosmerky, oneway.js)
function bridgeRoadsKeepDir(W){
  for(const r of W.roads){ const P0=r._p0; r._p0=undefined; if(!P0 || r.pts===P0 || r.pts.length<2) continue;
    const m=Math.max(1,r.pts.length>>1), a=r.pts[m-1], b=r.pts[m], mx=(a.x+b.x)/2, mz=(a.z+b.z)/2;
    let bd=1e18, dot=0; for(let i=1;i<P0.length;i++){ const d=pointSegDist(mx,mz,P0[i-1].x,P0[i-1].z,P0[i].x,P0[i].z);
      if(d<bd){ bd=d; dot=(b.x-a.x)*(P0[i].x-P0[i-1].x)+(b.z-a.z)*(P0[i].z-P0[i-1].z); } }
    if(dot<0){ r.pts=r.pts.slice().reverse(); if(r.deckH) r.deckH=r.deckH.slice().reverse(); r.len=r.pts.reduce((t,p,i)=>i? t+Math.hypot(p.x-r.pts[i-1].x,p.z-r.pts[i-1].z) : 0, 0); delete r._dp; } }
}
// výška terénu pod cestami a koľajami (volá main.js po waterPrepare, pred prepareBridges):
//  - mesto (DMR 5.0, 8 m): DMR má pod vozovkou šum (zlomy sklonu o 10–18 % každých pár metrov – Turecký rad, SNP), auto po ňom skákalo.
//    Pod každou cestou sa uzly buniek nastavia na výšku osi vyhladenú pozdĺž cesty (±20 m) + vyhladený priečny sklon × odstup od osi.
//  - okolie (Terrarium, 25 m): ruralRoadFit() nižšie.
// V meste sa uzol nemení, ak je pod ním iná cesta v inej výške (> 1,5 m; spojka do kopca medzi dvoma ulicami), vo vode, do 45 m od mosta
// (nájazdy rieši shapeTerrain / ruralBridgeEmbankments). Prehľad v WORLD.shelves.
// Výsledok je predpočítaný v data/terrain-fit.js (tools/terrain_fit.js, zmeny výšok uzlov v cm). fitKey() je odtlačok všetkého, z čoho sa ráta –
// ciest, tratí, vôd, terénu aj zdrojového kódu; keď nesedí, dáta sú zastarané a hra si terén spočíta sama (len dlhšie načítanie).
const FIT={ ok:false, d:null, key:'', rec:null };
function fitKey(){
  const W=WORLD; let a=2166136261, b=5381; const add=v=>{ v|=0; a=Math.imul(a^v,16777619); b=(Math.imul(b,33)+v)|0; }, str=s=>{ s=String(s??''); for(let i=0;i<s.length;i++) add(s.charCodeAt(i)); add(-7); };
  const pts=P=>{ add(P.length); for(const p of P){ add(Math.round(p.x*100)); add(Math.round(p.z*100)); } };
  for(const r of W.roads){ pts(r.pts); str(r.hw); add(r.bridge? 1 : 0); add(Math.round((roadHW(r)||0)*1000)); add(r.layer||0); } for(const r of W.rails){ pts(r.pts); add(r.bridge? 1 : 0); add(r.layer||0); }
  for(const w of W.waters){ pts(w.pts); add(Math.round(waterHW(w)*1000)); } for(const w of W.waterAreas) pts(w.pts);
  for(const H of [DEM.H,RDEM.H]) if(H){ add(H.length); for(let i=0;i<H.length;i++) add(Math.round(H[i]*100)); }
  for(const f of [roadTerrainShape,ruralRoadFit,ruralBridgeEmbankments,prepareBridges,rampChains,ruralDeckProfile,bridgePath,groundH,regionH,inCity,nearestRoad,hbLevel2]) str(f); str(JSON.stringify(RFIT));
  return (a>>>0).toString(16)+'-'+(b>>>0).toString(16);
}
async function fitPrepare(){
  const D=window.LEVICE_TERRAIN_FIT; window.LEVICE_TERRAIN_FIT=null; FIT.ok=false; if(!DEM.ok || !RDEM.ok || (!D && !FIT.rec)) return;
  FIT.key=fitKey(); if(!D || FIT.rec) return; if(D.key!==FIT.key){ console.warn('data/terrain-fit.js je zastaraný – terén pod cestami sa počíta pri štarte (tools/terrain_fit.js)'); return; }
  try{ const u=new Uint8Array(await gunzipB64(D.b64)); let p=0; const num=()=>{ let v=0, m=1, c; do{ c=u[p++]; v+=(c&127)*m; m*=128; } while(c>127); return v; };
    FIT.d=D.n.map(n=>{ const ix=new Int32Array(n), dh=new Int16Array(n); let i=0; for(let k=0;k<n;k++) ix[k]=i+=num(); for(let k=0;k<n;k++){ const v=num(); dh[k]=v&1? -(v+1)/2 : v/2; } return [ix,dh]; }); FIT.ok=true; }
  catch(e){ console.warn('terrain-fit',e); }
}
function fitApply(k,H){ const [ix,dh]=FIT.d[k]; for(let i=0;i<ix.length;i++) H[ix[i]]+=dh[i]/100; }
function roadTerrainShape(){
  const W=WORLD, t0=performance.now();
  if(FIT.ok){ fitApply(0,DEM.H); fitApply(1,RDEM.H); W.shelves={ hotove:true, ms:Math.round(performance.now()-t0) }; return; }
  const wat=[]; for(const w of W.waters) for(let i=1;i<w.pts.length;i++) { const a=w.pts[i-1], b=w.pts[i], r=waterHW(w)+1; wat.push({ a, b, r, x0:Math.min(a.x,b.x)-r, x1:Math.max(a.x,b.x)+r, z0:Math.min(a.z,b.z)-r, z1:Math.max(a.z,b.z)+r }); }
  const watGrid=makeGrid(60); for(const q of wat){ const n=Math.max(1,Math.ceil(Math.hypot(q.b.x-q.a.x,q.b.z-q.a.z)/30)); for(let k=0;k<=n;k++) watGrid.add(q.a.x+(q.b.x-q.a.x)*k/n, q.a.z+(q.b.z-q.a.z)*k/n, q); }
  const areaGrid=makeGrid(200); for(const a of W.waterAreas){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of a.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
    a._bb=[x0-2,x1+2,z0-2,z1+2]; { const n=a.pts.length, B=a._eb=Array.from({ length:Math.floor((z1-z0+4)/20)+1 },()=>[]);      // hrany v pásoch 20 m podľa z (s okrajom 2 m)
      for(let i=0;i<n;i++){ const p=a.pts[i], q=a.pts[(i+1)%n]; for(let k=Math.floor((Math.min(p.z,q.z)-z0)/20);k<=Math.floor((Math.max(p.z,q.z)-z0+4)/20);k++) B[k].push(p,q); } }
    for(let x=x0;x<x1+200;x+=200) for(let z=z0;z<z1+200;z+=200) areaGrid.add(Math.min(x,x1),Math.min(z,z1),a); }
  const nearWater=(x,z)=>{ for(const q of watGrid.area(x,z)) if(x>q.x0 && x<q.x1 && z>q.z0 && z<q.z1 && pointSegDist(x,z,q.a.x,q.a.z,q.b.x,q.b.z)<q.r) return true;
    for(const a of areaGrid.area(x,z)){ const b=a._bb; if(x<b[0]||x>b[1]||z<b[2]||z>b[3]) continue;      // vnútri plochy alebo do 2 m od brehu
      const E=a._eb[Math.floor((z-b[2])/20)]; if(!E) continue; let inside=false;
      for(let i=0;i<E.length;i+=2){ const p=E[i], q=E[i+1]; if((p.z>z)!==(q.z>z) && x<(q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x) inside=!inside;
        if(x>Math.min(p.x,q.x)-2 && x<Math.max(p.x,q.x)+2 && pointSegDist(x,z,p.x,p.z,q.x,q.z)<2) return true; }
      if(inside) return true; }
    return false; };
  const brSegs=[]; for(const r of [...W.roads, ...W.rails]) if(r.bridge) for(let i=1;i<r.pts.length;i++) brSegs.push([r.pts[i-1],r.pts[i]]);
  const brGrid=makeGrid(80); for(const [a,b] of brSegs){ const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/40)); for(let k=0;k<=n;k++) brGrid.add(a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, [a,b]); }
  const nearBridge=(x,z)=>brGrid.area(x,z).some(([a,b])=>pointSegDist(x,z,a.x,a.z,b.x,b.z)<45);
  const lines=[...W.roads, ...W.rails.map(q=>({ rail:q }))];                  // aj železnice – súbežná trať by inak ostala na novom svahu
  const grids=[];
  if(DEM.ok) grids.push({ name:'mesto', H:DEM.H, nx:DEM.n, nz:DEM.n, x0:DEM.x0, z0:DEM.z0, S:DEM.step, ds:2.5, win:20, all:true, own:(x,z)=>inCity(x,z,-DEM.step) });
  W.shelves={};
  for(const G of grids){
    const S=G.S, cand=new Map();   // uzol → { best: najbližšia zarovnávajúca cesta, E: [cesta, výška, …] všetkých ciest nad bunkou }
    let roads=0;
    for(const r of lines){
      const rr=r.rail||r; if(rr.bridge || r.hw==='track' || rr.pts.length<2) continue;
      const hw=r.rail? 2.6 : roadHW(r)||3, P=rr.pts;
      // vzorky po ds: poloha, smer, výška osi
      const X=[], Z=[], NX=[], NZ=[], H=[];
      for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<1e-3) continue; const n=Math.max(1,Math.ceil(L/G.ds));
        for(let k=(X.length? 1 : 0);k<=n;k++){ const t=k/n, x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t; X.push(x); Z.push(z); NX.push(-(b.z-a.z)/L); NZ.push((b.x-a.x)/L); H.push(groundH(x,z)); } }
      const N=X.length; if(N<2) continue;
      if(!X.some((x,k)=>G.own(x,Z[k]))) continue;
      const K=Math.max(1,Math.round(G.win/G.ds));
      const smooth=A=>A.map((h,k)=>{ let s=0, w=0; for(let j=Math.max(0,k-K);j<=Math.min(N-1,k+K);j++){ const q=1-Math.abs(j-k)/(K+1); s+=A[j]*q; w+=q; } return s/w; });   // trojuholníkové okno ±win
      const T=smooth(H), o=hw+1;
      // mesto: priečny sklon sa zachová (vyhladený) – na strmej ulici by vodorovná polička spravila terasu so schodom až 5 m
      const GX=G.all? smooth(X.map((x,k)=>(groundH(x+NX[k]*o,Z[k]+NZ[k]*o)-groundH(x-NX[k]*o,Z[k]-NZ[k]*o))/(2*o))) : null;
      let any=false;
      for(let k=0;k<N;k++){ const x=X[k], z=Z[k]; if(!G.own(x,z)) continue;
        // okolie: naprieč rovina → vzorka len stráži výšku (iná cesta nesmie terén pod ňou posunúť); mesto: vyhladzuje sa všade
        let act=!nearBridge(x,z);
        if(act && !G.all){ const hl=groundH(x+NX[k]*o,z+NZ[k]*o), hr=groundH(x-NX[k]*o,z-NZ[k]*o); act=!(Math.abs(hl-hr)<.5 && Math.abs(H[k]-(hl+hr)/2)<.25); }
        for(let f=-o;f<=o+.01;f+=act? o/3 : o){ const px=x+NX[k]*f, pz=z+NZ[k]*f, ci=Math.floor((px-G.x0)/S), cj=Math.floor((pz-G.z0)/S);   // bunky mriežky pod vozovkou → ich 4 uzly
          for(const [di,dj] of [[0,0],[1,0],[0,1],[1,1]]){ const i=ci+di, j=cj+dj; if(i<0||j<0||i>=G.nx||j>=G.nz) continue;
            const v=j*G.nx+i, nx=G.x0+i*S, nz=G.z0+j*S, d=Math.hypot(nx-x,nz-z);
            let c=cand.get(v); if(!c){ c={ x:nx, z:nz, best:null, E:[] }; cand.set(v,c); }
            const lat=GX? Math.max(-o-S,Math.min(o+S,(nx-x)*NX[k]+(nz-z)*NZ[k])) : 0, t=act? T[k]+(GX? GX[k]*lat : 0) : H[k]; c.E.push(rr,t);
            if(act && (!c.best || d<c.best.d)) c.best={ t, d, r:rr }; } }
        if(act) any=true; }
      if(any) roads++;
    }
    let n=0, n2=0, n5=0, sum=0; const big=[];
    for(const [v,c] of cand){
      const B=c.best; if(!B || !G.own(c.x,c.z)) continue;
      let clash=false; for(let e=0;e<c.E.length && !clash;e+=2) if(c.E[e]!==B.r && Math.abs(c.E[e+1]-B.t)>1.5) clash=true;
      if(clash || nearWater(c.x,c.z)) continue;                                  // uzol pod inou cestou v inej výške (spojka do kopca, súbežná cesta) – inak schod
      const dh=B.t-G.H[v]; G.H[v]=B.t; n++; sum+=Math.abs(dh);
      if(Math.abs(dh)>2) n2++; if(Math.abs(dh)>5){ n5++; big.push([+dh.toFixed(1),c.x,c.z]); } }
    big.sort((p,q)=>Math.abs(q[0])-Math.abs(p[0]));
    W.shelves[G.name]={ roads, nodes:n, meanDh:+(sum/Math.max(1,n)).toFixed(2), over2m:n2, over5m:n5, big:big.slice(0,8) };   // prehľad pre ladenie
  }
  W._fit={ lines, nearWater }; ruralRoadFit(lines, nearWater);   // druhýkrát pri mostoch (ruralBridgeEmbankments)
  W.shelves.ms=Math.round(performance.now()-t0);
}
// okolie: výšky uzlov terénu (mriežka 25 m) pod všetkými cestami a traťami naraz – najmenšie štvorce (združené gradienty).
// Predtým dostal uzol výšku najbližšej cesty a uzly vo vode sa nemenili: cesta mala pozdĺžne hrbole a pri Hrone (Tlmače – Kozárovce)
// prepad 3,8 m, lebo jej uzol ležal v koryte. Teraz sa hľadajú zmeny uzlov d, pri ktorých má os vozovky čo najmenší zlom sklonu (vzorky
// po 8 m, aj cez hranice úsekov OSM) a naprieč rovinu, a pritom ostáva blízko pôvodného terénu. Vzorka pri vode výšku nestráži (terén je
// tam umelo vyhĺbený korytom); uzol vo vode sa mení neochotnejšie, aby cesta nezakryla viac hladiny, než treba.
const RFIT={ ds:8, cross:{ main:.9, road:.6 }, keep:{ main:.03, road:.05, serv:.09 }, node:.012, wet:.06, it:70 };
// br = druhý výpočet len pri mostoch: { near(x,z), under(x,z,r), T: ciele nájazdov [{ x, z, h }], name }
function ruralRoadFit(lines, nearWater, br){
  const R=typeof RDEM!=='undefined' && RDEM.ok? RDEM : null; if(!R) return; const S=R.step, Hh=R.H, F=RFIT, id=new Int32Array(R.nx*R.nz).fill(-2), nodes=[];
  const own=(x,z)=>!inCity(x,z,S*2) && (!br || br.near(x,z)) && x>R.x0+S && z>R.z0+S && x<R.x0+(R.nx-2)*S && z<R.z0+(R.nz-2)*S;
  const I=[], V=[], P=[0], B=[];   // riedke riadky: indexy uzlov, váhy, začiatky, pravá strana
  const nodeOf=(i,j)=>{ const v=j*R.nx+i; let q=id[v]; if(q===-2){ const x=R.x0+i*S, z=R.z0+j*S; q= own(x,z)? nodes.length : -1; id[v]=q; if(q>=0) nodes.push({ v, x, z }); } return q; };
  // príspevok výšky v bode (x,z) s váhou w do rozpísaného riadku; rovnaké trojuholníky ako regionH
  let rhs=0; const put=(x,z,w)=>{ const fx=(x-R.x0)/S, fz=(z-R.z0)/S, i=Math.floor(fx), j=Math.floor(fz), u=fx-i, v=fz-j;
    if(u+v<=1){ put1(i,j,1-u-v,w); put1(i+1,j,u,w); put1(i,j+1,v,w); } else { put1(i+1,j+1,u+v-1,w); put1(i,j+1,1-u,w); put1(i+1,j,1-v,w); } };
  const put1=(a,b,c,w)=>{ if(a<0||b<0||a>=R.nx||b>=R.nz) return; const q=nodeOf(a,b); rhs-=w*c*Hh[b*R.nx+a]; if(q>=0 && c>1e-6){ I.push(q); V.push(w*c); } };
  const end=zero=>{ B.push(zero? 0 : rhs); P.push(I.length); rhs=0; };
  const ends=makeGrid(20); for(const r of lines){ const q=(r.rail||r).pts, n=q.length-1; if(r.hw==='track' || n<1) continue; ends.add(q[0].x,q[0].z,{ r, e:0 }); ends.add(q[n].x,q[n].z,{ r, e:n }); }
  const at=(Q,s,rev)=>{ let k=rev? Q.length-1 : 0; const st=rev? -1 : 1; for(;;){ const a=Q[k], b=Q[k+st]; if(!b) return null; const L=Math.hypot(b.x-a.x,b.z-a.z); if(s<=L && L>0) return { x:a.x+(b.x-a.x)*s/L, z:a.z+(b.z-a.z)*s/L }; s-=L; k+=st; } };
  let roads=0; for(const r of lines){ const rr=r.rail||r, Q=rr.pts; if(rr.bridge || r.hw==='track' || Q.length<2 || !Q.some(p=>own(p.x,p.z))) continue;
    const main=r.rail || RANK[r.hw]<=4, w= main? 1 : r.hw==='service'? .4 : .7, cr=w*(main? F.cross.main : F.cross.road), keep= main? F.keep.main : r.hw==='service'? F.keep.serv : F.keep.road, o=(r.rail? 2.6 : roadHW(r)||3)+.5;
    const X=[], cum=[0]; for(let i=1;i<Q.length;i++) cum.push(cum[i-1]+Math.hypot(Q[i].x-Q[i-1].x,Q[i].z-Q[i-1].z)); const len=cum[Q.length-1]; if(len<2) continue; const n=Math.max(1,Math.round(len/F.ds)), ds=len/n;
    for(let k=0,i=1;k<=n;k++){ const s=Math.min(len,k*ds); while(i<Q.length-1 && cum[i]<s) i++; const a=Q[i-1], b=Q[i], L=cum[i]-cum[i-1]||1, t=(s-cum[i-1])/L; X.push({ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, nx:-(b.z-a.z)/L, nz:(b.x-a.x)/L }); }
    // pokračovanie za koncom úseku (tá istá cesta je v OSM rozdelená na veľa kusov): dve vzorky z najrovnejšej nadväzujúcej cesty
    const more=(p,ux,uz)=>{ let best=null; for(const { r:o2, e } of ends.query(p.x,p.z,[])){ const q=o2.rail||o2; if(q===rr || !!o2.rail!==!!r.rail) continue; const E=q.pts[e]; if(Math.hypot(E.x-p.x,E.z-p.z)>1) continue; const c=at(q.pts,ds,e>0); if(!c) continue; const d=((c.x-p.x)*ux+(c.z-p.z)*uz)/ds; if(d>.7 && (!best || d>best.d)) best={ d, c, c2:at(q.pts,2*ds,e>0), br:q.bridge }; } return best && !best.br? [best.c,best.c2].filter(Boolean) : []; };
    const a0=X[0], a1=X[1], z0=X[n], z1=X[n-1], L=[...more(a0,(a0.x-a1.x)/ds,(a0.z-a1.z)/ds).reverse(), ...X, ...more(z0,(z0.x-z1.x)/ds,(z0.z-z1.z)/ds)];
    for(let k=1;k<L.length-1;k++){ const a=L[k-1], b=L[k], c=L[k+1]; if(!own(b.x,b.z)) continue; const g=(F.ds/ds)*w*(br && br.under(b.x,b.z,rr)? 3 : 1); put(a.x,a.z,g); put(b.x,b.z,-2*g); put(c.x,c.z,g); end(); }      // zlom sklonu
    for(const p of X){ if(!own(p.x,p.z)) continue;
      for(const e of [o,-o]){ put(p.x+p.nx*e,p.z+p.nz*e,cr); put(p.x,p.z,-cr); end(); }      // naprieč rovina: každý okraj voči osi, inak by na hrane svahu pravý pruh padal do svahu
      const un=br && br.under(p.x,p.z,rr); if(un || !nearWater(p.x,p.z)){ put(p.x,p.z,un? .5 : keep); end(true); } }                                                                                      // výška ako terén
    roads++; }
  if(br) for(const q of br.T) if(own(q.x,q.z)){ rhs=.5*q.h; put(q.x,q.z,.5); end(); }      // nájazd: výška násypu
  const n=nodes.length, m=B.length, ix=Int32Array.from(I), va=Float32Array.from(V), pt=Int32Array.from(P), D=new Float32Array(n);
  nodes.forEach((q,i)=>{ const k=nearWater(q.x,q.z)? F.wet : F.node; D[i]=k*k; });
  // združené gradienty na (AᵀA + D) d = Aᵀb, s predpodmienením uhlopriečkou
  const d=new Float32Array(n), r=new Float32Array(n), z=new Float32Array(n), p=new Float32Array(n), q=new Float32Array(n), M=Float32Array.from(D);
  for(let i=0;i<m;i++) for(let k=pt[i];k<pt[i+1];k++) r[ix[k]]+=va[k]*B[i];
  for(let i=0;i<m;i++) for(let k=pt[i];k<pt[i+1];k++) M[ix[k]]+=va[k]*va[k];
  let rz=0; for(let i=0;i<n;i++){ z[i]=p[i]=r[i]/M[i]; rz+=r[i]*z[i]; }
  for(let it=0;it<F.it && rz>1e-6;it++){ for(let i=0;i<n;i++) q[i]=D[i]*p[i];
    for(let i=0;i<m;i++){ let s=0; const a=pt[i], b=pt[i+1]; for(let k=a;k<b;k++) s+=va[k]*p[ix[k]]; for(let k=a;k<b;k++) q[ix[k]]+=va[k]*s; }
    let pq=0; for(let i=0;i<n;i++) pq+=p[i]*q[i]; const al=rz/pq; let r2=0; for(let i=0;i<n;i++){ d[i]+=al*p[i]; r[i]-=al*q[i]; z[i]=r[i]/M[i]; r2+=r[i]*z[i]; }
    const be=r2/rz; rz=r2; for(let i=0;i<n;i++) p[i]=z[i]+be*p[i]; }
  let n2=0, n5=0, sum=0, mx=0; for(let i=0;i<n;i++){ const h=Math.abs(d[i]); Hh[nodes[i].v]+=d[i]; sum+=h; if(h>2) n2++; if(h>5) n5++; mx=Math.max(mx,h); }
  WORLD.shelves[br? 'mosty' : 'okolie']={ roads, nodes:n, rows:m, meanDh:+(sum/Math.max(1,n)).toFixed(2), over2m:n2, over5m:n5, max:+mx.toFixed(1), rz };
}
function ruralBridgeEmbankments(C){
  if(typeof RDEM==='undefined' || !RDEM.ok) return;
  if(FIT.ok){ fitApply(2,RDEM.H); FIT.ok=false; FIT.d=null; for(const c of C) for(const e of c.ends) e.h=groundH(e.x,e.z); return; }
  const R=RDEM, S=R.step, W=WORLD, T=[], near=makeGrid(250), under=makeGrid(40), guard=new Set();
  // cesty a trate popod mosty (±60 m od kríženia): ich uzly násyp nadjazdu nesmie zdvihnúť, inak by mala cesta pod mostom hrb až po mostovku
  const cell=(x,z)=>{ const v=Math.floor((z-R.z0)/S)*R.nx+Math.floor((x-R.x0)/S); return [v,v+1,v+R.nx,v+R.nx+1]; };
  for(const c of C) for(const q of c.req||[]){ if(inCity(q.x,q.z,60)) continue; const L=new Set(W.roadGrid.query(q.x,q.z,[]).filter(g=>g.road && !g.road.bridge && g.road.hw!=='track' && pointSegDist(q.x,q.z,g.ax,g.az,g.bx,g.bz)<g.hw).map(g=>g.road));
    for(const r of W.rails) if(!r.bridge && r.pts.some((p,k)=>k && pointSegDist(q.x,q.z,r.pts[k-1].x,r.pts[k-1].z,p.x,p.z)<4)) L.add(r);
    for(const r of L) for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i]; if(pointSegDist(q.x,q.z,a.x,a.z,b.x,b.z)>60) continue; const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/6));
      for(let k=0;k<=n;k++){ const x=a.x+(b.x-a.x)*k/n, z=a.z+(b.z-a.z)*k/n; if(Math.hypot(x-q.x,z-q.z)<60){ under.add(x,z,{ x, z, r }); for(const v of cell(x,z)) guard.add(v); } } } }
  for(const c of C){ if(!c.roadOnly || !c.path) continue;
    const P=c.path.pts, n=P.length; if(n<2) continue;
    const mid=P[n>>1]; if(inCity(mid.x,mid.z,60)) continue;
    const d0=Math.hypot(P[1].x-P[0].x,P[1].z-P[0].z)||1, d1=Math.hypot(P[n-1].x-P[n-2].x,P[n-1].z-P[n-2].z)||1;
    const u0={ x:(P[0].x-P[1].x)/d0, z:(P[0].z-P[1].z)/d0 }, u1={ x:(P[n-1].x-P[n-2].x)/d1, z:(P[n-1].z-P[n-2].z)/d1 };
    // vzorky po skutočnej ceste za koncami mosta (po 4 m, do 100 m, sleduje zákruty); úseky iných mostov sa neberú ako terén
    const walkOut=(E,ux,uz)=>{ const out=[]; let x=E.x, z=E.z;
      for(let k=0;k<25;k++){ x+=ux*4; z+=uz*4; const nr=nearestRoad(x,z); if(!nr || nr.d>10) break;
        const sg=nr.seg, l=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1; let vx=(sg.bx-sg.ax)/l, vz=(sg.bz-sg.az)/l; if(vx*ux+vz*uz<0){ vx=-vx; vz=-vz; }
        if(vx*ux+vz*uz<.5) break; ux=vx; uz=vz; x=nr.x; z=nr.z; out.push({ x, z, br:!!(sg.road&&sg.road.bridge) }); }
      return out; };
    const smp=[...walkOut(P[0],u0.x,u0.z).reverse()]; let s=0;
    for(let i=0;i<n;i++) smp.push({ x:P[i].x, z:P[i].z, br:i>0 && i<n-1 });
    smp.push(...walkOut(P[n-1],u1.x,u1.z));
    for(let i=0;i<smp.length;i++){ if(i) s+=Math.hypot(smp[i].x-smp[i-1].x,smp[i].z-smp[i-1].z); smp[i].s=s; smp[i].g=groundH(smp[i].x,smp[i].z); }
    // obálka zo vzoriek mimo samotného mosta (terén pod mostom ju neťahá dole ani hore)
    // vyplnenie priehlbiny: zdvihne sa len tam, kde je vyšší terén na OBOCH stranách (min. z ľavej a pravej obálky, sklon 5 %)
    const land=smp.filter(q=>!q.br);
    for(const q of smp){ let L=-1e9, Rr=-1e9; for(const o of land){ const v=o.g-.05*Math.abs(q.s-o.s); if(o.s<=q.s) L=Math.max(L,v); if(o.s>=q.s) Rr=Math.max(Rr,v); }
      q.e=Math.max(q.br? -1e9 : q.g, Math.min(L,Rr)); }
    // nadjazd (cesta/koľaj pod mostom vyžaduje podjazdnú výšku): násypy nájazdov stúpajú k mostovke so sklonom 5 %
    for(const rq of c.req||[]){ let bi=0, bd=1e9; smp.forEach((q,i)=>{ const d=Math.hypot(q.x-rq.x,q.z-rq.z); if(d<bd){ bd=d; bi=i; } });
      const rs=smp[bi].s; for(const q of smp) if(!q.br) q.e=Math.max(q.e, rq.h-.05*Math.abs(q.s-rs)); }
    for(const q of smp){ near.add(q.x,q.z,q); if(!q.br && !cell(q.x,q.z).some(v=>guard.has(v))) T.push({ x:q.x, z:q.z, h:Math.max(q.g,q.e-.05) }); }
  }
  // násypy nájazdov spolu so všetkými cestami okolo (250 m), aby na ne ostatné cesty plynulo nadviazali
  if(T.length) ruralRoadFit(W._fit.lines, W._fit.nearWater, { T, near:(x,z)=>near.area(x,z).some(q=>(q.x-x)*(q.x-x)+(q.z-z)*(q.z-z)<62500), under:(x,z,r)=>under.area(x,z).some(q=>q.r===r && Math.hypot(q.x-x,q.z-z)<8) });
  W._fit=null;
  for(const c of C) for(const e of c.ends) e.h=groundH(e.x,e.z);   // nové výšky koncov mosta
}
function rampChains(C){
  const W=WORLD, near=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)<1.5, used=new Set(), chains=[];
  const plen=P=>P.reduce((s,p,i)=>i? s+Math.hypot(p.x-P[i-1].x,p.z-P[i-1].z) : 0, 0);
  const dirOut=P=>{ const n=P.length, a=P[n-2], b=P[n-1], l=Math.hypot(b.x-a.x,b.z-a.z)||1; return { x:(b.x-a.x)/l, z:(b.z-a.z)/l }; };
  const roadEnds=makeGrid(20);
  for(const r of W.roads){ if(r.bridge) continue; roadEnds.add(r.pts[0].x,r.pts[0].z,{ r, end:0 }); roadEnds.add(r.pts[r.pts.length-1].x,r.pts[r.pts.length-1].z,{ r, end:1 }); }
  const CE=[]; for(const c of C) if(c.path && c.roadOnly){ const P=c.path.pts; CE.push({ c, end:0, p:P[0] }, { c, end:1, p:P[P.length-1] }); }
  // od konca E smerom d: kroky { kind:'road'|'bridge', P (orientované od mosta), … }
  const walk=(E,d)=>{
    const steps=[]; let acc=0;
    for(let guard=0;guard<16;guard++){
      if(steps.length && steps[steps.length-1].kind==='road' && acc<RAMP_LEN){      // ďalší most hneď za krátkou cestou → spoločný profil
        const cb=CE.find(o=>!o.c.inChain && near(o.p,E));
        if(cb){ const P=cb.end? cb.c.path.pts.slice().reverse() : cb.c.path.pts, q=P[Math.min(1,P.length-1)], l=Math.hypot(q.x-E.x,q.z-E.z)||1;
          if(((q.x-E.x)*d.x+(q.z-E.z)*d.z)/l>.3){ cb.c.inChain=true; steps.push({ kind:'bridge', c:cb.c, P, rev:!!cb.end }); acc=0; E=P[P.length-1]; d=dirOut(P); continue; } }
      }
      if(acc>=RAMP_LEN) break;
      let best=null;
      for(const o of roadEnds.query(E.x,E.z,[])){
        if(used.has(o.r) || o.r.bridge) continue;
        const p0=o.end? o.r.pts[o.r.pts.length-1] : o.r.pts[0]; if(!near(p0,E)) continue;
        const P=o.end? o.r.pts.slice().reverse() : o.r.pts.slice(), q=P[1], l=Math.hypot(q.x-E.x,q.z-E.z)||1, dot=((q.x-E.x)*d.x+(q.z-E.z)*d.z)/l;
        if(dot>-.08 && (!best || dot>best.dot)) best={ r:o.r, P, dot };
      }
      if(!best || (best.dot<.5 && steps.length)) break;          // ostrá zákruta len hneď pri moste
      used.add(best.r);
      const rem=RAMP_LEN-acc, total=plen(best.P);
      if(total>rem+6){       // dlhá cesta: prvých `rem` metrov je nájazd, zvyšok ostáva bežnou cestou
        let L=0, k=1; for(;k<best.P.length;k++){ const l=Math.hypot(best.P[k].x-best.P[k-1].x,best.P[k].z-best.P[k-1].z); if(L+l>=rem) break; L+=l; }
        const a=best.P[k-1], b=best.P[k], l=Math.hypot(b.x-a.x,b.z-a.z)||1, t=(rem-L)/l, cp={ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t };
        const rampP=[...best.P.slice(0,k), cp], restP=[cp, ...best.P.slice(k)];
        const R={ pts:rampP, hw:best.r.hw, name:best.r.name, id:best.r.id, bridge:false, len:plen(rampP), _p0:best.r._p0 };
        best.r.pts=restP; best.r.len=plen(restP); W.roads.push(R); used.add(R);
        steps.push({ kind:'road', r:R, P:rampP }); acc=RAMP_LEN; break;
      }
      steps.push({ kind:'road', r:best.r, P:best.P }); acc+=total; E=best.P[best.P.length-1]; d=dirOut(best.P);
    }
    return steps;
  };
  for(const c0 of C){
    if(c0.inChain || !c0.path || !c0.roadOnly) continue;
    c0.inChain=true;
    const P0=c0.path.pts, n0=P0.length;
    const l0=Math.hypot(P0[0].x-P0[1].x,P0[0].z-P0[1].z)||1;
    const back=walk(P0[0], { x:(P0[0].x-P0[1].x)/l0, z:(P0[0].z-P0[1].z)/l0 });
    const fwd=walk(P0[n0-1], dirOut(P0));
    // poskladaná línia: spätné kroky otočené + most + kroky dopredu
    const steps=[...back.reverse().map(s=>({ ...s, P:s.P.slice().reverse(), rev:s.kind==='bridge'? !s.rev : false })), { kind:'bridge', c:c0, P:P0, rev:false }, ...fwd];
    const line=[], pieces=[];
    for(const s of steps){ const idx=[];
      s.P.forEach((p,k)=>{ if(k===0 && line.length && near(p,line[line.length-1])){ idx.push(line.length-1); return; } idx.push(line.length); line.push(p); });
      pieces.push({ ...s, idx }); }
    const LS=[0]; for(let i=1;i<line.length;i++) LS.push(LS[i-1]+Math.hypot(line[i].x-line[i-1].x,line[i].z-line[i-1].z));
    const tot=LS[LS.length-1]; if(tot<2) continue;
    // rovnomerné vzorky po 2 m: terén v osi, spodná hranica (most: celý prierez + prekážky)
    const N=Math.max(2,Math.round(tot/2)+1), X=[], Z=[], S=[], BR=[], HW=[];
    let seg=0;
    const pieceAt=i=>pieces.find(pc=>i>=pc.idx[0] && i<pc.idx[pc.idx.length-1]) || pieces[pieces.length-1];
    for(let k=0;k<N;k++){ const s=tot*k/(N-1); while(seg<line.length-2 && LS[seg+1]<s) seg++;
      const a=line[seg], b=line[seg+1], t=(s-LS[seg])/((LS[seg+1]-LS[seg])||1), pc=pieceAt(seg);
      X.push(a.x+(b.x-a.x)*t); Z.push(a.z+(b.z-a.z)*t); S.push(s); BR.push(pc.kind==='bridge'? pc.c : null);
      HW.push(pc.kind==='bridge'? Math.max(...pc.c.list.map(it=>it.hw)) : (roadHW(pc.r)||3)); }
    const T0=X.map((x,k)=>groundH(x,Z[k]));
    const LP=X.map((x,k)=>({ x, z:Z[k] }));
    const lo=T0.map((h,k)=>BR[k]? bridgeLow(BR[k], LP, k) : h);
    lo[0]=T0[0]; lo[N-1]=T0[N-1];
    const H1=upperHull(S, lo);
    // vzdialenosť po línii k najbližšiemu mostu → váha obálky (pri moste 1, na konci nájazdu 0)
    const dB=new Array(N).fill(1e9);
    for(let k=0,last=-1e9;k<N;k++){ if(BR[k]) last=S[k]; dB[k]=S[k]-last; }
    for(let k=N-1,last=1e9;k>=0;k--){ if(BR[k]) last=S[k]; dB[k]=Math.min(dB[k], last-S[k]); }
    const sm=t=>t<=0? 0 : t>=1? 1 : t*t*(3-2*t);
    // konce línie: dlhý nájazd končí na teréne; krátky (odbočka hneď za mostom) ostáva voľný – napojí ho úprava terénu;
    // most bez nadväzujúcej cesty končí na teréne ako doteraz
    const pinA=pieces[0].kind!=='road' || dB[0]>=25, pinZ=pieces[pieces.length-1].kind!=='road' || dB[N-1]>=25;
    const wEnd=k=>(pinA && !BR[0]? sm(S[k]/18) : 1)*(pinZ && !BR[N-1]? sm((tot-S[k])/18) : 1);
    let T=T0.map((h,k)=>h+(H1[k]-h)*sm((RAMP_LEN-dB[k])/(RAMP_LEN-10)));
    // vyhladenie (≈ ±12 m, 12×) – most drží nad spodnou hranicou, posledný prechod bez nej (žiadne zuby)
    for(let pass=0;pass<12;pass++){ const g=T.slice();
      for(let k=0;k<N;k++){ if((k===0 && pinA) || (k===N-1 && pinZ)) continue;
        let sw=0, sv=0; for(let j=Math.max(0,k-6);j<=Math.min(N-1,k+6);j++){ sw++; sv+=g[j]; } T[k]=sv/sw; if(BR[k] && pass<11) T[k]=Math.max(T[k],lo[k]); }
      if(pinA) T[0]=lo[0]; if(pinZ) T[N-1]=lo[N-1]; }
    T=T.map((h,k)=>BR[k]? h : T0[k]+(h-T0[k])*wEnd(k));
    // čo ostalo pod spodnou hranicou mosta, sa doplní hladkým oblúkom (±18 m), nie skokom v jednom bode
    const D=T.map((h,k)=>BR[k]? Math.max(0,lo[k]-h) : 0), add=new Array(N).fill(0);
    for(let j=0;j<N;j++) if(D[j]>0) for(let k=0;k<N;k++){ const d=Math.abs(S[k]-S[j]); if(d<18) add[k]=Math.max(add[k], D[j]*.5*(1+Math.cos(Math.PI*d/18))); }
    T=T.map((h,k)=>h+add[k]*(pinA? sm(S[k]/10) : 1)*(pinZ? sm((tot-S[k])/10) : 1));   // pripnutý koniec ostáva na teréne
    const Tat=s=>{ const f=Math.max(0,Math.min(N-1,s/tot*(N-1))), i=Math.min(N-2,f|0), t=f-i; return T[i]+(T[i+1]-T[i])*t; };
    // zápis: mostovky (v poradí bodov mosta) a nájazdy (body každé ≤ 3 m)
    const ramps=[], comps=[];
    for(const pc of pieces){
      if(pc.kind==='bridge'){ const h=pc.idx.map(i=>Tat(LS[i])); pc.c.path.write(pc.rev? h.reverse() : h); comps.push(pc.c); }
      else{ const r=pc.r, P=[], Ss=[];
        for(let k=0;k<pc.idx.length;k++){ const i=pc.idx[k]; if(k){ const i0=pc.idx[k-1], m=Math.max(1,Math.ceil((LS[i]-LS[i0])/3));
            for(let j=1;j<m;j++){ const t=j/m; P.push({ x:line[i0].x+(line[i].x-line[i0].x)*t, z:line[i0].z+(line[i].z-line[i0].z)*t }); Ss.push(LS[i0]+(LS[i]-LS[i0])*t); } }
          P.push(line[i]); Ss.push(LS[i]); }
        r.pts=P; r.deckH=Ss.map(Tat); r.ramp=true; r.len=plen(P); ramps.push(r); }
    }
    chains.push({ comps, ramps, X, Z, S, T, T0, BR, HW, N });
    (W.rampChains||(W.rampChains=[])).push(chains[chains.length-1]);
  }
  return chains;
}
// po rozdelení ciest znova postaví úseky a mriežku ciest
function reindexRoads(){
  const W=WORLD, segs=[], grid=makeGrid(40);
  for(const r of W.roads) for(let i=0;i<r.pts.length-1;i++){
    const a=r.pts[i], b=r.pts[i+1], seg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw:roadHW(r)||3, rank:RANK[r.hw]??5, name:r.name, road:r };
    segs.push(seg); const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
    for(let s=0;s<=steps;s++) grid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg);
  }
  W.roadSegs=segs; W.roadGrid=grid;
}
// terén pri nájazdoch (a pri oporách mosta) sa zarovná do výšky vozovky: násyp / zárez, do 9 m od okraja plynulo späť
function shapeTerrain(chains){
  if(!DEM.ok || !chains.length) return;
  const n=DEM.n, st=DEM.step, H=DEM.H, W=WORLD, cand=new Map();
  const wat=[]; for(const w of W.waters) for(let i=1;i<w.pts.length;i++) wat.push({ a:w.pts[i-1], b:w.pts[i], r:waterHW(w)+1.5 });
  for(const ch of chains){
    const { X, Z, S, T, BR, HW, N }=ch;
    const cx0=Math.min(...X)-40, cx1=Math.max(...X)+40, cz0=Math.min(...Z)-40, cz1=Math.max(...Z)+40;
    const wl=wat.filter(s=>Math.max(s.a.x,s.b.x)>cx0 && Math.min(s.a.x,s.b.x)<cx1 && Math.max(s.a.z,s.b.z)>cz0 && Math.min(s.a.z,s.b.z)<cz1);
    const inWater=(x,z)=>wl.some(s=>pointSegDist(x,z,s.a.x,s.a.z,s.b.x,s.b.z)<s.r);
    // vzorky, pri ktorých sa smie meniť terén: cesta a 3 m mosta pri oporách (pod stredom mosta ostáva údolie / trať)
    const ok=new Array(N).fill(false);
    for(let k=0;k<N;k++){ if(!BR[k] || k<=3 || k>=N-4){ ok[k]=true; continue; }      // koniec línie na moste = opora na teréne
      for(let j=Math.max(0,k-2);j<=Math.min(N-1,k+2);j++) if(!BR[j]){ ok[k]=true; break; } }
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let k=0;k<N;k++){ x0=Math.min(x0,X[k]); x1=Math.max(x1,X[k]); z0=Math.min(z0,Z[k]); z1=Math.max(z1,Z[k]); }
    const R=18, i0=Math.max(0,Math.floor((x0-R-DEM.x0)/st)), i1=Math.min(n-1,Math.ceil((x1+R-DEM.x0)/st)),
          j0=Math.max(0,Math.floor((z0-R-DEM.z0)/st)), j1=Math.min(n-1,Math.ceil((z1+R-DEM.z0)/st));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){
      const x=DEM.x0+i*st, z=DEM.z0+j*st;
      let bd=1e9, bk=0, bt=0;
      for(let k=0;k<N-1;k++){ const dx=X[k+1]-X[k], dz=Z[k+1]-Z[k], L2=dx*dx+dz*dz||1; let t=((x-X[k])*dx+(z-Z[k])*dz)/L2; t=t<0?0:t>1?1:t;
        const d=Math.hypot(x-X[k]-dx*t, z-Z[k]-dz*t); if(d<bd){ bd=d; bk=k; bt=t; } }
      const k=bt<.5? bk : bk+1;
      if(!ok[k]){        // pod mostom: len znížiť breh, ktorý by prerástol cez mostovku (údolie / trať ostáva)
        if(bd>HW[k]+3.5) continue;
        const v=j*n+i, lim=T[bk]+(T[bk+1]-T[bk])*bt-.3;
        if(H[v]>lim && !cand.has(v)) cand.set(v,{ w:1, t:lim, low:true });
        continue; }
      const hwR=HW[k]+1.5; if(bd>hwR+9) continue;
      const w=bd<=hwR? 1 : 1-(bd-hwR)/9, ws=w*w*(3-2*w);
      if(inWater(x,z)) continue;
      const target=T[bk]+(T[bk+1]-T[bk])*bt, v=j*n+i, prev=cand.get(v);
      if(!prev || prev.low || ws>prev.w) cand.set(v,{ w:ws, t:target });
    }
  }
  for(const [v,c] of cand) H[v]+=(c.t-H[v])*c.w;
}
// úseky mosta zoradené za sebou do jednej línie (null, ak sa most vetví)
function bridgePath(list, endsOf){
  const near=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)<1.5;
  const start=list.find(it=>endsOf(it.r).some(p=>!list.some(o=>o!==it && endsOf(o.r).some(q=>near(p,q))))) || list[0];
  const used=new Set([start]), seq=[];
  const e0=start.r.pts[0], rev=list.some(o=>o!==start && endsOf(o.r).some(q=>near(e0,q)));   // voľný koniec ide prvý
  seq.push({ it:start, rev });
  for(;;){ const last=seq[seq.length-1], lp=last.rev? last.it.r.pts[0] : last.it.r.pts[last.it.r.pts.length-1];
    const nx=list.find(o=>!used.has(o) && endsOf(o.r).some(q=>near(lp,q))); if(!nx) break;
    used.add(nx); seq.push({ it:nx, rev:!near(lp,nx.r.pts[0]) }); }
  if(used.size!==list.length) return null;
  const pts=[], map=[];
  for(const q of seq){ const P=q.rev? q.it.r.pts.slice().reverse() : q.it.r.pts; const idx=[];
    P.forEach((p,k)=>{ if(k===0 && pts.length && near(p,pts[pts.length-1])){ idx.push(pts.length-1); return; } idx.push(pts.length); pts.push(p); });
    map.push({ it:q.it, idx:q.rev? idx.slice().reverse() : idx }); }
  return { pts, write(h){ for(const m of map) m.it.r.deckH=m.idx.map(i=>h[i]); } };
}
// najnižšia vyvýšená mostovka nad pôdorysom (budova pod nadjazdom nesmie prerásť cez mostovku)
function bridgeCeiling(pts, cx, cz){
  if(!WORLD.bridgeGrid) return Infinity;
  const probe=[...pts, { x:cx, z:cz }];
  for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; probe.push({ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }); }
  let c=Infinity;
  for(const p of probe) for(const sg of WORLD.bridgeGrid.query(p.x,p.z,[])){
    const dx=sg.bx-sg.ax, dz=sg.bz-sg.az, L2=dx*dx+dz*dz||1; const t=((p.x-sg.ax)*dx+(p.z-sg.az)*dz)/L2; if(t<0||t>1) continue;
    if(Math.hypot(p.x-sg.ax-dx*t, p.z-sg.az-dz*t)>sg.hw+2.5) continue;
    const h=sg.ha+(sg.hb-sg.ha)*t; if(h-groundH(p.x,p.z)<3) continue;      // len vyvýšené časti mosta
    c=Math.min(c, h-1.0);
  }
  return c;
}
// výška mostovky nad bodom x,z (priemet na os mosta)
function deckAtRoad(r,x,z){
  let best=1e9, h=0;
  for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1;
    let t=((x-a.x)*dx+(z-a.z)*dz)/L2; t=t<0?0:t>1?1:t; const d=Math.hypot(x-a.x-dx*t, z-a.z-dz*t);
    if(d<best){ best=d; h=r.deckH[i]+(r.deckH[i+1]-r.deckH[i])*t; } }
  return Math.max(h, groundH(x,z));
}
// výška vozovky v bode siete ciest (vznik NPC vozidla): na moste a nájazde mostovka, nie zem pod ňou – inak by vozidlo jazdilo pod cestou
function roadTopH(x,z){ const nr=nearestRoad(x,z), r=nr && nr.d<1.5 && nr.seg.road; return r && r.deckH? deckAtRoad(r,x,z) : surfaceH(x,z,groundH(x,z)).h; }
const _qbr=[];
// výška povrchu: mostovka, ak sme na nej (rozhoduje doterajšia výška refY – pod mostom ostávame dole), inak terén
// jazdné plochy navyše (plac pri radare pretekov – race.js raceBuildPads): { pts, y, cx, cz, x0, x1, z0, z1 } – vodorovná doska vo výške y, alebo šikmá s výškou hf(x,z) (schody Šiklóša; ft(x,z) = skutočná výška stupňa pre chodidlá, ik.js)
const SURF_PADS=[];
function surfPadAt(x,z){ const lo=CAR.light||FOOT.on; for(const p of SURF_PADS) if((lo || !p.lo) && x>=p.x0 && x<=p.x1 && z>=p.z0 && z<=p.z1 && pointInPoly(x,z,p.pts)) return p; return null; }
function surfaceH(x,z,refY,extra){
  if(SURF_PADS.length && SURF_PADS[0].room && surfPadAt(x,z)===SURF_PADS[0]) return { h:SURF_PADS[0].y, seg:null, pad:SURF_PADS[0] };   // interiér misie (story-rooms.js) stojí vysoko nad terénom, výška volajúceho nerozhoduje
  let g=xcH(x,z)+(RB.length? rbIslandH(x,z) : 0);   // vyvýšené priecestia (rail-humps.js) a ostrovy kruhových objazdov (roundabouts.js)
  let inCh=false;
  if(typeof waterChannelAt==='function'){ const wc=waterChannelAt(x,z,refY!==undefined); if(wc && wc.h<g){ g=wc.h; inCh=true; } }   // koryto potoka (water.js) – mimo ciest, pod mostom pokračuje
  { const p=prkH(x,z); if(p!==null) g=p; }   // jazierko a mostík v Mestskom parku (park.js)
  { const p=cpkH(x,z,refY); if(p!==null) g=p; }   // lávky a jazierko v parku pri hrade (castle-park.js)
  if(!WORLD.bridgeGrid || refY===undefined) return { h:g, seg:null };
  WORLD.bridgeGrid.query(x,z,_qbr);
  let best=null;
  for(const s of _qbr){
    const dx=s.bx-s.ax, dz=s.bz-s.az, L2=dx*dx+dz*dz||1;
    let t=((x-s.ax)*dx+(z-s.az)*dz)/L2; if(t<-.05||t>1.05) continue; t=t<0?0:t>1?1:t;
    const ox=x-s.ax-dx*t, oz=z-s.az-dz*t, d=Math.hypot(ox,oz); if(d>s.hw+(extra===undefined?1.7:extra)) continue;
    const h=Math.max(g, s.ha+(s.hb-s.ha)*t);
    if(Math.abs(h-refY)<2.2 && (!best || Math.abs(h-refY)<Math.abs(best.h-refY))) best={ h, seg:s, d, ox, oz };
  }
  if(SURF_PADS.length){ const P=surfPadAt(x,z); if(P){ const h=Math.max(g,P.hf? P.hf(x,z) : P.y);
    if(Math.abs(h-refY)<2.2 && (!best || Math.abs(h-refY)<Math.abs(best.h-refY))) best={ h, seg:null, pad:P }; } }
  if(inCh && best && Math.abs(g-refY)<Math.abs(best.h-refY)) best=null;   // auto v koryte prejde popod nízky mostík
  return best || { h:g, seg:null };
}
function buildBridges(){
  const W=WORLD; if(!W.bridges || !W.bridges.length) return;
  if(typeof raceBuildPads==='function') raceBuildPads();   // plac pri radare – podľa neho sa vynechá zábradlie mostíka
  // most pri placi: zábradlie nie na strane placu ani na strane druhého jazdného pásu (deliaci pás) – inde ostáva
  const openSide=(it,st,Wd,side)=>{ const m=st[st.length>>1];
    if(it.rail || !SURF_PADS.some(p=>Math.hypot(p.cx-m.x,p.cz-m.z)<45)) return false;
    const px=m.x+m.nx*side*(Wd+2), pz=m.z+m.nz*side*(Wd+2);
    if(SURF_PADS.some(p=>Math.hypot(p.cx-px,p.cz-pz)<9)) return true;
    for(const B2 of W.bridges) for(const o of B2.items){ if(o===it || o.rail) continue; const P=o.r.pts;
      for(let i=1;i<P.length;i++) if(pointSegDist(px,pz,P[i-1].x,P[i-1].z,P[i].x,P[i].z)<o.hw+1.6) return true; }
    return false; };
  const pos=[], quad=(a,b,c,d)=>{ pos.push(...a,...b,...c, ...a,...c,...d); };
  const lowerRoad=(x,z)=>{ const o=[]; W.roadGrid.query(x,z,o); return o.some(s=>!(s.road&&s.road.bridge) && pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw+1.5); };
  const railNear=(x,z)=>W.rails.some(r=>!r.bridge && r.pts.some((p,i)=>i && pointSegDist(x,z,r.pts[i-1].x,r.pts[i-1].z,p.x,p.z)<4));
  let piers=0;
  for(const B of W.bridges) for(const it of B.items){
    const r=it.r, Wd=it.rail? 3.0 : it.hw+1.6, par=it.rail? .55 : 1.0;
    const P=[];
    for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/3));
      for(let k=0;k<n;k++) P.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); }
    P.push(r.pts[r.pts.length-1]);
    const st=P.map((p,i)=>{ const q=P[Math.min(P.length-1,i+1)], o=P[Math.max(0,i-1)]; let tx=q.x-o.x, tz=q.z-o.z; const l=Math.hypot(tx,tz)||1;
      return { x:p.x, z:p.z, nx:-tz/l, nz:tx/l, y:deckAtRoad(r,p.x,p.z) }; });
    // prierez: betónové zábradlia (parapety) + doska mostovky hrúbky 0,9 m; vynechané zábradlie = rovno s mostovkou
    const pL=openSide(it,st,Wd,-1)? -.03 : par, pR=openSide(it,st,Wd,1)? -.03 : par;
    const sec=[[-Wd,0],[-Wd,pL],[-Wd+.25,pL],[-Wd+.25,-.03],[Wd-.25,-.03],[Wd-.25,pR],[Wd,pR],[Wd,-.9],[-Wd,-.9]];
    const V=(s,o,dy)=>[s.x+s.nx*o, s.y+dy, s.z+s.nz*o];
    for(let i=0;i<st.length-1;i++) for(let k=0;k<sec.length;k++){ const c0=sec[k], c1=sec[(k+1)%sec.length];
      quad(V(st[i],c0[0],c0[1]),V(st[i+1],c0[0],c0[1]),V(st[i+1],c1[0],c1[1]),V(st[i],c1[0],c1[1])); }
    // čelá (opory) na koncoch úseku až po terén
    for(const s of [st[0], st[st.length-1]]){ const gy=groundH(s.x,s.z)-1.2;
      if(s.y-.9>gy){ const a=V(s,-Wd,-.9), b=V(s,Wd,-.9); quad([a[0],gy,a[2]],[b[0],gy,b[2]],b,a); } }
    // piliere každých ~16 m – nie na ceste ani na koľajach pod mostom
    let acc=0;
    for(let i=1;i<st.length-1;i++){
      acc+=Math.hypot(st[i].x-st[i-1].x, st[i].z-st[i-1].z); if(acc<16) continue;
      const s=st[i], g=groundH(s.x,s.z); if(s.y-.9-g<1.8 || lowerRoad(s.x,s.z) || railNear(s.x,s.z)) continue;
      acc=0; piers++;
      const hp=Math.min(Wd-.6,3.5), tx=s.nz, tz=-s.nx, y0=g-.5, y1=s.y-.9;
      const C=(u,v,y)=>[s.x+tx*u+s.nx*v, y, s.z+tz*u+s.nz*v];
      quad(C(-.6,-hp,y0),C(.6,-hp,y0),C(.6,-hp,y1),C(-.6,-hp,y1)); quad(C(.6,hp,y0),C(-.6,hp,y0),C(-.6,hp,y1),C(.6,hp,y1));
      quad(C(-.6,hp,y0),C(-.6,-hp,y0),C(-.6,-hp,y1),C(-.6,hp,y1)); quad(C(.6,-hp,y0),C(.6,hp,y0),C(.6,hp,y1),C(.6,-hp,y1));
      const pts=[[-.6,-hp],[.6,-hp],[.6,hp],[-.6,hp]].map(([u,v])=>({ x:s.x+tx*u+s.nx*v, z:s.z+tz*u+s.nz*v }));
      const pb={ pts, cx:s.x, cz:s.z, area:2.4*hp, levels:0, type:'pier', noRender:true, id:-5000-piers, rad:hp+3, yT:y1 };   // yT: siaha len po mostovku – inak doň narazilo auto letiace nad mostom
      W.buildings.push(pb); W.bldGrid.add(s.x,s.z,pb);       // pilier je prekážka pre autá pod mostom
    }
  }
  // nájazdy: oporný múrik od okraja chodníka k terénu tam, kde je vozovka nad terénom
  for(const r of W.ramps||[]){
    const off=(roadHW(r)||3)+1.3, P=r.pts;
    for(const side of [1,-1]){
      const E=P.map((p,i)=>{ const q=P[Math.min(P.length-1,i+1)], o=P[Math.max(0,i-1)], l=Math.hypot(q.x-o.x,q.z-o.z)||1,
        x=p.x-(q.z-o.z)/l*off*side, z=p.z+(q.x-o.x)/l*off*side; return { x, z, top:deckAtRoad(r,x,z)+ROAD_Y, g:groundH(x,z)-.4 }; });
      for(let i=0;i<E.length-1;i++){ const a=E[i], b=E[i+1]; if(a.top-a.g<.5 && b.top-b.g<.5) continue;
        quad([a.x,a.top,a.z],[b.x,b.top,b.z],[b.x,b.g,b.z],[a.x,a.g,a.z]); }
    }
  }
  const mat=new THREE.MeshLambertMaterial({ color:0xbcb8af, side:THREE.DoubleSide });
  for(const m of cellSplitMeshes(pos,mat,500)){ m.castShadow=true; m.receiveShadow=true; scene.add(m); }   // po bunkách – celá mapa naraz sa kreslila vždy (aj do tieňov)
  console.log('Mosty: '+piers+' pilierov');
}
