'use strict';
// Levice 3D – modely vlakov (rušne, motorové jednotky, vozne) podľa fotiek z Wikimedia Commons
/* Vozidlo = jedna sieť s farbami vrcholov a jedným spoločným materiálom (jedno volanie kreslenia na vozeň); čísla vozidiel sú v malom atlase,
   ostatné vrcholy mieria na jeho biele miesto. Lokálne +z = dopredu, y = 0 je temeno koľajnice, L = dĺžka cez nárazníky.
   Skriňu robí trmShell: priečny profil (úrovne zdola nahor) natiahnutý po dĺžke, čelá majú vlastný sklon a zaoblené rohy.
   Z fotiek sú tvary a nátery; rozmery detailov (dvere, okná, strešné skrinky) sú odhad. Farbu TC.dark majú len okná, ktoré v noci svietia (daynight.js). */
const TC={ red:0xc8161e, lgrey:0xc3c7ca, dgrey:0x3a3e44, white:0xf0f0ec, cream:0xe2dccb, grey:0x8a8f94, roof:0x75736f, dark:0x1d262e, black:0x26272a,
  blue:0x1f4e9c, yellow:0xf2c200, brown:0x6b3a32, rust:0x7c4a2d, silver:0xa9afb5, orange:0xe0661c,
  glass:0x33424e, steel:0x9b9c9c, bogie:0x34322f, dred:0xa5131b, maroon:0x9c2430, frame:0x4b4f52, panto:0x7a2520, lamp:0xfff6da, rear:0x8c1512 };
const TRM_TXT=[['861 020-0','#c8161e','#fff'],['813 041-5','#f0f0ec','#15181b'],['913 041-0','#f0f0ec','#15181b'],['362 003-6','#f0f0ec','#15181b'],
  ['754 011-5','#b3141b','#fff'],['753 109-8','#b3141b','#fff'],['742 123-3','#b3141b','#fff'],['2','#c8161e','#fff']];
function trmAtlas(){                             // 8 políčok 128 × 32 v dvoch stĺpcoch, spodná polovica biela
  const t=new THREE.CanvasTexture(texCanvas(256,256,c=>{ c.fillStyle='#fff'; c.fillRect(0,0,256,256); c.textAlign='center'; c.textBaseline='middle'; c.font='bold 25px Arial, sans-serif';
    TRM_TXT.forEach(([s,bg,fg],i)=>{ const x=(i%2)*128, y=(i>>1)*32; c.fillStyle=bg; c.fillRect(x,y,128,32); c.fillStyle=fg; c.fillText(s,x+64,y+17,120); }); }));
  t.anisotropy=4; return t;
}
/* ---------- stavebnica ---------- */
function trmKit(L){
  const P=[], C=[], U=[], c=new THREE.Color(), W=[.75,.2], K={ L };
  const tri=(a,b,d,hex,ua,ub,ud)=>{ c.setHex(hex); for(const [p,u] of [[a,ua],[b,ub],[d,ud]]){ P.push(p[0],p[1],p[2]); C.push(c.r,c.g,c.b); U.push(...(u||W)); } };
  const quad=(a,b,d,e,hex,uv)=>{ const u=uv||[]; tri(a,b,d,hex,u[0],u[1],u[2]); tri(a,d,e,hex,u[0],u[2],u[3]); };   // proti smeru hodín pri pohľade zvonka
  K.tri=tri; K.quad=quad;
  K.box=(w,h,l,x,y,z,hex)=>{ const a=x-w/2, b=x+w/2, d=y-h/2, e=y+h/2, f=z-l/2, g=z+l/2;
    quad([a,d,g],[b,d,g],[b,e,g],[a,e,g],hex); quad([b,d,f],[a,d,f],[a,e,f],[b,e,f],hex); quad([b,d,g],[b,d,f],[b,e,f],[b,e,g],hex);
    quad([a,d,f],[a,d,g],[a,e,g],[a,e,f],hex); quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],hex); quad([a,d,f],[b,d,f],[b,d,g],[a,d,g],hex); };
  K.both=(w,h,l,x,y,z,hex)=>{ K.box(w,h,l,x,y,z,hex); K.box(w,h,l,-x,y,z,hex); };
  // valec okolo osi 'x' | 'y' | 'z'; hex2 = farba podstáv
  K.cyl=(ax,r,l,x,y,z,hex,n,hex2)=>{ n=n||12; const at=(k,s)=>{ const t=k/n*Math.PI*2, u=Math.cos(t)*r, v=Math.sin(t)*r; return ax==='z'? [x+u,y+v,z+s*l/2] : ax==='x'? [x+s*l/2,y+u,z+v] : [x+v,y+s*l/2,z+u]; };
    const o=s=>ax==='z'? [x,y,z+s*l/2] : ax==='x'? [x+s*l/2,y,z] : [x,y+s*l/2,z];
    for(let k=0;k<n;k++){ quad(at(k,-1),at(k+1,-1),at(k+1,1),at(k,1),hex); tri(o(1),at(k,1),at(k+1,1),hex2||hex); tri(o(-1),at(k+1,-1),at(k,-1),hex2||hex); } };
  // tyč medzi dvoma bodmi (zberače, zábradlia)
  K.rod=(a,b,r,hex)=>{ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(), u=(Math.abs(d.y)>.9? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0)).cross(d).normalize(), v=d.clone().cross(u);
    const q=(p,k)=>{ const t=k*Math.PI/2+Math.PI/4, s=Math.cos(t)*r*1.41, w=Math.sin(t)*r*1.41; return [p[0]+u.x*s+v.x*w,p[1]+u.y*s+v.y*w,p[2]+u.z*s+v.z*w]; };
    for(let k=0;k<4;k++) quad(q(a,k),q(a,k+1),q(b,k+1),q(b,k),hex); };
  // plocha na boku x = ±X (body [z,y] proti smeru hodín pri pohľade na pravý bok s +z vľavo); sd: 1, -1 alebo 0 = oba
  K.wall=(pts,X,hex,sd)=>{ for(const s of sd? [sd] : [1,-1]) for(let i=1;i<pts.length-1;i++){ const a=pts[0], b=pts[i], d=pts[i+1], v=q=>[s*X,q[1],q[0]];
      const cw=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])<0; if(cw===(s>0)) tri(v(a),v(b),v(d),hex); else tri(v(a),v(d),v(b),hex); } };
  K.pane=(z0,z1,y0,y1,X,hex,sd)=>K.wall([[z0,y0],[z1,y0],[z1,y1],[z0,y1]],X,hex,sd);
  K.win=(z,w,y0,y1,X,sd,fr)=>{ K.pane(z-w/2-.06,z+w/2+.06,y0-.06,y1+.06,X+.012,fr===undefined? TC.black : fr,sd); K.pane(z-w/2,z+w/2,y0,y1,X+.024,TC.dark,sd); };
  K.port=(z,y,r,X,sd)=>{ for(const [q,o,h] of [[r+.05,.012,TC.black],[r,.024,TC.glass]]){ const p=[]; for(let k=0;k<12;k++) p.push([z+Math.cos(k*Math.PI/6)*q,y+Math.sin(k*Math.PI/6)*q]); K.wall(p,X+o,h,sd); } };
  // plocha na čele: zf(y) = priebeh čela, dir 1 predok, -1 zadok; bez uv jednofarebná, t = index textu v atlase
  K.face=(dir,x0,x1,y0,y1,zf,off,hex,t)=>{ const p=(x,y)=>[dir*x,y,dir*(zf(y)+off)]; let uv; if(t!==undefined){ const u=(t%2)*.5, v=1-(t>>1)*.125; uv=[[u,v-.125],[u+.5,v-.125],[u+.5,v],[u,v]]; hex=0xffffff; }
    quad(p(x0,y0),p(x1,y0),p(x1,y1),p(x0,y1),hex,uv); };
  K.lamp=(dir,x,y,r,zf,hex)=>{ const n=10, z=zf(y); for(const [q,o,h] of [[r+.035,.02,TC.black],[r,.035,hex]]) for(let k=0;k<n;k++){ const a=k/n*6.2832, b=(k+1)/n*6.2832, v=(t,m)=>[dir*(x+Math.cos(t)*q*m),y+Math.sin(t)*q*m,dir*(z+o)]; tri(v(0,0),v(a,1),v(b,1),h); } };
  // koleso v osi x a podvozok: dvojkolesia, rám, ložiská a pružiny; wb = rázvor, r = polomer
  K.axle=(z,r)=>{ for(const s of [-1,1]){ K.cyl('x',r,.13,s*.75,r,z,TC.steel,14,TC.bogie); K.box(.16,.26,.28,s*1.0,r,z,TC.bogie); } K.cyl('x',.09,1.4,0,r,z,TC.bogie,6); };
  K.bogie=(z,wb,r,hex)=>{ hex=hex||TC.bogie; r=r||.46; for(const s of [-1,1]){ K.axle(z+s*wb/2,r); for(const q of [-1,1]) K.box(.14,.34,.2,s*1.03,r+.22,z+q*(wb/2-.38),TC.black); }
    const fy=Math.min(r+.3,.74); K.both(.12,.24,wb+.9,1.08,fy,z,hex); K.box(1.9,.22,.5,0,fy-.1,z,hex); };
  // nárazníky, háčik a hadice na oboch (alebo jednom) koncoch
  K.buffers=(ends,y,hex)=>{ for(const d of ends||[1,-1]){ for(const s of [-1,1]){ K.cyl('z',.1,.5,s*.875,y||1.05,d*(L/2-.3),TC.bogie,8); K.box(.46,.34,.07,s*.875,y||1.05,d*(L/2-.045),hex||TC.black); K.box(.05,.5,.05,s*.4,(y||1.05)-.4,d*(L/2-.45),TC.black); } K.box(.16,.26,.4,0,(y||1.05)-.05,d*(L/2-.35),TC.black); } };
  // šikmé čierno-žlté pruhy na pluhu
  K.stripes=(dir,hw,y0,y1,zf,a,b,n)=>{ for(let k=0;k<n;k++){ const x=-hw+k*2*hw/n, w=2*hw/n, sk=Math.min(w,(y1-y0)*.6), z=y=>dir*(zf(y)+.015), hex=k%2? a : b;
      quad([dir*x,y0,z(y0)],[dir*(x+w),y0,z(y0)],[dir*Math.min(hw,x+w+sk),y1,z(y1)],[dir*Math.min(hw,x+sk),y1,z(y1)],hex); } K.face(dir,-hw,hw,y0,y1,zf,.006,b); };
  /* skriňa: lv = [[x,y,farba pásu nad úrovňou], …] po hornú úroveň; F/B = { z(y), r, col(i) } predné a zadné čelo (z kladné, zadné sa zrkadlí) */
  K.shell=(lv,F,B)=>{ B=B||F; const sec=[], add=(E,d)=>{ const n=E.r? (E.n||3) : 0, a=[]; for(let k=0;k<=n;k++){ const t=n? k/n*Math.PI/2 : 0;     // od čela (k = 0) k boku
        a.push({ e:E, front:n>0 && k<n, p:lv.map(([x,y])=>{ const r=Math.min(E.r||0,x*.95), q=x-r*(1-Math.sin(t)); return [q,y,d*(E.z(y)-(E.r||0)*(1-Math.cos(t)))]; }) }); } return a; };
    sec.push(...add(F,1)); const nF=sec.length; sec.push(...add(B,-1).reverse());
    for(let s=0;s<sec.length-1;s++){ const A=sec[s].p, D=sec[s+1].p, E= s<nF-1? F : s>nF-1? B : null;
      for(let i=0;i<lv.length-1;i++){ const hex=E && E.col? E.col(i,lv[i][2]) : lv[i][2], m=p=>[-p[0],p[1],p[2]];
        quad(A[i],D[i],D[i+1],A[i+1],hex); quad(m(D[i]),m(A[i]),m(A[i+1]),m(D[i+1]),hex); } }
    const T=lv.length-1; for(let s=0;s<sec.length-1;s++){ const a=sec[s].p[T], b=sec[s+1].p[T]; if(a[0]>.01) quad(a,b,[-b[0],b[1],b[2]],[-a[0],a[1],a[2]],lv[T][2]); }   // vrch strechy
    for(const [E,p,d] of [[F,sec[0].p,1],[B,sec[sec.length-1].p,-1]]) for(let i=0;i<T;i++){ const hex=E.col? E.col(i,lv[i][2]) : lv[i][2], a=p[i], b=p[i+1];
      if(d>0) quad([-a[0],a[1],a[2]],a,b,[-b[0],b[1],b[2]],hex); else quad(a,[-a[0],a[1],a[2]],[-b[0],b[1],b[2]],b,hex); } };
  // normály: hladké v hranách do ~35°, ostré inak; výsledná geometria
  K.done=()=>{ const n=P.length/9, FN=new Float32Array(n*3), H=new Map(), N=new Float32Array(P.length), key=i=>Math.round(P[i]*500)+','+Math.round(P[i+1]*500)+','+Math.round(P[i+2]*500);
    for(let f=0;f<n;f++){ const i=f*9, ax=P[i+3]-P[i], ay=P[i+4]-P[i+1], az=P[i+5]-P[i+2], bx=P[i+6]-P[i], by=P[i+7]-P[i+1], bz=P[i+8]-P[i+2]; let x=ay*bz-az*by, y=az*bx-ax*bz, z=ax*by-ay*bx; const l=Math.hypot(x,y,z)||1;
      FN[f*3]=x/l; FN[f*3+1]=y/l; FN[f*3+2]=z/l; for(let k=0;k<3;k++){ const q=key(i+k*3), a=H.get(q); if(a) a.push(f); else H.set(q,[f]); } }
    for(let f=0;f<n;f++) for(let k=0;k<3;k++){ const i=f*9+k*3, a=FN[f*3], b=FN[f*3+1], d=FN[f*3+2]; let x=0,y=0,z=0; for(const g of H.get(key(i))){ const p=FN[g*3], q=FN[g*3+1], r=FN[g*3+2]; if(p*a+q*b+r*d>.82){ x+=p; y+=q; z+=r; } }
      const l=Math.hypot(x,y,z)||1; N[i]=x/l; N[i+1]=y/l; N[i+2]=z/l; }
    const G=new THREE.BufferGeometry(); for(const [k,a,s] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]]) G.setAttribute(k,new THREE.Float32BufferAttribute(a,s)); G.computeBoundingSphere(); return G; };
  return K;
}
// čelo po úsekoch: [[y,z],…] → z(y)
function trmProfile(pts){ return y=>{ if(y<=pts[0][0]) return pts[0][1]; for(let i=1;i<pts.length;i++) if(y<=pts[i][0]){ const a=pts[i-1], b=pts[i]; return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]); } return pts[pts.length-1][1]; }; }
/* ---------- motorové jednotky ---------- */
// 861: krajný (head) a stredný vozeň; podvozky medzi vozňami sú spoločné (kreslí ich krajný vozeň)
function trm861(L, head){
  const K=trmKit(L), X=1.42, e=L/2-.06, nose=trmProfile([[.4,L/2-.5],[1.0,L/2-.3],[1.9,L/2-.3],[2.35,L/2-.42],[3.6,L/2-1.35],[4.0,L/2-1.95],[4.22,L/2-2.7]]);
  const lv=[[1.3,.45,TC.dgrey],[1.38,.95,TC.red],[X,1.15,TC.red],[X,1.95,TC.lgrey],[X,2.35,TC.lgrey],[X,3.42,TC.red],[X,3.52,TC.roof],[1.3,3.8,TC.roof],[1.02,4.0,TC.roof],[.6,4.15,TC.roof],[0,4.2,TC.roof]];
  const flat={ z:()=>e }, F={ z:nose, r:.75, n:5, col:(i,h)=>i===0? TC.dgrey : TC.white };
  K.shell(lv, head? F : flat, flat); K.box(2.5,2.9,.12,0,2.5,-L/2+.03,TC.black); if(!head) K.box(2.5,2.9,.12,0,2.5,L/2-.03,TC.black);
  const dz= head? -1.2 : 0;                                                            // dvojkrídlové dvere, okolo nich červené pole
  K.pane(dz-.78,dz+.78,.62,3.3,X+.012,TC.dred); for(const s of [-1,1]){ K.pane(dz+s*.39-.3,dz+s*.39+.3,1.5,3.05,X+.03,TC.dark); K.pane(dz+s*.39-.36,dz+s*.39+.36,.7,1.4,X+.022,TC.red); } K.pane(dz-.015,dz+.015,.65,3.28,X+.034,TC.black);
  const slope=(a,b)=>K.wall([[a,1.94],[b,1.94],[b,2.5],[a+(b-a)*.28,2.5]],X+.008,TC.red);        // červený pás smerom ku koncu stúpa
  if(head){ for(const z of [5.6,4.3,3.0,1.7]) K.win(z,.86,2.2,3.22,X); for(const z of [-3.1,-4.35]) K.win(z,.9,2.2,3.22,X); K.win(-6.6,.9,2.62,3.22,X); K.win(-8.0,.9,2.62,3.22,X); slope(-5.2,-e); }
  else { for(const s of [-1,1]){ for(const z of [2.0,3.3]) K.win(s*z,.9,2.2,3.22,X); for(const z of [5.6,6.9]) K.win(s*z,.9,2.62,3.22,X); slope(s*4.2,s*e); } }
  if(head){
    const f=nose, zc=6.55;                                                             // kabína: červené pole s bočným oknom, čelné sklo od nápisu po strechu
    K.wall([[zc,1.94],[8.35,1.94],[8.12,2.5],[7.45,3.42],[zc,3.42]],X+.01,TC.red); K.wall([[zc+.18,2.2],[8.0,2.2],[7.3,3.25],[zc+.18,3.25]],X+.03,TC.glass);
    const g=(x0,x1,y0,y1,h,o)=>K.face(1,x0,x1,y0,y1,f,o,h);
    for(const [a,b] of [[2.35,3.6],[3.6,3.98]]){ g(-.66,.66,a,b,TC.black,.012); if(a<3) g(-.6,.6,2.42,3.42,TC.glass,.024); }
    g(-.62,.62,1.92,2.34,TC.red,.03); g(-.5,.5,1.48,1.9,TC.red,.014); K.face(1,-.44,.44,1.6,1.84,f,.03,0,0);
    for(const s of [-1,1]){ K.face(1,s*.66-.24,s*.66+.24,1.42,1.72,f,.012,TC.black); K.lamp(1,s*.75,1.57,.09,f,TC.lamp); K.lamp(1,s*.55,1.57,.075,f,TC.lamp); K.rod([s*.1,2.42,f(2.42)+.05],[s*.42,3.0,f(3.0)+.05],.018,TC.black); K.box(.5,.3,.16,s*.86,1.0,L/2-.24,TC.dgrey); }
    K.lamp(1,0,3.78,.1,f,TC.lamp); K.box(1.1,.42,.12,0,.98,L/2-.28,TC.black); K.box(.34,.26,.32,0,.95,L/2-.16,TC.red); K.box(2.1,.3,.1,0,.32,L/2-.55,TC.yellow);
    K.bogie(L/2-3.2,2.4,.43); K.bogie(-L/2,2.7,.43); K.box(2.3,.5,5.2,0,.68,2.2,TC.dgrey);
    for(const [z,l,h] of [[5.2,1.6,.3],[1.6,2.4,.42],[-1.6,1.3,.34],[-5.6,2.6,.4]]){ K.box(1.5,h,l,0,4.15+h/2-.08,z,TC.lgrey); K.cyl('y',.32,.05,0,4.1+h,z,TC.dgrey,10); }
  } else { K.box(2.3,.5,8,0,.68,0,TC.dgrey); for(const [z,l] of [[4.5,2.4],[-3.8,3]]){ K.box(1.6,.38,l,0,4.28,z,TC.lgrey); K.cyl('y',.34,.05,0,4.48,z,TC.dgrey,10); } }
  return K.done();
}
// 813 / 913: dvojnápravové vozne s rovným čelom a dvoma veľkými oknami; motorový má výfuk a chladenie na streche
function trm813(L, t){
  const K=trmKit(L), X=1.45, B=L/2-.55, f=trmProfile([[.5,B-.12],[1.0,B],[2.3,B],[3.68,B-.16],[3.9,B-.3],[4.02,B-.42]]), r={ z:()=>B };
  const lv=[[X,.85,TC.lgrey],[X,1.15,TC.white],[X,2.12,TC.red],[X,3.42,TC.lgrey],[1.42,3.68,TC.lgrey],[1.2,3.88,TC.lgrey],[0,4.02,TC.lgrey]];
  K.shell(lv,{ z:f, r:.06, n:1 },r); K.box(1.3,2.3,.5,0,2.2,-B-.25,TC.black);
  for(const s of [-1,1]){ K.face(1,s*.67-.6,s*.67+.6,2.36,3.36,f,.012,TC.black); K.face(1,s*.67-.55,s*.67+.55,2.42,3.3,f,.024,TC.glass); K.rod([s*.3,3.42,f(3.42)+.05],[s*.62,2.7,f(2.7)+.05],.016,TC.black);
    K.lamp(1,s*1.16,1.9,.1,f,TC.dgrey); K.lamp(1,s*.88,1.9,.1,f,TC.lamp); K.rod([s*1.5,2.5,B-.35],[s*1.5,3.2,B-.4],.05,TC.black); }
  K.face(1,-.3,.3,3.62,3.82,f,.03,TC.black); K.lamp(1,0,3.72,.08,y=>f(y)+.02,TC.lamp); K.face(1,-1.2,-.55,1.48,1.66,f,.02,0,t);
  K.box(2.5,.42,.1,0,.68,B-.05,TC.dgrey); K.stripes(1,1.25,.3,.52,()=>B,TC.yellow,TC.black,10); K.box(2.5,.22,.08,0,.41,B-.05,TC.black);
  for(const z of [B-1.35,-B+1.0]){ K.pane(z-.42,z+.42,.95,3.36,X+.012,TC.dred); K.pane(z-.3,z+.3,2.2,3.2,X+.024,TC.dark); K.both(.12,.06,.8,1.4,.6,z,TC.dgrey); }
  const a=-B+1.9, b=B-2.2, n=7, w=(b-a)/n; K.pane(a,b,2.32,3.34,X+.01,TC.black); for(let i=0;i<n;i++){ const z=a+w*(i+.5); K.pane(z-w/2+.07,z+w/2-.07,2.4,2.98,X+.022,TC.dark); K.pane(z-w/2+.07,z+w/2-.07,3.03,3.28,X+.022,TC.dark); }
  K.pane(-B+.3,B-.3,2.08,2.13,X+.008,TC.dred); K.both(.2,.42,4.4,1.28,.74,0,TC.lgrey); K.box(2.2,.4,5,0,.72,0,TC.dgrey);
  for(const z of [4,-4]){ K.axle(z,.42); K.both(.1,.1,1.7,1.02,.72,z,TC.bogie); K.both(.08,.3,.1,1.02,.86,z+.7,TC.bogie); K.both(.08,.3,.1,1.02,.86,z-.7,TC.bogie); }
  K.box(.9,.16,.55,0,4.16,B-1.5,TC.lgrey); for(let i=0;i<6;i++) K.box(.05,.22,.6,-.4+i*.16,4.17,B-1.5,TC.white);
  if(t===1){ K.cyl('y',.1,.5,.5,4.2,-2.5,TC.black,8); K.box(1.2,.22,1.8,0,4.12,-.6,TC.roof); } else K.box(.8,.14,1.0,0,4.1,0,TC.roof);
  K.buffers([1,-1],1.05); return K.done();
}
/* ---------- rušne ---------- */
// zberač: h = výška hlavice (zdvihnutý po trolej 5,6 m, zložený nízko)
function trmPanto(K,z,h,d){
  const y0=4.42, c=TC.panto, ky=(y0+h)/2+.05, kz=z-d*(h>5? .75 : 1.25); K.box(1.5,.08,1.5,0,y0-.05,z,c); for(const s of [-1,1]) for(const q of [-1,1]) K.cyl('y',.07,.3,s*.6,y0-.22,z+q*.6,0x7a4a35,6);
  for(const s of [-1,1]){ K.rod([s*.5,y0,z+d*.4],[s*.42,ky,kz],.035,c); K.rod([s*.42,ky,kz],[s*.4,h-.06,z+d*.1],.025,c); } K.rod([-.42,ky,kz],[.42,ky,kz],.03,c);
  for(const q of [-.18,.18]){ K.box(1.1,.05,.06,0,h-.03,z+d*.1+q,TC.black); for(const s of [-1,1]) K.rod([s*.55,h-.03,z+d*.1+q],[s*.85,h-.2,z+d*.1+q],.025,TC.black); }
}
// 362 „Eso“ (362 003): hranaté čelo so šikmými oknami v bielych rámoch, hore červená, dole biela s prelismi, sivá zošikmená strecha
function trm362(L){
  const K=trmKit(L), X=1.48, B=L/2-.6, f=trmProfile([[.95,B-.05],[1.35,B],[2.45,B],[3.62,B-.36],[4.08,B-.85]]);
  const lv=[[X,.95,TC.lgrey],[X,1.3,TC.white],[X,2.05,TC.red],[X,3.62,TC.roof],[1.12,4.08,TC.roof]];
  K.shell(lv,{ z:f, r:.05, n:1 });
  for(const d of [1,-1]){
    for(const s of [-1,1]){ K.face(d,s*.66-.6,s*.66+.6,2.62,3.5,f,.012,TC.white); K.face(d,s*.66-.53,s*.66+.53,2.69,3.43,f,.026,TC.glass); K.rod([s*.3,2.66,d*(f(2.66)+.05)],[s*.7,3.2,d*(f(3.2)+.05)],.016,TC.black);
      K.lamp(d,s*1.12,1.72,.11,f,TC.dgrey); K.lamp(d,s*.84,1.72,.11,f,TC.lamp); K.rod([s*1.25,1.9,d*(B+.06)],[s*1.25,2.35,d*(B+.06)],.018,TC.white); }
    K.face(d,-.62,.62,1.58,1.86,f,.02,0,3); K.lamp(d,0,2.5,.1,f,TC.lamp); K.box(2.6,.5,.12,0,.72,d*(B-.12),TC.lgrey); K.stripes(d,1.3,.28,.5,()=>B-.02,TC.yellow,TC.yellow,2); K.box(2.6,.22,.1,0,.39,d*(B-.08),TC.yellow);
    K.pane(d*(B-1.0)-.3,d*(B-1.0)+.3,2.55,3.35,X+.02,TC.glass); const z=d*(B-1.85); K.pane(z-.4,z+.4,1.3,3.48,X+.012,TC.dred); K.pane(z-.26,z+.26,2.55,3.35,X+.024,TC.glass); K.pane(z-.4,z+.4,1.3,2.05,X+.016,TC.white);
    for(const q of [-.48,.48]){ K.rod([X+.07,1.3,z+q],[X+.07,3.2,z+q],.02,TC.white); K.rod([-X-.07,1.3,z+q],[-X-.07,3.2,z+q],.02,TC.white); }
    for(const y of [.45,.8]) K.both(.2,.04,.6,1.42,y,z,TC.lgrey);
    K.bogie(d*4.15,3.2,.62,TC.grey); K.box(1.5,.3,.9,0,4.2,d*(B-1.7),TC.roof); trmPanto(K,d*(B-3.4),d<0? 5.56 : 4.72,d); }
  const a=B-2.7; for(let i=0;i<6;i++) K.pane(-a,a,1.36+i*.115,1.385+i*.115,X+.008,TC.silver); K.pane(-a,a,2.22,3.42,X+.01,TC.dred,1); K.pane(-a+.08,a-.08,2.3,3.34,X+.02,TC.red,1);   // pravý bok: hladký panel
  for(let i=0;i<9;i++) K.pane(-a,a,2.2+i*.14,2.225+i*.14,X+.008,TC.dred,-1); for(const z of [-3.6,-1.2,1.2,3.6]) K.port(z,3.0,.27,X,-1);                                          // ľavý bok: prelisy a okrúhle okná
  for(const s of [-1,1]) for(const z of [-1.6,0,1.6]){ const g=(o,w,h,hex)=>{ const y=t=>3.62+.46*t, x=t=>X-.36*t, p=(t,q)=>[s*(x(t)+o*.8),y(t)+o*.6,q], A=p(.15,z-w), D=p(.85,z-w), b=p(.15,z+w), e=p(.85,z+w); if(s>0) K.quad(b,A,D,e,hex); else K.quad(A,b,e,D,hex); }; g(.015,.68,0,TC.black); for(let k=0;k<4;k++) g(.03+k*.012,.68-.17*k-.02,0,k%2? TC.black : TC.grey); }
  K.box(.9,.24,3.2,0,4.18,0,TC.dgrey); K.box(2.2,.5,2.0,0,.7,0,TC.dgrey); K.both(.3,.5,1.6,1.2,.75,0,TC.grey); K.rod([0,4.5,-3.4],[0,4.5,3.4],.03,TC.panto);
  K.buffers([1,-1],1.05); return K.done();
}
// 754 a 753 „Okuliarnik“: kabíny s dopredu nakloneným čelom a veľkými oknami v ráme, okrúhle okná strojovne, žalúzie, veľký reflektor na streche
function trmOkuliarnik(L, t, C){
  const K=trmKit(L), X=1.47, B=L/2-.62, f=trmProfile([[1.0,B-.3],[1.4,B-.3],[2.55,B-.06],[3.6,B+.04],[3.72,B+.02],[4.0,B-.45],[4.2,B-1.15],[4.28,B-1.8]]);
  const lv=[[1.44,.98,C.frame],[X,1.4,C.low],[X,2.5,C.top],[X,3.62,C.roof],[1.36,3.86,C.roof],[1.08,4.08,C.roof],[.6,4.22,C.roof],[0,4.28,C.roof]];
  K.shell(lv,{ z:f, r:.4, n:3 });
  for(const d of [1,-1]){
    K.face(d,-1.1,1.1,2.66,3.58,f,.014,C.rim); for(const s of [-1,1]){ K.face(d,s*.53-.48,s*.53+.48,2.73,3.51,f,.03,TC.glass); K.rod([s*.25,2.72,d*(f(2.72)+.07)],[s*.65,3.25,d*(f(3.25)+.07)],.016,TC.black);
      K.lamp(d,s*1.02,1.2,.11,()=>B-.28,TC.rear); K.lamp(d,s*.74,1.2,.11,()=>B-.28,TC.lamp); K.rod([s*1.52,1.5,d*(B-2.12)],[s*1.52,3.3,d*(B-2.12)],.02,TC.lgrey); K.rod([s*1.52,1.5,d*(B-1.18)],[s*1.52,3.3,d*(B-1.18)],.02,TC.lgrey); }
    if(C.band) K.face(d,-1.06,1.06,1.42,1.72,f,.016,C.band); K.face(d,-.5,.5,1.09,1.32,()=>B-.28,.02,0,t);
    K.cyl('z',.21,.3,0,4.16,d*(B-.42),TC.dgrey,12); K.lamp(d,0,4.16,.17,()=>B-.27,TC.lamp); for(const s of [-1,1]) K.cyl('z',.07,.4,s*.4,4.2,d*(B-.75),TC.black,8);
    K.box(2.5,.45,.14,0,.78,d*(B-.38),C.frame); K.stripes(d,1.25,.26,.6,()=>B-.3,C.pa,C.pb,C.pn); K.box(2.5,.34,.1,0,.43,d*(B-.37),C.pb);
    K.win(d*(B-.82),.55,2.72,3.4,X,0,C.rim); K.pane(d*(B-.82)-.27,d*(B-.82)+.27,2.72,3.4,X+.03,TC.glass); const z=d*(B-1.65); K.pane(z-.38,z+.38,1.42,3.5,X+.012,TC.black); K.pane(z-.35,z+.35,1.45,2.5,X+.02,C.low); K.pane(z-.35,z+.35,2.5,3.47,X+.02,C.top); K.pane(z-.25,z+.25,2.72,3.38,X+.034,TC.glass);
    for(const y of [.4,.72,1.02]) K.both(.22,.04,.55,1.4,y,z,TC.dgrey); K.bogie(d*4.5,2.4,.5); }
  const a=B-2.3; for(let i=0;i<7;i++) K.pane(-a,a,1.5+i*.14,1.525+i*.14,X+.008,C.rib);
  for(const z of [-2.7,-1.2,.3,1.8,3.2]) K.port(z,3.02,.25,X); K.pane(-a+.1,-a+1.7,2.0,3.45,X+.012,TC.black); for(let i=0;i<9;i++) K.pane(-a+.14,-a+1.66,2.06+i*.155,2.13+i*.155,X+.024,C.top);   // žalúzie chladiča
  K.box(1.7,.24,6.2,0,4.32,-.2,C.roof); K.both(.05,.16,6,.9,4.3,-.2,TC.dgrey); K.box(.5,.26,.7,0,4.5,1.2,TC.dgrey); for(const z of [-4.2,-3.1]) K.cyl('y',.45,.08,0,4.32,z,TC.dgrey,12);
  K.box(2.3,.62,3.8,0,.72,0,TC.dgrey); K.both(.25,.5,1.2,1.2,.72,-.9,C.frame); for(const s of [-1,1]) for(const z of [.6,1.3]) K.cyl('x',.22,.4,s*1.15,.72,z,TC.grey,10);
  K.buffers([1,-1],1.05); return K.done();
}
// 742 „Kocúr“: dlhá predná kapota, veža s kabínou vzadu a krátka zadná kapota, ochodze so zábradlím
function trm742(L){
  const K=trmKit(L), B=L/2-.55, c=TC.maroon, y=TC.yellow, hw=.92;
  K.box(2.9,.3,2*B,0,1.22,0,TC.frame); for(const d of [1,-1]){ K.box(2.7,.75,.14,0,.82,d*(B-.02),TC.frame); K.stripes(d,1.3,.45,.75,()=>B+.05,TC.white,TC.red,8); K.bogie(d*3.35,2.4,.5); }
  // kapoty: hranatý profil so skosenou strechou
  const box=(z0,z1,h)=>{ const v=(x,yy,z)=>[x,yy,z], q=(s)=>[[s*hw,1.37],[s*hw,h-.25],[s*(hw-.28),h]]; const R=q(1), l=q(-1); for(let i=0;i<2;i++){ const hx=i? 0x86202a : c; K.quad(v(...R[i],z1),v(...R[i],z0),v(...R[i+1],z0),v(...R[i+1],z1),hx); K.quad(v(...l[i],z0),v(...l[i],z1),v(...l[i+1],z1),v(...l[i+1],z0),hx); K.quad(v(...l[i],z1),v(...R[i],z1),v(...R[i+1],z1),v(...l[i+1],z1),hx); K.quad(v(...R[i],z0),v(...l[i],z0),v(...l[i+1],z0),v(...R[i+1],z0),hx); }
    K.quad(v(...l[2],z1),v(...R[2],z1),v(...R[2],z0),v(...l[2],z0),0x86202a); };
  const f0=B-.75, cab1=-1.75, cab0=-4.05, r0=-B+.75; box(cab1,f0,3.62); box(r0,cab0,3.5);
  K.box(2.75,2.45,cab1-cab0,0,2.6,(cab1+cab0)/2,c); K.box(2.6,.16,cab1-cab0+.3,0,3.9,(cab1+cab0)/2,0x86202a);
  const cm=(cab1+cab0)/2; for(const s of [-.55,.5]){ K.pane(cm+s-.42,cm+s+.42,2.65,3.5,1.375+.012,TC.white); K.pane(cm+s-.36,cm+s+.36,2.71,3.44,1.375+.024,TC.glass); } K.pane(cm-.5,cm+.5,1.95,2.2,1.387,TC.dred);
  for(const [d,z] of [[1,cab1],[-1,cab0]]) for(const s of [-1,1]) K.face(d,s*1.14-.18,s*1.14+.18,2.6,3.5,()=>d*z,.015,TC.glass);
  for(const s of [-1,1]){ K.wall([[cab1+.05,1.95],[2.6,1.95],[1.6,2.7],[cab1+.05,2.7]],hw+.008,y,s); K.wall([[2.6,2.7],[f0-.9,2.7],[f0-.9,3.05],[2.1,3.05]],hw+.008,y,s); }
  K.pane(2.75,4.6,1.95,3.2,hw+.012,TC.black); for(let i=0;i<8;i++) K.pane(2.8,4.55,2.0+i*.15,2.07+i*.15,hw+.024,c); for(let i=0;i<5;i++) K.pane(-1.2+i*.62,-.75+i*.62,2.85,3.2,hw+.014,TC.black); for(let i=0;i<3;i++) K.pane(-1.2+i*.9,-1.17+i*.9,1.45,3.3,hw+.02,TC.dred);
  for(const [d,z] of [[1,f0],[-1,-r0]]){ const F=()=>z; K.face(d,-.9,.9,2.0,2.55,F,.012,y); K.face(d,-.42,.42,1.55,1.8,F,.014,0,6); K.lamp(d,0,3.05,.16,F,TC.lamp); for(const s of [-1,1]){ K.lamp(d,s*.68,1.7,.1,F,TC.lamp); K.lamp(d,s*.68,2.28,.08,F,TC.rear); K.rod([s*1.35,1.37,d*(B-.05)],[s*1.35,2.4,d*(B-.05)],.022,TC.lgrey); K.rod([s*.45,1.37,d*(B-.05)],[s*.45,2.4,d*(B-.05)],.022,TC.lgrey); K.rod([s*.45,2.4,d*(B-.05)],[s*1.35,2.4,d*(B-.05)],.022,TC.lgrey);
      for(const h of [.45,.8]) K.box(.34,.04,.3,s*1.3,h,d*(B-.35),TC.dgrey); } }
  for(const s of [-1,1]){ K.rod([s*1.38,2.35,cab1],[s*1.38,2.35,B-.05],.02,TC.lgrey); for(const z of [-.3,1.3,2.9,4.5]) K.rod([s*1.38,1.37,z],[s*1.38,2.35,z],.02,TC.lgrey); }
  K.cyl('y',.16,.4,0,3.8,.2,TC.black,10); K.cyl('y',.55,.1,0,3.66,3.7,TC.dgrey,14); K.box(1.0,.12,1.8,0,3.66,-.8,TC.dgrey); K.box(2.3,.6,2.6,0,.76,0,TC.frame); K.buffers([1,-1],1.02); return K.done();
}
/* ---------- vozne ---------- */
// osobný vozeň ZSSK: hore červený s oknami, dole biely, sivá strecha; dvere na koncoch (stred L/2 − 1,4 m – počíta s tým príchod v príbehu)
function trmCoach(L){
  const K=trmKit(L), X=1.42, B=L/2-.5, E={ z:()=>B };
  const lv=[[1.36,.98,TC.dgrey],[X,1.12,TC.white],[X,2.05,TC.red],[X,3.45,TC.roof],[1.33,3.66,TC.roof],[1.08,3.88,TC.roof],[.62,4.02,TC.roof],[0,4.07,TC.roof]]; K.shell(lv,E);
  for(const d of [1,-1]){ const z=d*(L/2-1.4); K.pane(z-.46,z+.46,1.05,3.4,X+.01,TC.black); K.pane(z-.42,z+.42,1.1,3.36,X+.02,TC.red); K.pane(z-.27,z+.27,2.3,3.2,X+.032,TC.dark); for(const y of [.45,.78]) K.both(.26,.04,.75,1.34,y,z,TC.dgrey); K.both(.02,1.1,.03,X+.05,2.1,z+.52,TC.lgrey);
    K.win(d*(L/2-2.55),.5,2.75,3.2,X,0,TC.silver); 
    K.box(1.5,2.55,.46,0,2.3,d*(B+.2),TC.black); for(const s of [-1,1]){ K.lamp(d,s*1.12,1.5,.08,()=>B,TC.rear); } K.face(d,-1.3,1.3,1.12,2.05,()=>B,.008,TC.dgrey); K.bogie(d*(L/2-3.65),2.5,.46); }
  const n=10, a=-L/2+3.6, w=(L-7.2)/n; for(let i=0;i<n;i++){ const z=a+w*(i+.5); K.win(z,1.2,2.3,3.22,X,0,TC.silver); K.pane(z-.6,z+.6,2.93,2.965,X+.032,TC.silver); }
  K.wall([[L/2-3.3,2.55],[L/2-3.05,2.55],[L/2-3.05,2.85],[L/2-3.3,2.85]],X+.012,TC.white); K.pane(-B+.02,B-.02,2.03,2.07,X+.006,TC.dred);
  K.box(2.1,.5,2.4,0,.75,2.2,TC.dgrey); K.box(2.1,.45,1.5,0,.75,-1.6,TC.dgrey); K.both(.3,.45,1.1,1.1,.75,.2,TC.bogie); for(let i=0;i<6;i++) K.box(.42,.12,.42,0,4.1,-8+i*3.2,TC.dgrey); K.buffers([1,-1],1.05); return K.done();
}
// spodok nákladného vozňa: rám, podvozky, brzda
function trmFreight(L,bz){ const K=trmKit(L), B=L/2-.6; K.B=B; for(const d of [1,-1]) K.bogie(d*(bz||L/2-2.5),1.8,.46); K.box(.7,.3,2*B,0,1.05,0,TC.black); K.buffers([1,-1],1.05); K.box(.5,.35,1.2,0,.75,.6,TC.bogie); K.cyl('x',.24,.06,1.32,.85,-.9,TC.red,10); return K; }
function trmEas(L){                              // vysokostenný Eas: rebrá, dvoje dvere v každom boku, náklad
  const K=trmFreight(L,4.5), B=K.B, c=TC.brown, d1=0x5a2f29, X=1.4;
  K.box(2.8,.26,2*B,0,1.22,0,d1); K.both(.1,1.95,2*B,X-.05,2.3,0,c); for(const d of [1,-1]){ K.box(2.7,1.95,.1,0,2.3,d*(B-.05),c); for(const x of [-.85,-.28,.28,.85]) K.box(.1,1.85,.1,x,2.28,d*(B+.03),d1); K.box(2.8,.12,.16,0,3.28,d*(B-.02),d1); for(const h of [.55,.9]) K.box(.35,.04,.25,1.2,h,d*(B-.1),TC.black); }
  K.both(.17,.13,2*B,X-.02,3.28,0,d1); for(let i=0;i<=10;i++){ const z=-B+.06+i*(2*B-.12)/10; K.both(.1,1.9,.1,X+.03,2.28,z,d1); }
  for(const z of [-3.2,3.2]){ K.pane(z-.85,z+.85,1.4,3.12,X+.06,0x74413a); K.pane(z-.02,z+.02,1.4,3.12,X+.07,d1); for(const q of [-.8,.8]) K.pane(z+q-.03,z+q+.03,1.4,3.12,X+.07,d1); for(const y of [1.7,2.8]) K.pane(z-.85,z+.85,y,y+.05,X+.072,d1); }
  K.pane(B-1.3,B-.75,1.75,2.2,X+.012,TC.cream); K.box(2.6,.1,2*B-.2,0,2.55,0,0x1b1b1b); for(const z of [-4,0,4]){ const p=[[1.2,2.6,z+1.9],[1.2,2.6,z-1.9],[-1.2,2.6,z-1.9],[-1.2,2.6,z+1.9]]; for(let i=0;i<4;i++) K.tri(p[i],p[(i+1)%4],[0,3.12,z],0x232323); }
  return K.done();
}
function trmTank(L){                             // cisterna Zacns: vypuklé dná, obruče, rebrík a lávka
  const K=trmFreight(L), B=K.B, c=0x3b4046, R=1.42, y=2.72, H=B-1.0, n=20, ring=(r,z)=>k=>{ const t=k/n*Math.PI*2; return [Math.cos(t)*r,y+Math.sin(t)*r,z]; };
  const S=[[0,H+.5],[.7,H+.42],[1.15,H+.24],[R,H-.05],[R,-H+.05],[1.15,-H-.24],[.7,-H-.42],[0,-H-.5]]; for(let i=0;i<S.length-1;i++){ const a=ring(...S[i]), b=ring(...S[i+1]); for(let k=0;k<n;k++){ if(S[i][0]) K.tri(a(k),b(k),a(k+1),c); if(S[i+1][0]) K.tri(b(k),b(k+1),a(k+1),c); } if(!S[i][0]) for(let k=0;k<n;k++) K.tri(a(0),b(k),b(k+1),c); }
  for(const z of [-H*.72,-H*.36,0,H*.36,H*.72]) K.cyl('z',R+.035,.09,0,y,z,0x4b5158,n); K.both(.16,.24,2*B,1.05,1.2,0,TC.black); K.box(2.5,.2,.3,0,1.2,B-.05,TC.black); K.box(2.5,.2,.3,0,1.2,-B+.05,TC.black);
  for(const z of [-H+.7,H-.7]) K.box(2.1,.5,.7,0,1.45,z,TC.black); K.box(.7,.05,3.4,0,4.26,0,TC.steel); K.both(.03,.03,3.4,.35,4.48,0,TC.steel); K.cyl('y',.3,.25,0,4.24,0,c,12); K.pane(-.15,.15,2.1,3.3,R+.05,TC.white);
  const e=-B+.12; for(const x of [-.25,.25]) K.rod([x,1.3,e],[x,4.3,e+.45],.025,TC.steel); for(let i=0;i<8;i++) K.rod([-.25,1.6+i*.34,e+.04+i*.051],[.25,1.6+i*.34,e+.04+i*.051],.018,TC.steel);
  for(const x of [-1.2,1.2]) K.rod([x,1.3,e-.05],[x,2.3,e-.05],.025,TC.yellow); K.rod([-1.2,2.3,e-.05],[1.2,2.3,e-.05],.025,TC.yellow); return K.done();
}
function trmCont(L){                             // plošinový vozeň s kontajnermi 40' a 20' (farby sú pri každom inej)
  const K=trmFreight(L), B=K.B, pk=a=>a[(Math.random()*a.length)|0], A=[0x2e6db4,0xb23a2c,0x2c8a57,0xc8601e,0x7f8c8d,0x6d3f86,0x27384f];
  K.both(.2,.34,2*B,1.15,1.05,0,TC.frame); for(let i=0;i<9;i++) K.box(2.3,.16,.18,0,1.08,-B+.2+i*(2*B-.4)/8,TC.frame);
  const box=(z,l,hex)=>{ const col=new THREE.Color(hex), dk=col.clone().multiplyScalar(.72).getHex(), y0=1.24, h=2.59, X=1.18, n=Math.round(l/.28), w=(l-.3)/n;
    K.box(2.36,h-.06,l-.08,0,y0+h/2,z,hex); K.both(.06,h-.36,l-.3,X+.02,y0+h/2,z,dk); for(let i=0;i<n;i+=2){ const q=z-l/2+.15+w*(i+.5); K.pane(q-w*.45,q+w*.45,y0+.2,y0+h-.2,X+.06,hex); }   // vlnitý plech
    for(const s of [-1,1]) for(const d of [-1,1]) K.box(.12,h,.12,s*1.16,y0+h/2,z+d*(l/2-.06),dk); for(const y of [y0+.07,y0+h-.07]) K.both(.1,.14,l,1.17,y,z,dk);
    const e=z-l/2; for(const x of [-.75,-.3,.3,.75]) K.rod([x,y0+.12,e-.02],[x,y0+h-.12,e-.02],.022,TC.lgrey); K.box(.03,h-.2,.03,0,y0+h/2,e+.03,TC.black); };
  box(-B+6.15,12.19,pk(A)); box(B-3.1,6.06,pk(A)); return K.done();
}
function trmHab(L){                              // krytý vozeň Habbiins s posuvnými stenami: zaoblená strecha, čelné steny s výstuhami
  const K=trmFreight(L), B=K.B, s1=0xb4b9bd, s2=0x979da2, e=TC.brown, X=1.42;
  K.shell([[X,1.2,s1],[X,3.2,s1],[1.32,3.55,s1],[1.0,3.92,s1],[.45,4.15,s1],[0,4.2,s1]],{ z:()=>B-.1, col:()=>e }); K.both(.12,.3,2*B,1.36,1.06,0,TC.frame); K.both(.1,.4,7,1.3,.8,0,TC.frame); K.box(.35,.08,2*B-.1,0,4.22,0,s2);
  for(let i=0;i<=16;i++){ const z=-B+.2+i*(2*B-.4)/16, m=i===8; K.both(.05,2.0,m? .16 : .07,X+.02,2.2,z,m? TC.dgrey : s2); for(const s of [-1,1]){ K.rod([s*(X+.02),3.2,z],[s*1.34,3.56,z],.025,s2); K.rod([s*1.34,3.56,z],[s*1.02,3.94,z],.025,s2); } }
  for(const d of [1,-1]) for(const x of [-.95,-.35,.35,.95]) K.box(.14,2.6,.14,x,2.5,d*(B-.04),0x57302a); K.pane(B-1.5,B-.5,1.4,1.9,X+.05,TC.cream); return K.done();
}
/* typy vozidiel: L = dĺžka cez nárazníky, geo = stavba siete, lamp = [x, y, odstup skla od konca, y horného svetla, jeho odstup] pre nočné svetlá,
   doors = polohy dverí pre cestujúcich (z) */
const TRM_DIESEL={ frame:TC.lgrey, low:TC.white, top:TC.red, roof:TC.roof, rim:TC.dred, rib:TC.lgrey, pa:TC.yellow, pb:TC.black, pn:10 };
const TRAIN_TYPES={
  m861:{ L:20.2, geo:L=>trm861(L,true), lamp:[.75,1.57,.3,3.78,1.6], doors:[-1.2] },
  m861m:{ L:17.55, geo:L=>trm861(L,false), doors:[0] },
  m813:{ L:14.2, geo:L=>trm813(L,1), lamp:[.88,1.9,.55,3.72,.75], doors:[5.2,-5.55] },
  m913:{ L:14.2, geo:L=>trm813(L,2), lamp:[.88,1.9,.55,3.72,.75], doors:[5.2,-5.55] },
  l362:{ L:16.8, geo:trm362, lamp:[.84,1.72,.6,2.5,.6] },
  l754:{ L:16.5, geo:L=>trmOkuliarnik(L,4,TRM_DIESEL), lamp:[.74,1.2,.9,4.16,.88] },
  l753:{ L:16.5, geo:L=>trmOkuliarnik(L,5,{ ...TRM_DIESEL, frame:TC.frame, low:TC.cream, band:TC.yellow, roof:TC.dred, rib:0xc9c3b2, rim:TC.silver, pa:TC.white, pn:14 }), lamp:[.74,1.2,.9,4.16,.88] },
  l742:{ L:13.6, geo:trm742, lamp:[.68,1.7,1.3,3.05,1.3] },
  coach:{ L:24.5, geo:trmCoach, lamp:[1.12,1.5,.5,1.5,.5], doors:[10.85,-10.85] },
  eas:{ L:14, geo:trmEas }, tank:{ L:16, geo:trmTank }, cont:{ L:19.7, geo:trmCont }, hab:{ L:23, geo:trmHab } };
