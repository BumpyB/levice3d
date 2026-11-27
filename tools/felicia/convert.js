// Použitie: <dir>/conv obsahuje page.html, serve.js a three.min.js, ColladaLoader.js, GLTFExporter.js, GLTFLoader.js (three@0.128.0);
// <dir>/felicia_src = rozbalený skoda+felicia+1998.zip (model.dae). Spustenie: node convert.js <dir> → <dir>/conv/felicia.glb
// Potom: gzip -9 + base64 → window.LEVICE_CAR_GLB_POLICE v levice-3d.html.
// Škoda Felicia (SketchUp DAE) → GLB pre hru: policajná schéma (biela, zelený pás, POLÍCIA), maják, kolesá wheel_*/spin_*
const { chromium } = require('playwright'); const open=require('./serve.js'); const fs=require('fs');
(async()=>{
  const S=process.argv[2]; const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await open(b,S,{width:900,height:600});
  const res=await p.evaluate(async()=>{
    const c=await new Promise((res,rej)=>new THREE.ColladaLoader().load('model.dae',res,undefined,rej));
    const sc=c.scene; sc.updateMatrixWorld(true);
    // stred auta a zem (v metroch po prevode zo SketchUpu)
    const X0=3.09, Z0=-2.215, Y0=0.02;
    const WHEELS={ SketchUp_Instance_6:'frontLeft', SketchUp_Instance_5:'frontRight', SketchUp_Instance_7:'rearLeft', SketchUp_Instance_8:'rearRight' };
    const SKIP=/^group_1[678]$/;                       // predlohy výkresov (ploché obrázky)
    // nové materiály: [názov, farba sRGB, opacity, roughness, metalness]
    const MAP={ Color_I08:'paint', Color_H19:'glass', Translucent_Glass_Gray:'glass',
      Color_B06:'tail', Color_A02:'tail', Color_A07:'tail', Color_A13:'tail', Color_C01:'amber', Color_C06:'amber',
      Color_000:'headLens', material:'chromeLight', Color_006:'trim', Color_008:'trim', Color_007:'trimDark', Color_005:'trim',
      Color_004:'alloy', Color_003:'alloy', Color_002:'alloy', Color_001:'alloy', Color_F16:'badgeGreen', Color_I06:'badgeBlue' };
    const SPEC={ paint:['#f4f4f0',1,.32,.05], glass:['#1d2a30',.82,.08,0], tail:['#c4161c',1,.25,0], amber:['#ff8a00',1,.3,0],
      headLens:['#f3f6f8',1,.15,0], chromeLight:['#d9dcdf',1,.3,.6], trim:['#2a2c2f',1,.7,0], trimDark:['#18191b',1,.75,0],
      alloy:['#b9bdc2',1,.35,.6], badgeGreen:['#2f6b2f',1,.4,0], badgeBlue:['#1d3f9c',1,.4,0], interior:['#303436',1,.9,0], tire:['#1b1c1e',1,.9,0],
      beaconL:['#ff1a1a',.92,.2,0], beaconR:['#ff1a1a',.92,.2,0], lightbar:['#141414',1,.5,.2] };
    const matFor=(n,wheel)=>wheel? ({ material:'tire', Color_006:'alloy', Color_004:'trimDark' }[n]||'alloy') : n==='material'? 'paint' : (MAP[n]||'interior');
    // kabína: trojuholníky vnútri sa vynechajú (cez tónované sklá nie sú vidno)
    const inCabin=(x,y,z)=>x>2.29+.16&&x<3.89-.16&&y>.3&&y<1.38&&z>-3.86&&z<-1.42;
    const parts={};   // part -> mat -> {pos:[], nor:[]}
    const push=(part,mat,a,n)=>{ const P=(parts[part]=parts[part]||{}), q=(P[mat]=P[mat]||{pos:[],nor:[]}); q.pos.push(...a); q.nor.push(...n); };
    const wheelCenter={};
    const v=new THREE.Vector3(), nm=new THREE.Matrix3();
    sc.traverse(o=>{
      if(!o.isMesh) return;
      let skip=false, wheel=null; o.traverseAncestors(a=>{ if(SKIP.test(a.name)) skip=true; if(WHEELS[a.name]) wheel=WHEELS[a.name]; });
      if(skip) return;
      const g=o.geometry.index? o.geometry.toNonIndexed() : o.geometry, pa=g.attributes.position, na=g.attributes.normal;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      const groups=g.groups.length? g.groups : [{start:0,count:pa.count,materialIndex:0}];
      nm.getNormalMatrix(o.matrixWorld);
      for(const gr of groups){
        const mname=matFor(mats[gr.materialIndex].name, wheel);
        for(let i=gr.start;i<gr.start+gr.count;i+=3){
          const A=[], N=[]; let cx=0,cy=0,cz=0;
          for(let k=0;k<3;k++){ v.fromBufferAttribute(pa,i+k).applyMatrix4(o.matrixWorld); A.push(v.x-X0,v.y-Y0,v.z-Z0); cx+=v.x/3; cy+=v.y/3; cz+=v.z/3;
            if(na){ const w=new THREE.Vector3().fromBufferAttribute(na,i+k).applyMatrix3(nm).normalize(); N.push(w.x,w.y,w.z); } else N.push(0,1,0); }
          let mn2=mname;
          if(!wheel && mname==='paint' && cy-Y0<.5 && (cz-Z0>1.5 || cz-Z0<-1.72)) mn2='trimDark';   // nárazníky tmavé
          if(!wheel && mname==='interior' && cx>2.29+.1&&cx<3.89-.1&&cy>.3&&cy<1.42&&cz>-4.0&&cz<-.95) continue;
          if(!wheel && inCabin(cx,cy,cz) && mname!=='glass' && mname!=='paint') continue;
          push(wheel||'body', mn2, A, N);
        }
      }
    });
    // stredy kolies z ich bboxov
    for(const w of Object.values(WHEELS)){ const P=parts[w]; let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
      for(const m in P){ const a=P[m].pos; for(let i=0;i<a.length;i+=3) for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],a[i+k]); mx[k]=Math.max(mx[k],a[i+k]); } }
      wheelCenter[w]=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2, (mx[1]-mn[1])/2]; }
    // rozmery karosérie
    let bmn=[1e9,1e9,1e9], bmx=[-1e9,-1e9,-1e9];
    { const a=parts.body.paint.pos; for(let i=0;i<a.length;i+=3) for(let k=0;k<3;k++){ bmn[k]=Math.min(bmn[k],a[i+k]); bmx[k]=Math.max(bmx[k],a[i+k]); } }

    // ---------- policajný polep: textúra laku (bočné strany + kapota), UV podľa smeru plochy ----------
    const W=2048, H=2048, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
    g.fillStyle='#f4f4f0'; g.fillRect(0,0,W,H);
    const zmin=bmn[2], zmax=bmx[2], L=zmax-zmin, xmin=bmn[0], xmax=bmx[0], WD=xmax-xmin, YM=1.6;
    // pásy textúry: 0 = ľavý bok (+x), 1 = pravý bok (−x), 2 = kapota/strecha zhora; v každom pásme u ∈ 0..1 po dĺžke
    const band=(k,u,vl)=>[u, (k+1-vl)/3];   // flipY=false: v = riadok/H, vl=1 je horný okraj pásma
    const side=(k)=>{ // kreslenie do pásma k: súradnice (s = vzdialenosť od predku v m, y = výška v m)
      const y0=k*H/3, sx=W/L, sy=(H/3)/YM, P=(s,y)=>[(k? L-s : s)*sx, y0+(YM-y)*sy];   // pravý bok: predok vpravo
      // zelený pás: pod oknami, vpredu klesá k svetlu
      g.fillStyle='#2a9d78'; g.beginPath();
      const pts=[[0.05,.70],[0.95,.86],[L-0.02,.88]], th=.045;
      g.moveTo(...P(pts[0][0],pts[0][1]+th)); for(const q of pts.slice(1)) g.lineTo(...P(q[0],q[1]+th));
      for(const q of pts.slice().reverse()) g.lineTo(...P(q[0],q[1])); g.closePath(); g.fill();
      // POLÍCIA na dverách
      const th2=.17; g.fillStyle='#111'; g.font='900 '+(th2*sy)+'px "Arial Black", Arial, sans-serif'; g.textBaseline='alphabetic'; g.textAlign='center';
      const [tx,ty]=P(1.95+.12, .60); g.save(); g.translate(tx,ty); g.scale(1.25*sx/sy,1); g.fillText('POLÍCIA',0,0); g.restore();
      // znak polície (kruh so štítom) pred nápisom
      const [ex,ey]=P(1.18,.705), er=.085*sy; g.save(); g.translate(ex,ey); g.scale(sx/sy,1);
      g.fillStyle='#fff'; g.beginPath(); g.arc(0,0,er,0,7); g.fill(); g.lineWidth=er*.16; g.strokeStyle='#1d3f9c'; g.stroke();
      g.fillStyle='#d21f26'; g.beginPath(); g.moveTo(-er*.42,-er*.5); g.lineTo(er*.42,-er*.5); g.lineTo(er*.42,er*.1); g.quadraticCurveTo(er*.42,er*.5,0,er*.62); g.quadraticCurveTo(-er*.42,er*.5,-er*.42,er*.1); g.closePath(); g.fill();
      g.fillStyle='#fff'; g.fillRect(-er*.05,-er*.4,er*.1,er*.75); g.fillRect(-er*.22,-er*.25,er*.44,er*.08); g.fillRect(-er*.28,-er*.08,er*.56,er*.08);
      g.restore();
    };
    side(0); side(1);
    { // kapota: POLÍCIA čitateľná spredu (písmo „hore“ smerom k čelnému sklu), znak bližšie k sklu
      const y0=2*H/3, sx=W/WD, sy=(H/3)/L, P=(x,s)=>[(x-xmin)*sx, y0+(H/3)-(s)*sy];   // s = vzdialenosť od predku
      g.fillStyle='#111'; const th=.2; g.font='900 '+(th*sy)+'px "Arial Black", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='alphabetic';
      const [tx,ty]=P(0,.5); g.save(); g.translate(tx,ty); g.scale(1.0*sx/sy,1); g.fillText('POLÍCIA',0,0); g.restore();
      const [ex,ey]=P(0,.82), er=.09*sy; g.save(); g.translate(ex,ey); g.scale(sx/sy,1);
      g.fillStyle='#1d3f9c'; g.beginPath(); g.arc(0,0,er,0,7); g.fill(); g.fillStyle='#d21f26'; g.beginPath(); g.arc(0,0,er*.6,0,7); g.fill(); g.restore();
    }
    // UV laku: bok podľa normály, zhora kapota/strecha, predok/zadok biely roh
    { const q=parts.body.paint, a=q.pos, n=q.nor, uv=[];
      for(let i=0;i<a.length;i+=9){ let nx=0,ny=0,nz=0; for(let k=0;k<3;k++){ nx+=n[i+3*k]; ny+=n[i+3*k+1]; nz+=n[i+3*k+2]; }
        const ax=Math.abs(nx), ay=Math.abs(ny), az=Math.abs(nz);
        for(let k=0;k<3;k++){ const x=a[i+3*k], y=a[i+3*k+1], z=a[i+3*k+2], s=zmax-z;
          if(ax>=ay && ax>=az*.6){ const kk=nx>0?0:1; uv.push(...band(kk, kk===0? s/L : 1-s/L, Math.min(1,Math.max(0,y/YM)))); }
          else if(ay>az){ uv.push(...band(2, (x-xmin)/WD, Math.min(1,Math.max(0,s/L)))); }
          else uv.push(.999,.999); } }
      q.uv=uv; }
    window.LIVERY=cv;
    // ---------- maják na streche ----------
    const roofY=bmx[1];
    const box=(w,h,d,x,y,z)=>{ const gg=new THREE.BoxGeometry(w,h,d); gg.translate(x,y,z); return gg.toNonIndexed(); };
    const addGeo=(part,mat,gg)=>{ const pa=gg.attributes.position, na=gg.attributes.normal, A=[], N=[]; for(let i=0;i<pa.count;i++){ A.push(pa.getX(i),pa.getY(i),pa.getZ(i)); N.push(na.getX(i),na.getY(i),na.getZ(i)); } push(part,mat,A,N); };
    const bz=-.05;   // nad prednými dverami
    addGeo('body','lightbar', box(1.02,.05,.2, 0,roofY+.025,bz));
    addGeo('body','lightbar', box(.06,.035,.5, -.38,roofY-.01,bz)); addGeo('body','lightbar', box(.06,.035,.5, .38,roofY-.01,bz));
    addGeo('body','beaconL', box(.44,.12,.17, .26,roofY+.11,bz)); addGeo('body','beaconR', box(.44,.12,.17, -.26,roofY+.11,bz));
    addGeo('body','lightbar', box(.06,.12,.17, 0,roofY+.11,bz));
    // ---------- zostavenie scény ----------
    const root=new THREE.Group(), body=new THREE.Group(); body.name='body'; root.add(body);
    const MATS={}; const mat=n=>{ if(MATS[n]) return MATS[n]; const [c,o,r,m]=SPEC[n];
      const M=new THREE.MeshStandardMaterial({ color:new THREE.Color(c).convertSRGBToLinear(), roughness:r, metalness:m, transparent:o<1, opacity:o });
      if(n==='beaconL'||n==='beaconR'){ M.emissive=new THREE.Color('#ff0000').convertSRGBToLinear(); M.emissiveIntensity=.15; }
      if(n==='paint'){ const t=new THREE.CanvasTexture(LIVERY); t.flipY=false; M.map=t; }
      M.name=n; return MATS[n]=M; };
    const mesh=(q,n,dx,dy,dz)=>{ const gg=new THREE.BufferGeometry(), a=Float32Array.from(q.pos); if(dx) for(let i=0;i<a.length;i+=3){ a[i]-=dx; a[i+1]-=dy; a[i+2]-=dz; }
      gg.setAttribute('position',new THREE.BufferAttribute(a,3)); gg.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(q.nor),3));
      if(q.uv) gg.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(q.uv),2));
      const m=new THREE.Mesh(gg,mat(n)); m.name=n; return m; };
    for(const n in parts.body) body.add(mesh(parts.body[n],n));
    for(const w of Object.values(WHEELS)){ const c=wheelCenter[w], node=new THREE.Group(), spin=new THREE.Group(); node.name='wheel_'+w; spin.name='spin_'+w;
      node.position.set(c[0],c[3],c[2]); node.add(spin); root.add(node);   // stred kolesa vo výške polomeru (stojí na zemi)
      for(const n in parts[w]) spin.add(mesh(parts[w][n],n,c[0],c[1],c[2])); }
    window.ROOT=root;
    const glb=await new Promise(r=>new THREE.GLTFExporter().parse(root,r,{ binary:true }));
    const u8=new Uint8Array(glb); let s=''; for(let i=0;i<u8.length;i+=32768) s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));
    return { glb:btoa(s), livery:LIVERY.toDataURL('image/png'), bmn, bmx, wheelCenter, tris:Object.fromEntries(Object.entries(parts).map(([k,P])=>[k,Object.values(P).reduce((a,q)=>a+q.pos.length/9,0)])) };

  });
  fs.writeFileSync(S+'/conv/felicia.glb', Buffer.from(res.glb,'base64')); fs.writeFileSync(S+'/conv/livery.png', Buffer.from(res.livery.split(',')[1],'base64'));
  delete res.glb; delete res.livery; console.log(JSON.stringify(res)); console.log('errs',p.errs);
  await b.close();
})();
