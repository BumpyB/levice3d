# prirodzenejšie hlasy hry: neurónová syntéza (Regulus, Piper) namiesto eSpeaku → data/vox.js
# použitie: python tools/voices.py [priečinok s modelmi] [--all]     doplní chýbajúce vety a tie, ktoré nahral eSpeak; --all nahrá všetko odznova (po zmene tabuľky V)
#           späť na eSpeak: python3 tools/vox_espeak.py --all        (niekoľko sekúnd)
# Bez priečinka sa použije tools/voice-models/ (je v .gitignore: 1,6 GB, v repozitári nie je – po klonovaní treba modely stiahnuť znova).
# Vety, kľúče nahrávok a výslovnosť skratiek berie z tools/vox_espeak.py; hotové repliky odkladá do <priečinok>/cache.
# Tri a viac rovnakých samohlások („kaaamo“) sa povie natiahnuto (drawl, hold), hlas „a:.6+b:.4“ je zmes dvoch hlasov (blend).
# Hlasy sú SYNTETICKÉ, nikto z Levíc ich nenahovoril:
#   Regulus v5.2 a v4.0 (https://huggingface.co/mmmhusto/Regulus, CC BY-SA 4.0) – slovenské hlasy sk_a, sk_m1, sk_f2, sk_f3
#   Piper (https://huggingface.co/rhasspy/piper-voices) – sk lili, cs jirka, hu imre, hu anna (dáta CC0)
#   Jirka číta slovenské hlásky (espeak-ng sk), preto má mierny prízvuk, maďarské hlasy čítajú len maďarské vety; výšku a formanty mení Praat, aby z pár hlasov bolo celé obsadenie.
# obsah priečinka: regulus5/, regulus4/ (web/ a tts_slovak/), piper/*.onnx(+.json)
# prostredie: pip install piper-tts onnxruntime soundfile numpy scipy praat-parselmouth; ffmpeg s libmp3lame, node
# Regulus si nesie vlastný kód, onnxruntime posiela telemetriu – spúšťať bez siete:
#   M=$PWD/tools/voice-models; bwrap --ro-bind / / --dev /dev --proc /proc --bind "$M" "$M" --bind "$PWD/data" "$PWD/data" --unshare-net --chdir "$PWD" "$M/venv/bin/python" -I tools/voices.py "$M"
import sys, os, json, hashlib, base64, subprocess, re, time, multiprocessing as mp
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import vox_espeak as VE; sys.path.pop(0)

# postava: (zdroj, hlas, posun výšky v poltónoch, pomer formantov, rozsah melódie, tempo); blaze = Ďuso Husorýž, kľúč hlasu sa nemení, vstupuje do kľúčov nahrávok
A,M1,F2,F3=('r5','sk_a'),('r4','sk_m1'),('r4','sk_f2'),('r4','sk_f3'); AM=('r5','sk_a:.6+sk_m1:.4'); LILI,JIRKA,IMRE,ANNA=(('pip',n+'-medium') for n in ('sk_SK-lili','cs_CZ-jirka','hu_HU-imre','hu_HU-anna'))
V={ k:v[0]+v[1:] for k,v in {
  'hero':(A,0,1,1,1.05), 'dodo':(M1,2.6,1.06,1.2,1.1), 'kika':(F3,.6,1.02,1,1.06), 'kauco':(A,4,1.1,1.45,.94), 'franto':(AM,.8,.98,1.6,1.08), 'irma':(LILI,-2,.95,1.1,.95), 'student':(A,3.4,1.08,1.2,1.12),
  'blaze':(M1,-3.2,.94,1.2,.9), 'elena':(F2,0,1,1,1.03), 'valibuk':(A,-2.6,.93,1.25,1), 'maciak':(M1,-1.2,.97,1.25,.97), 'nevolnik':(JIRKA,-4,.93,1.15,1.28), 'odklad':(JIRKA,-1.6,.98,.9,1.32),
  'vodic':(A,-1.8,.96,1.25,1.08), 'rozhlas':(F3,-1,.98,.9,.94), 'magda':(F2,-1.7,.96,1,1.02), 'vlado':(A,-1.4,.96,.95,.94), 'gejza':(M1,1,1,1.1,1), 'zuza':(F3,2,1.05,1.2,1.12), 'prebendar':(A,-3.4,.9,1.15,.92), 'kuchar':(A,4.4,1.08,1.35,1.18),
  'fero':(M1,-.5,.98,1,.97), 'presny':(JIRKA,.6,1.02,.8,1.25), 'sichta':(M1,-3,.95,1.1,1), 'majo':(M1,-1.8,.98,1.35,.92), 'slecna':(F2,2.2,1.06,1.2,1.06), 'gurman':(JIRKA,-2.8,.95,1.2,1.25),
  'jozo':(M1,-3.6,.9,1.1,.97), 'babka':(LILI,-3,.93,1.25,.86), 'pyzamo':(A,2,.97,1.35,1.06), 'uradnicka':(F3,-1.6,.97,.8,1), 'hranolek':(M1,3.4,1.04,1.3,1.08), 'dedo':(A,1,.94,1.05,.88), 'podpor':(F2,-.9,.97,1.2,1.08),
  'goonA':(M1,-2.8,.94,1.1,1.05), 'goonB':(JIRKA,-2,.95,1.1,1.32), 'pol0':(M1,-.6,.99,1.1,1.05), 'pol1':(A,-.8,.98,1.1,1.08), 'pol2':(JIRKA,-1,.98,1.1,1.36),
  'skM0':(A,1.4,1.03,1.25,1.1), 'skM1':(M1,-1.4,.97,1.25,1.08), 'skF0':(F3,0,1,1.25,1.08), 'skF1':(F2,-1.4,.97,1.25,1.08), 'huM0':(IMRE,.6,1.02,1.1,1.04), 'huM1':(IMRE,-1.8,.96,1.1,1), 'huF0':(ANNA,1,1.02,1.15,1.04), 'huF1':(ANNA,-1,.97,1.15,1),
  'romM0':(M1,1.2,1.02,1.25,1.1), 'romM1':(A,-1.8,.96,1.25,1.08), 'romF0':(F2,1,1.03,1.25,1.1), 'romF1':(LILI,-1,.98,1.25,1.05) }.items() }
# slovenské hlásky, ktoré cudzí hlas nepozná, číta najbližšou hláskou svojho jazyka; maďarské vety číta maďarský hlas po maďarsky
PMAP={ 'cs':{'ʎ':'l','æ':'ɛ','ɣ':'ɦ','ʊ':'u'} }
MOD={}
def regulus(ver,D):
    if ver not in MOD:
        for k in [k for k in sys.modules if k.split('.')[0]=='tts_slovak']: del sys.modules[k]      # obe verzie majú rovnaký názov balíka
        p=f'{D}/regulus{ver[1]}'; sys.path.insert(0,p); import tts_slovak; MOD[ver]=drawl(tts_slovak.SlovakTTS(p)); sys.path.remove(p)
    return MOD[ver]
def blend(T,name,D):           # „sk_a:.6+sk_m1:.4“ = nový hlas medzi dvoma hlasmi (vážený priemer vektorov); v5 pozná aj hlasy z v4, len ich nemá v zozname
    if '+' in name and name not in T.voices:
        v={**json.load(open(D+'/regulus4/web/voices.json'))['voices'],**T.meta['voices']}; L=[(np.asarray(v[a]),float(b)) for a,b in (q.split(':') for q in name.split('+'))]; m=sum(a*b for a,b in L)
        T.meta['voices'][name]=(m/np.linalg.norm(m)*sum(np.linalg.norm(a)*b for a,b in L)).tolist(); T.voices.append(name); getattr(T,'_folder',{})[name]='web'
    return name
# natiahnutá samohláska: „kaaamo“ (tri a viac rovnakých písmen) sa povie ako „kámo“ a dlhá hláska sa potom roztiahne na DRAWL sekúnd za písmeno, s oblúkom melódie.
# Dlhšie trvanie priamo v modeli nejde – nad 0,3 s sa mu hláska v strede rozpadne na šum.
RUN,DRAWL=re.compile(r'([aeiouyáéíóúý])\1{2,}',re.I),.13
short=lambda t: RUN.sub(lambda q:q.group(1).translate(str.maketrans('aeiouyAEIOUY','áéíóúýÁÉÍÓÚÝ')),t)
def hold(x,sr,t0,t1,T,up=3.5):          # stred hlásky [t0,t1] drž, kým nemá T sekúnd: kmity hlasiviek zo stredu sa prehrávajú v náhodnom poradí (opakovanie jedného by bzučalo, pravidelné striedanie by sa vlnilo), up = vrchol melódie v poltónoch
    import parselmouth; from parselmouth.praat import call
    s=parselmouth.Sound(x.astype(np.float64),sampling_frequency=sr); P=call([s,call(s,'To Pitch',0,60,400)],'To PointProcess (cc)'); p=np.array([call(P,'Get time from index',i+1) for i in range(int(call(P,'Get number of points')))]); d=t1-t0; p=p[(p>t0+.2*d)&(p<t1-.25*d)]
    if len(p)<5 or T<=d: return x
    m=len(p); L=T-d+p[-1]-p[0]; per=np.gradient(p); A=np.arange(len(x)); hann=lambda e,l,g: np.where(e<0,np.where(e>-l,.5+.5*np.cos(np.pi*e/l),0),np.where(e<g,.5+.5*np.cos(np.pi*e/g),0)); rms=np.array([np.sqrt(np.mean(x[max(0,int((q-u)*sr)):int((q+u)*sr)]**2)) for q,u in zip(p,per)]); R=np.random.default_rng(7); t,k,C=0,0,[]
    while t<L:
        C.append((t,k)); t+=per[k]*2**(-up*np.sin(np.pi*t/L)/12); c=[j for j in range(max(0,k-2),min(m,k+3)) if j!=k and (len(C)<2 or j!=C[-2][1])]; k=min(m-1,k+1) if L-t<(m-k)*per.mean() or t<per.mean()*2 else int(R.choice(c))
    C=C[1:]; z=L/t; o=np.zeros(int((p[0]+L+len(x)/sr-p[-1])*sr)+sr//10); o[:len(x)]+=x*np.where(A<p[0]*sr,1,hann(A-p[0]*sr,1,per[0]*sr)); g=x*np.where(A>p[-1]*sr,1,hann(A-p[-1]*sr,per[-1]*sr,1)); c=int(round((p[0]+L-p[-1])*sr)); o[c:c+len(x)]+=g[:len(o)-c]      # začiatok a koniec hlásky ostávajú pôvodné
    for t,k in C:
        r=per[k]*sr; e=np.arange(int(p[k]*sr-r),int(p[k]*sr+r)+1); q=int(round((p[0]+t*z-p[k])*sr)); o[e+q]+=x[np.clip(e,0,len(x)-1)]*hann(e-p[k]*sr,r,r)*(rms[0]+(rms[-1]-rms[0])*t/L)/rms[k]
    return o[:c+len(x)].astype(np.float32)
HARD=('paštét',)      # cudzie slová, v ktorých model neprávom mäkčí t („pašťéta“); hláska ť (c) sa v nich zmení na t
def drawl(T):
    fe,g=T.frontend,type(T).mel.__globals__; proc,dur,wave=fe.process,g['durations'],T.wave; Q,at=[],[]
    def process(text):         # ktoré samohlásky vety (podľa poradia) sú natiahnuté
        U=proc(short(text)); [w.phonemes.__setitem__(slice(None),['t' if p=='c' else p for p in w.phonemes]) for u in U for w in u.words if w.text.startswith(HARD)]; N=[(short(m.group()).lower(),[(len(re.findall('[aeiouyáéíóúýäô]',RUN.sub('a',m.group()[:q.start()]),re.I)),len(q.group())) for q in RUN.finditer(m.group())]) for m in re.finditer(r'\w+',text)]; Q[:]=[]; k=0
        for u in U:
            M=[]; n=0
            for w in u.words:
                j=next((j for j in range(k,len(N)) if N[j][0]==w.text),None)
                if j is not None: M+=[(n+a,b) for a,b in N[j][1]]; k=j+1
                n+=sum(p[0] in 'aeiou' or '\u0329' in p for p in w.phonemes)
            Q.append(M)
        return U
    def durations(ids,w,d,sets,*a):
        x=dur(ids,w,d,sets,*a); M=dict(Q.pop(0)) if Q else {}; v=[i for i,q in enumerate(ids) if q in sets['vowel']]
        for n in M: x[v[n]]=max(x[v[n]],16)      # aspoň 0,17 s, aby bolo z čoho brať kmity
        e=np.cumsum(x)*256/24000; at[:]=[(e[v[n]]-x[v[n]]*256/24000,e[v[n]],b*DRAWL) for n,b in M.items()]; return x
    def out(mel,*a,**k):
        x=wave(mel,*a,**k)
        for q in reversed(at): x=hold(x,24000,*q)
        return x
    fe.process=process; g['durations']=durations; T.wave=out; return T
def piper(name,D):
    if name not in MOD:
        from piper_tts import PiperVoice; v=PiperVoice.load(f'{D}/piper/{name}.onnx'); lang=name[:2]
        if lang in PMAP: v.config.espeak_voice='sk'; base=v.phonemize; v.phonemize=lambda t: [[q for p in s for q in PMAP[lang].get(p,p)] for s in base(t)]
        MOD[name]=v
    return MOD[name]
def synth(src,name,text,tempo,seed,D):
    for a,b in VE.SAYAS: text=re.sub(a,b,text)
    if src=='pip': text=re.sub(r'…|\.{2,}','.',text)      # maďarský hlas by tri bodky prečítal slovom („pont, pont, pont“)
    if src!='pip': T=regulus(src,D); return np.asarray(T(text,voice=blend(T,name,D),seed=seed,length_scale=1.04/tempo),np.float32)
    from piper_tts import SynthesisConfig; v=piper(name,D)
    return np.concatenate([c.audio_float_array for c in v.synthesize(text,SynthesisConfig(length_scale=1/tempo,noise_scale=.55,noise_w_scale=.5))]).astype(np.float32)
def shape(w,sr,st,form,rng):   # iný človek z toho istého hlasu: výška, veľkosť hlasového traktu, živosť melódie
    if abs(st)<.05 and abs(form-1)<.005 and abs(rng-1)<.03: return w
    import parselmouth; from parselmouth.praat import call
    s=parselmouth.Sound(w.astype(np.float64),sampling_frequency=sr); m=call(call(s,'To Pitch',0,60,500),'Get quantile',0,0,.5,'Hertz')
    return call(s,'Change gender',60,500,form,m*2**(st/12),rng,1).values[0].astype(np.float32) if m==m and m>0 else w
def trim(w,sr):                # orež ticho na krajoch, krátky nábeh a dobeh
    n=sr//50; f=len(w)//n; r=np.sqrt((w[:f*n].reshape(f,n)**2).mean(1)) if f>2 else None
    if r is None: return w
    on=np.flatnonzero(r>r.max()*.012); w=w[max(0,(on[0]-1)*n):(on[-1]+4)*n].copy(); k=min(sr//80,len(w)//2); w[:k]*=np.linspace(0,1,k); w[-k:]*=np.linspace(1,0,k); return w
# hlasitosť ako mali nahrávky z eSpeaku – podľa nej je v src/vox.js nastavený pomer k motoru a hudbe; mierny kompresor, aby bolo reč počuť aj pri jazde
LUFS=-20.3
def mp3(w,sr,kb):
    run=lambda af,*o: subprocess.run(['ffmpeg','-v','info','-nostats','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-af',af,*o],input=(np.clip(w,-1,1)*32000).astype('<i2').tobytes(),capture_output=True,check=True)
    def gain(fx): i=float(re.findall(r'I:\s*(-?[\d.]+) LUFS',run(fx+',apad=whole_dur=%.1f,ebur128'%max(3,len(w)/sr),'-f','null','-').stderr.decode())[-1]); return fx+',volume=%.2fdB'%(LUFS-max(i,-50))      # kratší výkrik sa meria doplnený tichom na 3 s, inak ho norma nezmeria
    fx=gain(gain('highpass=f=70')+',acompressor=threshold=-22dB:ratio=2.5:attack=5:release=90:makeup=1')
    return run(fx+',alimiter=limit=.9:level=0','-ar','22050','-c:a','libmp3lame','-b:a',f'{kb}k','-map_metadata','-1','-write_xing','0','-id3v2_version','0','-f','mp3','-').stdout
def cached(D,ext,what,make):
    os.makedirs(D+'/cache',exist_ok=True); fn=D+'/cache/'+hashlib.sha1(json.dumps(what).encode()).hexdigest()[:20]+ext
    if not os.path.exists(fn): d=make(); open(fn+'.tmp','wb').write(d); os.replace(fn+'.tmp',fn)
    return fn
def render(who,text,D,kb=32,seed=1,slow=1):     # surová syntéza sa odkladá zvlášť – zmena výšky alebo hlasitosti ju nepočíta znova; slow = násobok tempa pre jednu vetu
    voice=V[who] if slow==1 else V[who][:5]+(V[who][5]*slow,); src,name,st,form,rng,tempo=voice; sr=24000 if src!='pip' else 22050
    raw=cached(D,'.raw',[src,name,tempo,text,seed,1],lambda: (np.clip(synth(src,name,text,tempo,seed,D),-1,1)*32000).astype('<i2').tobytes())
    return cached(D,'.mp3',[voice,text,seed,kb,LUFS,2],lambda: mp3(trim(shape(np.fromfile(raw,'<i2').astype(np.float32)/32000,sr,st,form,rng),sr),sr,kb))
# 6 procesov, každý na jednom fyzickom jadre – zvyšok ostane hre a prehliadaču; modely si proces načíta, až keď ich potrebuje
CORES=6
def cores():
    C=set(); ok=os.sched_getaffinity(0)
    for c in sorted(ok):
        a=re.split('[,-]',open(f'/sys/devices/system/cpu/cpu{c}/topology/thread_siblings_list').read().strip()); C.add(tuple(sorted({int(x) for x in a}&ok)))
    return sorted(C)[-CORES:]
def start(q):      # jedno vlákno na proces: onnxruntime by ich na pridelenom jadre pustil osem a čakaním na seba by syntézu spomalili trojnásobne
    os.sched_setaffinity(0,q.get()); import onnxruntime as o; o.disable_telemetry_events(); S=o.SessionOptions
    def opts(): x=S(); x.intra_op_num_threads=x.inter_op_num_threads=1; x.add_session_config_entry('session.intra_op.allow_spinning','0'); return x
    o.SessionOptions=opts
# vety, ktoré sa na prvý pokus nepodarili (preskočené alebo skomolené slovo podľa prepisu cez Whisper): kľúč → iné semienko náhody, prípadne aj násobok tempa
# Piper semienko nepozná, každý pokus mu vyjde inak – číslo tam len odlíši vybraný pokus v cache
SEED={
  '1xvjypo':22, '1ufs7xj':21, 'f1lsau':12, 'ack8no':(11,0.88), '2ejuef':(11,0.88), '1yhaloh':(11,0.88), 'w8jsq8':(11,0.88), 'dnuxd3':12, 'hhtoaj':(12,0.88),
  'y77dcn':21, 'olhygc':21, '1sa6gp2':12, '1awid7j':(12,0.88), 'phslu0':(11,0.88), 'rwdz2u':12, '1cy4x8y':(11,0.78), '1r8k3k4':11, '2ynsf':(11,0.78),
  'b3qjxp':(11,0.78), '1we6qz5':11, '1hgzwbo':(12,0.78), '1fm2q09':11, '12gaqk1':11, '1ky5nk0':11, 'tk16lz':11, '12558pr':(12,0.88), 'p62sjp':3,
  '1ba2hjs':4, 'hzlixd':2, 'e6goy5':2, 'gk6yor':2, 'rb7byq':(5,0.9), 'v97hli':(5,0.9), 'rb58hr':2, '182o8xl':3, '1f0gba0':4,
  '1orr60w':2, '1olvw6s':2, '1sof6g3':2, '1jjp49i':2, '17q7ck1':2, 're1vsd':4, 'rccz1d':4, '8x4r06':2, '1sf3xi6':3,
  '17r9xy6':3, '1pxey5w':3, 'xo24h9':3, '1y04n9b':4, 'gfymuv':2, 'c63pgg':4, 'yj468j':3, '1g4zylv':4, 'wgu8kd':4,
  '10go81z':5, '1qx5eq5':4, 'h4zo80':2, 'm17cdx':2, '1pd9rcx':6, '15z018g':3, '1lup93r':2, '2hru1c':6, 'zewpcx':4, '1mcllch':4, 'vgw4k6':4, 'plxewr':2,
  '180ftqr':4, '1m4qwky':4, '8hjv1v':2, '1hfemns':4, 'migrvw':3, '132nks4':4, '1j4wo06':5, 'sneygz':4, '1fo5e35':3, '1u15s7p':4, '1q9pg25':2, 'bepm7':5, '1cthrej':2, '1kpscz5':2, '577l8v':3, 'efxx8e':4,
  'snz1oj':33, '1uj1qrf':31, '10owd36':31, '1xgrs13':31, 'zw0zxa':32, 'qm81wd':31, '1mo8n3g':32, '1wzk0ux':4, 'wut5pd':(3,0.9), 'wdhzy5':3 }
def work(a): k,w,t,D,kb=a; s=SEED.get(k,1); return k,render(w,t,D,kb,*(s if isinstance(s,tuple) else (s,)))
def render_all(T,D,kb=32):      # T: [(kľúč, hlas, text)] → { kľúč: súbor }
    C=cores(); X=mp.get_context('fork'); q=X.Queue(); [q.put(c) for c in C]; R={}; t0=time.time()
    with X.Pool(len(C),start,(q,)) as P:
        for k,fn in P.imap_unordered(work,sorted(((*x,D,kb) for x in T),key=lambda a:(V[a[1]][0],-len(a[2])))):
            R[k]=fn
            if len(R)%50==0 or len(R)==len(T): print(len(R),'z',len(T),'za',round(time.time()-t0),'s',flush=True)
    return R
HEAD='/* nahrávky hlasov (SYNTETICKÉ: Regulus by mmmhusto, CC BY-SA 4.0; Piper, CC0; autori dátových sád sú v README, mp3) – tools/voices.py, kľúč = FNV-1a z „hlas|text“ */'
BR=(0,8,16,24,32,40,48,56,64)    # dátový tok v hlavičke mp3 (MPEG-2, vrstva III): nahrávky z eSpeaku majú 24, tieto 32 – podľa toho sa spozná, čo treba nahrať znova
def main():
    A=[a for a in sys.argv[1:] if a!='--all']; D=os.path.abspath(A[0] if A else os.path.join(VE.ROOT,'tools','voice-models')); kb=int(A[1]) if len(A)>1 else 32; T=[(VE.key(w,t),w,t) for w,t in VE.lines()]; bad=sorted({w for _,w,_ in T}-set(V))
    if bad: raise SystemExit('chýba hlas '+', '.join(bad))
    B={} if '--all' in sys.argv else {k:v for k,v in VE.load()[1].items() if base64.b64decode(v[:8])[2]>>4==BR.index(kb)}
    todo=[q for q in T if q[0] not in B]; R=render_all(todo,D,kb) if todo else {}; B.update({k:base64.b64encode(open(f,'rb').read()).decode() for k,f in R.items()})
    VE.save(HEAD,{k:B[k] for k,_,_ in T}); print(len(T),'viet, nových',len(todo),'→',VE.OUT,os.path.getsize(VE.OUT)//1024,'kB')
if __name__=='__main__': main()
