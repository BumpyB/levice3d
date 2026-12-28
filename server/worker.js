// Levice 3D – server pre hru viacerých hráčov (Cloudflare Worker, nasadenie je v wrangler.toml a v notes.md)
/* Server nič nepočíta: prijme polohu od každého hráča, skontroluje ju a 10× za sekundu pošle všetkým spoločný balík zmien.
   Nič neukladá – prezývky a polohy sú len v pamäti, kým je hráč pripojený.
   Správy (JSON, protokol VER; hra s verziou 1 nepozná NPC, inak je rovnaká):
     hráč → server   ['h', VER, prezývka]            prihlásenie, prvá správa
                     ['s', stav, npc|0]               poloha a NPC, ktoré hráč počíta pre ostatných (položky opisuje src/mp-npc.js); stav = [čas ms, vozidlo, x,y,z, qx,qy,qz,qw, rýchlosť, volant, príznaky, príves|0]
     server → hráč   { t:'w', id, now, p:[[id,prezývka,stav|0]…] }   privítanie; now = čas servera (spoločný deň a noc)
                     { t:'j', id, n } prišiel · { t:'l', id } odišiel · { t:'s', p:[[id,stav,npc|0]…] } zmeny
   Zatvorenie: 4001 stará verzia hry, 4002 plno, 4003 porušenie pravidiel. */
import { DurableObject } from 'cloudflare:workers';

const VER=2, VER_MIN=1, MAX=40, MAX_IP=6, TICK=100, MSG_MAX=9000, RATE=20, BURST=60, IDLE=150e3, HELLO=10e3;

export default {
  async fetch(req, env){
    const u=new URL(req.url);
    if(u.pathname!=='/ws') return new Response('Levice 3D – server pre hru viacerých hráčov',{ headers:{ 'content-type':'text/plain; charset=utf-8' } });
    if(req.headers.get('Upgrade')!=='websocket') return new Response('Čakám WebSocket',{ status:426 });
    if(!originOk(req.headers.get('Origin'),env)) return new Response('Nepovolená stránka',{ status:403 });
    return env.MIESTNOST.get(env.MIESTNOST.idFromName('levice'),{ locationHint:'eeur' }).fetch(req);
  }
};
// hra otvorená zo súboru posiela „null“ alebo „file://“
function originOk(o, env){
  if(o==='null' || o==='file://') return true;
  if(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o||'')) return true;
  return (env.ORIGINS||'').split(',').map(s=>s.trim()).includes(o);
}

// prezývka: bez riadiacich a neviditeľných znakov, najviac 16 znakov
export function cleanName(s){
  const n=[...String(s||'').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,'').replace(/\p{M}{3,}/gu,'').replace(/\s+/g,' ').trim()].slice(0,16).join('').trim();
  return n||'Hráč';
}
// stav sa posiela ostatným, preto sa prepustia len čísla v rozumných medziach
export function cleanState(a){
  if(!Array.isArray(a) || a.length!==13) return null;
  const num=(v,lo,hi)=>typeof v==='number' && Number.isFinite(v) && v>=lo && v<=hi;
  if(!num(a[0],0,1e13) || typeof a[1]!=='string' || !/^@?[a-z0-9]{1,14}$/.test(a[1])) return null;
  if(!num(a[2],-1e5,1e5) || !num(a[3],-1e3,3e4) || !num(a[4],-1e5,1e5)) return null;
  for(let i=5;i<9;i++) if(!num(a[i],-1.01,1.01)) return null;
  if(!num(a[9],-1500,1500) || !num(a[10],-2,2) || !Number.isInteger(a[11]) || !num(a[11],0,255)) return null;
  const e=a[12]; if(e===0) return a;
  if(!Array.isArray(e) || e.length!==7 || !num(e[0],-1e5,1e5) || !num(e[1],-1e3,3e4) || !num(e[2],-1e5,1e5)) return null;
  for(let i=3;i<7;i++) if(!num(e[i],-1.01,1.01)) return null;
  return a;
}

// NPC: najviac 60 položiek [gid, mpE, druh, x, z, čísla alebo krátke slová…]; čo nesedí, vypadne
export function cleanNpc(a){
  if(!Array.isArray(a)) return 0; const out=[];
  for(const q of a.slice(0,60)){ if(!Array.isArray(q) || q.length<5 || q.length>14) continue;
    if(!Number.isInteger(q[0]) || q[0]<1 || q[0]>1e12 || !Number.isInteger(q[1]) || q[1]<1 || q[1]>1e6 || !Number.isInteger(q[2]) || q[2]<0 || q[2]>9) continue;
    if(q.every((v,i)=>typeof v==='number'? Number.isFinite(v) && Math.abs(v)<=(i<2? 1e12 : i<5? 1e5 : 2e7) : i>4 && typeof v==='string' && /^[a-z0-9]{0,40}$/i.test(v))) out.push(q); }
  return out.length? out : 0;
}

export class Miestnost extends DurableObject{
  constructor(ctx, env){ super(ctx,env); this.P=new Map(); this.seq=0; this.timer=null; }

  async fetch(req){
    const ip=req.headers.get('CF-Connecting-IP')||'?', { 0:client, 1:ws }=new WebSocketPair(), now=Date.now();
    ws.accept();
    let same=0; for(const p of this.P.values()) if(p.ip===ip) same++;
    if(this.P.size>=MAX || same>=MAX_IP) ws.close(4002,'plno');      // cez zatvorenie, nech hra vie dôvod (odmietnuté spojenie prehliadač neopíše)
    else{
      const p={ id:++this.seq, ws, ip, name:null, st:null, dirty:false, last:now, born:now, tok:BURST, tt:now, bad:0 }; this.P.set(p.id,p);
      ws.addEventListener('message',e=>this.onMsg(p,e.data)); ws.addEventListener('close',()=>this.drop(p)); ws.addEventListener('error',()=>this.drop(p));
      if(!this.timer) this.timer=setInterval(()=>this.tick(),TICK);
    }
    return new Response(null,{ status:101, webSocket:client });
  }

  onMsg(p, data){
    if(!this.P.has(p.id)) return; const now=Date.now();
    p.tok=Math.min(BURST,p.tok+(now-p.tt)/1000*RATE); p.tt=now;
    if(p.tok<1){ if(++p.bad>200) this.kick(p,4003,'priveľa správ'); return; } p.tok--;
    if(typeof data!=='string' || data.length>MSG_MAX){ this.kick(p,4003,'zlá správa'); return; }
    let m; try{ m=JSON.parse(data); }catch(e){ m=null; }
    if(!Array.isArray(m)){ this.kick(p,4003,'zlá správa'); return; }
    if(m[0]==='h'){
      if(p.name!==null) return; if(!(m[1]>=VER_MIN && m[1]<=VER)){ this.kick(p,4001,'stará verzia'); return; }
      p.name=cleanName(m[2]); p.last=now;
      const L=[]; for(const q of this.P.values()) if(q!==p && q.name!==null) L.push([q.id,q.name,q.st||0]);
      this.send(p,JSON.stringify({ t:'w', id:p.id, now, p:L })); this.all({ t:'j', id:p.id, n:p.name },p); return;
    }
    if(m[0]==='s' && p.name!==null){ const s=cleanState(m[1]); if(!s){ if(++p.bad>200) this.kick(p,4003,'zlá správa'); return; } p.st=s; p.npc=cleanNpc(m[2]); p.dirty=true; p.last=now; }
  }

  tick(){
    const now=Date.now(), L=[];
    for(const p of [...this.P.values()]){
      if(now-p.last>IDLE || (p.name===null && now-p.born>HELLO)){ this.kick(p,4000,'nečinný'); continue; }
      if(p.dirty){ p.dirty=false; L.push([p.id,p.st,p.npc]); } }
    if(L.length && this.P.size>1) this.all({ t:'s', p:L });
    if(!this.P.size && this.timer){ clearInterval(this.timer); this.timer=null; }      // prázdna miestnosť zaspí a nemíňa bezplatný limit
  }
  send(p, s){ try{ p.ws.send(s); }catch(e){ this.drop(p); } }
  all(o, skip){ const s=JSON.stringify(o); for(const p of [...this.P.values()]) if(p!==skip && p.name!==null) this.send(p,s); }
  kick(p, code, why){ try{ p.ws.close(code,why); }catch(e){} this.drop(p); }
  drop(p){ if(!this.P.delete(p.id)) return; try{ p.ws.close(1000); }catch(e){} if(p.name!==null) this.all({ t:'l', id:p.id }); }
}
