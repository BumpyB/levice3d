'use strict';
// Levice 3D – vyvýšené železničné priecestia: cesta k trati stúpa krátkou rampou, hore je plošina s koľajami. Koľaj (a s ňou vlak,
// drôty) sa k priecestiu plynulo dvíha po nízkom násype. Výšku pridáva xcLift do surfaceH (bridges.js) aj do sietí ciest a koľají
// (xcH, scene.js) – pri rýchlom prejazde auto za hranou rampy vyskočí (updateCarMesh v main.js) ako na kruhovom objazde.
// Výška a dĺžka rámp sú herný odhad, nie zameranie (DMR má krok 8 a 25 m, hrboľ priecestia v ňom nevidno).
const XCH={ H:.5, RAMP:5, SH:1.1, RAIL:30, cell:32, cells:new Map(), list:[] };   // výška plošiny, dĺžka rampy, šírka svahu pri ceste, nábeh násypu koľaje (m)
// lomená čiara od bodu (x,z) na polyline L (úsek i) oboma smermi do dĺžky max; na konci pokračuje najpriamejšou nadväzujúcou čiarou
// → [{x,z,s}] so staničením s (0 = východiskový bod), hi/lo = kam až siaha
function xcChain(L,i,x,z,max,all){
  const side=dir=>{ const out=[]; let pts=L.pts, k=dir>0? i+1 : i, d=dir, px=x, pz=z, s=0, cur=L, dx=0, dz=0; const used=new Set([L]);
    while(s<max){
      if(k<0 || k>=pts.length){ let best=null, bc=.5;
        for(const o of all){ if(used.has(o) || o.bridge || o.deckH || o.hw==='track') continue; const n=o.pts.length;
          for(let j=0;j<n;j++){ const p=o.pts[j]; if(Math.abs(p.x-px)>.8 || Math.abs(p.z-pz)>.8) continue;
            for(const e of [1,-1]){ const q=o.pts[j+e]; if(!q) continue; const l=Math.hypot(q.x-p.x,q.z-p.z)||1, c=((q.x-p.x)*dx+(q.z-p.z)*dz)/l; if(c>bc){ bc=c; best={ o, k:j+e, d:e }; } } } }
        if(!best) break; used.add(best.o); cur=best.o; pts=cur.pts; k=best.k; d=best.d; continue; }
      const q=pts[k], l=Math.hypot(q.x-px,q.z-pz); k+=d; if(l<1e-3) continue;
      dx=(q.x-px)/l; dz=(q.z-pz)/l; const u=Math.min(l,max-s); px+=dx*u; pz+=dz*u; s+=u; out.push({ x:px, z:pz, s:s*dir }); }
    return out; };
  const a=side(-1).reverse(), b=side(1);
  return [...a,{ x, z, s:0 },...b];
}
// najbližší bod na reťazi: { d vzdialenosť, s staničenie }
const _xcN={ d:0, s:0 };
function xcNearest(C,x,z){ let bd=1e18, bs=0;
  for(let i=1;i<C.length;i++){ const a=C[i-1], b=C[i], dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1; let t=((x-a.x)*dx+(z-a.z)*dz)/L2; t=t<0?0:t>1?1:t;
    const ex=x-a.x-dx*t, ez=z-a.z-dz*t, d=ex*ex+ez*ez; if(d<bd){ bd=d; bs=a.s+(b.s-a.s)*t; } }
  _xcN.d=Math.sqrt(bd); _xcN.s=bs; return _xcN; }
// rampa: 0 = päta, 1 = hrana plošiny; päta je zaoblená, hrana ostrá (na nej auto vyskočí)
function xcRamp(u){ return u<=0? 0 : u>=1? 1 : u<.25? u*u/.4375 : (u-.125)/.875; }
function xcRoadProf(X,s){ let h=0; for(const P of X.tops) h=Math.max(h, s<P.a? xcRamp(1-(P.a-s)/P.ra) : s>P.b? xcRamp(1-(s-P.b)/P.rb) : 1); return h*XCH.H; }
function xcRailProf(R,s){ const u=(Math.abs(s)-R.flat)/XCH.RAIL; return u<=0? XCH.H : u>=1? 0 : XCH.H*(1-u*u*(3-2*u)); }
// o koľko je povrch v bode vyššie ako terén (0 mimo priecestí)
function xcLift(x,z){
  const A=XCH.cells.get(Math.floor(x/XCH.cell)*65536+Math.floor(z/XCH.cell)); if(!A) return 0; let h=0;
  for(const X of A){
    if(Math.abs(x-X.x)>X.r || Math.abs(z-X.z)>X.r) continue;
    let n=xcNearest(X.road,x,z); if(n.d<X.w+XCH.SH) h=Math.max(h, xcRoadProf(X,n.s)*Math.min(1,(X.w+XCH.SH-n.d)/XCH.SH));
    for(const R of X.rails){ n=xcNearest(R.C,x,z); if(n.d<3) h=Math.max(h, xcRailProf(R,n.s)*Math.min(1,(3-n.d)/1.2)); } }
  return h;
}
function xcH(x,z){ return groundH(x,z)+xcLift(x,z); }
// je bod na nájazde alebo tesne za ním (tu smie auto vyskočiť)
function xcNear(x,z){ const A=XCH.cells.get(Math.floor(x/XCH.cell)*65536+Math.floor(z/XCH.cell)); if(!A) return false;
  for(const X of A) if(Math.hypot(x-X.x,z-X.z)<X.r){ const n=xcNearest(X.road,x,z); if(n.d<X.w+2 && n.s>X.s0-3 && n.s<X.s1+3) return true; } return false; }
function xcInit(){   // pred tilesInit – siete ciest a koľají dlaždíc už berú zdvihnutú výšku
  const W=WORLD;
  for(const G of crossingGroups()){ if(G.pts.some(p=>p.sin<.3)) continue;   // koľaj vedená v ceste takmer súbežne (vlečky v areáloch) – bez rampy
    const rd=G.road, sg=G.sg; let ri=0, bd=1e9; for(let i=1;i<rd.pts.length;i++){ const d=pointSegDist(G.x,G.z,rd.pts[i-1].x,rd.pts[i-1].z,rd.pts[i].x,rd.pts[i].z); if(d<bd){ bd=d; ri=i-1; } }
    const X={ x:G.x, z:G.z, hw:sg.hw, w:sg.hw+(rd.rural? .7 : 1.3)+.05, road:xcChain(rd,ri,G.x,G.z,50,W.roads), rails:[], tops:[] };
    for(const p of G.pts){ const sin=Math.max(.35,p.sin), cot=Math.sqrt(1-sin*sin)/sin, half=1.9/sin+X.hw*cot, s=xcNearest(X.road,p.x,p.z).s;   // šikmé priecestie = dlhšia plošina
      X.tops.push({ a:s-half, b:s+half });
      X.rails.push({ C:xcChain(p.rail,p.ri,p.x,p.z,60,W.rails), flat:(X.w+1)/sin, hwS:X.hw/sin, sin, s }); }
    // plošiny susedných koľají blízko seba sa spoja
    X.tops.sort((a,b)=>a.a-b.a); const T=[X.tops[0]]; for(const P of X.tops.slice(1)){ const L=T[T.length-1]; if(P.a-L.b<6) L.b=Math.max(L.b,P.b); else T.push(P); } X.tops=T;
    // cesta končí skôr, ako sa zmestí rampa → rampa je kratšia; slepý koniec hneď za koľajou (< 2,5 m) ostáva bez vyvýšenia – bol by tam schod
    const lo=X.road[0].s, hi=X.road[X.road.length-1].s; for(const P of T){ P.ra=Math.min(XCH.RAMP,P.a-lo); P.rb=Math.min(XCH.RAMP,hi-P.b); }
    if(T.some(P=>P.ra<2.5 || P.rb<2.5)) continue;
    X.s0=T[0].a-T[0].ra; X.s1=Math.max(...T.map(P=>P.b+P.rb));
    X.r=Math.max(-X.s0,X.s1,...X.rails.map(R=>Math.abs(R.s)+R.flat+XCH.RAIL))+5;
    const c=XCH.cell; for(let i=Math.floor((X.x-X.r)/c);i<=Math.floor((X.x+X.r)/c);i++) for(let j=Math.floor((X.z-X.r)/c);j<=Math.floor((X.z+X.r)/c);j++){ const k=i*65536+j; let a=XCH.cells.get(k); if(!a) XCH.cells.set(k,a=[]); a.push(X); }
    XCH.list.push(X); }
  console.log('Vyvýšené priecestia: '+XCH.list.length);
}
// teleso pod cestou (svahy rampy; zapisuje hĺbku – pásy ciest ju nezapisujú a zadná rampa by presvitala cez hranu), násyp koľaje
// a panely medzi koľajnicami
function buildRailHumps(){
  const mat=c=>new THREE.MeshLambertMaterial({ color:c }), mBank=mat(0x8c8468), mBal=mat(0x8d8780), mPan=mat(0x4b4a47);
  Object.assign(mPan,{ polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 });
  // pás pozdĺž reťaze: prierez off = [[bočný posun, výška nad povrchom alebo null = zapustené do terénu]]
  const strip=(C,s0,s1,step,off,m,order)=>{ const pos=[], idx=[], n=Math.max(1,Math.ceil((s1-s0)/step)), w=off.length;
    for(let k=0;k<=n;k++){ const s=s0+(s1-s0)*k/n; let i=1; while(i<C.length-1 && C[i].s<s) i++; const a=C[i-1], b=C[i], ds=b.s-a.s||1, t=(s-a.s)/ds, dx=(b.x-a.x)/ds, dz=(b.z-a.z)/ds;
      const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t; for(const [o,y] of off){ const px=x-dz*o, pz=z+dx*o; pos.push(px, y===null? groundH(px,pz)-.12 : xcH(px,pz)+y, pz); } }
    for(let k=0;k<n;k++) for(let j=0;j<w-1;j++){ const a=k*w+j, b=a+1, c=a+w, d=c+1; idx.push(a,b,c, b,d,c); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
    const M=new THREE.Mesh(g,m); M.receiveShadow=true; if(order){ M.renderOrder=order; M.userData.noBatch=true; } scene.add(M); };
  for(const X of XCH.list){ const w=X.w, e=w+XCH.SH, R0=X.road[0].s, R1=X.road[X.road.length-1].s;
    strip(X.road, Math.max(X.s0,R0), Math.min(X.s1,R1), .5, [[-e,null],[-w,-.03],[-w/2,-.03],[0,-.03],[w/2,-.03],[w,-.03],[e,null]], mBank);
    for(const R of X.rails){ const L=R.flat+XCH.RAIL, a=Math.max(-L,R.C[0].s), b=Math.min(L,R.C[R.C.length-1].s);
      strip(R.C, a, b, 1.5, [[-3,null],[-1.75,-.01],[0,-.01],[1.75,-.01],[3,null]], mBal);
      for(const [p,q] of [[-1.5,-.86],[-.64,.64],[.86,1.5]]) strip(R.C, Math.max(a,-R.hwS), Math.min(b,R.hwS), 1, [[p,ROAD_Y+.01],[q,ROAD_Y+.01]], mPan, 5); } }
}
