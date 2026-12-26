'use strict';
// Výšková budova so Slovenskou sporiteľňou a Prima bankou na Mlynskej a prízemné obchodné pavilóny za ňou – podľa fotiek.
// Pôdorys prízemia je z OSM (58388139, 58381588, 58397472, 58388012, garáže 58382242). Meranie striech LLS tu zlialo celý blok do jedného tvaru,
// preto sú polohy vyšších častí odhadnuté z fotiek a výšky len porovnané s LLS (23,5 / 26,4 / 27 / 31 m).
// Miestna sústava: u = pozdĺž priečelia na Mlynskej (SZ → JV), v = dovnútra bloku (JZ → SV), počiatok je západný roh sporiteľne.
const SPO={ B:null, ox:362, oz:-95.3, ux:.7737, uz:.6335, y:0, G:null };
const SPO_IDS={ 58388139:'veza', 58381588:'veza2', 58397472:'pavilon', 58388012:'pavilon2', 58382242:'garaze' };
const SPO_PAV=[[402.5,-76.7],[398.7,-72],[408,-64.3],[404.2,-59.7],[415.1,-50.8],[418.9,-55.3],[423.5,-51.5],[427.4,-56.1],[432.4,-52],[453.4,-77.7],[432.8,-94.7],[428.3,-89.3],[413.7,-101.7],[419.3,-109],[416.9,-110.9],[413.4,-106.6]];   // obvod pavilónov (OSM)
function spoMark(){ const B={}; for(const b of WORLD.buildings){ const k=SPO_IDS[b.id]; if(!k || b.custom) continue; b.custom='spo-'+k; b.namSigns=true; b.obb=footprintOBB(b.pts,b.area); B[k]=b; } if(B.veza && B.veza2 && B.pavilon && B.pavilon2) SPO.B=B; else for(const k in B){ B[k].custom=null; B[k].namSigns=false; } }
const spoW=(u,v)=>({ x:SPO.ox+SPO.ux*u+SPO.uz*v, z:SPO.oz+SPO.uz*u-SPO.ux*v });
const spoL=(x,z)=>{ const a=x-SPO.ox, b=z-SPO.oz; return [a*SPO.ux+b*SPO.uz, a*SPO.uz-b*SPO.ux]; };
function spoTile(key, w, draw){ const M=SPO.M||(SPO.M={}); if(M[key]) return M[key]; const t=new THREE.CanvasTexture(texCanvas(256,256,draw)); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1/w,1/w); t.anisotropy=8; return M[key]=new THREE.MeshLambertMaterial({ map:t }); }
function spoMats(){
  const shingle=(c,n)=>(g,W,H)=>{ const r=artRnd(n); g.fillStyle=c; g.fillRect(0,0,W,H); for(let j=0;j<8;j++) for(let i=0;i<9;i++){ g.fillStyle=r()<.5? 'rgba(0,0,0,'+(r()*.2)+')' : 'rgba(255,248,230,'+(r()*.18)+')'; g.fillRect(i*32-(j%2)*16,j*32,31,30); } g.fillStyle='rgba(0,0,0,.28)'; for(let j=0;j<8;j++) g.fillRect(0,j*32+30,W,2); };
  return { wall:spoTile('wall',4,(g,W,H)=>facPlaster(g,W,H,SPO_C)), dark:spoTile('dark',2.4,shingle('#77716a',5)), light:spoTile('light',2.4,shingle('#bdb2a2',6)), roof:spoTile('roof',5,(g,W,H)=>facPlaster(g,W,H,'#85837f')), band:spoTile('band',4,(g,W,H)=>facPlaster(g,W,H,'#d8bfa8')), under:spoTile('under',3,(g,W,H)=>facPlaster(g,W,H,'#a39d94')) };
}
const SPO_C='#dfdbd3';
// zvislá stena medzi bodmi A → B (pri pohľade zvonka zľava doprava); draw(g,w,h) kreslí v metroch, y zdola cez yy()
function spoWall(A, B, y0, y1, m){
  const l=Math.hypot(B[0]-A[0],B[1]-A[1]), h=y1-y0; let mat=m, U=[0,y0,l,y0,l,y1,0,y1];
  if(typeof m==='function'){ const P=Math.min(44,1800/l), t=new THREE.CanvasTexture(texCanvas(Math.max(8,Math.round(l*P)),Math.max(8,Math.round(h*P)),(g,W,H)=>{ facPlaster(g,W,H,SPO_C); m(spoPen(g,P,y1),l,h); })); t.anisotropy=8; mat=new THREE.MeshLambertMaterial({ map:t }); U=[0,0,1,0,1,1,0,1]; }
  return prkMesh(prkGeo([A[0],y0,-A[1], B[0],y0,-B[1], B[0],y1,-B[1], A[0],y1,-A[1]],U,[0,1,2,0,2,3]),mat,SPO.G);
}
// pero v metroch: x od ľavého okraja steny, y výška nad zemou
function spoPen(g, P, top){ const Y=y=>(top-y)*P; return { g, P, top,
  rect:(x,y,w,h,c)=>{ g.fillStyle=c; g.fillRect(x*P,Y(y+h),w*P,h*P); },
  glass:(x,y,w,h,f,n)=>glassRect(g,x*P,Y(y+h),w*P,h*P,f,n||1),
  text:(s,x,y,h,c,font,al,mw)=>{ g.fillStyle=c; g.font=(font||'bold')+' '+(h*P)+'px Arial'; g.textAlign=al||'center'; g.textBaseline='middle'; if(mw) g.fillText(s,x*P,Y(y),mw*P); else g.fillText(s,x*P,Y(y)); },
  // okenný pás: n tabúľ v tmavom ráme, alt = striedavo svetlé a tmavé polia
  strip:(x,y,w,h,n,frame,alt)=>{ g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(x*P-3,Y(y+h)-3,w*P+6,h*P+4); g.fillStyle=frame; g.fillRect(x*P,Y(y+h),w*P,h*P); const s=w/n, e=.07; for(let i=0;i<n;i++){ const X=(x+i*s+e)*P, W=(s-e*2)*P, T=Y(y+h-e), H=(h-e*2)*P, d=alt && (i*7+Math.round(y*3)+(i>>2))%5<2; const q=g.createLinearGradient(X,T,X+W,T+H); q.addColorStop(0,d? '#5b6067' : '#93a9b8'); q.addColorStop(1,d? '#474b51' : '#5c7080'); g.fillStyle=q; g.fillRect(X,T,W,H); facWinMark(g,X,T,W,H); } g.fillStyle='#b9b5ac'; g.fillRect(x*P-3,Y(y),w*P+6,.07*P); } }; }
// graffiti bez čitateľného textu: rad oblých tvarov s obrysom
function spoTag(p, x, y, h, c, n){ const g=p.g, P=p.P, top=p.top; g.lineJoin=g.lineCap='round'; for(const [w,col] of [[.3,'#2c2c30'],[.17,c]]){ const q=artRnd(n+11); g.strokeStyle=col; g.lineWidth=w*h*P; for(let i=0;i<4;i++){ const X=(x+i*h*.55)*P, Y=(top-y)*P, a=q()*6; g.beginPath(); if(q()<.5) g.arc(X,Y,h*.26*P,a,a+4.4); else { g.moveTo(X-h*.2*P,Y+h*.35*P); g.quadraticCurveTo(X+(q()-.5)*h*P,Y,X+h*.2*P,Y-h*.38*P); } g.stroke(); } } }
function spoStain(p, l, y1, n){ const r=artRnd(Math.round(l*7+y1)); for(let i=0;i<n;i++){ const x=r()*l, h=.5+r()*2.2; p.rect(x,y1-h,.08+r()*.25,h,'rgba(96,84,66,'+(.05+r()*.09)+')'); } }
function spoFlat(P, y, m, down){ const s=THREE.ShapeUtils.triangulateShape(P.map(q=>new THREE.Vector2(q[0],q[1])),[]).flat(); if(down) s.reverse(); return prkMesh(prkGeo(P.flatMap(q=>[q[0],y,-q[1]]),P.flatMap(q=>[q[0],q[1]]),s),m,SPO.G); }
function spoOff(P, d){ const n=P.length, N=i=>{ const a=P[(i+n)%n], b=P[(i+1)%n], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[1]-a[1])/l,-(b[0]-a[0])/l]; }; return P.map((q,i)=>{ const a=N(i-1+n), b=N(i), k=d/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]); return [q[0]+(a[0]+b[0])*k, q[1]+(a[1]+b[1])*k]; }); }
// šikmá rímsa po obvode: spodná hrana predsadená o d0 vo výške y0, horná o d1 vo výške y1
function spoSkirt(P, d0, y0, d1, y1, m, under){ const A=spoOff(P,d0), B=spoOff(P,d1), pos=[], uv=[], ix=[], h=Math.hypot(d0-d1,y1-y0); P.forEach((q,i)=>{ const j=(i+1)%P.length, l=Math.hypot(A[j][0]-A[i][0],A[j][1]-A[i][1]), k=pos.length/3; pos.push(A[i][0],y0,-A[i][1], A[j][0],y0,-A[j][1], B[j][0],y1,-B[j][1], B[i][0],y1,-B[i][1]); uv.push(0,0,l,0,l,h,0,h); ix.push(k,k+1,k+2,k,k+2,k+3); }); prkMesh(prkGeo(pos,uv,ix),m,SPO.G); if(under) spoFlat(A,y0,under,true); }
function spoBox(w, h, d, u, y, v, m){ const q=prkMesh(new THREE.BoxGeometry(w,h,d),m,SPO.G); q.position.set(u,y,-v); return q; }
// plochá strecha s atikou a oplechovaním
function spoTop(P, y, M, cap){ spoFlat(P,y-.3,M.roof); const I=spoOff(P,-.3); spoSkirt(P,.06,y-.02,-.3,y+.05,cap); P.forEach((q,i)=>{ const j=(i+1)%P.length; spoWall(I[j],I[i],y-.32,y+.05,M.wall); }); }
const spoRect=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
function spoSolid(u0, v0, u1, v1, h, id){ const c=spoW((u0+u1)/2,(v0+v1)/2); sqrSolid(sqrRect(c.x,c.z,-Math.atan2(SPO.uz,SPO.ux),(u1-u0)/2,(v1-v0)/2),h,id); }
function spoBuild(){
  const S=SPO.B; if(!S) return; const G=SPO.G=new THREE.Group(); let y=1e9; for(const k in S) for(const q of S[k].pts) y=Math.min(y,groundH(q.x,q.z)); SPO.y=y; G.position.set(SPO.ox,y,SPO.oz); G.rotation.y=-Math.atan2(SPO.uz,SPO.ux); scene.add(G);
  const M=spoMats(), cap=new THREE.MeshLambertMaterial({ color:0xb5a27c }), frame=new THREE.MeshLambertMaterial({ color:0x34373b });
  spoTower(M,cap,frame); spoGround(M,cap); spoPavilions(M,cap); if(S.garaze) spoGarages(M,cap);
  for(const k in S){ const h=k==='garaze'? 4 : k[0]==='p'? 5.1 : 4.4; S[k].yT=y+h; S[k].yG=y+h; }      // kolízia prízemia; vyššie časti majú vlastné telesá
  spoSolid(7.7,1.5,26.7,9.5,23.7,-9600); spoSolid(8.6,9.5,24.4,18.5,30.6,-9601); spoSolid(6.2,18.5,25.2,41.4,26.8,-9602); spoSolid(14.9,41.4,18.1,45.7,27.2,-9603); spoSolid(47,26.7,69,37,11.3,-9604);
}
const spoSill=k=>5.2+3.15*k;      // parapet okien k-teho poschodia
function spoTower(M, cap, frame){
  const lite='#d8d6d0', dk='#33363b', blank=n=>(p,l,h)=>spoStain(p,l,23.7,n);
  // predné krídlo na Mlynskú: šesť okenných pásov, bočné steny plné so stĺpcom malých okien pri jadre
  const a=[7.7,1.5,26.7,9.5], aT=23.7, small=(p,x)=>{ for(let k=0;k<6;k++) p.strip(x,spoSill(k)-.05,1.15,1.45,1,dk); };
  spoWall([a[0],a[1]],[a[2],a[1]],0,aT,p=>{ spoStain(p,19,aT,20); for(let k=0;k<6;k++) p.strip(.65,spoSill(k),17.7,1.6,16,dk,true); p.rect(12.3,.5,6.2,2.45,'#2f3236'); p.glass(12.4,.55,1.9,2.35,'#d9dad6',1); p.rect(14.5,.55,3.9,2.35,'#69b82d'); p.text('Prima banka',16.4,1.8,.42,'#fff'); });
  spoWall([a[2],a[1]],[a[2],a[3]],0,aT,p=>{ spoStain(p,8,aT,10); small(p,6.35); p.rect(.4,.5,5.6,2.4,'#69b82d'); p.text('Prima banka',2.6,1.75,.5,'#fff'); p.glass(4.4,.6,1.5,2.2,'#d9dad6',1); });
  spoWall([a[0],a[3]],[a[0],a[1]],0,aT,p=>{ spoStain(p,8,aT,12); small(p,.5); });
  spoWall([a[2],a[3]],[a[0],a[3]],0,aT,M.wall); spoTop(spoRect(...a),aT,M,cap);
  // zelená plachta Prima banky na JV stene (fotka)
  spoWall([26.78,2.3],[26.78,7],5.6,13.2,p=>{ const g=p.g; p.rect(0,5.6,4.7,7.6,'#8fbf6a'); p.rect(.12,5.72,4.46,7.36,'#a5cc85'); const P=p.P; g.strokeStyle='#fff'; g.lineWidth=.3*P; g.lineJoin='round'; g.beginPath(); g.moveTo(1.7*P,1.5*P); g.lineTo(2.3*P,2.15*P); g.lineTo(1.6*P,2.9*P); g.moveTo(2.2*P,1.4*P); g.arc(2.75*P,1.8*P,.42*P,-2.2,1.5); g.arc(2.75*P,2.6*P,.45*P,-1.5,2.4); g.stroke(); p.text('Prima banka',2.35,8.7,.62,'#fff'); p.text('LEVICE',2.35,7.2,.72,'#fff'); });
  // reklamná plocha na SZ stene – motív sa na fotkách mení, ostáva bez textu
  spoBox(.14,3.1,4.6,7.6,6.6,4.2,frame); spoWall([7.51,6.35],[7.51,2.05],5.2,8,p=>{ p.rect(0,5.2,4.3,2.8,'#8d99a3'); p.rect(0,5.2,4.3,1,'#6b7680'); });
  for(const [u,s] of [[26.7,1],[7.7,-1]]) for(const v of [3.2,5.8]){ spoBox(1.7,.05,.05,u+s*.85,s>0? 13.9 : 9.2,v,frame); spoBox(.35,.22,.3,u+s*1.7,s>0? 13.85 : 9.15,v,frame); if(s<0){ spoBox(1.7,.05,.05,u-.85,20.6,v,frame); spoBox(.35,.22,.3,u-1.7,20.55,v,frame); } }
  // jadro so zošikmeným vrchom a zvislým pásom okien schodiska
  const c0=8.6, c1=24.4, prof=[[9.5,27.6],[12.7,27.6],[16.8,30.6],[18.6,30.6]];
  for(const [u,s] of [[c0,-1],[c1,1]]){ const P=[[9.4,0],[18.6,0],...prof.slice().reverse()], q=THREE.ShapeUtils.triangulateShape(P.map(e=>new THREE.Vector2(...e)),[]).flat(); if(s<0) q.reverse(); prkMesh(prkGeo(P.flatMap(e=>[u,e[1],-e[0]]),P.flatMap(e=>e),q),M.wall,SPO.G);
    const L=[u+s*.04,17.3], R=[u+s*.04,18.3]; spoWall(s>0? L : R,s>0? R : L,4.6,28.4,p=>{ p.rect(0,4.6,1,23.8,'#8f8c86'); for(let k=0;k<15;k++) p.strip(.08,4.75+k*1.57,.84,1.3,1,dk); }); }
  spoWall([c0-.04,14.6],[c0-.04,13.9],21.6,23.5,p=>p.strip(0,21.62,.7,1.8,1,dk));
  spoWall([c0,9.5],[c1,9.5],23.4,27.6,M.wall); spoWall([c1,18.6],[c0,18.6],26.5,30.6,M.wall);
  for(let i=0;i<3;i++){ const [v0,h0]=prof[i], [v1,h1]=prof[i+1]; prkMesh(prkGeo([c0-.12,h0+.04,-v0, c1+.12,h0+.04,-v0, c1+.12,h1+.04,-v1, c0-.12,h1+.04,-v1],[0,v0,16,v0,16,v1,0,v1],[0,1,2,0,2,3]),i===1? M.wall : M.roof,SPO.G); }
  // šikmé tmavé zasklenie na streche predného krídla (odhad rozmerov)
  { const gl=new THREE.MeshPhongMaterial({ color:0x2b343c, specular:0x8899a5, shininess:60 }); prkMesh(prkGeo([12,23.5,-6.2, 25.6,23.5,-6.2, 25.6,26.6,-9.4, 12,26.6,-9.4],[0,0,1,0,1,1,0,1],[0,1,2,0,2,3]),gl,SPO.G); prkMesh(prkGeo([25.6,23.5,-6.2, 25.6,23.5,-9.5, 25.6,26.6,-9.5],[0,0,1,0,1,1],[0,1,2]),gl,SPO.G); prkMesh(prkGeo([12,23.5,-9.5, 12,23.5,-6.2, 12,26.6,-9.5],[0,0,1,0,1,1],[0,1,2]),gl,SPO.G); spoWall([25.6,9.5],[24.4,9.5],23.4,26.6,M.wall); for(let i=0;i<=6;i++){ const b=spoBox(.08,.08,4.45,12+i*2.26,25.08,7.8,cap); b.rotation.x=Math.atan2(3.1,3.2); } }
  spoBox(.07,5,.07,16,33,17.8,frame);
  // hlavné krídlo: na oboch stranách okenné pásy, druhé poschodie je loggia
  const m0=6.2, m1=25.2, v0=18.5, v1=41.4, mT=26.8, lo=8.1, hi=10.35;
  for(const s of [-1,1]){ const u=s<0? m0 : m1, A=s<0? [u,v1] : [u,v0], B=s<0? [u,v0] : [u,v1], In=u-s*1.4, e=.55;
    spoWall(A,B,0,lo,p=>{ spoStain(p,23,lo,20); p.strip(.6,spoSill(0),21.7,1.75,20,lite); });
    spoWall(A,B,hi,mT,p=>{ spoStain(p,23,mT,34); for(let k=2;k<7;k++) p.strip(.6,spoSill(k),21.7,1.55,22,lite); });
    const P=[In,A[1]], Q=[In,B[1]], d=s>0? 1 : -1; spoWall(P,Q,lo,hi,p=>{ p.rect(0,lo,23,hi-lo,'#8a8378'); for(let i=0;i<7;i++) p.strip(.8+i*3.1,lo+.55,2.7,1.45,3,'#77706a'); });
    for(const v of [v0+e/2,v1-e/2]) spoBox(1.4,hi-lo,e,u-s*.7,(lo+hi)/2,v,M.wall); for(let i=1;i<7;i++) spoBox(.32,hi-lo,.3,u-s*.3,(lo+hi)/2,v0+e+i*3.12,M.wall); spoBox(.14,.75,v1-v0-.1,u-s*.09,lo+.37,(v0+v1)/2,M.wall);
    const r=s<0? spoRect(u,v0,In,v1) : spoRect(In,v0,u,v1); spoFlat(r,lo+.01,M.under); spoFlat(r,hi-.01,M.under,true); }
  spoWall([m1,v1],[m0,v1],0,mT,p=>{ spoStain(p,19,mT,26); for(let k=0;k<7;k++) p.strip(m1-14.75,spoSill(k),1.05,1.3,1,dk); }); spoWall([m0,v0],[m1,v0],0,mT,M.wall); spoTop(spoRect(m0,v0,m1,v1),mT,M,cap);
  // ustúpené najvyššie podlažie
  const t=[7.8,18.5,23.6,34], tT=30; spoWall([t[2],t[1]],[t[2],t[3]],mT-.3,tT,p=>p.strip(.3,27.4,14.8,1.6,14,lite)); spoWall([t[0],t[3]],[t[0],t[1]],mT-.3,tT,p=>p.strip(.4,27.4,14.8,1.6,14,lite)); spoWall([t[2],t[3]],[t[0],t[3]],mT-.3,tT,M.wall);
  spoSkirt(spoRect(...t),.5,tT-.35,.15,tT+.35,cap,M.under); spoFlat(spoOff(spoRect(...t),.15),tT+.35,M.roof);
  // schodisková veža na SV konci
  const w=[14.9,41.3,18.1,45.7], wT=27.2; spoWall([w[2],w[1]],[w[2],w[3]],0,wT,blank(8)); spoWall([w[0],w[3]],[w[0],w[1]],0,wT,p=>{ spoStain(p,4.4,wT,8); for(const [x,yy,c] of [[.6,1.6,'#a8484f'],[1.9,2.3,'#4c4c52'],[2.4,1.2,'#c9b43c']]) spoTag(p,x,yy,.6,c,x*10|0); });
  spoWall([w[2],w[3]],[w[0],w[3]],0,wT,p=>{ spoStain(p,3.2,wT,5); for(let k=0;k<14;k++) p.strip(2.15,3+k*1.68,.8,1.5,1,dk); p.rect(1.9,0,1.05,2.3,'#7a4b30'); }); spoTop(spoRect(...w),wT,M,cap);
}
function spoGround(M, cap){
  // nízka prístavba sporiteľne: biele steny, výklady, modrá a zelená tabuľa
  const S=[[0,0],[19.8,0],[19.8,2],[10,2],[10,25.7],[0,25.7]], T=4.35, fr='#c9ccca';
  spoWall(S[0],S[1],0,T,p=>{ spoStain(p,19.8,T,14); p.glass(.8,.15,8.9,2.95,fr,7); p.rect(2.2,.1,1.5,2.3,'#4b565e'); p.rect(2.3,.15,1.3,2.2,'#7e929e'); p.rect(5.6,.9,.95,1.4,'#dfe3e4'); p.rect(5.7,1.6,.75,.45,'#27508f'); p.rect(7.7,.75,.85,1.55,'#2465b5'); p.rect(7.85,1.5,.55,.4,'#1b2a3c');
    p.rect(1.1,3.3,6.6,.85,'#a9d0f2'); p.text('SLOVENSKÁ',2.4,3.86,.46,'#123f8c','bold','left'); p.text('sporiteľňa',2.4,3.47,.32,'#123f8c','bold','left'); p.rect(5.75,3.68,.46,.12,'#e2231a'); p.rect(5.75,3.86,.46,.12,'#e2231a'); p.rect(5.75,3.5,.46,.12,'#e2231a'); p.rect(5.75,3.74,.12,.2,'#e2231a'); p.rect(6.09,3.54,.12,.22,'#e2231a'); p.rect(5.93,4,.1,.1,'#e2231a');
    p.rect(10.3,0,3,3,'#6c6a66'); p.rect(11.7,.05,1.4,2.2,'#e3e2de'); p.glass(10.4,.1,1.1,2.6,fr,1); p.glass(13.8,.05,1.1,2.9,'#6f655c',1); p.rect(15.3,0,4.3,3,'#4a4f4a'); p.glass(15.4,.35,2.3,2.6,fr,2); p.rect(17.9,0,1.6,3,'#69b82d'); p.rect(18.1,.05,1.1,2.2,'#33433a'); p.rect(15.2,3.2,4.5,.72,'#69b82d'); p.text('Prima banka',17.6,3.56,.46,'#fff'); });
  spoWall(S[1],S[2],0,T,M.wall); spoWall(S[5],S[0],0,T,p=>{ spoStain(p,25.7,T,22); p.glass(11.5,.5,11.4,2.3,'#8d8a84',9); p.glass(3.2,1.2,2.4,1.1,'#d8d6d0',2); p.rect(0,0,25.7,.35,'#8f8a82'); }); spoWall([10,25.7],[0,25.7],0,T,M.wall); spoTop(S,T,M,cap);
  // kaderníctvo a obchod na severnom rohu: výklady pod tmavou šindľovou rímsou
  const K=[[0,25.7],[14.5,25.7],[14.5,42.3],[5.2,42.3],[5.2,34.3],[0,34.3]], H=3.1; const shop=(n,door)=>(p,l)=>{ p.rect(0,0,l,.55,'#8d867c'); p.glass(.3,.6,l-.6,2.3,'#e4e2dc',n); if(door!==undefined){ p.rect(door-.75,0,1.5,3,'#e4e2dc'); p.glass(door-.65,.1,1.3,2.8,'#34373b',2); } };
  spoWall(K[2],K[3],0,H,p=>{ p.rect(0,0,9.3,.55,'#8d867c'); p.glass(4.4,.6,4.6,2.3,'#e4e2dc',3); p.rect(3,0,1.1,2.9,'#e4e2dc'); p.glass(3.1,.1,.9,2.7,'#6d6a66',1); p.glass(.9,.6,1.8,2.3,'#e4e2dc',2); }); spoWall(K[3],K[4],0,H,shop(5)); spoWall(K[4],K[5],0,H,shop(4,2.4)); spoWall(K[5],K[0],0,H,shop(6)); spoWall(K[1],K[2],0,H,M.wall);
  spoSkirt(K,.75,H-.05,-.25,4.35,M.dark,M.under); spoFlat(spoOff(K,-.25),4.35,M.roof);
  spoWall([5.05,41.6],[5.05,36.6],3.95,5.1,p=>{ p.rect(0,3.95,5,1.15,'#eceae6'); p.rect(.06,4.01,4.88,1.03,'#f7f6f3'); p.text('RÝCHLO',.95,4.62,.3,'#26282b'); p.text('KADERNÍCTVO',3.1,4.62,.46,'#26282b','bold','center',3); p.text('LEVICE',2.6,4.2,.24,'#b3432f'); }); spoWall([5.12,36.6],[5.12,41.6],3.95,5.1,M.under);
  // rímsa na južnom rohu predného krídla
  spoSkirt([[19.85,1.5],[26.7,1.5],[26.7,9.45],[19.85,9.45]],.75,3.05,0,3.85,M.light,M.under);
}
function spoPavilions(M, cap){
  const P=[[22,11.2],[35.5,11.2],...SPO_PAV.map(q=>spoL(...q)),[22,41.2]], H=3.1, n=P.length, seen=['#c84a4a','#3d6fb5','#7a4fa0','#e0b92e','#39393d'];
  P.forEach((A,i)=>{ const B=P[(i+1)%n], l=Math.hypot(B[0]-A[0],B[1]-A[1]), nx=(B[1]-A[1])/l, nv=-(B[0]-A[0])/l; if(i===n-1) return; const viet=A[1]<0 && nv<-.9 && l>12 && B[0]<75, link=i===0;
    spoWall(A,B,0,H,p=>{ p.rect(0,0,l,H,nv>.9? '#d9d5cc' : '#dcc6b2'); spoStain(p,l,H,l*1.2); p.rect(0,0,l,.3,'#9b948a');
      if(link){ p.glass(5,.4,l-5.6,2.5,'#c9ccca',6); }
      else if(nv>.9 && l>20){ const r=artRnd(77); p.strip(.4,1.75,l-.8,1.2,Math.round(l/1.3),'#8f8a80',true); for(let k=0;k<9;k++) spoTag(p,1.5+k*(l-4)/9+r(),.75+r()*.3,.55+r()*.5,seen[k%5],k+3); }
      else if(viet){ p.glass(.5,.35,l-1,2.55,'#e6e2da',Math.round(l/1.5)); p.rect(l*.42,.05,1.7,2.85,'#e6e2da'); p.glass(l*.42+.1,.1,1.5,2.7,'#7c5a34',2); }
      else if(nv<-.9 && l>4){ p.glass(l*.45,.7,l*.5,2.2,'#e2ded6',Math.max(2,Math.round(l*.35))); p.strip(l*.08,2,l*.25,.7,3,'#77726a'); }
      else if(l>5) p.strip(l*.1,1.75,l*.8,1.15,Math.max(2,Math.round(l*.8/1.3)),'#e2ded6'); });
    spoWall(A,B,H,4.6,M.band);
    if(viet){ const s=[(B[0]-A[0])/l,(B[1]-A[1])/l], at=(t,d)=>[A[0]+s[0]*t+nx*d,A[1]+s[1]*t+nv*d], w=l*.31; for(const [k,txt] of [[0,'VIETNAMSKÁ KUCHYŇA'],[1,'VIET HOME'],[2,'']]) spoWall(at(.4+k*(w+.1),.06),at(.4+k*(w+.1)+w,.06),3.72,4.42,p=>{ p.rect(0,3.72,w,.7,k===1? '#5b3b34' : '#4d4a4c'); for(const x of txt? [.35,w-.35] : [.6,w*.35,w*.62,w-.6]){ p.g.fillStyle='#d9b9a0'; p.g.beginPath(); p.g.arc(x*p.P,.35*p.P,.24*p.P,0,7); p.g.fill(); } if(txt) p.text(txt,w/2,4.06,.36,'#f3e6d6','bold','center',w-1.4); });
      const yel=new THREE.MeshLambertMaterial({ color:0xd9b33a }); for(let t=.4;t<l;t+=(l-.8)/5){ const q=at(t,.68); spoBox(.08,3.05,.08,q[0],1.53,q[1],yel); } } });
  spoSkirt(P,.8,H-.05,0,3.65,M.light,M.under); spoSkirt(P,.4,4.5,-.55,5.15,M.dark,M.under); spoFlat(spoOff(P,-.55),5.15,M.roof);
  // tabule na spojovacej chodbe medzi vežou a pavilónom
  spoWall([28.2,10.3],[34.7,10.3],3.72,4.72,p=>{ p.rect(0,3.72,6.5,1,'#2d3a33'); p.text('TEXTIL-OBUV DOMÁCE POTREBY',3.25,4.23,.42,'#e8e4d8','bold','center',6.1); }); spoWall([34.7,10.36],[28.2,10.36],3.72,4.72,M.under);
  spoWall([27.1,11.1],[30.6,11.1],2.2,2.95,p=>{ p.rect(0,2.2,3.5,.75,'#35332f'); p.text('MIX',1.1,2.57,.46,'#f2efe8'); p.text('Media',2.4,2.57,.34,'#f2efe8','normal'); });
  // vyvýšená hala s dvojitou rímsou a pásom okien (výška a hĺbka odhadnuté z fotiek)
  const h=spoRect(47,26.7,69,37); h.forEach((A,i)=>{ const B=h[(i+1)%4], l=Math.hypot(B[0]-A[0],B[1]-A[1]); spoWall(A,B,4.9,8.9,p=>{ spoStain(p,l,8.9,l); p.strip(.4,7.7,l-.8,1,Math.round(l/1.2),'#5d5a55',true); }); spoWall(A,B,8.9,10.5,M.wall); });
  spoSkirt(h,.7,8.85,0,9.6,M.dark,M.under); spoSkirt(h,.35,10.4,-.6,11.3,M.dark,M.under); spoFlat(spoOff(h,-.6),11.3,M.roof);
  for(const v of [27.6,28.1]) spoBox(.05,7.2,.05,69.8,8.8,v,cap); for(let k=0;k<16;k++) spoBox(.04,.04,.5,69.8,5.5+k*.42,27.85,cap);      // rebrík na strechu
}
function spoGarages(M, cap){ const P=SPO.B.garaze.pts.map(q=>spoL(q.x,q.z)); if(P.reduce((s,a,i)=>{ const b=P[(i+1)%P.length]; return s+a[0]*b[1]-b[0]*a[1]; },0)<0) P.reverse(); P.forEach((A,i)=>{ const B=P[(i+1)%P.length], l=Math.hypot(B[0]-A[0],B[1]-A[1]), nv=-(B[0]-A[0])/l; spoWall(A,B,0,3.8,nv>.8? p=>{ spoStain(p,l,3.8,14); for(let k=0;k<3;k++){ const w=(l-1.6)/3-.5, x=.8+k*(w+.75); p.rect(x-.08,0,w+.16,2.45,'#6a675f'); p.rect(x,0,w,2.35,'#8c8f88'); for(let j=1;j<6;j++) p.rect(x,j*.4,w,.03,'#6f726c'); } } : M.wall); }); spoSkirt(P,.25,3.7,0,4.05,M.dark,M.under); spoFlat(P,4.05,M.roof); }
