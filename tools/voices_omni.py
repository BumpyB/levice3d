# najprirodzenejšie hlasy hry: OmniVoice (https://huggingface.co/k2-fsa/OmniVoice) → data/vox.js
# Kód je Apache 2.0, VÁHY MODELU CC BY-NC: nahrávky len na nekomerčné použitie, uviesť v autoroch. Hlasy sú VYMYSLENÉ (model ich navrhol z opisu
# „muž, stredný vek, nízky hlas“), nie sú to kópie skutočných ľudí. Vety, kľúče a výslovnosť skratiek berie z tools/vox_espeak.py, úpravu zvuku z tools/voices.py.
#
#   gen [sekundy]    nahrá chýbajúce vety na grafickej karte; dá sa prerušiť, pokračuje, kde skončil, a kým beží hra, čaká
#   check            prepíše nahrávky cez Whisper a zle povedané označí na nové nahratie (gen ich potom povie s iným semienkom, najviac šesťkrát, naposledy po vetách)
#   pack             zloží data/vox.js; veta bez dobrej nahrávky si nechá doterajší hlas
#
# Priečinok tools/voice-models/omnivoice/ (v .gitignore): model/ (z Hugging Face), venv/ (torch cu126, omnivoice, soundfile), ref/<hlas>.wav (vzorka hlasu), cache/.
# Cudzí kód spúšťať bez siete; gen vo venv OmniVoice, check vo venv tools/voice-models/venv, pack stačí systémový python3 s numpy a ffmpeg:
#   O=$PWD/tools/voice-models/omnivoice; bwrap --ro-bind / / --dev-bind /dev /dev --proc /proc --bind "$O" "$O" --unshare-net --setenv HF_HUB_OFFLINE 1 --setenv USE_HUB_KERNELS NO --setenv NUMBA_CACHE_DIR "$O/cache" --chdir "$O" "$O/venv/bin/python" -I "$PWD/tools/voices_omni.py" gen
import sys, os, json, re, time, subprocess, base64, difflib, unicodedata
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import vox_espeak as VE; sys.path.pop(0)
O=os.path.join(VE.ROOT,'tools','voice-models','omnivoice'); REF,CACHE,STATE=O+'/ref',O+'/cache',O+'/cache/stav.json'
RT={ 'sk':'Dobrý deň, bývam na sídlisku a každé ráno chodím po čerstvé rožky do obchodu.', 'hu':'Jó napot, a lakótelepen lakom, és minden reggel friss kifliért megyek a boltba.' }      # čo hovorí vzorka hlasu
SPEED={ 'blaze':.95,'dedo':.95,'babka':.94,'kuchar':1.08,'nevolnik':1.06,'student':1.06,'presny':1.05 }
lang=lambda who: 'hu' if who.startswith('hu') else 'sk'
def state(): return json.load(open(STATE)) if os.path.exists(STATE) else {}      # kľúč → { n: pokus, ok: zhoda s prepisom }
def save(S): json.dump(S,open(STATE+'.tmp','w')); os.replace(STATE+'.tmp',STATE)
def wav(k,n): return f'{CACHE}/{k}_{n}.wav'
def spoken(t):
    for a,b in VE.SAYAS: t=re.sub(a,b,t)
    return re.sub(r'\s+',' ',t).strip()
# hra má prednosť: v pokoji má karta ~12 W, po vlastnom výpočte doznieva na 37 W, pri hre má viac
def yield_gpu():
    while True:
        for _ in range(4):
            if float(subprocess.run(['nvidia-smi','--query-gpu=power.draw','--format=csv,noheader,nounits'],capture_output=True,text=True).stdout or 0)<44: return
            time.sleep(.25)
        print('kartu používa niekto iný, čakám',flush=True); time.sleep(20)
CROWD=re.compile(r'^(sk|hu|rom)[MF]\d$|^pol\d$')
def gen(limit):
    import torch, soundfile as sf; from omnivoice import OmniVoice
    S=state(); at=lambda k: S.get(k,{}).get('n',0); T=[(VE.key(w,t),w,t) for w,t in VE.lines()]; T=[q for q in T if not S.get(q[0],{}).get('ok') and at(q[0])<6 and not os.path.exists(wav(q[0],at(q[0])))]; T.sort(key=lambda q:(bool(CROWD.match(q[1])),q[1]))      # najprv príbeh
    print('nahrať',len(T),'viet',flush=True)
    if not T: return
    m=OmniVoice.from_pretrained(O+'/model',device_map='cuda:0',dtype=torch.float16); t0=time.time(); P={}
    for i,(k,w,t) in enumerate(T):
        if time.time()-t0>limit: print('čas vypršal, zostáva',len(T)-i); return
        if w not in P: P={ w:m.create_voice_clone_prompt(ref_audio=f'{REF}/{w}.wav',ref_text=RT[lang(w)]) }
        yield_gpu(); n=at(k); torch.manual_seed(1000*n+7); say=lambda x: np.asarray(m.generate(text=x,language=lang(w),voice_clone_prompt=P[w],num_step=16 if n<2 else 32,speed=SPEED.get(w,1)*(1,.92,.92,.85,.85,.92)[n])[0]).ravel()      # ďalší pokus pomalšie, prvý občas odsekol koniec vety
        a=say(spoken(t)) if n<5 else np.concatenate([y for x in re.split(r'(?<=\w\w[.!?]) ',spoken(t)) for y in (say(x),np.zeros(4800,np.float32))])
        f=wav(k,n); sf.write(f[:-4]+'.part.wav',a,24000); os.replace(f[:-4]+'.part.wav',f)
        if i%25==24: print(i+1,'z',len(T),'za',round(time.time()-t0),'s',flush=True)
    print('hotovo',flush=True)
# Whisper píše čísla číslicami, vety ich majú slovom
ONES='nula jeden dva tri štyri päť šesť sedem osem deväť desať jedenásť dvanásť trinásť štrnásť pätnásť šestnásť sedemnásť osemnásť devätnásť'.split(); TENS='dvadsať tridsať štyridsať päťdesiat šesťdesiat sedemdesiat osemdesiat deväťdesiat'.split()
def words(n):
    if n<20: return ONES[n]
    if n<100: return TENS[n//10-2]+(ONES[n%10] if n%10 else '')
    if n<1000: return ('' if n<200 else 'dve' if n<300 else ONES[n//100])+'sto'+(words(n%100) if n%100 else '')
    return ('' if n<2000 else 'dve' if n<3000 else words(n//1000))+'tisíc'+(words(n%1000) if n%1000 else '') if n<10**6 else str(n)
def unnum(h):
    h=re.sub(r'(?<=\d) (?=\d{3}\b)','',h); h=re.sub(r'(\d+),5\b',r'\1 a pol',h).replace('%',' percent')
    return re.sub(r'\d+',lambda m: words(int(m[0])),h)
# odseknutý koniec: z posledných šiestich písmen vety je v konci prepisu menej než polovica
def cutoff(a,b): return len(a)>=20 and sum(m.size for m in difflib.SequenceMatcher(None,a[-6:],b[-8:]).get_matching_blocks())<3
norm=lambda s: re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',re.sub(r'(.)\1{2,}',r'\1',s.lower())).encode('ascii','ignore').decode())
def samples(f,sr): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ar',str(sr),'-ac','1','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
def check():
    from faster_whisper import WhisperModel
    m=WhisperModel('medium',device=os.environ.get('WH','cuda'),compute_type='int8',cpu_threads=5,local_files_only=True); S=state(); bad=0; T=[(VE.key(w,t),w,t) for w,t in VE.lines()]
    for k,w,t in T:
        q=S.get(k,{ 'n':0 }); f=wav(k,q['n'])
        if q.get('ok') or not os.path.exists(f): continue
        x=samples(f,16000); s,_=m.transcribe(x,language=lang(w),beam_size=1,condition_on_previous_text=False); h=' '.join(a.text for a in s); h=unnum(h) if lang(w)=='sk' else h; r=difflib.SequenceMatcher(None,norm(spoken(t)),norm(h)).ratio(); d=len(x)/16000; n=len(norm(t))
        lim=.45 if w.startswith('rom') or n<9 else .74      # rómčinu a krátke výkriky Whisper prepisuje zle
        cut=cutoff(norm(spoken(t)),norm(h))
        q['h']=h.strip()
        if r>=lim and d<1.6+n*.16 and not cut: q['ok']=round(r,2)
        else: bad+=1; print(w,'|',t,'|',h.strip(),'|',round(r,2),round(d,1),flush=True); q['n']+=1; q['ok']=0
        S[k]=q; save(S)
    print('dobré',sum(1 for k,_,_ in T if S.get(k,{}).get('ok')),'z',len(T),'· na nové nahratie',bad)
HEAD='/* nahrávky hlasov (SYNTETICKÉ: OmniVoice, váhy CC BY-NC – len nekomerčne, mp3) – tools/voices_omni.py, kľúč = FNV-1a z „hlas|text“ */'      # ak pack ohlási doterajší hlas z voices.py, vrátiť autorov Regulus a Piper (menu, README, sem)
def pack():
    import voices as VO; from concurrent.futures import ThreadPoolExecutor
    S=state(); old=VE.load()[1]; T=[(VE.key(w,t),w,t) for w,t in VE.lines()]
    def one(k): return k,base64.b64encode(VO.mp3(VO.trim(samples(wav(k,S[k]['n']),24000),24000),24000,32)).decode()
    with ThreadPoolExecutor(5) as X: N=dict(X.map(one,[k for k,_,_ in T if S.get(k,{}).get('ok')]))
    B={ k:N.get(k,old.get(k)) for k,_,_ in T }; miss=[(w,t) for k,w,t in T if not B[k]]; VE.save(HEAD,{ k:v for k,v in B.items() if v }); print('OmniVoice',len(N),'· doterajší hlas',len(T)-len(N)-len(miss),'· bez nahrávky',miss,'→',os.path.getsize(VE.OUT)//1024,'kB')
if __name__=='__main__':
    os.makedirs(CACHE,exist_ok=True); a=sys.argv[1:] or ['']
    if a[0]=='gen': gen(float(a[1]) if len(a)>1 else 1e9)
    elif a[0]=='check': check()
    elif a[0]=='pack': sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); pack()
    else: print('použitie: gen [sekundy] | check | pack')
