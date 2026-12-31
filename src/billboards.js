'use strict';
// Levice 3D – bilbordy (bbd*): dva satirické plagáty pri plote za parkoviskom oproti Deska baru (želanie používateľa)
/* Plagáty sú v data/billboards.js (tools/billboards.py). Miesto určil používateľ súradnicami BBD.AT; stoja na okraji ihriska,
   pár metrov pred plotom kasární (barracks.js), lebo priamo pri ňom by ich zakryli stromy. Rozmery, natočenie a stojany sú odhad. */
const BBD={ W:5.1, H:2.4, Y:2.3, GAP:6, AT:[48.2181218,18.5949323], EDGE:[[-357,-217],[-400,-194]] };      // plocha, výška spodku nad zemou, rozostup stredov, miesto, okraj ihriska (x, z)
// okraj ihriska: a = východný koniec, (ux,uz) smer pozdĺž neho, (nx,nz) k parkovisku a baru, s = poloha najbližšia k zadanému miestu
function bbdLine(){
  const [a,b]=BBD.EDGE.map(p=>({ x:p[0], z:p[1] })), q=project(...BBD.AT), L=Math.hypot(b.x-a.x,b.z-a.z), ux=(b.x-a.x)/L, uz=(b.z-a.z)/L, c=DESKA_FRAME? DESKA_FRAME.P(0,0) : { x:a.x, z:a.z-50 }; let nx=-uz, nz=ux; if((c.x-a.x)*nx+(c.z-a.z)*nz<0){ nx=-nx; nz=-nz; }
  return { a, ux, uz, nx, nz, s:(q.x-a.x)*ux+(q.z-a.z)*uz };
}
function bbdBuild(){
  const D=window.LEVICE_BILLBOARDS, F=bbdLine(); if(!D || !F) return; const { W,H,Y }=BBD, pm=t=>{ const m=new THREE.MeshLambertMaterial({ map:t }); m.color.setScalar(1.4); return m; },      // plagát je otočený na sever, v tieni by zanikol
     steel=new THREE.MeshLambertMaterial({ color:0x3b4146 }), frame=new THREE.MeshLambertMaterial({ color:0x20262e }), back=new THREE.MeshLambertMaterial({ color:0x7d8388 });
  const right=F.ux*F.nz-F.uz*F.nx>0;      // pri pohľade od baru ide smer u doprava?
  D.forEach((src,i)=>{ const k=right? i : D.length-1-i, s=F.s+(k-(D.length-1)/2)*BBD.GAP, x=F.a.x+F.ux*s, z=F.a.z+F.uz*s, G=new THREE.Group(), y=groundH(x,z);
    const box=(w,h,d,m,X,Y,Z)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(X,Y,Z); o.castShadow=true; G.add(o); };
    G.position.set(x,y,z); G.rotation.y=Math.atan2(F.nx,F.nz);      // plagátom (+z) k baru
    for(const e of [-1,1]){ box(.14,Y+H+.3,.14,steel,e*W*.29,(Y+H)/2-.15,-.13); const g=new THREE.BoxGeometry(.08,3.1,.08), o=new THREE.Mesh(g,steel); o.position.set(e*W*.29,1.45,-.72); o.rotation.x=.38; G.add(o); }      // stĺpy a vzpery
    box(W,H,.06,back,0,Y+H/2,-.03); for(const e of [-1,1]){ box(W+.24,.12,.14,frame,0,Y+H/2+e*(H/2+.06),0); box(.12,H,.14,frame,e*(W/2+.06),Y+H/2,0); }
    const t=new THREE.Texture(), im=new Image(); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); im.onload=()=>{ t.image=im; t.needsUpdate=true; }; im.src=src;
    const p=new THREE.Mesh(new THREE.PlaneGeometry(W,H),pm(t)); p.position.set(0,Y+H/2,.012); G.add(p); scene.add(G); const bs=[]; (BBD.pos||(BBD.pos=[])).push({ x, z, r:W/2+.4, H:Y+H, bs });      // dá sa zvaliť (topple.js)
    for(const e of [-1,1]){ const X=x+F.ux*e*W*.29, Z=z+F.uz*e*W*.29, r=.12; const q={ pts:[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>({ x:X+a, z:Z+b })), cx:X, cz:Z, area:.06, levels:0, type:'barrier', noRender:true, id:'bbd'+i+e, rad:.3 }; bs.push(q); WORLD.bldGrid.add(X,Z,q); } });
}
