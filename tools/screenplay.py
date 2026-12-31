# scenár príbehu: scenar.md (na čítanie a úpravy) ↔ texty misií v src/
# použitie: python3 tools/screenplay.py            vypíše, čo sa v scenar.md zmenilo a čím sa líši od hry; nič nemení
#           python3 tools/screenplay.py --apply    prepísané texty zapíše do src/; ostatné úpravy len vypíše, lebo menia scénu
#           python3 tools/screenplay.py --sync     zosúladí riadky s číslom s hrou a prečísluje ich (po zmene textov v src/ aj po zapracovaní úprav)
# Keď používateľ povie „zapracuj scenár“: 1. spustiť bez volieb a v zmenených vetách doplniť v scenar.md diakritiku, 2. --apply,
#   3. ručné body z výpisu (nové, zmazané a presunuté vety, iný hovoriaci, opisy scén, poznámky) spraviť v misiách, 4. --sync --force,
#   5. nahrať nové znenia (tools/voices_omni.py), 6. overiť zmenené misie v hre.
# Texty sa čítajú priamo zo zdrojových súborov. Opisy scén, medzititulky, poznámky _(…)_ a zátvorky pri menách žijú len v scenar.md, --sync ich nechá.
# tools/screenplay.base = scenar.md po poslednom --sync (zlib a base64): podľa neho sa pozná, ktorá veta v kóde patrí ku ktorému číslu.
import os, re, sys, base64, difflib, subprocess, zlib
from bisect import bisect_left

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC=os.path.join(ROOT,'src'); MD=os.path.join(ROOT,'scenar.md'); BASE=os.path.join(ROOT,'tools','screenplay.base')
MISSIONS=('story-intro.js','story-missions.js','hist-missions.js')
# texty mimo objektu misie: funkcia → misia, v ktorej ich vidno
HELPERS={ 'story-intro.js':{ 'stiGate':'garaz' }, 'story-factory.js':{ 'stfSignTex':'zf','stfBuild':'zf' }, 'story-places.js':{ 'stpLidBuild':'pasteta','stpBoardTex':'kurier' },
  'story.js':dict.fromkeys(('stoDown','stoBusted','stoWreck','stoHomeTales','STO_NOCAR'),'@gen'),
  'story-missions.js':{ 'stmSlaps':'pasteta','stmUrad':'mekac','stmCatch':'majoranka','stmRally':'zatva','stmGuards':'stol','stmStage':'finale','stmOcFoes':'volba' }, 'hist-missions.js':{ 'hsm38Fight':'rok38','hsm45Bridge':'rok45' } }
# príloha: názvy oddielov; potom oddiel, súbor, premenná (pole alebo objekt), kto to hovorí
EXT={ '@rank':'Hodnosti','@gen':'Všeobecné nápisy','@enemy':'Protivníci v prestrelkách','@hero':'Beťár pri hraní','@amp':'Policajný amplión','@radio':'Policajná vysielačka','@cops':'Policajti pešo','@rescue':'Záchranári a hasiči','@protest':'Protestujúci','@market':'Návštevníci vianočných trhov',
  '@pedssk':'Chodci a cyklisti po slovensky','@pedsrom':'Chodci po rómsky','@pedshu':'Chodci po maďarsky' }
EXTRA=[('rank','story.js','STO_RANK','HODNOSŤ'),('enemy','story.js','STO_BARK','Nepriateľ'),('hero','vox.js','VOX_HERO','Beťár'),('amp','vox.js','VOX_POL','Polícia'),('amp','vox.js','VOX_POLF','Polícia'),('amp','vox.js','VOX_POLB','Polícia'),('amp','vox.js','VOX_POLH','Polícia'),('amp','vox.js','VOX_POLA','Polícia'),
  ('radio','police-radio.js','PRD_WHO','Dispečer'),('radio','police-radio.js','PRD_END','Dispečer'),('radio','police-radio.js','PRD_ARMY','Policajt'),('radio','police-radio.js','PRD_ROGER','Vojak'),('cops','police-cops.js','COP_SAY','Policajt'),('protest','landmarks.js','PROTEST_SAY','Protestujúci'),('protest','landmarks.js','sayList','Muž s tabuľou'),('protest','klacany.js','sayList','Muž pri stene'),('market','xmas.js','XMS_SAY','Návštevník trhov'),('peds','peds.js','SAY','Chodec')]
SAYS=[('cops','police-cops.js',r'\bsay\(c,','Policajt'),('rescue','rescue.js',r'\bsay\(A,','Záchranár'),('rescue','rescue.js',r'\bsay\(U\.crew\[0\],','Hasič')]
META={ 'act':'KAPITOLA','name':'NÁZOV','info':'POPIS','pl':'MIESTO','tip':'PO MISII' }
KEYS={ 'txt':'ÚLOHA','sub':'POD ÚLOHOU','bust':'NEÚSPECH','end':'NEÚSPECH','fair':'NEÚSPECH','who':'NEPRIATEĽ' }
ARGS={ 'S.obj':'ÚLOHA|POD ÚLOHOU','S.sub':'POD ÚLOHOU','S.clear':'ÚLOHA','srmSearch':'|||ÚLOHA|POD ÚLOHOU','S.goto':'|ÚLOHA','stmCatch':'|||ÚLOHA','hsm38Fight':'||ÚLOHA','hsm45Bridge':'||||ÚLOHA',
  'showMsg':'NÁPIS','voxSub':'|NÁPIS','S.police':'|NÁPIS','stoFail':'NEÚSPECH','S.fail':'NEÚSPECH','S.failIf':'|NEÚSPECH','S.timer':'|NEÚSPECH','stmGuards':'||NEÚSPECH','S0':'NEÚSPECH',
  'S.bar':'UKAZOVATEĽ','S.care':'UKAZOVATEĽ||NEÚSPECH','S.ask':'OTÁZKA|PRVÁ VOĽBA|DRUHÁ VOĽBA','gameAsk':'OTÁZKA||||VOĽBA','stoCard':'TITULOK','stoEndCard':'TITULOK|TITULOK','hsmCard':'|TITULOK','c.fillText':'TABUĽA','g.fillText':'TABUĽA' }
ASSIGN=[(r'STO\.obj=','ÚLOHA'),(r'STO\.sub=','POD ÚLOHOU'),(r'STP\.lock=','NÁPIS'),(r'\bRV=','SÚPER')]

SKIP=('Kalná nad Hronom','Závod Fušer – interiér','Závod Fušer zvnútra: ','Lidl – interiér','Lidl zvnútra: ')      # meno stanice z dát, názvy pre vývojára

def read(f): return open(os.path.join(SRC,f),encoding='utf-8').read()

# ---------- rozobratie zdrojového kódu ----------
WORD=re.compile(r'[\w$]+'); KEY=re.compile(r'([\w$]+)\s*:'); COLORED=re.compile(r"\['(?:[^'\\]|\\.)*','#[0-9a-f]{6}'")      # posledné: riadok tabule ['text','#farba']
# všetky reťazce: (začiatok, koniec, zásobník [volanie alebo zátvorka, poradie argumentu, kľúč, kde sa začína]); komentáre, šablóny a regulárne výrazy preskočí
def strings(s):
    R=[]; st=[]; i=0; n=len(s); prev=''
    while i<n:
        c=s[i]
        if c in ' \t\r\n': i+=1; continue
        if s.startswith('//',i): i=s.find('\n',i); i=n if i<0 else i; continue
        if s.startswith('/*',i): i=s.index('*/',i)+2; continue
        if c in '\'"':
            j=i+1
            while s[j]!=c: j+=2 if s[j]=='\\' else 1
            R.append((i,j+1,[tuple(x) for x in st])); i=j+1; prev='s'; continue
        if c=='`':
            j=i+1; d=0
            while s[j]!='`' or d:
                if s[j]=='\\': j+=1
                elif s.startswith('${',j): d+=1; j+=1
                elif s[j]=='}' and d: d-=1
                j+=1
            i=j+1; prev='s'; continue
        if c=='/' and (prev=='' or prev in '(,=:[!&|?{};+-*<>~^%' or re.search(r'\b(return|typeof|case)\s*$',s[max(0,i-12):i])):
            j=i+1; k=False
            while s[j]!='/' or k:
                if s[j]=='\\': j+=1
                elif s[j]=='[': k=True
                elif s[j]==']': k=False
                j+=1
            i=j+1
            while i<n and s[i].isalpha(): i+=1
            prev='r'; continue
        if c in '([{':
            m=re.search(r'([\w$.]+)\s*$',s[max(0,i-60):i]) if c=='(' else None; st.append([m.group(1) if m else c,0,None,i]); prev=c; i+=1; continue
        if c in ')]}': st.pop(); prev=c; i+=1; continue
        if c in ',;' and st: st[-1][1]+=1; st[-1][2]=None
        m=KEY.match(s,i) if st and prev in '{,' else None
        if m: st[-1][2]=m.group(1); i=m.end(); prev=':'; continue
        m=WORD.match(s,i)
        if m: i=m.end(); prev='w'; continue
        prev=c; i+=1
    assert not st, st[:3]
    return R
def raw(s,a,b): return re.sub(r'\\(.)',r'\1',s[a+1:b-1])
# „'text '+výraz+' text'“ je jeden text s miestom {} na hodnotu z hry
def glued(t):
    t=re.sub(r"'(?:[^'\\]|\\.)*'",'',t)
    while re.search(r'\([^()]*\)|\[[^\[\]]*\]',t): t=re.sub(r'\([^()]*\)|\[[^\[\]]*\]','',t)
    return bool(re.fullmatch(r'\s*\+[^?:;=,()\[\]{}]*\+\s*',t))
def tops(s): return [(m.start(),(re.match(r'(?:async )?function (\w+)|const (\w+)',m.group()) or [None]*3)) for m in re.finditer(r'^(?=[^\s/})\]]).{0,80}',s,re.M)]
def noise(t): return not re.search(r'[A-Za-zÀ-ž]{2}',t) or bool(re.search(r'\d*px |rgba?\(|^#[0-9a-f]{3,8}$|<div|<small|^<b>Ty |\bvec[234]\b|^use strict$',t))

CAST={ m[0]:(m[1],m[2]) for m in re.findall(r"^\s{2}(\w+):\{ n:'([^']*)', v:'\w+'(?:, fx:'(\w+)')?",read('story-missions.js'),re.M) }
class Text:      # jeden riadok scenára: miesta v kóde, druh alebo hovoriaci, znenie
    def __init__(t,mis,who,text,f,parts,note='',voice=False,own=True): t.mis,t.who,t.text,t.at,t.note,t.voice,t.own,t.mids=mis,who,text,[(f,parts)],note,voice,own,[mis]
def how(who, call, opt, mis):      # ako hlas znie: v duchu, cez telefón, vysielačku alebo amplión
    if 'vo:true' in opt: return 'v duchu' if who=='hero' and not mis.startswith('rok') else ''
    if "fx:'amp'" in opt: return '' if CAST[who][0].endswith('rozhlas') else 'amplión'
    if 'off:true' in opt or call=='S.call' and 'fx:null' not in opt: return 'vysielačka' if CAST[who][1]=='vys' or mis=='konvoj' else 'telefón'
    return ''

def texts():
    T={}; order=[]
    def add(t):
        k=(t.mis if t.who!='KAPITOLA' else '',t.who,t.text)
        if k in T: T[k].at+=t.at; T[k].mids+=t.mids
        else: T[k]=t; order.append(t)
    for f in list(MISSIONS)+[f for f in HELPERS if f not in MISSIONS]:
        s=read(f); R=strings(s); L=tops(s); mis=None; i=0
        while i<len(R):
            a,b,st=R[i]; t=raw(s,a,b); i0=i; i+=1; top=[x for x in L if x[0]<=a][-1][1]
            if st and st[-1][2]=='id' and len(st)>1 and st[-2][0].startswith('STO_MIS.'): mis=t; continue
            inmis=any(x[0].startswith('STO_MIS.') for x in st); m=mis if inmis else HELPERS.get(f,{}).get(top[1] or top[2])
            if not m: continue
            # hovorená veta je vždy dvojica 'postava','text' – rovnako ich hľadajú aj skripty hlasov
            p=raw(s,*R[i0-1][:2]) if i0 and re.fullmatch(r'\s*,\s*',s[R[i0-1][1]:a]) else None; call=next((x for x in reversed(st) if x[0] not in '([{'),None)
            if p in CAST and t not in CAST and re.search(r'[ .!?…]',t):
                o=re.match(r'\s*,\s*(\{[^}]*\})',s[b:]); h=how(p,call[0] if call else '',o.group(1) if o else '',m); add(Text(m,CAST[p][0],t,f,[(a,b)],h,True,inmis)); continue
            if t in CAST or noise(t): continue
            P=[(a,b)]
            while i<len(R) and R[i][2] and st and R[i][2][-1][1:]==st[-1][1:] and glued(s[P[-1][1]:R[i][0]]): P.append(R[i][:2]); i+=1
            tx='{}'.join(raw(s,*q) for q in P); pre=s[:a].rstrip().endswith('+'); post=s[P[-1][1]:].lstrip().startswith('+'); tx=('{}' if pre else '')+tx+('{}' if post else '')
            key=st[-1][2] if st and st[-1][0]=='{' else None; k=None; asg=s[max(0,a-900):a]
            if key in META and len(st)>1 and st[-2][0].startswith('STO_MIS.'): k=META[key]
            elif key in KEYS: k=KEYS[key]
            else:
                k=next((v for r,v in ASSIGN if re.search(r+r'[^;]*$',asg)),None)
                if not k and call: A=ARGS.get(call[0],'').split('|'); k=A[call[1]] if call[1]<len(A) else ''
                if not k and st and st[-1][0]=='[' and COLORED.match(s,st[-1][3]): k='TABUĽA'
                if not k and m=='@gen' and not re.fullmatch(r'[\w-]+',t,re.A): k='NÁPIS'
                if not k and re.search(r'\bzákazní',t): k='ÚLOHA'
                if k and re.fullmatch(r'[a-z]\w*',tx,re.A): k=''      # kľúč vozidla a podobne
            if k: add(Text(m,k,tx,f,P,own=inmis))
            elif ' ' in t and t not in SKIP: print('? nezaradený text, doplniť do ARGS, KEYS alebo HELPERS: src/%s:%d %r'%(f,s.count('\n',0,a)+1,t))
    for sec,f,name,who in EXTRA:
        s=read(f); a0=re.search(r'\b'+name+r'\s*[=:]\s*(?=[\[{])',s).end()
        for a,b,st in strings(s):
            if not any(x[3]==a0 for x in st): continue
            t=raw(s,a,b); path=[x[2] for x in st if x[0]=='{' and x[2]]; c=re.match(r"[\],;})\s]*//\s*(.+)",s[b:s.index('\n',b)]); add(Text('@'+sec+(path[0] if sec=='peds' else ''),who,t,f,[(a,b)],{ 'hit':'zrážka','horn':'trúbenie','dodge':'uskočí','see':'zbadá ťa','die':'padne','ow1':'zásah','ow2':'zásah','ow3':'zásah','ok1':'trik','ok2':'trik' }.get(path[-1] if path else '',{ 'VOX_POL':'autu','VOX_POLF':'pešiemu','VOX_POLB':'cyklistovi','VOX_POLH':'vrtuľník','VOX_POLA':'sanitke' }.get(name,'')),sec!='rank'))
            if sec=='peds' and path[0]!='sk' and c: T[('@peds'+path[0],who,t)].tr=c.group(1).strip()
    for sec,f,rx,who in SAYS:
        s=read(f); Q=[m.end() for m in re.finditer(rx,s)]
        for a,b,st in strings(s):
            if any(x[3]<q<=a and x[0]=='say' for x in st for q in Q if s.rfind('(',0,q)==x[3]): add(Text('@'+sec,who,raw(s,a,b),f,[(a,b)],'',True))
    return order

# ---------- scenar.md ----------
HEAD=re.compile(r'(#{1,6})\s+(?:\d+\s*·\s*)?(.*?)\s*(?:<!--\s*(@?\w+)\s*-->)?$'); SAY=re.compile(r'\s*([-*+]\s+)?(?:(\d+)\s*[·•.)]\s*)?([^:]{2,60}):\s*(.*)$'); NOTE=re.compile(r'\s*_\(([^_]*)\)_\s*$')
SMALL=('NEÚSPECH','UKAZOVATEĽ','NEPRIATEĽ','SÚPER','TABUĽA'); TOP=('MIESTO','POPIS','PO MISII')      # texty na konci misie a pod jej názvom
def norm(t): return t.strip().replace('...','…').replace(' - ',' – ')
class Row:      # riadok súboru: n = číslo, mis = misia, who + mark = „Joško“ + „telefón“, note = poznámka v kurzíve, t = text z hry
    def __init__(r,raw,mis,act): r.raw,r.mis,r.act,r.mark,r.note=raw,mis,act,'',''; r.n=r.head=r.who=r.text=r.t=None
    def key(r): return r.mis,r.who,r.text
    def free(r): return bool(r.raw.strip()) and r.who is None and not (r.head and r.head[0]<4)      # opis scény alebo medzititulok
def rows(txt, names):
    R=[]; mis=act=None
    for raw in txt.split('\n'):
        raw=raw.rstrip(); h=HEAD.match(raw)
        if h and len(h[1])==2: act,mis=h[2],None
        if h and len(h[1])==3: mis=h[3] or 'nová misia „%s“'%h[2]
        r=Row(raw,mis,act); R.append(r)
        if h: r.head=(len(h[1]),h[2],h[3]); continue
        m=SAY.match(raw.replace('**','')) if mis and not raw.lstrip().startswith('>') else None
        if not m: continue
        lab=m[3].strip(' *'); who=re.sub(r'\s*\([^)]*\)$','',lab)
        if not (m[1] or m[2] or who in names): continue      # obyčajný odsek s dvojbodkou
        o=NOTE.search(m[4]); r.n=int(m[2]) if m[2] else None; r.who=who; r.mark=lab[len(who):].strip(' ()'); r.note=o[1] if o else ''; r.text=norm(NOTE.sub('',m[4]))
    return R
def moved(N):      # ktoré čísla vypadli z rastúceho poradia (všetko okrem najdlhšej rastúcej postupnosti)
    E=[]; P=[]; prev={}
    for n in N:
        i=bisect_left(E,n); prev[n]=P[i-1] if i else None; E[i:i+1]=[n]; P[i:i+1]=[n]
    keep=set(); n=P[-1] if P else None
    while n is not None: keep.add(n); n=prev[n]
    return [n for n in N if n not in keep]

# úpravy oproti poslednému zosúladeniu (B) a stavu hry (L): C = prepísané texty [(Text, nové znenie, odkiaľ)], M = čo treba spraviť ručne, G = čo z hry zmizlo, N = čo v súbore chýba
def compare(L, B, R):
    U={ (t.mis,t.who,norm(t.text)):t for t in L }; W={ (t.mis,norm(t.text)):t for t in L if t.voice }; num={ r.n:r for r in B if r.n }; C=[]; M=[]; G=[]; used=set(); own={}
    name={ t.mis:t for t in L if t.who=='NÁZOV' }; title=lambda m: name[m].text if m in name else EXT.get(m,m or 'úvod'); q=lambda r: '%s%s: %s'%(r.who,' (%s)'%r.mark if r.mark else '',r.text)
    def take(r,t):
        if t is None or id(t) in used: return False
        used.add(id(t)); r.t=t; return True
    for same in (True,False):      # číslo patrí najprv nezmenenému riadku, až potom prepísanému; ďalší riadok s tým istým číslom je nová veta
        for r in R:
            if r.n in num and r.n not in own and (not same or r.key()==num[r.n].key()): own[r.n]=r
    for r in R:
        if r.n in num and own[r.n] is not r: r.n=None; r.raw=re.sub(r'\d+\s*[·•.)]\s*','',r.raw,count=1)      # skopírovaný riadok, veta je nová
    for n,r in sorted(own.items()):
        b=num[n]; at='%s, riadok %d'%(title(b.mis),n)
        if (r.mark,r.note)!=(b.mark,b.note): M.append('%s: zmenená poznámka alebo zátvorka\n    bolo: %s\n    bude: %s'%(at,b.raw,r.raw))
        if take(r,U.get(r.key())): continue
        o=U.get(b.key())
        if r.key()==b.key(): take(r,W.get((b.mis,b.text))) or G.append('%s: %s'%(at,q(b))); continue      # vetu zmenil niekto priamo v hre (alebo len premenoval postavu)
        if not take(r,o): M.append('%s: v hre je medzitým iná veta – %s'%(at,q(r)))
        elif r.mis!=b.mis: M.append('%s: presunuté do misie %s – %s'%(at,title(r.mis),q(r)))
        elif r.who!=b.who: M.append('%s: iný hovoriaci\n    bolo: %s\n    bude: %s'%(at,q(b),q(r)))
        elif not r.text: M.append('%s: prázdny text, bolo: %s'%(at,q(b)))
        else: C.append((o,r.text,at))
    mids=[r.mis for r in R if r.head and r.head[2]]; old=[r.mis for r in B if r.head and r.head[2]]; last={}
    for m in old:
        if m not in mids: M.append('%s: zmazaná celá misia'%title(m)); used|={ id(t) for t in L if m in t.mids }
    for n,b in num.items():
        if n not in own and b.key() in U and id(U[b.key()]) not in used: used.add(id(U[b.key()])); M.append('%s, riadok %d: zmazané – %s'%(title(b.mis),n,q(b)))
    for r in R:
        if own.get(r.n) is r: last[r.mis]=r.n
        elif r.who and not take(r,U.get(r.key())): M.append('%s, %s: nová veta – %s'%(title(r.mis),'za riadkom %d'%last[r.mis] if r.mis in last else 'na začiatku',q(r)))
        elif r.head and r.head[0]==3 and not r.head[2]: M.append(r.mis)
    for m in dict.fromkeys(mids):
        for n in moved([r.n for r in R if r.mis==m and own.get(r.n) is r and num[r.n].mis==m]): M.append('%s, riadok %d: presunuté na iné miesto v misii – %s'%(title(m),n,q(own[n])))
    for m in moved([old.index(m) for m in mids if m in old]): M.append('%s: misia je v scenári na inom mieste'%title(old[m]))
    for m in dict.fromkeys([None]+old+mids):      # opisy scén, medzititulky a úvod
        x,y=([r.raw.strip() for r in Z if r.mis==m and r.free() and not (m is None and r.act not in acts)] for Z,acts in ((B,{ r.act for r in B }),(R,{ r.act for r in R })))
        if m in old and m not in mids: continue
        for op,a,b,c,d in difflib.SequenceMatcher(None,x,y,False).get_opcodes():
            if op!='equal': M.append('%s: %s'%(title(m),{ 'insert':'nový opis','delete':'zmazaný opis','replace':'zmenený opis' }[op])+''.join('\n    bolo: '+v for v in x[a:b])+''.join('\n    bude: '+v for v in y[c:d]))
    was={ r.mis:r for r in B if r.head and r.head[2] }; acts={}
    for r in R:
        if not (r.head and r.mis in name): continue
        if r.head[0]!=3: continue
        t=name[r.mis]; b=was.get(r.mis); used.add(id(t)); r.t=t
        if b and b.head[1]!=r.head[1] and t.text!=r.head[1]: C.append((t,r.head[1],title(r.mis)))
        a=next(x for x in L if x.who=='KAPITOLA' and r.mis in x.mids); used.add(id(a)); acts.setdefault(id(a),(a,[]))[1].append((r.mis,r.act,b.act if b else r.act))
    for a,Z in acts.values():      # kapitola sa premenuje, len keď nový názov majú všetky jej misie; inak niekto presunul misiu do inej kapitoly
        new={ now for m,now,b in Z if now!=b and now!=a.text }
        if len(new)==1 and all(now!=b for m,now,b in Z) and not any(x.who=='KAPITOLA' and x.text in new for x in L): C.append((a,new.pop(),'kapitola'))
        else: M+=['%s: presunuté do kapitoly %s'%(title(m),now) for m,now,b in Z if now!=b and now!=a.text]
    return C,M,G,[t for t in L if id(t) not in used]

def write(p, s): t=p+'.tmp'; open(t,'w',encoding='utf-8').write(s); os.replace(t,p)
def apply(C):
    E={}; bad=0
    for t,new,at in C:
        P=[]
        for f,parts in t.at:
            s=E.setdefault(f,[read(f),[]])[0]; pre=s[:parts[0][0]].rstrip().endswith('+') and t.text.startswith('{}'); post=s[parts[-1][1]:].lstrip().startswith('+') and t.text.endswith('{}'); w=new.split('{}')
            if len(w)!=len(parts)+pre+post or pre and w[0] or post and w[-1]: P=None; break      # hodnota z hry by sa ocitla na inom mieste, to treba prepísať ručne
            w=w[pre:len(w)-post]; P+=[(f,a,b,s[a]+x.replace('\\','\\\\').replace(s[a],'\\'+s[a])+s[a]) for (a,b),x in zip(parts,w)]
        if P is None: bad+=1; print('! ručne, zmenil sa počet alebo miesto {}: %s\n    bolo: %s\n    bude: %s'%(at,t.text,new)); continue
        for f,*e in P: E[f][1].append(e)
    out={}
    for f,(s,P) in E.items():
        for a,b,x in sorted(P,reverse=True): s=s[:a]+x+s[b:]
        if P: subprocess.run(['node','--check','-'],input=s.encode(),check=True); out[f]=s
    for f,s in out.items(): write(os.path.join(SRC,f),s); print('zapísané: src/'+f)      # až keď prešli všetky súbory
    return bad

def line(t, r, n):      # riadok scenára; označenie a poznámku nechá, ak v súbore už sú
    mark=r.mark if r and r.who else t.note; note=r.note if r and r.who else getattr(t,'tr','')
    return '- %d · **%s%s:** %s%s'%(n,t.who,' (%s)'%mark if mark else '',t.text,' _(%s)_'%note if note else '')
def sync(L, R):
    for m in dict.fromkeys([t.mis for t in L if t.who=='NÁZOV']+list(EXT)):      # misie a oddiely, ktoré v súbore ešte nie sú
        if any(r.head and r.head[2]==m for r in R): continue
        act=next((x.text for x in L if x.who=='KAPITOLA' and m in x.mids),'Príloha: texty mimo misií'); nm=next((t.text for t in L if t.mis==m and t.who=='NÁZOV'),EXT.get(m)); at=[i for i,r in enumerate(R) if r.act==act]
        i=at[-1]+1 if at else next((i for i,r in enumerate(R) if r.act and r.act.startswith('Príloha')),len(R)); new=[] if at else [Row('## '+act,None,act),Row('',None,act)]
        h=Row('### %s <!-- %s -->'%(nm,m),m,act); h.head=(3,nm,m); R[i:i]=new+[h,Row('',m,act),Row('',m,act)]; print('doplnená misia alebo oddiel:',nm)
    where={ id(r.t):r for r in R if r.t }; group=lambda t: 0 if t.who in TOP else 2 if t.who in SMALL else 1
    for m in dict.fromkeys(t.mis for t in L):
        I=sorted([t for t in L if t.mis==m and t.who not in ('KAPITOLA','NÁZOV')],key=group)
        for t in I:
            if id(t) in where: continue
            Q=[x for x in I if group(x)==group(t) and x.own==t.own]; i=Q.index(t); p=where[id(Q[i-1])] if i else None; nx=next((where[id(x)] for x in Q[i+1:] if id(x) in where),None); r=Row('',m,None); new=[r]
            old=next((x for x in R[R.index(p)+1:] if x.mis==m and x.who),None) if p else None
            if old and old.n and not old.t and old.who==t.who: r=old      # vetu niekto prepísal priamo v kóde: ostane na svojom mieste aj s poznámkou
            elif p or nx: i=R.index(p)+1 if p else R.index(nx); R[i:i]=new
            else: p=[x for x in R if x.mis==m and (x.head and x.head[0]==3 or x.t and not x.head and group(x.t)<=group(t))][-1]; i=R.index(p)+1; R[i:i]=[Row('',m,p.act)]+new
            r.t=t; r.act=r.act or R[R.index(r)-1].act; where[id(t)]=r; print('doplnené: %s – %s: %s'%(m,t.who,t.text))
    out=[]; n=k=0
    for r in R:
        if r.t and not r.head: n+=1; out.append(line(r.t,r,n))
        elif r.head and r.head[2] and r.mis[0]!='@': k+=1; out.append('### %d · %s <!-- %s -->'%(k,r.t.text if r.t else r.head[1],r.mis))
        elif r.head and r.head[0]==2: a=next((x.text for x in L if x.who=='KAPITOLA' and any(y.act==r.act and y.mis in x.mids for y in R if y.head)),r.head[1]); out.append('## '+a)
        elif r.who and r.n: print('vypustené, v hre už nie je: '+r.raw)
        else: out.append(r.raw)
    txt=re.sub(r'\n{3,}','\n\n','\n'.join(out)).strip('\n')+'\n'; write(MD,txt); write(BASE,base64.encodebytes(zlib.compress(txt.encode(),9)).decode()); print('scenar.md: %d textov v %d misiách'%(n,k))

def main():
    L=texts(); names={ t.who for t in L }; get=lambda p: open(p,encoding='utf-8').read() if os.path.exists(p) else ''
    def look(): R=rows(get(MD),names); return R,compare(L,rows(zlib.decompress(base64.b64decode(get(BASE))).decode(),names) if get(BASE) else R,R)      # bez kópie sa berie, že súbor nikto neupravil
    R,(C,M,G,N)=look()
    if '--apply' in sys.argv and C:
        bad=apply(C); V=[x for t,x,at in C if t.voice]; L=texts(); R,(C,M,G,N)=look(); assert len(C)==bad, 'niektoré texty sa nezapísali'
        print('prepísaných viet, ktoré treba nahrať (tools/voices_omni.py): %d'%len(V))
    for t,x,at in C: print('~ %s · %s\n    bolo: %s\n    bude: %s'%(at,t.who,t.text,x))
    for x in M: print('! '+x)
    for x in G: print('- v hre už nie je: '+x)
    for t in N: print('+ v scenári chýba: %s · %s: %s'%(t.mis,t.who,t.text))
    print('prepísané texty %d (zapíše ich --apply) · ručné body %d · v hre zmizlo %d a pribudlo %d (zosúladí --sync)'%(len(C),len(M),len(G),len(N)))
    if '--sync' in sys.argv:
        if (C or M) and '--force' not in sys.argv and get(BASE): sys.exit('Najprv zapracuj úpravy zo scenar.md; keď sú hotové, použi --sync --force (riadky s číslom sa potom prepíšu podľa hry).')
        sync(L,R)
if __name__=='__main__': main()
