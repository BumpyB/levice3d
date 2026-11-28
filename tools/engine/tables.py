# tabuľky pracovného cyklu (720° = 2 otáčky kľuky) podľa otáčok: prevzorkovanie nahrávky v uhle kľuky, priemer cyklov v pásme otáčok
import numpy as np, json, sys, base64
from scipy.signal import butter, sosfiltfilt
x=np.load(sys.argv[1]); sr=48000; tt,th=np.load(sys.argv[2]); out=sys.argv[3]
IDLE_T=float(sys.argv[4]); L=int(sys.argv[5]) if len(sys.argv)>5 else 1024
xl=sosfiltfilt(butter(6,9000,fs=sr,output='sos'),x); xl=sosfiltfilt(butter(2,25,'hp',fs=sr,output='sos'),xl)
ts=np.arange(len(x))/sr
c0=int(np.ceil(th[0]/2)); c1=int(np.floor(th[-1]/2))-1
cyc=[]; 
for c in range(c0,c1):
  g=2*c+2*np.arange(L+1)/L; tg=np.interp(g,th,tt); w=np.interp(tg[:-1],ts,xl)
  cyc.append((tg[0],120/(tg[-1]-tg[0]),w))
print('cyklov',len(cyc))
idle=[w for t0,r,w in cyc if t0<IDLE_T]; idleR=np.median([r for t0,r,w in cyc if t0<IDLE_T])
sw=[(r,w) for t0,r,w in cyc if t0>=IDLE_T]
rs=np.array([r for r,w in sw]); W=np.array([w for r,w in sw])
step=100; centers=np.arange(int(np.ceil((max(idleR,rs.min())+60)/step)*step), int(rs.max()//step*step)+1, step)
tabs=[np.mean(idle,0)]; tr=[float(idleR)]; nC=[len(idle)]
for c in centers:
  hw=step*1.2+250*max(0,(3500-c)/2000)            # pri nízkych otáčkach širšie pásmo (nahrávka nimi prechádza rýchlo)
  d=np.abs(rs-c); m=d<hw
  if not m.any(): continue
  wt=(1-d[m]/hw); tabs.append((W[m]*wt[:,None]).sum(0)/wt.sum()); tr.append(float(c)); nC.append(int(m.sum()))
T=np.array(tabs); T-=T.mean(1,keepdims=True)
cor=[np.corrcoef(T[i],T[i+1])[0,1] for i in range(len(T)-1)]
print('tabuliek',len(T),'rpm',int(tr[0]),int(tr[1]),'…',int(tr[-1]),'| cyklov na tabuľku min',min(nC),'median',int(np.median(nC)))
print('korelácia susedných: min',round(min(cor),3),'median',round(float(np.median(cor)),3))
for i in range(0,len(cor),6): print('  ',int(tr[i]),round(cor[i],3))
# čistenie: tabuľka = jeden cyklus → DFT dáva rády po 0.5; harmonické do 7 kHz, slabé pod úrovňou šumu potlačené
for i in range(len(T)):
  F=np.fft.rfft(T[i]); f1=tr[i]/120; H=np.arange(len(F)); mag=np.abs(F)
  hmax=int(7000/f1); band=mag[min(hmax,40):hmax] if hmax>60 else mag[hmax//2:hmax]
  fl=np.median(band) if len(band) else 0
  g=np.clip((mag-1.5*fl)/(mag+1e-12),0,1)**.5; g[H>hmax]=0; g[0]=0
  T[i]=np.fft.irfft(F*g,len(T[i]))
# hlasitosť: plynulá krivka podľa otáčok (nahrávka má pri šliapnutí na plyn náraz)
rms=np.sqrt((T**2).mean(1)); R=np.array(tr); tgt=np.median(rms)*(.62+.38*(R-R.min())/(R.max()-R.min())); T*=(tgt/rms)[:,None]
T/=np.abs(T).max(); T*=.97
np.save(out+'.npy',T); json.dump(tr,open(out+'.rpm.json','w'))
blk={'L':L,'rpm':[int(round(v)) for v in tr],'b64':base64.b64encode((T*32767).astype('<i2').tobytes()).decode()}
open(out,'w').write('window.LEVICE_ENGINE_M5='+json.dumps(blk,separators=(',',':'))+';'); print('b64 kB',len(blk['b64'])//1024)
