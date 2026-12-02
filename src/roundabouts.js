'use strict';
// Levice 3D – kruhové objazdy: zvýšený stredový ostrov (OSM junction=roundabout, 9 objazdov okolia – okruh okolo Námestia hrdinov
// vynechaný). Podľa ortofota ZBGIS: po obvode obrubník a prstenec z kamennej dlažby (sivej, pri červenkastých ostrovoch červenej),
// vnútri trávnatá kopa / záhon / červená dlažba (farba stredu z ortofota). Výška ostrova je v surfaceH (bridges.js) – auto po ňom
// vyjde hore a za vrcholom vyskočí do vzduchu (updateCarMesh v main.js).
// [lat, lon, polomer ostrova (m) = polomer okruhu z OSM − pol šírky cesty, farba stredu z ortofota]
const RB_LIST=[
  [48.2158958,18.6065824,6.5,0x4d6e5b],
  [48.2151799,18.593897,14.6,0x536a60],
  [48.2982082,18.5161552,9.5,0x6c7564],
  [48.1867778,18.6041464,6.0,0x587060],
  [48.1834866,18.6149149,11.7,0x5a7564],
  [48.2074684,18.6039818,6.8,0xd99878],
  [48.2146755,18.6112599,9.7,0x717e6d],
  [48.2124685,18.5864174,11.5,0x8c7973],
  [48.1132432,18.6238575,7.1,0x567563] ];
const RB=[];
function rbInit(){
  for(const [la,lo,Ri,mid] of RB_LIST){ if(Ri<2.5) continue; const p=project(la,lo);
    const Wa=Math.min(1.8,Ri*.3), inner=Ri-Wa, Hm=Math.min(1.2,inner*.22), Lr=Math.min(Hm/.25,inner*.6), r=(mid>>16)&255, g=(mid>>8)&255;
    RB.push({ x:p.x, z:p.z, Ri, Wa, inner, Hm, Lr, mid, red:r>g+25 }); }
}
// výška ostrova nad terénom v bode (0 mimo ostrova): obrubník 12 cm, prstenec dlažby, vnútorný obrubník 30 cm, kopa s vrcholom v strede
function rbIslandH(x,z){
  for(const I of RB){ const dx=x-I.x, dz=z-I.z; if(dx>I.Ri || dx<-I.Ri || dz>I.Ri || dz<-I.Ri) continue; const r=Math.hypot(dx,dz); if(r>I.Ri) continue;
    if(r>I.inner) return .12;
    const u=I.inner-r; if(u<I.Lr) return .3+I.Hm*u/I.Lr;                       // nájazdová rampa 25 %
    const t=r/Math.max(.1,I.inner-I.Lr); return .3+I.Hm+.15*(1-t*t); }        // plošina s miernou kopou – na hrane rampy auto vyskočí
  return 0;
}
function rbNear(x,z,m){ for(const I of RB) if(Math.hypot(x-I.x,z-I.z)<I.Ri+m) return I; return null; }
function buildRoundabouts(){
  const cob=new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ g.fillStyle='#fff'; g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=8) for(let x=(y/8)%2*4;x<w;x+=8){ const v=200+Math.random()*55|0; g.fillStyle=`rgb(${v},${v},${v})`; g.fillRect(x+1,y+1,6,6); } }));
  cob.wrapS=cob.wrapT=THREE.RepeatWrapping;
  const mat=new THREE.MeshLambertMaterial({ map:cob, vertexColors:true });
  for(const I of RB){
    const pos=[], col=[], uv=[], N=48, rings=[], ri=I.inner-I.Lr; for(let k=0;k<=6;k++) rings.push(ri*k/6); for(let k=1;k<=3;k++) rings.push(ri+I.Lr*k/3); rings.push(I.inner+.02, I.Ri-.25, I.Ri);
    const mid=new THREE.Color(I.mid), apron=new THREE.Color(I.red? 0xa95a46 : 0xa29d94), curb=new THREE.Color(0xd8d6d0), c=new THREE.Color();
    const P=(r,a,yo)=>{ const x=I.x+Math.cos(a)*r, z=I.z+Math.sin(a)*r; return [x,groundH(x,z)+(yo??rbIslandH(x,z))+.02,z]; };
    const colAt=r=>r<=I.inner? mid : r>=I.Ri-.25? curb : apron;
    const quad=(p0,p1,p2,p3,C)=>{ for(const p of [p0,p2,p1,p0,p3,p2]){ pos.push(...p); col.push(C.r,C.g,C.b); uv.push(p[0]/1.2,p[2]/1.2); } };
    for(let i=0;i<N;i++){ const a0=i/N*Math.PI*2, a1=(i+1)/N*Math.PI*2;
      for(let k=0;k+1<rings.length;k++){ const r0=rings[k], r1=rings[k+1]; if(r1-r0<1e-3) continue;
        const C=colAt((r0+r1)/2); c.copy(C).multiplyScalar(.92+.16*((i*7+k*3)%5)/4*(C===mid? 1 : .4));
        quad(P(r0,a0),P(r1,a0),P(r1,a1),P(r0,a1),c); }
      // obrubníky: vonkajší (od vozovky po prstenec) a vnútorný (od prstenca po kopu)
      quad(P(I.Ri,a0,0),P(I.Ri,a1,0),P(I.Ri,a1,.12),P(I.Ri,a0,.12),curb);
      quad(P(I.inner,a0,.12),P(I.inner,a1,.12),P(I.inner,a1,.3),P(I.inner,a0,.3),curb); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; m.castShadow=true; scene.add(m); }
  console.log('Kruhové objazdy: '+RB.length+' zvýšených ostrovov');
}
// dopad po skoku: tupý úder (filtrovaný šum), hlasitosť podľa rýchlosti dopadu
function rbLandSound(imp){
  if(!audio.ctx || audio.muted) return;
  const c=audio.ctx, n=c.sampleRate*.35|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/c.sampleRate*14);
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=220; const g=c.createGain(); g.gain.value=Math.min(1.2,imp*.18);
  s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
