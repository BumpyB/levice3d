// Predpočítaný terén pod cestami a mostami → data/terrain-fit.js (číta ho fitPrepare v src/bridges.js, skracuje načítanie).
// Spustí hru, ktorá si terén spočíta sama, a uloží zmeny výšok uzlov v cm: mesto a okolie po roadTerrainShape, okolie po ruralBridgeEmbankments.
// Spustiť po každej zmene ciest, tratí, vôd, terénu alebo výpočtu v src/bridges.js. So zastaranými dátami hra funguje, len sa načíta pomalšie
// a do konzoly napíše „data/terrain-fit.js je zastaraný“. Overenie bez zápisu: --check
//
//   PLAYWRIGHT=/cesta/k/node_modules/playwright node tools/terrain_fit.js [--check]
const path=require('path'), fs=require('fs'), zlib=require('zlib');
const ROOT=path.dirname(__dirname), OUT=path.join(ROOT,'data','terrain-fit.js'), URL='file://'+path.join(ROOT,'levice-3d.html'), CHECK=process.argv.includes('--check');
const { chromium }=require(process.env.PLAYWRIGHT||'playwright');

// ---- beží v stránke pred štartom hry ----
function hook(check){
  const old=[]; if(check){ const f=console.warn; console.warn=(...a)=>{ old.push(a.join(' ')); f(...a); }; }
  window.FITGEN={ old, d:[], ok:false }; const G=window.FITGEN;
  const wrap=(n,before,after)=>{ const f=window[n], w=function(...a){ G.ok=G.ok||FIT.ok; const s=before(); f.apply(this,a); after(s); }; w.toString=()=>String(f); window[n]=w; };      // toString: odtlačok sa ráta aj zo zdrojového kódu
  if(check){ wrap('prepareBridges',()=>0,()=>{}); return; }
  FIT.rec=true;
  // from = výšky, aké bude mať hra s hotovými dátami (po cm), H = presný výsledok; tretí krok dorovná aj zaokrúhlenie prvého, chyba ostane do 0,5 cm
  const diff=(from,H)=>{ const ix=[], dh=[], out=from.slice(); for(let i=0;i<H.length;i++){ const v=Math.round((H[i]-from[i])*100); if(v){ out[i]+=v/100; ix.push(i); dh.push(v); } } G.d.push([ix,dh]); return out; };
  let exact, game; wrap('roadTerrainShape',()=>[DEM.H.slice(),RDEM.H.slice()],([a,b])=>{ diff(a,DEM.H); game=diff(b,RDEM.H); exact=RDEM.H.slice(); });
  wrap('ruralBridgeEmbankments',()=>{ for(let i=0;i<game.length;i++) if(RDEM.H[i]!==exact[i]) game[i]=RDEM.H[i]; },()=>diff(game,RDEM.H));      // medzitým zmenené uzly: hbLevel2
}
(async()=>{
  const b=await chromium.launch({ args:['--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio'] });
  try{
    const p=await b.newPage({ viewport:{ width:640, height:360 } }); p.setDefaultTimeout(90000); await p.route(/^https?:/,r=>r.abort());
    await p.goto(URL); await p.waitForSelector('#sgPlay'); await p.evaluate(hook,CHECK); await p.click('#sgPlay');
    await p.waitForFunction("WORLD && WORLD.shelves && !WORLD._fit && typeof SG_PLAYED!=='undefined' && (FITGEN.d.length===3 || FITGEN.ok || FITGEN.old.length)");
    if(CHECK){ const o=await p.evaluate('FITGEN.ok'); console.log(o? 'dáta sú aktuálne' : 'dáta sú ZASTARANÉ – spusti nástroj bez --check'); process.exitCode=o? 0 : 1; return; }
    const R=await p.evaluate('({ key:FIT.key, d:FITGEN.d })'), o=[], num=v=>{ while(v>127){ o.push(v%128|128); v=Math.floor(v/128); } o.push(v); };
    for(const [ix,dh] of R.d){ let q=0; for(const i of ix){ num(i-q); q=i; } for(const v of dh) num(v<0? -2*v-1 : 2*v); }
    const z=zlib.gzipSync(Buffer.from(o),{ level:9 });
    fs.writeFileSync(OUT,'/* terén pod cestami a mostami: zmeny výšok uzlov v cm (tools/terrain_fit.js), key = odtlačok ciest, vôd, terénu a výpočtu */\nwindow.LEVICE_TERRAIN_FIT='+JSON.stringify({ key:R.key, n:R.d.map(q=>q[0].length), b64:z.toString('base64') })+';\n');
    console.log('uzlov',R.d.map(q=>q[0].length).join(' + '),'→',Math.round(fs.statSync(OUT).size/1024),'kB, kľúč',R.key);
  } finally{ await b.close(); }
})();
