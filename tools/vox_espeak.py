# hlasy postáv príbehu, chodcov, cyklistov a policajného amplióna: libespeak-ng (ctypes) → ffmpeg (mp3) → data/vox.js
# Základné hlasy hry nahráva tools/voices.py (prirodzenejšie, ale potrebuje modely); tento skript doplní vety, keď modely nie sú poruke.
# použitie: python3 tools/vox_espeak.py            doplní chýbajúce vety a vyhodí nepoužité
#           python3 tools/vox_espeak.py --all      nahrá všetko odznova (po zmene hlasov v tabuľke V)
#           python3 tools/vox_espeak.py --list     len vypíše vety, nič nenahráva
#           python3 tools/vox_espeak.py --wav dir  uloží prvú vetu každého hlasu ako WAV na vypočutie
# Vety sa neopisujú sem – skript ich nájde priamo v zdrojových súboroch: dvojice 'postava','text' v src/story-missions.js
# a polia hlášok (SAY, COP_SAY, PROTEST_SAY, STO_BARK, VOX_*). Kľúč nahrávky = FNV-1a z „hlas|text“, rovnako ako voxKey v src/vox.js.
# Potrebuje: libespeak-ng.so.1 (balík espeak-ng), ffmpeg s libmp3lame, node (vyhodnotí polia z JS), numpy.
import ctypes, sys, os, re, json, base64, subprocess, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC=os.path.join(ROOT,'src'); OUT=os.path.join(ROOT,'data','vox.js')

# hlas: (jazyk+variant, výška 0–99, slov za minútu, rozsah intonácie 0–99)
V={
  'hero':('sk+m3',47,166,58), 'dodo':('sk+m1',62,182,66), 'kika':('sk+f2',60,174,60), 'kauco':('sk+max',58,150,85), 'irma':('sk+f5',36,150,60), 'student':('sk+Alex',64,186,50),
  'blaze':('sk+m7',24,142,60), 'elena':('sk+f4',46,158,55), 'valibuk':('sk+m5',32,166,66), 'maciak':('sk+m4',46,152,70), 'nevolnik':('sk+Michael',30,154,62), 'odklad':('sk+m2',42,162,45),
  'franto':('sk+m5',44,172,80), 'vodic':('sk+m7',32,160,66), 'rozhlas':('sk+f3',48,150,55), 'magda':('sk+f1',44,166,48), 'vlado':('sk+quincy',36,140,45), 'gejza':('sk+Gene',40,146,60), 'zuza':('sk+f5',58,184,70), 'prebendar':('sk+robert',28,140,66), 'kuchar':('sk+m1',80,198,75),
  'fero':('sk+m3',30,152,50), 'presny':('sk+m2',58,152,35), 'sichta':('sk+paul',42,152,62), 'majo':('sk+Mike',38,140,70), 'slecna':('sk+f3',62,176,65), 'gurman':('sk+victor',36,152,60),
  'jozo':('sk+m8',28,150,60), 'babka':('sk+grandma',50,138,70), 'pyzamo':('sk+grandpa',52,168,75), 'uradnicka':('sk+f4',64,172,40), 'hranolek':('sk+max',62,176,75), 'dedo':('sk+grandpa',44,146,70), 'podpor':('sk+f1',38,172,55),
  'goonA':('sk+Gene',26,164,55), 'goonB':('sk+m6',30,168,55), 'pol0':('sk+m3',34,166,55), 'pol1':('sk+m6',46,168,55), 'pol2':('sk+robert',46,172,55),
  'skM0':('sk+m1',50,176,70), 'skM1':('sk+m4',40,172,70), 'skF0':('sk+f2',50,176,70), 'skF1':('sk+f5',44,172,70), 'huM0':('hu+m3',46,172,70), 'huM1':('hu+m4',38,168,70), 'huF0':('hu+f2',50,174,70), 'huF1':('hu+f4',44,170,70),
  'romM0':('sk+Gene',44,178,75), 'romM1':('sk+m6',36,174,75), 'romF0':('sk+f4',54,178,75), 'romF1':('sk+f1',46,174,75),      # rómčinu eSpeak nemá; slovenský pravopis rómčiny sa číta slovenskými pravidlami
}
# výslovnosť skratiek a cudzích slov (text pre titulky ostáva nezmenený)
SAYAS=[(r'\b13\. (?=mech)','trinásty '),(r'\bSNP\b','es en pé'),(r'checknúť','čeknúť'),(r'City Park','Siti Park'),(r'\bZF\b','zet ef'),(r'\bBMX-ku\b','bé em icku'),(r'\bBMX\b','bé em iks'),(r'\bBVP\b','bé vé pé'),(r'\bA\. D\.','á dé.'),(r'\bA, D\.','á, dé.'),(r'McDonald','Mekdonald'),(r'\b[Ll]easing','lízing'),(r'Hummer','Hamer'),(r'\b[Nn]ealko\b','nealko'),(r'\b[Jj]am\b','džem'),(r'Jack Herer','Džek Herer'),(r'\bbowling','bouling'),(r'Kaaamo, dikeeees','Kaaamo dikeeees'),(r'…','... '),(r'\?!','?'),(r'„|“|”','')]

def key(who,text):
    h=2166136261
    for b in (who+'|'+text).encode('utf-8'): h^=b; h=(h*16777619)&0xffffffff
    d='0123456789abcdefghijklmnopqrstuvwxyz'; s=''
    while True:
        s=d[h%36]+s; h//=36
        if not h: return s

def read(f): return open(os.path.join(SRC,f),encoding='utf-8').read()
# pole alebo objekt z „const MENO=…“ vyhodnotí node (komentáre aj úvodzovky vyrieši sám)
def js_const(f,name):
    s=read(f); m=re.search(r'\b'+name+r'\s*=\s*(?=[\[{])',s); i=j=m.end(); d=0; q=None
    while True:
        c=s[j]
        if q:
            if c=='\\': j+=1
            elif c==q: q=None
        elif s.startswith('//',j): j=s.index('\n',j)
        elif c in '\'"`': q=c
        elif c in '[{(': d+=1
        elif c in ']})':
            d-=1
            if not d: break
        j+=1
    return json.loads(subprocess.run(['node','-e','console.log(JSON.stringify('+s[i:j+1]+'))'],capture_output=True,text=True,check=True).stdout)

def lines():
    L={}; add=lambda who,t: L.setdefault((who,t),1)
    s=read('story-missions.js')+read('hist-missions.js')+read('story-intro.js'); cast=dict(re.findall(r"^\s{2}(\w+):\{ n:'[^']*', v:'(\w+)'",s,re.M)); ids='|'.join(cast)
    for a,b in re.findall(r"'("+ids+r")'\s*,\s*'((?:[^'\\]|\\.)*)'",s):
        if re.search(r'[ .!?…]',b): add(cast[a],b.replace("\\'","'"))
    B=js_const('story.js','STO_BARK')
    for w in ('goonA','goonB'):
        for k in B: [add(w,t) for t in B[k]]
    for t in js_const('vox.js','VOX_HERO').values(): add('hero',t)
    for n in ('VOX_POL','VOX_POLF','VOX_POLB','VOX_POLA'):
        for t in js_const('vox.js',n): [add('pol%d'%i,t) for i in range(3)]
    for t in js_const('vox.js','VOX_POLH'): add('pol2',t)
    for t in js_const('police-radio.js','PRD_WHO')+js_const('police-radio.js','PRD_END')+js_const('police-radio.js','PRD_ELSE')+[q[0] for q in js_const('police-radio.js','PRD_LM')]+[t for n in ('PRD_ST','PRD_VIL','PRD_PART') for t in js_const('police-radio.js',n).values()]+['pri '+t.split(' ',1)[1] for t in js_const('police-radio.js','PRD_VIL').values()]: add('pol1',t)      # hlásenie vysielačky po kúskoch
    for t in js_const('police-radio.js','PRD_ARMY'): add('pol0',t)
    for t in js_const('police-radio.js','PRD_ROGER'): add('goonA',t)      # odpoveď vojaka
    SAY=js_const('peds.js','SAY')
    for lang in SAY:
        for k in SAY[lang]:
            for t in SAY[lang][k]: [add(lang+g+i,t) for g in 'MF' for i in '01']
    for t in js_const('police-cops.js','COP_SAY')+['Au! Som zasiahnutý!']: [add('skM'+i,t) for i in '01']
    for t in js_const('landmarks.js','PROTEST_SAY'): add('skM0',t)
    for t in js_const('xmas.js','XMS_SAY'): [add(w,t) for w in ('skM0','skF0')]      # návštevníci vianočných trhov
    for f in ('klacany.js','landmarks.js'):
        for m in re.findall(r'sayList:(\[[^\]]*\])',read(f)): [add('skM0',t) for t in re.findall(r"'([^']+)'",m)]
    for t in re.findall(r"'([^']+)'",' '.join(re.findall(r"\bsay\((?:A|U\.crew\[0\]),(.*?)\);",read('rescue.js')))): [add('skM'+i,t) for i in '01']
    return list(L)

# ---------- syntéza ----------
class Espeak:
    def __init__(s):
        s.lib=ctypes.CDLL('libespeak-ng.so.1'); s.sr=s.lib.espeak_Initialize(2,0,None,0); s.buf=[]      # AUDIO_OUTPUT_SYNCHRONOUS
        CB=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.POINTER(ctypes.c_short),ctypes.c_int,ctypes.c_void_p)
        def cb(wav,n,ev):
            if wav and n>0: s.buf.append(np.ctypeslib.as_array(wav,(n,)).copy())
            return 0
        s.cb=CB(cb); s.lib.espeak_SetSynthCallback(s.cb)
    def say(s,who,text):
        voice,pitch,rate,rng=V[who]
        if s.lib.espeak_SetVoiceByName(voice.encode()): raise SystemExit('eSpeak nepozná hlas '+voice)
        for p,v in ((1,rate),(3,pitch),(4,rng)): s.lib.espeak_SetParameter(p,v,0)
        for a,b in SAYAS: text=re.sub(a,b,text)
        text=re.sub(r'([aeiouyáéíóúý])\1{2,}',lambda m:m.group(1).translate(str.maketrans('aeiouy','áéíóúý')),text)      # „kaaamo“ prečíta ako „kámo“, natiahnuť hlásku vie len tools/voices.py
        s.buf=[]; t=text.encode('utf-8'); s.lib.espeak_Synth(t,len(t)+1,0,0,0,1,None,None); s.lib.espeak_Synchronize()
        x=np.concatenate(s.buf).astype(np.float32)/32768 if s.buf else np.zeros(1,np.float32)
        on=np.flatnonzero(np.abs(x)>.012)
        if len(on): x=x[max(0,on[0]-int(.02*s.sr)):on[-1]+int(.09*s.sr)]                               # orež ticho na krajoch
        v=x[np.abs(x)>.02]; r=float(np.sqrt(np.mean(v*v))) if len(v) else 1
        return np.tanh(x*(.3/max(r,1e-3))*1.1)/1.1                                                     # rovnaká hlasitosť všetkých hlasov, mäkké orezanie špičiek
# mierne zjemnenie syntetického zvuku: menej duto, viac zreteľnosti, krátky odraz miestnosti
FX='highpass=f=95,equalizer=f=320:t=q:w=1:g=-2.5,equalizer=f=2900:t=q:w=.9:g=2.5,aecho=0.92:0.6:13|27:0.13|0.07,alimiter=limit=.93'
def mp3(x,sr):
    p=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-af',FX,'-ar','22050','-ac','1','-c:a','libmp3lame','-b:a','24k','-map_metadata','-1','-write_xing','0','-id3v2_version','0','-f','mp3','-'],input=(np.clip(x,-1,1)*32000).astype('<i2').tobytes(),capture_output=True,check=True)
    return base64.b64encode(p.stdout).decode()

# data/vox.js: hlavička (komentár s autormi hlasov) a { kľúč: mp3 base64 }
HEAD='/* nahrávky hlasov (syntéza eSpeak NG, mp3) – tools/vox_espeak.py, kľúč = FNV-1a z „hlas|text“ */'
def load():
    s=open(OUT,encoding='utf-8').read() if os.path.exists(OUT) else ''; m=re.search(r'window\.LEVICE_VOX=(\{.*\});',s,re.S); return s[:m.start()].strip() if m else HEAD, json.loads(m.group(1)) if m else {}
def save(head,D):
    t=OUT+'.tmp'; open(t,'w',encoding='utf-8').write(head+'\nwindow.LEVICE_VOX='+json.dumps({k:D[k] for k in sorted(D)},separators=(',',':'))+';\n'); os.replace(t,OUT)

def main():
    L=lines(); K={}
    for w,t in L:
        k=key(w,t)
        if k in K and K[k]!=(w,t): raise SystemExit('zhoda kľúčov: %r %r'%(K[k],(w,t)))
        if w not in V: raise SystemExit('chýba hlas '+w)
        K[k]=(w,t)
    if '--list' in sys.argv:
        for w,t in L: print(w+'\t'+t)
        print(len(L),'viet'); return
    head,old=(HEAD,{}) if '--all' in sys.argv else load()
    E=Espeak()
    if '--wav' in sys.argv:
        d=sys.argv[sys.argv.index('--wav')+1]; done=set()
        for w,t in L:
            if w in done: continue
            done.add(w); x=E.say(w,t); f=wave.open(os.path.join(d,w+'.wav'),'wb'); f.setnchannels(1); f.setsampwidth(2); f.setframerate(E.sr); f.writeframes((x*32000).astype('<i2').tobytes()); f.close()
        print(len(done),'hlasov →',d); return
    todo=[k for k in K if k not in old]; dur=0.
    with ThreadPoolExecutor(4) as P:
        job={}
        for k in todo: x=E.say(*K[k]); dur+=len(x)/E.sr; job[k]=P.submit(mp3,x,E.sr)
        for k in todo: old[k]=job[k].result()
    D={k:old[k] for k in K}; save(head if not todo or 'eSpeak' in head else head.replace(', mp3)',', doplnené eSpeak NG, mp3)'),D)
    print(len(D),'viet, nových',len(todo),'(%.0f s reči)'%dur,'→',OUT,os.path.getsize(OUT)//1024,'kB')
if __name__=='__main__': main()      # vety a kľúče odtiaľto berie aj tools/voices.py
