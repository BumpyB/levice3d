'use strict';
/* Hudba úvodu (data/music-menu.js, v zime vianočná koleda tými istými nástrojmi – data/music-carol.js z tools/carol.py): hrá od kliknutia na HRAJ cez načítanie aj menu, kým hráč nespustí jazdu.
   HTMLAudioElement – prehráva sa mimo hlavného vlákna, takže nesekne počas dlhých krokov boot(). */
const MENU_MUSIC={ el:null, track:null, url:null };
function menuMusicTrack(){ const C=window.LEVICE_CAROL_MUSIC; return LV.zima && C && C.b64? C : window.LEVICE_MENU_MUSIC; }
function menuMusicAvailable(){ const M=menuMusicTrack(); return !!(M && M.b64); }
// volať v obsluhe kliknutia / klávesu (gesto hráča – inak prehliadač prehrávanie zablokuje)
function menuMusicStart(){
  if(MENU_MUSIC.el || !menuMusicAvailable()) return false;
  try{
    const M=menuMusicTrack(), bin=atob(M.b64), u8=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
    MENU_MUSIC.url=URL.createObjectURL(new Blob([u8],{ type:M.mime }));
    const a=new Audio(MENU_MUSIC.url); a.loop=true; a.volume= M===window.LEVICE_CAROL_MUSIC? .5 : .35;   // koleda je nahraná o 3 dB tichšie; tichšie – popod ňu hrajú zvuky scén načítania (load-sound.js)
    a.muted=!!(typeof audio!=='undefined' && audio.musicOff);   // M vypnutá hudba platí aj pre úvod
    MENU_MUSIC.el=a; MENU_MUSIC.track=M;
    a.play().catch(e=>console.debug('hudba úvodu:', e));
    return true;
  }catch(e){ console.debug('hudba úvodu:', e); return false; }
}
// zmena ročného obdobia v menu (zimSet, winter.js): prehodí skladbu, ak práve hrá
function menuMusicSeason(){ if(MENU_MUSIC.el && MENU_MUSIC.track!==menuMusicTrack()){ menuMusicStop(); menuMusicStart(); } }
// M počas načítania a v menu: stlmiť / pustiť hudbu úvodu (prehrávanie beží ďalej, aby po zapnutí pokračovala)
function menuMusicMute(off){ if(MENU_MUSIC.el) MENU_MUSIC.el.muted=!!off; }
function menuMusicPlaying(){ return !!MENU_MUSIC.el; }
// štart jazdy / režim vývojára: plynulo stíšiť (0,8 s) a uvoľniť
function menuMusicStop(){
  const a=MENU_MUSIC.el; if(!a) return;
  MENU_MUSIC.el=null; const v0=a.volume, t0=performance.now(), url=MENU_MUSIC.url; MENU_MUSIC.url=null;      // každé stíšenie má vlastný časovač a adresu – nová skladba už môže hrať
  const fade=setInterval(()=>{
    const k=Math.min(1,(performance.now()-t0)/800); a.volume=v0*(1-k);
    if(k>=1){ clearInterval(fade); a.pause(); a.removeAttribute('src'); a.load(); if(url) URL.revokeObjectURL(url); }
  },40);
}
