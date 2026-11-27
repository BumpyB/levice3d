// spoločné: otvorí page.html na falošnom origin-e, súbory servíruje z conv/ a felicia_src/
const fs=require('fs'), path=require('path');
module.exports=async function open(b, S, vp){
  const p=await b.newPage({viewport:vp||{width:1000,height:700}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.route(/^https?:/, r=>{ const u=new URL(r.request().url()); if(u.host!=='felicia.local') return r.abort();
    let f=decodeURIComponent(u.pathname.slice(1)); const cands=[path.join(S,'conv',f), path.join(S,'felicia_src',f)];
    const hit=cands.find(c=>fs.existsSync(c)); if(!hit) return r.fulfill({status:404,body:''});
    r.fulfill({ body:fs.readFileSync(hit), contentType: f.endsWith('.js')?'application/javascript': f.endsWith('.html')?'text/html':'application/octet-stream' }); });
  await p.goto('http://felicia.local/page.html'); p.errs=errs; return p; };
