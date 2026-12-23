'use strict';
// Elektrické vedenia podľa OSM (data/power.js z tools/power_lines.py): priehradové stožiare 110 a 400 kV, betónové stĺpy 22 kV
// (aj nízke napätie), prevesené vodiče medzi nimi a zemniace lano. OSM pri stožiaroch neuvádza typ (design) ani výšku –
// použitý je bežný typ „Dunaj“ (dve konzoly nad sebou, navrchu hrot pre zemniace lano) s výškou podľa napätia;
// ak má stožiar v OSM výšku (height), model sa na ňu natiahne. Stavajú ich dlaždice (buildPowerTile), stožiare majú
// kolíziu (bldGrid, typ barrier), stíhačka havaruje pri náraze do stožiara alebo vodiča (powerObstacleAt).
const POWER={ nodes:[], spans:null, grid:null, kit:null, nT:0, nP:0, nS:0 };
// typy podpier: H = výška (m), base = polovica šírky päty, cond = body vodičov [x naprieč, y] pre 3 / 6 vodičov, earth = zemniace lano
const POWER_SPEC={
  t400:{ H:44, base:5, waist:1.7, yW:26, top:1.2, arms:[[26,11],[35,7.5]], ins:4, earth:[0,44],
    c3:[[-11,22],[11,22],[7.5,31]], c6:[[-11,22],[-5.5,22.8],[5.5,22.8],[11,22],[-7.5,31],[7.5,31]], sag:.035 },
  t110:{ H:32, base:3.4, waist:1.1, yW:19, top:.8, arms:[[19,6.5],[25,4.5]], ins:2.2, earth:[0,32],
    c3:[[-6.5,16.8],[6.5,16.8],[4.5,22.8]], c6:[[-6.5,16.8],[-3.3,17.2],[3.3,17.2],[6.5,16.8],[-4.5,22.8],[4.5,22.8]], sag:.035 },
  pole:{ H:11, base:.22, c3:[[-1.1,10.5],[1.1,10.5],[.35,11.15]], c6:[[-1.1,10.5],[1.1,10.5],[.35,11.15],[-1.1,9.4],[1.1,9.4],[.35,9.9]], sag:.025 },
  none:{ H:0, base:0, c3:[[-4,12],[0,12],[4,12]], c6:[[-6,12],[-3.6,12],[-1.2,12],[1.2,12],[3.6,12],[6,12]], sag:.02 },   // portál / rozvodňa
};

// priehradová konštrukcia ako jedna geometria: tenké hranoly medzi bodmi (nohy, vodorovné prúty, kríže, konzoly, hrot)
function powerLatticeGeo(S){
  const pos=[], nrm=[], a=new THREE.Vector3(), b=new THREE.Vector3(), d=new THREE.Vector3(), u=new THREE.Vector3(), v=new THREE.Vector3(), up=new THREE.Vector3();
  const beam=(p,q,w)=>{ a.set(p[0],p[1],p[2]); b.set(q[0],q[1],q[2]); d.subVectors(b,a); const L=d.length(); if(L<1e-4) return; d.divideScalar(L);
    up.set(Math.abs(d.y)<.9? 0 : 1, Math.abs(d.y)<.9? 1 : 0, 0); u.crossVectors(d,up).normalize().multiplyScalar(w/2); v.crossVectors(d,u).normalize().multiplyScalar(w/2);
    const C=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>[u.x*s+v.x*t,u.y*s+v.y*t,u.z*s+v.z*t]);
    for(let i=0;i<4;i++){ const c0=C[i], c1=C[(i+1)%4], n=[(c0[0]+c1[0]),(c0[1]+c1[1]),(c0[2]+c1[2])], l=Math.hypot(n[0],n[1],n[2])||1;
      const P=[[a.x+c0[0],a.y+c0[1],a.z+c0[2]],[b.x+c0[0],b.y+c0[1],b.z+c0[2]],[b.x+c1[0],b.y+c1[1],b.z+c1[2]],[a.x+c1[0],a.y+c1[1],a.z+c1[2]]];
      for(const k of [0,1,2,0,2,3]){ pos.push(...P[k]); nrm.push(n[0]/l,n[1]/l,n[2]/l); } } };
  const H=S.H, peakY=S.earth[1], topY=S.arms[1][0]+1.5;
  const hw=y=> y<=S.yW? S.base+(S.waist-S.base)*(y/S.yW) : S.waist+(S.top-S.waist)*Math.min(1,(y-S.yW)/(topY-S.yW));
  const lv=[]; for(let y=0;y<S.yW-.1;){ lv.push(y); y+=Math.max(2.2,hw(y)*1.25); } lv.push(S.yW); for(let y=S.yW+3;y<topY;y+=3) lv.push(y); lv.push(topY);
  const cor=(y)=>{ const h=hw(y); return [[h,y,h],[-h,y,h],[-h,y,-h],[h,y,-h]]; };
  const W=H>36? .32 : .24, w=W*.55;
  for(let i=0;i<lv.length-1;i++){ const A=cor(lv[i]), B=cor(lv[i+1]);
    for(let k=0;k<4;k++){ beam(A[k],B[k],W); const k2=(k+1)%4; beam(A[k],B[k2],w); beam(A[k2],B[k],w); beam(B[k],B[k2],w); } }
  // hrot pre zemniace lano
  const T=cor(topY); for(const c of T) beam(c,[0,peakY,0],w);
  // konzoly: spodné dva prúty, horný prút od tela k špičke, priečky
  for(const [y,L] of S.arms){ const h=hw(y);
    for(const s of [-1,1]){ const tip=[s*L,y,0];
      beam([s*h,y,h],tip,W*.8); beam([s*h,y,-h],tip,W*.8); beam([s*h,y+2.2,0],tip,w); beam([s*h,y+2.2,h*.9],[s*h,y+2.2,-h*.9],w);
      for(let x=h+1.6;x<L-.5;x+=1.8){ const k=(L-x)/(L-h), dz=h*k; beam([s*x,y,dz],[s*x,y,-dz],w*.8); beam([s*x,y,0],[s*x,y+2.2*k,0],w*.8); } } }
  // izolátorové reťazce pod konzolami (pri vodičoch)
  for(const c of S.c6) beam([c[0],c[1],0],[c[0],c[1]+S.ins,0],W*.9);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  g.computeBoundingSphere(); g.userData.shared=true; return g;
}
// zjednodušený stožiar pre vzdialené dlaždice: zúžený štvorboký driek (užší ako päta priehradoviny – tá je z diaľky priesvitná),
// dve konzoly a hrot – ~70 trojuholníkov namiesto tisícok, silueta ostane
function powerLatticeLiteGeo(S){
  const topY=S.arms[1][0]+1.5, k=.55, parts=[];
  const leg=new THREE.CylinderGeometry(S.waist*k*1.414,S.base*k*1.414,S.yW,4,1); leg.rotateY(Math.PI/4); leg.translate(0,S.yW/2,0); parts.push(leg);
  const up=new THREE.CylinderGeometry(S.top*1.414,S.waist*k*1.414,topY-S.yW,4,1); up.rotateY(Math.PI/4); up.translate(0,S.yW+(topY-S.yW)/2,0); parts.push(up);
  for(const [y,hl] of S.arms){ const a=new THREE.BoxGeometry(2*hl,.9,1.1); a.translate(0,y,0); parts.push(a); }
  const sp=new THREE.CylinderGeometry(.06,S.top*.8,S.H-topY,4,1); sp.translate(0,topY+(S.H-topY)/2,0); parts.push(sp);
  const pos=[], nrm=[]; for(const g0 of parts){ const g=g0.index? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  g.computeBoundingSphere(); g.userData.shared=true; return g;
}
function powerPoleGeo(){   // betónový stĺp 22 kV s priečnikom a izolátormi
  const pole=new THREE.CylinderGeometry(.09,.15,11,8); pole.translate(0,5.5,0);
  const arm=new THREE.BoxGeometry(2.6,.12,.12); arm.translate(0,10.3,0);
  const ins=[[-1.1,10.5],[1.1,10.5],[.35,11.15]].map(([x,y])=>{ const g=new THREE.CylinderGeometry(.05,.07,.3,6); g.translate(x,y-.1,0); return g; });
  const parts=[pole,arm,...ins].map(g=>g.index? g.toNonIndexed() : g), pos=[], nrm=[];
  for(const g of parts){ pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  g.computeBoundingSphere(); g.userData.shared=true; return g;
}
// vodiče: tenké čiary ako trakčné vedenie, priehľadnosť klesá so vzdialenosťou (vysoké napätie vidno ďalej)
// stĺp, ktorému zasahuje odhadnutá šírka cesty, sa posunie na krajnicu (najviac o 3 m)
function powerOffRoad(n){
  for(let k=0;k<3;k++){ let b=null, bd=0; for(const s of WORLD.roadGrid.query(n.x,n.z,[])){ if(!s.road || s.road.deckH || s.road.hw==='track') continue; const c=segClosest(n.x,n.z,s.ax,s.az,s.bx,s.bz), in_=(s.hw||3)+.45-c.d; if(in_>bd){ bd=in_; b={ s, c }; } }
    if(!b || bd>4) return; const { s, c }=b, L=Math.hypot(s.bx-s.ax,s.bz-s.az)||1, qx=s.ax+(s.bx-s.ax)*c.t, qz=s.az+(s.bz-s.az)*c.t, ux=c.d>.2? (n.x-qx)/c.d : -(s.bz-s.az)/L, uz=c.d>.2? (n.z-qz)/c.d : (s.bx-s.ax)/L; n.x+=ux*(bd+.05); n.z+=uz*(bd+.05); }
}
function powerWireMat(n0,n1){
  const m=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uCol:{ value:new THREE.Color(0x353a3e) } },
    vertexShader:'varying float vD; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader:'uniform vec3 uCol; varying float vD; void main(){ float a=.85*(1.0-smoothstep('+n0.toFixed(1)+','+n1.toFixed(1)+',vD)); if(a<.01) discard; gl_FragColor=vec4(uCol,a); }' });
  m.userData.shared=true; m.userData.glow=true; return m;
}

function initPower(){
  const D=window.LEVICE_POWER; if(!D || !WORLD) return;
  const subs=(D.s||[]).map(a=>{ const P=[]; for(let i=0;i<a.length;i+=2) P.push(project(a[i],a[i+1])); return P; });
  const N=D.n.map(([la,lo,typ,h])=>{ const p=project(la,lo); return { x:p.x, z:p.z, typ, h, kv:0, minor:true, dx:0, dz:0, kind:null, sc:1 }; });
  const inMap=n=> n.x>WORLD.minX+5 && n.x<WORLD.maxX-5 && n.z>WORLD.minZ+5 && n.z<WORLD.maxZ-5;
  // napätie a smer vedenia v každom bode (smer = os uhla medzi susednými úsekmi, z prvého vedenia)
  for(const [kind,kv,,ids] of D.l) for(let i=0;i<ids.length;i++){ const n=N[ids[i]]; n.kv=Math.max(n.kv,kv); if(kind===0 && kv>=110) n.minor=false;
    if(n.dx||n.dz) continue; const A=N[ids[Math.max(0,i-1)]], B=N[ids[Math.min(ids.length-1,i+1)]];
    let dx=B.x-A.x, dz=B.z-A.z; const l=Math.hypot(dx,dz)||1; n.dx=dx/l; n.dz=dz/l; }
  for(const n of N){
    const inSub=subs.some(P=>pointInPoly(n.x,n.z,P));
    n.kind= inSub || n.typ===3? 'none' : (n.typ===1 || n.typ===0) && !n.minor? (n.kv>=220? 't400' : 't110') : 'pole';
    const S=POWER_SPEC[n.kind]; if(n.h>4 && S.H) n.sc=Math.max(.6,Math.min(1.6,n.h/S.H));
  }
  vdPowerNodes(N);   // ESt Veľký Ďur: výšky koncových portálov, vnútorné zbernice kreslí seps-dur.js
  POWER.nodes=N; POWER.grid=makeGrid(100); const kit=POWER.kit={ geo:{}, mat:null, wHV:powerWireMat(30,320), wLV:powerWireMat(30,240) };
  // vodiče: pre každé pole medzi dvoma podperami a každý vodič reťazovka (prevesenie podľa rozpätia), priradené dlaždici stredu poľa
  const spans=[], att=(n,ox,oy,lx,lz)=>{ const sc=n.sc; return [n.x+lx*ox*sc, n.gy+oy*sc, n.z+lz*ox*sc]; };
  for(const n of N){ if(n.kind==='pole') powerOffRoad(n); n.gy=groundH(n.x,n.z); }
  for(const [kind,kv,cab,ids] of D.l){
    const hv=kind===0 && kv>=110, six=cab>=6;
    for(let i=1;i<ids.length;i++){ const A=N[ids[i-1]], B=N[ids[i]]; if(!inMap(A) && !inMap(B) || A.inYard && B.inYard) continue;
      const L=Math.hypot(B.x-A.x,B.z-A.z); if(L<1) continue;
      const ux=(B.x-A.x)/L, uz=(B.z-A.z)/L, SA=POWER_SPEC[A.kind], SB=POWER_SPEC[B.kind];
      // naprieč vedením: podľa natočenia podpery (lx, lz = (dz, −dx)), otočené tak, aby vodiče na oboch koncoch boli na tej istej strane
      const lat=(n)=>{ let lx=n.dz, lz=-n.dx; if(lx*uz+lz*(-ux)<0){ lx=-lx; lz=-lz; } return [lx,lz]; };
      const [ax,az]=lat(A), [bx,bz]=lat(B);
      const CA=six? SA.c6 : SA.c3, CB=six? SB.c6 : SB.c3, sag=(hv? .035 : .025)*L, wires=[];
      for(let k=0;k<CA.length;k++) wires.push([att(A,CA[k][0],CA[k][1],ax,az), att(B,CB[k][0],CB[k][1],bx,bz)]);
      if(hv && SA.earth && SB.earth) wires.push([att(A,0,SA.earth[1],ax,az), att(B,0,SB.earth[1],bx,bz)]);
      let loA=1e9, loB=1e9, hiA=-1e9, hiB=-1e9, hw=0;
      for(const [p,q] of wires){ loA=Math.min(loA,p[1]); hiA=Math.max(hiA,p[1]); loB=Math.min(loB,q[1]); hiB=Math.max(hiB,q[1]); hw=Math.max(hw,Math.hypot(p[0]-A.x,p[2]-A.z)); }
      const sp={ A, B, wires, sag, hv, loA, loB, hiA, hiB, hw:hw+1, ax:A.x, az:A.z, bx:B.x, bz:B.z };
      spans.push(sp); POWER.nS++;
      const t=tileAt((A.x+B.x)/2,(A.z+B.z)/2); if(t) (t.powerSpans||(t.powerSpans=[])).push(sp);
      for(let s=0;s<=L;s+=50){ const k=Math.min(1,s/L); POWER.grid.add(A.x+(B.x-A.x)*k, A.z+(B.z-A.z)*k, sp); }
    }
  }
  POWER.spans=spans;
  // podpery do dlaždíc + kolízia päty (auto)
  for(const n of N){ if(n.kind==='none' || !inMap(n)) continue;
    const t=tileAt(n.x,n.z); if(!t) continue; (t.powerNodes||(t.powerNodes=[])).push(n);
    if(n.kind==='pole') POWER.nP++; else POWER.nT++;
    const b=POWER_SPEC[n.kind].base*n.sc*.9, rx=n.dz, rz=-n.dx;
    WORLD.bldGrid.add(n.x,n.z,{ pts:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,u])=>({ x:n.x+(rx*s+n.dx*u)*b, z:n.z+(rz*s+n.dz*u)*b })), cx:n.x, cz:n.z, area:4*b*b, levels:0, type:'barrier', noRender:true, id:'pwr'+Math.round(n.x)+'_'+Math.round(n.z), rad:b+1.5 });
  }
  const steel=new THREE.MeshLambertMaterial({ color:0x8d949a }); steel.userData.shared=true;
  const conc=new THREE.MeshLambertMaterial({ color:0xa9a69e }); conc.userData.shared=true;
  kit.geo.t400=powerLatticeGeo(POWER_SPEC.t400); kit.geo.t110=powerLatticeGeo(POWER_SPEC.t110); kit.geo.pole=powerPoleGeo();
  kit.geoLite={ t400:powerLatticeLiteGeo(POWER_SPEC.t400), t110:powerLatticeLiteGeo(POWER_SPEC.t110) };
  kit.mat={ t400:steel, t110:steel, pole:conc };
  console.log('Elektrické vedenia: '+POWER.nT+' stožiarov, '+POWER.nP+' stĺpov, '+POWER.nS+' polí vodičov');
}

const _pwM=new THREE.Matrix4(), _pwQ=new THREE.Quaternion(), _pwP=new THREE.Vector3(), _pwS=new THREE.Vector3(), _pwY=new THREE.Vector3(0,1,0);
function buildPowerTile(t, lite){
  const K=POWER.kit; if(!K) return;
  const satL= typeof SAT_LAYER!=='undefined'? SAT_LAYER : -1;
  const byKind={}; for(const n of t.powerNodes||[]){ if(lite && n.kind==='pole') continue; (byKind[n.kind]||(byKind[n.kind]=[])).push(n); }
  for(const k in byKind){ const L=byKind[k], IM=new THREE.InstancedMesh(lite && K.geoLite[k]? K.geoLite[k] : K.geo[k],K.mat[k],L.length);
    L.forEach((n,i)=>{ _pwQ.setFromAxisAngle(_pwY,Math.atan2(n.dx,n.dz)); _pwM.compose(_pwP.set(n.x,n.gy-.3,n.z),_pwQ,_pwS.set(n.sc,n.sc,n.sc)); IM.setMatrixAt(i,_pwM); });
    IM.castShadow=k!=='pole'; imCullOn(IM);
    if(satL>=0 && k!=='pole') IM.layers.enable(satL);   // vysoké stožiare vidno aj v satelitnom pohľade zo stíhačky
    sceneAdd(IM); }
  if(lite) return;
  const P={ hv:[], lv:[] }, SEG=10;
  for(const sp of t.powerSpans||[]){ const arr=sp.hv? P.hv : P.lv;
    for(const [p,q] of sp.wires){ let px=p[0], py=p[1], pz=p[2];
      for(let s=1;s<=SEG;s++){ const k=s/SEG, x=p[0]+(q[0]-p[0])*k, z=p[2]+(q[2]-p[2])*k, y=p[1]+(q[1]-p[1])*k-4*sp.sag*k*(1-k);
        arr.push(px,py,pz,x,y,z); px=x; py=y; pz=z; } } }
  for(const [key,mat] of [['hv',K.wHV],['lv',K.wLV]]){ if(!P[key].length) continue;
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P[key],3)); g.computeBoundingSphere();
    const ls=new THREE.LineSegments(g,mat); ls.renderOrder=3; sceneAdd(ls); }
}

// stíhačka: náraz do stožiara (valec päty po vrch) alebo do vodičov (pás medzi najnižším prevesom a vrchom poľa)
const _pwQ2=[];
function powerObstacleAt(x,y,z){
  if(!POWER.grid) return null;
  _pwQ2.length=0; POWER.grid.query(x,z,_pwQ2);
  for(const sp of _pwQ2){
    for(const n of [sp.A,sp.B]){ if(n.kind==='none') continue; const S=POWER_SPEC[n.kind], r=Math.max(1.2,S.base*n.sc*.8);
      if(Math.hypot(x-n.x,z-n.z)<r && y<n.gy+S.H*n.sc) return { kind:'ptower' }; }
    const dx=sp.bx-sp.ax, dz=sp.bz-sp.az, L2=dx*dx+dz*dz; if(L2<1) continue;
    const k=((x-sp.ax)*dx+(z-sp.az)*dz)/L2; if(k<0 || k>1) continue;
    const d=Math.abs((x-sp.ax)*dz-(z-sp.az)*dx)/Math.sqrt(L2); if(d>sp.hw) continue;
    const lo=sp.loA+(sp.loB-sp.loA)*k-4*sp.sag*k*(1-k)-1.5, hi=sp.hiA+(sp.hiB-sp.hiA)*k+1.5;
    if(y>lo && y<hi) return { kind:'wire' };
  }
  return null;
}
