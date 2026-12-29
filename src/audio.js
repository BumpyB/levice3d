'use strict';
// Levice 3D – zvuk: motor, prevodovka, klaksón, náraz, soundtrack
/* ---------------- 9. zvuk: motor, klaksón, náraz + soundtrack ---------------- */
/* --- zvuk motora --- */
// syntéza motora zo zážihov: poloha kľuky → pri každom zážihu impulz do rezonátorov výfuku (+ šum, klepanie, turbo)
class EngineGen{
  constructor(sr){ this.sr=sr; this.ph=0; this.rpm=800; this.load=0; this.tr=800; this.tl=0; this.seed=987654321;
    this.nz=0; this.nzLp=0; this.dcx=0; this.dcy=0; this.lp=0; this.boost=0; this.tph=0; this.bov=0; this.p=null; this.res=[]; this.banks={}; this.W=null; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  set(rpm,load,trk){ this.tkT=trk||0; const p=this.p; this.tr= p && p.rpmScale && !(p.sample && this.W)? (p.sIdle||p.idle)+(rpm-p.idle)*p.rpmScale : rpm; this.tl=load; }
  // tabuľky pracovného cyklu (720° kľuky = 2 otáčky, L vzoriek) podľa otáčok, vyrezané z nahrávky v uhle kľuky
  // a spriemerované (LEVICE_ENGINE_M5 / LEVICE_ENGINE_P307); prehráva ich virtuálna kľuka – susedné tabuľky sú
  // zarovnané v uhle, takže prelínanie podľa otáčok je plynulé; navyše kolísanie zážihov, hukot sania, prskanie po pustení plynu
  setTables(d){ const tb={ L:d.L, rpm:d.rpm, tab:d.tab, N:d.rpm.length, nz:d.nz||null }; this.banks[d.name||'m5']=tb;
    if(this.p && this.p.sample===(d.name||'m5')) this.W=tb;
    if(this.th==null){ this.th=0; this.jg=1; this.jt=1; this.fi=0;
      this.y1=0; this.y2=0; this.h1=0; this.h2=0; this.n1=0; this.n2=0; this.pop=0; this.popT=0; this.popLp=0; this.hiLoad=0; } }
  renderW(out,n){
    const p=this.p, W=this.W, L=W.L, T=W.tab, R=W.rpm, N=W.N, sr=this.sr;
    const halfCyl=(p.cyl||10)/2;                                      // počet zážihov na 1 otáčku (V10 → 5, 4-valec → 2)
    const r0=this.rpm; let j=0; while(j<N-2 && R[j+1]<r0) j++;
    const w=Math.max(0,Math.min(1,(r0-R[j])/(R[j+1]-R[j]))), o0=j*L, o1=(j+1)*L;
    const ld=this.load, kf=1-Math.exp(-2*Math.PI*(750+5000*ld*ld)/sr), wet=Math.pow(ld,.7);
    const kHp=1-Math.exp(-2*Math.PI*500/sr), kLpN=1-Math.exp(-2*Math.PI*2600/sr), kPop=1-Math.exp(-2*Math.PI*1600/sr);
    const soft=Math.max(0,Math.min(1,(r0-5500)/2800)), kh=1-Math.exp(-2*Math.PI*(7000-5100*soft)/sr);   // nad 5500 ot.: tlmí ostré pásmo, hlasitosť už nerastie
    const roar=(p.roar||0)*ld*Math.min(1,r0/(p.max||7000))*(1-.5*soft), gOut=(p.wOut||1)*(.5+.5*wet)*(.8+.2*Math.min(1,r0/(p.max||7000)))*(1-.22*soft);
    this.hiLoad= ld>.6 && r0>3500? 1.2 : Math.max(0,this.hiLoad-n/sr);
    const bed= p.bed? W.nz : null;
    for(let i=0;i<n;i++){
      this.rpm+=(this.tr-this.rpm)*this.kS; this.load+=(this.tl-this.load)*this.kL;
      this.th+=this.rpm/60/sr; if(this.th>=2) this.th-=2;
      const fi=(this.th*halfCyl)|0;                                    // zážih (cyl na 720° cyklus)
      if(fi!==this.fi){ this.fi=fi; this.jt=1+.16*(this.rnd()-.5);
        if(p.pops && this.hiLoad>0 && this.load<.2 && this.rpm>3000 && this.rnd()<p.pops) this.pop=.6+.4*this.rnd(); }
      this.jg+=(this.jt-this.jg)*.02;
      const ps=this.th*L/2, k=ps|0, f=ps-k, k1=k+1<L? k+1 : 0;
      const a=T[o0+k]+(T[o0+k1]-T[o0+k])*f, b=T[o1+k]+(T[o1+k1]-T[o1+k])*f;
      let s=(a+(b-a)*w)*this.jg;
      this.h1+=(s-this.h1)*kh; this.h2+=(this.h1-this.h2)*kh; s=this.h2;
      this.y1+=(s-this.y1)*kf; this.y2+=(this.y1-this.y2)*kf; s=s*wet+this.y2*(1-wet);   // bez plynu tlmenejšie
      // hukot sania: pásmový šum pulzujúci so zážihmi
      const nz=this.rnd()*2-1; this.n1+=(nz-this.n1)*kHp; this.n2+=((nz-this.n1)-this.n2)*kLpN;
      s+=this.n2*roar*(.5+.5*Math.max(0,Math.cos(6.283185*this.th*halfCyl)));
      // prskanie výfuku po pustení plynu z vysokých otáčok
      if(this.pop>.002){ this.popLp+=((this.rnd()*2-1)*this.pop-this.popLp)*kPop; s+=this.popLp*(p.popVol||0); this.pop*=.9965; }
      // turbo: hvizd rastie s plnením, po pustení plynu odfúkne prebytočný tlak
      if(p.tw){ this.boost+=(ld*Math.min(1,r0/(p.max*.7))-this.boost)*this.kB; if(this.load<.25 && this.boost>.45){ this.bov=this.boost; this.boost=0; }
        this.tph+=(2600+5200*this.boost)/sr; if(this.tph>1) this.tph-=1; s+=Math.sin(this.tph*6.2832)*p.tw*this.boost*this.boost;
        if(this.bov>.002){ s+=this.n2*this.bov*(p.bov||0); this.bov*=this.kV; } }
      if(bed) s+=this.bedStep(bed,p,ld,r0);
      out[i]=s*gOut;
    }
  }
  // hlukové lôžko (slučka šumu s nameranou farbou, pulzuje so zážihmi V6) a rachot pásov: články dopadajú na kladky podľa rýchlosti tk (m/s)
  bedStep(B,p,ld,r0){
    if(this.bp==null){ this.bp=0; this.bw=0; this.bwT=0; this.tk=0; this.tp=0; this.tx=0; this.t1=0; this.t2=0; this.t3=0; this.t4=0; }
    const sr=this.sr, n=B.length; this.bp+=.8+.25*r0/(p.max||2400); if(this.bp>=n) this.bp-=n; const k=this.bp|0, v=B[k]+(B[k+1<n? k+1 : 0]-B[k])*(this.bp-k);
    if(this.rnd()<14/sr) this.bwT=this.rnd()*2-1; this.bw+=(this.bwT-this.bw)*20/sr;
    const z0=.5+.5*Math.cos(18.849556*this.th);   // hluk zaznie hlavne pri zážihu, medzi zážihmi skoro stíchne
    let s=v*p.bed*(.4+.6*ld)*(.45+.55*Math.min(1,r0/(p.max||2400)))*(1+.15*this.bw)*(.18+1.9*z0*z0*z0*(1+.25*Math.cos(9.424778*this.th)));
    this.tk+=((this.tkT||0)-this.tk)*8/sr;
    if(p.trk && this.tk>.3){ this.tp+=this.tk/.15/sr; let x=0; if(this.tp>=1){ this.tp-=1; const a=this.rnd(); x=.25+.75*a*a*a; }
      const y=1.86*this.t1-.93*this.t2+x, z=1.72*this.t3-.86*this.t4+x*.8; this.t2=this.t1; this.t1=y; this.t4=this.t3; this.t3=z;
      s+=((y-this.tx)*.6+z*.25)*p.trk*Math.min(1,this.tk/9); this.tx=y; }
    return s;
  }
  setProfile(p){
    this.p=p; const sr=this.sr;
    this.W=(p.sample && this.banks[p.sample])||null;
    this.res=p.res.map(r=>{ const R=Math.exp(-Math.PI*r.bw/sr), w=2*Math.PI*r.f/sr;
      return { bank:r.bank||0, g:r.g, knock:!!r.knock, load:r.load||0, a1:2*R*Math.cos(w), a2:R*R, x1:0, x2:0, y1:0, y2:0 }; });
    this.kS=1-Math.exp(-1/(sr*.035)); this.kL=1-Math.exp(-1/(sr*.08));
    this.nzD=Math.exp(-1/(sr*p.noiseT)); this.nzA=1-Math.exp(-2*Math.PI*p.noiseLp/sr);
    this.kB=1-Math.exp(-1/(sr*.6)); this.kV=Math.exp(-1/(sr*.09)); this.kLp=p.lp? 1-Math.exp(-2*Math.PI*p.lp/sr) : 1;
  }
  render(out,n){
    const p=this.p; if(!p){ out.fill(0); return; }
    if(p.sample && this.W) return this.renderW(out,n);
    const N=p.cyl, sr=this.sr, res=this.res, R=res.length;
    for(let i=0;i<n;i++){
      this.rpm+=(this.tr-this.rpm)*this.kS; this.load+=(this.tl-this.load)*this.kL;
      const load=this.load, rpm=this.rpm, prev=this.ph*N;
      this.ph+=rpm/120/sr; if(this.ph>=1) this.ph-=1;
      let e0=0, e1=0, kn=0;
      const cur=this.ph*N;
      if(p.tick && Math.floor(cur*2)!==Math.floor(prev*2) && (Math.floor(cur*2)&1)) kn+=p.tick*(.55+.45*this.rnd());   // tikanie vstrekovačov
      if(Math.floor(cur)!==Math.floor(prev) || cur<prev){
        const k=Math.floor(cur)%N, bank=p.banks===2? k%2 : 0;
        const a=(p.base+(1-p.base)*load)*(1+p.jit*(this.rnd()*2-1))*(bank? p.bankB : 1);
        if(bank) e1=a; else e0=a;
        // klepanie (diesel): najvýraznejšie pri nízkych otáčkach a malej záťaži
        kn=a*(p.knock? (1-(p.knockLoad??.45)*load)*(1-(p.knockRpm??.6)*Math.max(0,Math.min(1,(rpm-(p.sIdle||p.idle))/((p.max-p.idle)*(p.rpmScale||1))))) : 0);
        this.nz=Math.max(this.nz, a*p.noise);
      }
      let s=0;
      for(let j=0;j<R;j++){ const r=res[j];
        const x=(r.knock? kn : r.bank? e1 : e0)*r.g*(1+r.load*load);
        const y=r.a1*r.y1-r.a2*r.y2+(x-r.x2);
        r.x2=r.x1; r.x1=x; r.y2=r.y1; r.y1=y; s+=y; }
      // šum výfukového prúdu
      this.nz*=this.nzD; this.nzLp+=((this.rnd()*2-1)*this.nz-this.nzLp)*this.nzA; s+=this.nzLp;
      // turbo (diesel): pískanie rastie s plnením
      if(p.turbo){ this.boost+=(load*Math.min(1,rpm/p.max)-this.boost)*this.kB;
        this.tph+=(2200+5200*this.boost)/sr; if(this.tph>1) this.tph-=1; s+=Math.sin(this.tph*6.2832)*p.turbo*this.boost*this.boost; }
      const d=p.drive*(1+p.driveLoad*load);
      this.lp+=(Math.tanh(s*d)*p.out-this.lp)*this.kLp; const v=this.lp; this.dcy=v-this.dcx+.995*this.dcy; this.dcx=v; out[i]=this.dcy;   // bez jednosmernej zložky
    }
  }
}
const ENGINE_PROFILES={
  // 4-valcový diesel ako traktor: zvuk v nižších otáčkach (počuť jednotlivé buchnutia), hlboké dunenie výfuku,
  // hlasné kovové klepanie aj pod plynom, tikanie vstrekovačov, nerovnomerný chod, chrapot
  diesel:{ cyl:4, banks:1, idle:800, max:4600, sIdle:650, rpmScale:.42, base:.55, jit:.32, bankB:1, knock:true, knockLoad:.05, knockRpm:.25, tick:.36,
    noise:.65, noiseT:.01, noiseLp:1100, turbo:.006, drive:1.6, driveLoad:.5, out:.41, vol:.15, sample:'p307', wOut:.95, roar:.04, pops:0,
    res:[ { f:33, bw:13, g:1.4, load:.5 }, { f:66, bw:28, g:.9, load:.3 }, { f:150, bw:90, g:.4, load:.6 }, { f:210, bw:130, g:.3, load:.8 }, { f:520, bw:300, g:.13, load:1 },
          { f:1400, bw:220, g:1.7, knock:true }, { f:2450, bw:300, g:3.8, knock:true }, { f:3900, bw:460, g:2.6, knock:true }, { f:5600, bw:800, g:1.2, knock:true } ] },
  // V10 (dva rady po 5 valcov, zážihy striedavo): vytie, s plynom ostrejšie
  v10:{ cyl:10, banks:2, idle:900, max:8250, base:.35, jit:.035, bankB:.8, knock:false, noise:.1, noiseT:.0012, noiseLp:2500,
    turbo:0, drive:1.3, driveLoad:.7, out:.46, vol:.15, lp:1700, sample:'m5', wOut:1.1, roar:.12, pops:.05, popVol:.9,   // tabuľky cyklu z nahrávky (LEVICE_ENGINE_M5)
    res:[ { f:115, bw:90, g:.75, bank:0 }, { f:125, bw:95, g:.75, bank:1 },
          { f:330, bw:200, g:.35, bank:0, load:.6 }, { f:360, bw:210, g:.35, bank:1, load:.6 },
          { f:900, bw:500, g:.08, bank:0, load:1.2 }, { f:1000, bw:550, g:.08, bank:1, load:1.2 } ] },
  // Škoda Felicia 1.3 MPI a Zetor 7245: len tabuľky cyklu z nahrávok (LEVICE_ENGINE_FEL / LEVICE_ENGINE_ZETOR)
  felicia:{ cyl:4, idle:1690, max:4500, sample:'fel', wOut:1, roar:.035, pops:0, noiseT:.01, noiseLp:1500, res:[], vol:.15 },
  zetor:{ cyl:4, idle:1276, max:2300, sample:'zet', wOut:1.7, roar:.02, pops:0, noiseT:.01, noiseLp:1200, res:[], vol:.2, minLoad:.5, bassDb:-11 },   // traktor: nahrávka je skoro celá basy – tie sa stlmia (bassDb), stredy (klepot) hlasnejšie ako pri autách; minLoad – voľnobeh sa netlmí
};
// kamión a autobus: diesel Peugeotu v nízkych otáčkach (veľký pomalobežný motor), hlasnejší
ENGINE_PROFILES.truck=Object.assign({}, ENGINE_PROFILES.diesel, { idle:600, max:2300, sIdle:520, vol:.19 });
const ENGINE_BANKS=()=>[['m5',window.LEVICE_ENGINE_M5],['p307',window.LEVICE_ENGINE_P307],['fel',window.LEVICE_ENGINE_FEL],['zet',window.LEVICE_ENGINE_ZETOR]];
async function initEngineSound(){
  const c=audio.ctx;
  try{
    const src=EngineGen.toString()+`
class EngineProc extends AudioWorkletProcessor{
  constructor(){ super(); this.g=new EngineGen(sampleRate);
    this.port.onmessage=e=>{ const d=e.data; if(d.tables) this.g.setTables(d.tables); if(d.profile) this.g.setProfile(d.profile); if(d.rpm!=null) this.g.set(d.rpm,d.load,d.trk); }; }
  process(inp,out){ const ch=out[0][0]; if(ch) this.g.render(ch,ch.length); return true; }
}
registerProcessor('engine-gen',EngineProc);`;
    try{ await c.audioWorklet.addModule(URL.createObjectURL(new Blob([src],{ type:'application/javascript' }))); }
    catch(e){ await c.audioWorklet.addModule('data:application/javascript,'+encodeURIComponent(src)); }   // file:// nepovolí blob:
    const n=new AudioWorkletNode(c,'engine-gen',{ numberOfInputs:0, outputChannelCount:[1] }); n.connect(engineEq(c));
    audio.eng={ send:m=>n.port.postMessage(m), profile:null };
    for(const [nm,srcObj] of ENGINE_BANKS()){
      const tb=engineTables(nm,srcObj); if(tb) n.port.postMessage({ tables:tb },[tb.tab.buffer]);
    }
    // ďalšie generátory: motor najbližšej NPC Felicie / policajnej hliadky a najbližšieho NPC traktora
    audio.felEng=npcEngineNode(c, 'fel', window.LEVICE_ENGINE_FEL, ENGINE_PROFILES.felicia);
    audio.zetEng=npcEngineNode(c, 'zet', window.LEVICE_ENGINE_ZETOR, ENGINE_PROFILES.zetor);
  }catch(e){
    const g=new EngineGen(c.sampleRate), sp=c.createScriptProcessor(1024,1,1);
    sp.onaudioprocess=ev=>{ const o=ev.outputBuffer.getChannelData(0); g.render(o,o.length); };
    sp.connect(engineEq(c));
    audio.eng={ send:m=>{ if(m.tables) g.setTables(m.tables); if(m.profile) g.setProfile(m.profile); if(m.rpm!=null) g.set(m.rpm,m.load,m.trk); }, profile:null };
    for(const [nm,srcObj] of ENGINE_BANKS()){
      const tb=engineTables(nm,srcObj); if(tb) g.setTables(tb);
    }
  }
}
// stlmenie basov podľa profilu (bassDb) – nahrávka traktora má takmer všetku energiu pod 150 Hz
function engineEq(c){
  if(!audio.engEq){ const f=c.createBiquadFilter(); f.type='lowshelf'; f.frequency.value=160; f.gain.value=0; f.connect(audio.engGain); audio.engEq=f; }
  return audio.engEq;
}
// generátor motora pre NPC vozidlo: vlastný AudioWorkletNode s tabuľkami, hlasitosť a strana
function npcEngineNode(c, name, data, prof){
  const tb=engineTables(name, data); if(!tb) return null;
  const n=new AudioWorkletNode(c,'engine-gen',{ numberOfInputs:0, outputChannelCount:[1] });
  const gn=c.createGain(); gn.gain.value=0;
  if(prof.bassDb){ const f=c.createBiquadFilter(); f.type='lowshelf'; f.frequency.value=160; f.gain.value=prof.bassDb; n.connect(f); f.connect(gn); } else n.connect(gn);
  const pan=c.createStereoPanner? c.createStereoPanner() : null; if(pan){ gn.connect(pan); pan.connect(audio.master); } else gn.connect(audio.master);
  n.port.postMessage({ tables:tb },[tb.tab.buffer]); n.port.postMessage({ profile:prof });
  return { send:m=>n.port.postMessage(m), gn, pan };
}
const FEL_ENGINE=ENGINE_PROFILES.felicia;
// rýchlosť (m/s) pri 4 500 ot. na 1.–5. stupni – NPC Felicia radí pri ~3 600 ot.
const FEL_GEAR_V=[9,16,24,32,42];
function felRpm(v){
  let g=0; while(g<4 && v/FEL_GEAR_V[g]*4500>3600) g++;
  return Math.max(FEL_ENGINE.idle, Math.min(4500, v/FEL_GEAR_V[g]*4500));
}
// motor najbližšej Felicie do 70 m: hlasitosť podľa vzdialenosti, strana, otáčky z rýchlosti, záťaž zo zrýchľovania
function updateFeliciaAudio(){
  const F=audio.felEng; if(!F) return;
  let best=null, bd=70, bv=0, bacc=0, bbrk=false;
  if(state==='drive' && !audio.muted && !(typeof JET!=='undefined' && JET.on)){
    if(typeof TRAFFIC!=='undefined') for(const C of TRAFFIC.cars){ if(!C.active || C.hummer || C.phantom || C.park) continue;
      const d=Math.hypot(C.x-car.x,C.z-car.z); if(d<bd){ bd=d; best=C; bv=C.kn? 0 : C.v; bbrk=C.brake; } }
    if(typeof POLICE!=='undefined' && POLICE.on) for(const U of POLICE.units){
      const d=Math.hypot(U.x-car.x,U.z-car.z); if(d<bd){ bd=d; best=U; bv=Math.abs(U.v||0); bbrk=false; } }
  }
  const t=audio.ctx.currentTime;
  if(!best){ F.gn.gain.setTargetAtTime(0,t,.15); F.last=null; return; }
  if(F.last!==best){ F.last=best; F.pv=bv; }
  const acc=bv-(F.pv??bv); F.pv=bv; F.acc=(F.acc||0)*.9+acc*.1*60;
  const load= bbrk? 0 : F.acc>.4? .9 : bv>1? .4 : .15;
  F.send({ rpm:felRpm(bv), load });
  npcEngineMix(F, best, bd, 70, .2);   // motor hráča má ~.15
}
function npcEngineMix(F, o, d, R, vol){
  const t=audio.ctx.currentTime;
  F.gn.gain.setTargetAtTime(vol*Math.pow(1-d/R,2), t, .1);
  if(F.pan){ const rx=-Math.sin(car.h), rz=Math.cos(car.h);
    F.pan.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,((o.x-car.x)*rx+(o.z-car.z)*rz)/Math.max(8,d))), t, .08); }
}
// najbližší NPC traktor Zetor do 90 m: otáčky z rýchlosti (3 stupne do ~30 km/h), záťaž podľa vlečky a zrýchľovania
function updateNpcTractorAudio(){
  const F=audio.zetEng; if(!F) return;
  let best=null, bd=90;
  if(state==='drive' && !audio.muted && !(typeof JET!=='undefined' && JET.on) && typeof FARM!=='undefined')
    for(const T of FARM.tractors){ if(!T.active) continue; const d=Math.hypot(T.x-car.x,T.z-car.z); if(d<bd){ bd=d; best=T; } }
  if(!best){ F.gn.gain.setTargetAtTime(0,audio.ctx.currentTime,.15); return; }
  const v=Math.abs(best.v||0), G=[3.2,5.8,9]; let g=0; while(g<2 && v/G[g]*2300>2000) g++;
  const rpm=Math.max(1276, Math.min(2300, v/G[g]*2300)), acc=v-(F.pv??v); F.pv=v;
  F.send({ rpm: best.mode!=='road'? Math.max(rpm,1700) : rpm, load: acc>.005 || best.trailer? .8 : .55 });
  npcEngineMix(F, best, bd, 90, .3);
}
// kombajn: slučka nahrávky (motor + mláťačka) najbližšieho kombajnu do 160 m
function updateCombineAudio(){
  const d=window.LEVICE_SFX_COMBINE; if(!audio.ctx || !d || !d.b64) return;
  const c=audio.ctx;
  if(!audio.combine){
    const a=ldPcm(d.b64), buf=c.createBuffer(1,a.length,d.sr); buf.getChannelData(0).set(a);
    const src=c.createBufferSource(); src.buffer=buf; src.loop=true;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2500;
    const gn=c.createGain(); gn.gain.value=0; src.connect(lp); lp.connect(gn);
    const pan=c.createStereoPanner? c.createStereoPanner() : null; if(pan){ gn.connect(pan); pan.connect(audio.master); } else gn.connect(audio.master);
    src.start(); audio.combine={ src, lp, gn, pan };
  }
  let best=null, bd=160;
  if(state==='drive' && !audio.muted && !(typeof JET!=='undefined' && JET.on) && typeof FARM!=='undefined')
    for(const C of FARM.combines){ if(!C.active) continue; const dd=Math.hypot(C.x-car.x,C.z-car.z); if(dd<bd){ bd=dd; best=C; } }
  const A=audio.combine;
  if(!best){ A.gn.gain.setTargetAtTime(0,c.currentTime,.2); return; }
  npcEngineMix(A, best, bd, 160, .3);
  A.lp.frequency.setTargetAtTime(900+2200*Math.pow(1-bd/160,2), c.currentTime, .2);   // z diaľky len dunenie
}
// tabuľky pracovného cyklu motora (Int16, base64) → Float32
function engineTables(name, d){
  if(!d || !d.b64) return null;
  const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
  const a=new Int16Array(u.buffer), tab=new Float32Array(a.length); for(let i=0;i<a.length;i++) tab[i]=a[i]/32768;
  return { name, L:d.L, rpm:d.rpm, tab };
}
const audio={ ctx:null, master:null, musicBus:null, eng:null, engGain:null, muted:false, musicOff:false };
// stíšenie hudby pod dialógom (vox.js): k = 0–1 násobok bežnej hlasitosti; platí aj pre skladbu, ktorá sa spustí až potom
let MUSIC_DUCK=1;
function musicDuck(k){
  MUSIC_DUCK=k; if(!audio.ctx) return; const t=audio.ctx.currentTime, set=(g,v)=>{ if(g) g.gain.setTargetAtTime(v*k,t,.06); };
  set(audio.musicBus,.07); set(ST.gain,SOUNDTRACK.mainVolume); set(ARREST_MUSIC.gain,SOUNDTRACK.volume); set(CHASE_MUSIC.gain,SOUNDTRACK.volume);
}
function initAudio(){
  if(audio.ctx) return;
  try{
    const C=window.AudioContext||window.webkitAudioContext;
    audio.ctx=new C();
    audio.master=audio.ctx.createGain(); audio.master.gain.value=.9;
    const comp=audio.ctx.createDynamicsCompressor();
    audio.master.connect(comp); comp.connect(audio.ctx.destination);
    audio.musicBus=audio.ctx.createGain(); audio.musicBus.gain.value=.07;   // generovaný beat (náhrada hlavného soundtracku), rovnako tichý
    audio.musicBus.connect(audio.master);
    // motor (syntéza zo zážihov, AudioWorklet; záložne ScriptProcessor)
    audio.engGain=audio.ctx.createGain(); audio.engGain.gain.value=0; audio.engGain.connect(audio.master);
    initEngineSound();
  }catch(e){}
}
function beep(f,dur,vol){
  if(!audio.ctx||audio.muted) return;
  const o=audio.ctx.createOscillator(), g=audio.ctx.createGain();
  o.type='square'; o.frequency.value=f;
  g.gain.setValueAtTime(vol||.12,audio.ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,audio.ctx.currentTime+dur);
  o.connect(g); g.connect(audio.master); o.start(); o.stop(audio.ctx.currentTime+dur);
}
// tupý úder (zrazený chodec)
function thud(k, kind){   // kind: druh nárazu pre nahrávku (czvHit v city-sound.js); bez nej umelý úder
  if(!audio.ctx||audio.muted||czvHit(k,kind)) return;
  const c=audio.ctx, t=c.currentTime;
  const n=c.createBufferSource(), b=c.createBuffer(1,c.sampleRate*.18,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);
  n.buffer=b;
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=380+400*k;
  const g=c.createGain(); g.gain.value=.35+.3*k;
  n.connect(f); f.connect(g); g.connect(audio.master); n.start(t);
  const o=c.createOscillator(), og=c.createGain();
  o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(45,t+.15);
  og.gain.setValueAtTime(.3+.25*k,t); og.gain.exponentialRampToValueAtTime(.001,t+.2);
  o.connect(og); og.connect(audio.master); o.start(t); o.stop(t+.22);
}
// klaksón (dva tóny, ako bežné auto)
const horn={ nodes:null };
function hornOn(){
  if(!audio.ctx||horn.nodes) return;
  const c=audio.ctx, t=c.currentTime, g=c.createGain(), f=c.createBiquadFilter();
  f.type='lowpass'; f.frequency.value=2200;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(audio.muted?0:.075,t+.02);
  const os=[392,494].map(fr=>{ const o=c.createOscillator(); o.type='square'; o.frequency.value=fr; o.connect(f); o.start(t); return o; });
  f.connect(g); g.connect(audio.master);
  horn.nodes={ os, g };
}
function hornOff(){
  if(!horn.nodes) return;
  const t=audio.ctx.currentTime, n=horn.nodes; horn.nodes=null;
  n.g.gain.setTargetAtTime(0,t,.02); for(const o of n.os) o.stop(t+.12);
}
// 5-stupňová prevodovka: rýchlosť (m/s) pri 6 200 ot./min na 1.–5. stupni
const GEAR_V=[12.5,22.5,33,43.5,57];
function gearAt(v){ let g=0; while(g<4 && v>GEAR_V[g]*.93) g++; return g; }   // preradí tesne pod obmedzovačom
function engineRpm(v){
  const g=gearAt(v);
  return Math.min(6400, 850+Math.max(0,v/GEAR_V[g])*5350);
}
// prevodovka (raz za snímku): Peugeot pôvodná 5-stupňová (gearAt), autá s CP.gears automatika radiaca podľa plynu –
// pri ťahaní naplno vysoko pod obmedzovačom, pri pokojnej jazde skoro; TRANS.cruise = držíš plyn, ale auto už nezrýchľuje
const TRANS={ gear:0, shiftT:0, sp:0, acc:0, rpm:900, cruise:0 };
function updateTransmission(dt){
  const CP=CAR.phys||CAR_MODELS.p307, P=ENGINE_PROFILES[CP.engine]||ENGINE_PROFILES.diesel, sp=Math.hypot(car.vx,car.vz)/prvK();   // na pervitíne dlhšie prevody, inak motor drží obmedzovač (pervitin.js)
  const a=(sp-TRANS.sp)/Math.max(dt,1e-3); TRANS.sp=sp; TRANS.acc+=(a-TRANS.acc)*Math.min(1,dt*3);
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up;
  if(!CP.gears){
    const v=sp*52/CP.maxSpeed; TRANS.gear=gearAt(v); TRANS.rpm=P.idle+(engineRpm(v)-850)*(CP.rpmMax-P.idle)/(6400-850);
  }else{
    const G=CP.gears, R=CP.rpmMax, idle=P.idle, rpmIn=g=> g===0? idle+Math.min(1,sp/G[0])*(R-idle) : sp/G[g]*R;   // 1. so spojkou od voľnobehu
    let g=Math.min(TRANS.gear,G.length-1); TRANS.shiftT=Math.max(0,TRANS.shiftT-dt);
    const hard=(up||NITRO.active) && TRANS.acc>.25, upAt= hard? R*.95 : up? R*.55 : R*.4, downAt= hard? R*.6 : R*.2;   // plyn a zrýchľuje = vysoko (aj kickdown)
    if(TRANS.shiftT<=0){
      if(g<G.length-1 && rpmIn(g)>upAt){ g++; TRANS.shiftT=.35; }
      else if(g>0 && rpmIn(g)<downAt && rpmIn(g-1)<R*.92){ g--; TRANS.shiftT=.35; }
    }
    TRANS.gear=g; TRANS.rpm=Math.max(idle,Math.min(R,rpmIn(g)));
  }
  TRANS.cruise= up && !NITRO.active && TRANS.acc<.25 && sp>8? Math.min(1,TRANS.cruise+dt*1.5) : Math.max(0,TRANS.cruise-dt*3);
}
function updateEngine(){
  if(!audio.ctx) return;
  const CP=CAR.phys||CAR_MODELS.p307, P=ENGINE_PROFILES[CP.engine]||ENGINE_PROFILES.diesel;
  const rpm=TRANS.rpm, mute=CP.engine==='none';   // BMX motor nemá
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, down=keys['ArrowDown']||keys['KeyS']||TOUCH.down;
  const fwd=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h);
  // záťaž: plyn / nitro naplno, cúvanie stredne, brzdenie a dobeh = motor brzdí
  const load= state!=='drive'? 0 : NITRO.active? 1 : up? .85-.45*TRANS.cruise : down&&fwd<.5? .55 : 0;   // ustálená rýchlosť = polovičný plyn
  if(audio.eng){
    if(audio.eng.profile!==P){ audio.eng.profile=P; evcReady(P); audio.eng.send({ profile:P }); if(audio.engEq) audio.engEq.gain.value=P.bassDb||0; }
    audio.eng.send({ rpm, load:Math.max(load, P.minLoad||0), trk: P.trk && !car.swim? Math.hypot(car.vx,car.vz) : 0 });   // trk: rýchlosť pásov, na vode nerachocú
  }
  const g= state==='drive'&&!audio.muted&&!mute? P.vol*(.7+.3*Math.max(load, P.minLoad||0)) : 0;
  audio.engGain.gain.setTargetAtTime(g,audio.ctx.currentTime,.08);
  // syčanie nitra (šum cez pásmový filter)
  if(!audio.nitro){
    const c=audio.ctx, b=c.createBuffer(1,c.sampleRate,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    const src=c.createBufferSource(); src.buffer=b; src.loop=true;
    const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=1400; bp.Q.value=.7;
    const gn=c.createGain(); gn.gain.value=0; src.connect(bp); bp.connect(gn); gn.connect(audio.master); src.start();
    audio.nitro={ gn, bp };
  }
  const on=NITRO.active && state==='drive' && !audio.muted && !mute;
  audio.nitro.gn.gain.setTargetAtTime(on?.11:0, audio.ctx.currentTime, on?.03:.12);
  audio.nitro.bp.frequency.setTargetAtTime(1100+rpm*.25, audio.ctx.currentTime, .05);
  updateBusAudio();
  updateTrainAudio();
  updateRailcarAudio();
  updateFeliciaAudio();
  updateNpcTractorAudio();
  updateCombineAudio();
}
// slučka motora autobusu: nahrávka sa dekóduje raz, vlastný zdroj má autobus aj motorový vlak (môžu ísť vedľa seba)
function busEngineLoop(d){
  const c=audio.ctx;
  if(!audio.busBuf){
    const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
    const a=new Int16Array(u.buffer), buf=audio.busBuf=c.createBuffer(1,a.length,d.sr), ch=buf.getChannelData(0);
    for(let i=0;i<a.length;i++) ch[i]=a[i]/32768;
  }
  const src=c.createBufferSource(); src.buffer=audio.busBuf; src.loop=true;
  const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1600;
  const gn=c.createGain(); gn.gain.value=0; src.connect(lp); lp.connect(gn); gn.connect(audio.master); src.start();
  return { src, lp, gn };
}
// zvuk prímestského autobusu (Irisbus Crossway): slučka z nahrávky, hlasitosť podľa vzdialenosti a otáčky podľa rýchlosti
function updateBusAudio(){
  const d=window.LEVICE_ENGINE_BUS; if(!audio.ctx || !d || !d.b64) return;
  const c=audio.ctx;
  if(!audio.busEng) audio.busEng=busEngineLoop(d);
  let best=null, minD=85;
  if(state==='drive' && !audio.muted && typeof BUSES!=='undefined'){
    for(const B of BUSES){ if(!B.active || !B.L || !B.L.region) continue;
      const dist=Math.hypot(B.x-car.x, B.z-car.z); if(dist<minD){ minD=dist; best=B; } }
  }
  const t=c.currentTime, g=best? .24*Math.pow(1-minD/85, 2) : 0;
  audio.busEng.gn.gain.setTargetAtTime(g, t, .1);
  if(best){
    const sp=Math.min(1, best.v/19);
    audio.busEng.src.playbackRate.setTargetAtTime(.96+sp*.72, t, .12);
    audio.busEng.lp.frequency.setTargetAtTime(1100+sp*1600, t, .12);
  }
}

// vlaky: motor dieselovej lokomotívy (rady 742/753/754) a klepot kolies vagónov – slučky z nahrávky (data/sfx-train.js),
// hlasitosť podľa vzdialenosti najbližšej takej lokomotívy/vagóna, výška a filter podľa rýchlosti
const TRAIN_DIESEL_TYPES=/^l(742|753|754)$/, TRAIN_WAGON_TYPES=/^(coach|eas|tank|cont|hab)$/;
function updateTrainAudio(){
  const d=window.LEVICE_SFX_TRAIN; if(!audio.ctx || !d || !d.loco || typeof TRAINS==='undefined') return;
  const c=audio.ctx;
  if(!audio.train){
    const mk=b64=>{ const bin=atob(b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
      const a=new Int16Array(u.buffer), buf=c.createBuffer(1,a.length,d.sr), ch=buf.getChannelData(0); for(let i=0;i<a.length;i++) ch[i]=a[i]/32768;
      const src=c.createBufferSource(); src.buffer=buf; src.loop=true;
      const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2500;
      const gn=c.createGain(); gn.gain.value=0; src.connect(lp); lp.connect(gn); gn.connect(audio.master); src.start(); return { src, lp, gn }; };
    audio.train={ loco:mk(d.loco), wag:mk(d.wagons) };
  }
  let dl=1e9, vl=0, dw=1e9, vw=0;
  if((state==='drive'||state==='menu') && !audio.muted){
    for(const T of TRAINS.moving) for(const k of T.cars){ if(k.cx===undefined || !k.mesh.visible) continue;
      const e=Math.max(0, Math.hypot(k.cx-car.x, k.cz-car.z)-k.L/2);
      if(TRAIN_DIESEL_TYPES.test(k.type)){ if(e<dl){ dl=e; vl=T.v; } }
      else if(TRAIN_WAGON_TYPES.test(k.type) && T.v>.5){ if(e<dw){ dw=e; vw=T.v; } } }
  }
  const t=c.currentTime, L=audio.train.loco, W=audio.train.wag;
  // motor: počuť do ~450 m, stojaca lokomotíva len volnobeh (tichšie, nižšie)
  const gl= dl<450? .32*Math.pow(1-dl/450,1.6)*(.55+.45*Math.min(1,vl/8)) : 0;
  L.gn.gain.setTargetAtTime(gl, t, .15);
  if(gl>0){ L.src.playbackRate.setTargetAtTime(.82+.3*Math.min(1,vl/20), t, .3); L.lp.frequency.setTargetAtTime(600+3400*Math.pow(1-dl/450,2), t, .2); }
  // vagóny: do ~220 m, rýchlosť klepotu podľa rýchlosti vlaku (nahrávka ~60 km/h)
  const gw= dw<220? .38*Math.pow(1-dw/220,1.8)*Math.min(1,vw/6) : 0;
  W.gn.gain.setTargetAtTime(gw, t, .15);
  if(gw>0){ W.src.playbackRate.setTargetAtTime(Math.max(.45,Math.min(1.4,vw/16.5)), t, .3); W.lp.frequency.setTargetAtTime(900+5000*Math.pow(1-dw/220,2), t, .2); }
}

// naftové motorové vlaky 861 a 813: motor autobusu, o niečo hlbší a počuť ho ďalej; 913 a stredný vozeň 861 motor nemajú.
// Pri rozbehu ide motor do otáčok, pri dojazde a státí v stanici ostáva voľnobeh. Hlasitosť a otáčky sú odhad.
const RAILCAR_TYPES=/^m(861|813)$/, RAILCAR_DIST=260;
function updateRailcarAudio(){
  const d=window.LEVICE_ENGINE_BUS; if(!audio.ctx || !d || !d.b64 || typeof TRAINS==='undefined') return;
  const t=audio.ctx.currentTime; let best=null, min=RAILCAR_DIST;
  if((state==='drive'||state==='menu') && !audio.muted)
    for(const T of TRAINS.moving) for(const k of T.cars){ if(!RAILCAR_TYPES.test(k.type) || k.cx===undefined || !k.mesh.visible) continue;
      const e=Math.max(0, Math.hypot(k.cx-car.x, k.cz-car.z)-k.L/2); if(e<min){ min=e; best=T; } }
  if(!audio.railcar){ if(!best) return; audio.railcar={ ...busEngineLoop(d), T:null, v:0, t, load:0 }; }
  const R=audio.railcar;
  if(!best){ R.gn.gain.setTargetAtTime(0, t, .15); R.T=null; return; }
  const v=Math.abs(best.v), dt=t-R.t; if(R.T!==best){ R.T=best; R.v=v; R.t=t; R.load=0; }
  else if(dt>.1){ const acc=(v-R.v)/dt; R.load+=((acc>.08? 1 : acc<-.08? 0 : .45)*Math.min(1,v*2)-R.load)*Math.min(1,dt*2); R.v=v; R.t=t; }   // záťaž podľa zrýchlenia
  const sp=Math.min(1, v/22), near=1-min/RAILCAR_DIST;
  R.gn.gain.setTargetAtTime(.30*Math.pow(near,1.8)*(.6+.4*R.load), t, .15);
  R.src.playbackRate.setTargetAtTime(.82+sp*.42+R.load*.2, t, .3);
  R.lp.frequency.setTargetAtTime(500+(700+sp*800+R.load*700)*near, t, .2);
}

// výstrely z výfuku pri podraďovaní: krátke dunivé „puky“ (šum cez dolnú priepusť)
function backfirePops(n){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx;
  if(!audio.popBuf){
    const b=c.createBuffer(1,c.sampleRate*.12|0,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.025));
    audio.popBuf=b;
  }
  let t=c.currentTime+.02;
  for(let i=0;i<n;i++){
    const src=c.createBufferSource(); src.buffer=audio.popBuf; src.playbackRate.value=.75+Math.random()*.5;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=700+Math.random()*900; lp.Q.value=2;
    const g=c.createGain(); g.gain.value=.35+Math.random()*.25;
    src.connect(lp); lp.connect(g); g.connect(audio.master); src.start(t);
    t+=.05+Math.random()*.11;
  }
}

/* --- generovaný soundtrack: „Underground Drive" (originál, v štýle NFS U2) --- */
const Music=(()=>{
  let step=0, nextT=0, timer=null, playing=false, custom=false;
  const BPM=128, SPB=60/BPM/4;              // dĺžka 16-tiny
  const CHORDS=[ [57,60,64],[57,60,64],[53,57,60],[53,57,60],
                 [48,52,55],[48,52,55],[55,59,62],[52,55,59] ]; // Am Am F F C C G Em
  const BASS=[0,12,0,12, 7,12,0,12, 0,12,0,12, 7,12,14,12];     // vzor oktav za kordom
  function mtof(m){ return 440*Math.pow(2,(m-69)/12); }
  function env(g,t,a,d,peak){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+a);
    g.gain.exponentialRampToValueAtTime(.0008,t+a+d); }
  function noiseBuf(){ const b=audio.ctx.createBuffer(1,audio.ctx.sampleRate*.3,audio.ctx.sampleRate);
    const d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return b; }
  let nbuf=null;
  function kick(t){
    const o=audio.ctx.createOscillator(), g=audio.ctx.createGain();
    o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(42,t+.12);
    env(g,t,.002,.16,.9); o.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+.2);
    // sidechain
    audio.musicBus.gain.cancelScheduledValues(t);
  }
  function snare(t){
    const s=audio.ctx.createBufferSource(); s.buffer=nbuf;
    const f=audio.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1800; f.Q.value=.8;
    const g=audio.ctx.createGain(); env(g,t,.002,.14,.5);
    s.connect(f); f.connect(g); g.connect(audio.musicBus); s.start(t); s.stop(t+.2);
  }
  function hat(t,open,vol){
    const s=audio.ctx.createBufferSource(); s.buffer=nbuf;
    const f=audio.ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value=7000;
    const g=audio.ctx.createGain(); env(g,t,.001, open?.14:.045, vol);
    s.connect(f); f.connect(g); g.connect(audio.musicBus); s.start(t); s.stop(t+.2);
  }
  function bassNote(t,midi,dur,vol){
    const o=audio.ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=mtof(midi);
    const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420;
    const g=audio.ctx.createGain(); env(g,t,.005,dur,vol);
    o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
  }
  function padChord(t,midis,dur){
    for(const m of midis){
      for(const det of [-6,6]){
        const o=audio.ctx.createOscillator(); o.type='sawtooth';
        o.frequency.value=mtof(m); o.detune.value=det;
        const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1100;
        const g=audio.ctx.createGain();
        g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.028,t+.4);
        g.gain.setValueAtTime(.028,t+dur-.3); g.gain.linearRampToValueAtTime(0,t+dur);
        o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
      }
    }
  }
  function leadNote(t,midi,dur,vol){
    const o=audio.ctx.createOscillator(); o.type='square'; o.frequency.value=mtof(midi);
    const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2600;
    const g=audio.ctx.createGain(); env(g,t,.004,dur,vol);
    o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
  }
  function scheduleStep(s,t){
    const bar=Math.floor(s/16)%8, st=s%16;
    const chord=CHORDS[bar];
    if(st%4===0) kick(t);
    if(st===4||st===12) snare(t);
    if(st%2===0) hat(t,false,.25+.15*(st%4===0?1:0));
    if(st%2===1 && bar%2===1) hat(t,true,.3);
    // basová linka – osmičky
    if(st%2===0){ const root=chord[0]-12; bassNote(t, root+BASS[(st/2)%16], SPB*1.8, .5); }
    // pady na začiatku taktu
    if(st===0) padChord(t, chord, SPB*16);
    // lead arpeggio – od 5. taktu (bar>=4)
    if(bar>=4 && st%2===0){
      const seq=[0,1,2,1, 0,1,2,4, 0,1,2,1, 2,4,2,1];
      const n=seq[(st/2)%16];
      leadNote(t, (n<chord.length? chord[n] : chord[n-chord.length]+12)+12, SPB*1.7, .16);
    }
  }
  return {
    start(){
      if(!audio.ctx||playing||audio.musicOff) return;
      playing=true;
      if(ST.bytes||ST.buffer){ custom=true; stStart(); return; }   // vložený beat
      custom=false; nbuf=noiseBuf(); nextT=audio.ctx.currentTime+.1;
      timer=setInterval(()=>{
        while(nextT<audio.ctx.currentTime+.14){ scheduleStep(step,nextT); step=(step+1)%128; nextT+=SPB; }
      },30);
    },
    stop(){ if(!playing) return; playing=false;
      if(custom){ custom=false; stStop(); return; }
      clearInterval(timer); timer=null; },
    get playing(){ return playing; }
  };
})();

/* --- soundtrack: vložený beat v nekonečnej 8-bit slučke ---
   (súčasť tohto súboru; keby sa nedal prehrať, hrá generovaný beat) */
const SOUNDTRACK={
  title:'Lava Ruka – Z levických ulíc',
  // vstavaný úsek je už vystrihnutý: 30,0–40,667 s skladby = 4 takty intra pri 90 BPM (takt = 2.6667 s)
  loopStart:0,         // s – v rámci vstavaného úseku
  loopEnd:0,           // s – 0 = celý úsek (len 2-taktový vzor bez opakovania: 5.3333)
  volume:.3,           // hlasitosť hudby pri zatknutí a naháňačke (0–1)
  mainVolume:.1,       // hlasitosť hlavného soundtracku (tichšia)
  // 8-bit zvuk (bitcrusher): bits = bitová hĺbka (8 = jemnejšie, 4 = drsnejšie),
  // rate = vzorkovacia frekvencia v Hz (11025 = jasnejšie, 5512 = viac „chrčí"); null = vypnuté
  bit8:{ bits:6, rate:8000, mono:true }
};
const ST={ name:null, bytes:null, buffer:null, raw:null, carol:null, loop:{start:0,end:0}, node:null, gain:null, token:0 };
const defLoop=()=>({ start:SOUNDTRACK.loopStart, end:SOUNDTRACK.loopEnd });
function stLabel(txt){
  document.getElementById('stName').textContent= txt || (ST.name ? ST.name+(SOUNDTRACK.bit8?' (8-bit slučka)':' (slučka)') : 'generovaný beat');
}
function stSet(name, bytes, loop){
  const wasPlaying=Music.playing;
  if(wasPlaying) Music.stop();
  Object.assign(ST,{ name, bytes, buffer:null, raw:null, carol:null, loop:loop||{start:0,end:0}, token:ST.token+1 });
  stLabel();
  if(wasPlaying) Music.start();
}
function b64ToBytes(b64){ const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u.buffer; }
function initSoundtrack(){
  if(window.LEVICE_SOUNDTRACK && window.LEVICE_SOUNDTRACK.b64){
    try{ stSet(SOUNDTRACK.title, b64ToBytes(window.LEVICE_SOUNDTRACK.b64), defLoop()); return; }
    catch(e){ console.warn('vložený soundtrack je poškodený:',e); }
  }
  stSet(null,null);
}
// z dekódovanej skladby vystrihne úsek slučky (+ jemné prelínanie proti lupnutiu) a urobí z neho 8-bit
function cutLoop(b, loop){
  const sr=b.sampleRate, s0=Math.max(0,Math.round(loop.start*sr));
  let s1=loop.end>loop.start ? Math.min(b.length, Math.round(loop.end*sr)) : b.length;
  if(s1-s0<sr*.5){ s1=b.length; }
  const C=SOUNDTRACK.bit8, nch=b.numberOfChannels, n=s1-s0;
  let chans=[];
  for(let c=0;c<nch;c++) chans.push(b.getChannelData(c).slice(s0,s1));
  if(C && C.mono && nch>1){                    // mono – ako staré konzoly
    const m=new Float32Array(n); for(const d of chans) for(let i=0;i<n;i++) m[i]+=d[i]/nch;
    chans=chans.map(()=>m);
  }
  const fi=Math.round(sr*.002), fo=Math.round(sr*.006);
  const done=new Set();
  for(const d of chans){
    if(done.has(d)) continue; done.add(d);
    for(let i=0;i<fi;i++) d[i]*=i/fi;
    for(let i=0;i<fo;i++) d[n-1-i]*=i/fo;
    if(C){                                     // bitcrusher: sample&hold + kvantizácia
      let peak=0; for(let i=0;i<n;i++){ const a=Math.abs(d[i]); if(a>peak) peak=a; }
      const g=peak>0? 1/peak : 1, q=Math.pow(2,(C.bits||8)-1), hold=Math.max(1, sr/(C.rate||sr));
      let ph=hold, v=0;
      for(let i=0;i<n;i++){
        if(++ph>=hold){ ph-=hold; v=Math.round(d[i]*g*q)/q/g; }
        d[i]=v;
      }
    }
  }
  const out=audio.ctx.createBuffer(nch, n, sr);
  chans.forEach((d,c)=>out.copyToChannel(d,c));
  return out;
}
// skladba do jazdy: v lete beat, v zime koleda poskladaná z jeho zvukov (carol.js); poskladá sa raz, pri prvom použití v zime
function stTrack(){
  if(!ZIM.on || !ST.raw || ST.name!==SOUNDTRACK.title) return ST.buffer;
  if(!ST.carol){ const d=carolRender(ST.raw.getChannelData(0),ST.raw.sampleRate), b=audio.ctx.createBuffer(1,d.length,ST.raw.sampleRate); b.copyToChannel(d,0); ST.carol=cutLoop(b,{ start:0, end:0 }); }
  return ST.carol;
}
// zmena ročného obdobia počas jazdy (zimSet, winter.js)
function musicSeason(){ if(Music.playing && ST.node){ Music.stop(); Music.start(); } }
function stStart(){
  const go=()=>{                               // Web Audio – slučka bez medzery
    if(!Music.playing || ST.node || !ST.buffer) return;
    const s=audio.ctx.createBufferSource(); s.buffer=stTrack(); s.loop=true;   // buffer = len úsek slučky
    const g=audio.ctx.createGain(); g.gain.value=SOUNDTRACK.mainVolume*MUSIC_DUCK;
    s.connect(g); g.connect(audio.master);
    s.start();
    ST.node=s; ST.gain=g;
  };
  if(ST.buffer) return go();
  const tok=ST.token;
  stLabel('načítavam '+ST.name+'…');
  audio.ctx.decodeAudioData(ST.bytes.slice(0)).then(b=>{
    if(ST.token!==tok) return;
    ST.buffer=cutLoop(b, ST.loop); ST.raw=b; ST.bytes=null; stLabel(); go();
  }).catch(e=>{
    console.warn('Soundtrack sa nedá dekódovať:',e);
    if(ST.token!==tok) return;
    const bad=ST.name; ST.bytes=null; ST.name=null; stLabel('„'+bad+'" sa nedá prehrať – hrá generovaný beat');
    if(Music.playing){ Music.stop(); Music.start(); }
  });
}
function stStop(){
  if(ST.node){ try{ ST.node.stop(); }catch(e){} ST.node.disconnect(); ST.gain.disconnect(); ST.node=null; ST.gain=null; }
}
