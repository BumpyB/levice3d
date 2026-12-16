// ================================================================
//  Vežové vodojemy (guľové „hydroglóbusy“) v Leviciach a obciach
//  Polohy: OpenStreetMap (man_made=water_tower), spresnené na ortofoto ZBGIS; priemer gule odmeraný z ortofota.
//  Výška nie je v dátach nikde uvedená – je to odhad z dĺžky tieňa a priemeru gule.
// ================================================================
'use strict';

// [x, z, priemer nádrže (m), vzhľad]: 'r' = hrdzavý, 'p' = čiastočne hrdzavý (nepoužívaný), 't' = tanierový vodojem pri továrni
const WT_LIST=[[724,2934,8.6],[-11464,-14364,7.6],[-11638,-654,6],[-11148,3170,6],[-13316,12656,5.6,'r'],[-11228,-10520,7.6],[-4172,2776,6.2],[-1236,1652,6.2],[1938,9380,6],
  [-6922,-11050,5.2],[-1397,971,7.6],[-191,-6181,6.4],[-246,1391,11.2,'t'],[-3903,6400,8.8],[-5934,-16029,8],[570,-8146,6.6],[833,-4536,7.6,'p']];
const WT={ M:{}, n:0 };

// plech nádrže: zvary pásov a hrdzavé stekance od poklopu; rust 0–1
function wtSkin(key, base, rust){
  if(WT.M[key]) return WT.M[key];
  const t=new THREE.CanvasTexture(texCanvas(512,256,(g,w,h)=>{ const r=artRnd(key.length*37+7); g.fillStyle=base; g.fillRect(0,0,w,h);
    for(let k=0;k<70;k++){ const x=r()*w, l=h*(.12+r()*.5), y=h*(r()<.7? 0 : .3+r()*.3); const gr=g.createLinearGradient(0,y,0,y+l), a=(.05+rust*.5)*r(); gr.addColorStop(0,'rgba(122,66,34,'+a+')'); gr.addColorStop(1,'rgba(122,66,34,0)'); g.fillStyle=gr; g.fillRect(x,y,2+r()*(4+rust*22),l); }
    for(let k=0;k<rust*160;k++){ g.fillStyle='rgba('+(96+r()*50|0)+',54,28,'+(.15+r()*.4)+')'; g.beginPath(); g.ellipse(r()*w,r()*h,3+r()*16,2+r()*9,r()*3,0,7); g.fill(); }
    g.fillStyle='rgba(60,65,70,.28)'; for(const y of [.2,.4,.6,.8]) g.fillRect(0,h*y,w,1.5); for(let k=0;k<12;k++) g.fillRect(k*w/12,0,1.5,h); }));
  t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return WT.M[key]=new THREE.MeshLambertMaterial({ map:t }); }
function wtClear(){ for(const w of WT_LIST) artClear(w[0],w[1],w[3]==='t'? 8 : 6); }

function wtBuildGlobe(w){
  const [x,z,D,k]=w, gy=groundH(x,z), P=farmParts(), R=D/2, skin= k==='r'? wtSkin('rusty','#8f5f41',1) : k==='p'? wtSkin('part','#c3c1ba',.55) : wtSkin('silver','#e3e6e6',.06);
  const steel=vmMat('wtS',k==='r'? 0x6d4a36 : 0x8f969a), conc=vmMat('wtC',0xa9a59c), rs=.085*D+.12, yc=9+D*1.75, yb=yc-R*.94;      // rs = polomer drieku, yc = stred gule (odhad z tieňa)
  P.cyl(conc,rs+1.0,rs+1.25,1.1,16,0,.2,0); P.cyl(steel,rs+.35,rs+.35,.12,16,0,.8,0);
  P.cyl(skin,rs,rs*1.12,yb-.6,16,0,(yb+.6)/2,0); for(let y=4;y<yb-1;y+=4.5) P.cyl(steel,rs*1.14,rs*1.14,.12,16,0,y,0);               // príruby dielov drieku
  P.cyl(skin,R*.56,rs,R*.5,20,0,yc-R*1.04,0);                                                                                       // kužeľový prechod do gule
  P.geo(new THREE.SphereGeometry(R,28,18),skin,0,yc,0);
  P.cyl(vmMat('wtH',0x8a5136),.55,.6,.5,12,0,yc+R+.12,0); P.cyl(steel,.04,.04,1.4,5,0,yc+R+.9,0);                                   // hrdzavý poklop s odvzdušnením
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*2, b=(i+1)/10*Math.PI*2, r=1.15, y=yc+Math.sqrt(R*R-r*r); P.rod(steel,.025,[Math.cos(a)*r,y-.05,Math.sin(a)*r],[Math.cos(a)*r,y+1,Math.sin(a)*r],4); P.rod(steel,.025,[Math.cos(a)*r,y+1,Math.sin(a)*r],[Math.cos(b)*r,y+1,Math.sin(b)*r],4); }
  // rebrík s ochranným košom po drieku a po obvode gule
  const zL=rs*1.12+.22; for(const s of [-.22,.22]) P.box(steel,.05,yb-2,.05,s,(yb+2)/2+.2,zL); for(let y=2.4;y<yb;y+=.45) P.box(steel,.44,.035,.035,0,y,zL);
  for(let y=4.5;y<yb;y+=1.6){ let q=null; for(let i=0;i<=6;i++){ const a=-.1+i/6*(Math.PI+.2), n=[Math.cos(a)*.36,y,zL+Math.sin(a)*.62]; if(q) P.rod(steel,.02,q,n,4); q=n; } }
  { let q=null; for(let i=0;i<=12;i++){ const a=-1.2+i/12*2.45, n=[Math.cos(a)*(R+.16),yc+Math.sin(a)*(R+.16)]; if(q) for(const s of [-.2,.2]) P.rod(steel,.03,[s,q[1],q[0]],[s,n[1],n[0]],4); if(i) P.rod(steel,.02,[-.2,n[1],n[0]],[.2,n[1],n[0]],4); q=n; } }
  P.box(vmMat('wtD',0x56616a),.75,1.7,.1,0,1.6,-(rs*1.12)-.01);                                                                      // dvierka v drieku
  const nr=nearestRoad(x,z); vmPut(P,x,gy,z,nr? Math.atan2(x-nr.x,z-nr.z) : 0); artBarrier(x,z,rs*2+1.6,rs*2+1.6,0,'wt'+(WT.n++),gy+yc+R);
}
// tanierový vodojem pri továrni: široký driek, kužeľová nádrž s červenkastým okrajom (z ortofota; profil je odhad)
function wtBuildSaucer(w){
  const [x,z,D]=w, gy=groundH(x,z), P=farmParts(), R=D/2, c=vmMat('wtB',0xc6c3ba), rim=vmMat('wtR',0x9c5b48), H=24, rs=1.7;
  P.cyl(c,rs+.5,rs+.8,1,20,0,.1,0); P.cyl(c,rs,rs,H,20,0,H/2,0); P.cyl(c,R,rs,4.2,28,0,H+2.1,0); P.cyl(c,R,R,1.5,28,0,H+4.95,0); P.cyl(rim,R+.14,R+.14,.45,28,0,H+5.75,0); P.cyl(c,.9,R,1.3,28,0,H+6.6,0); P.cyl(rim,.8,.9,.7,14,0,H+7.5,0);
  for(let k=0;k<5;k++) P.box(vmMat('wtG',0x3d4851),.5,1.1,.1,0,4+k*4.2,rs-.01); P.box(vmMat('wtD',0x56616a),.95,2.1,.12,0,1.5,rs-.01);
  const nr=nearestRoad(x,z); vmPut(P,x,gy,z,nr? Math.atan2(nr.x-x,nr.z-z) : 0); artBarrier(x,z,rs*2+.8,rs*2+.8,0,'wt'+(WT.n++),gy+H+7);
}
function wtBuild(){ for(const w of WT_LIST){ try{ if(w[3]==='t') wtBuildSaucer(w); else wtBuildGlobe(w); }catch(e){ console.warn('Vodojem '+w+': '+e.message); } } }
