# stopa otáčok pre 4-valec (rády 2, 4, 6) – úprava rpm.py: python3 rpm4.py nahravka.npy out.rpm.json [min max]
# Felicia: 1350 5000 (predvolené), Zetor 7245: 1000 2600
import numpy as np, sys, json
x=np.load(sys.argv[1]); sr=48000
R0=int(sys.argv[3]) if len(sys.argv)>3 else 1350; R1=int(sys.argv[4]) if len(sys.argv)>4 else 5000
N=16384; hop=sr//100; win=np.hanning(N); fr=np.fft.rfftfreq(N,1/sr)
def spec(i): return np.abs(np.fft.rfft(x[i:i+N]*win))
orders=[2,4,6]; wts=[1,.5,.3]
def score(S,rpm):
  f0=rpm/60; s=0
  for o,w in zip(orders,wts):
    b=f0*o*N/sr; k=int(round(b)); s+=w*np.log(S[max(0,k-1):k+2].max()+1e-9)
  return s
out=[]; prev=None
for i in range(0,len(x)-N,hop):
  t=(i+N/2)/sr; S=spec(i)
  if prev is None: cands=np.arange(R0,R1,5)
  else: cands=np.arange(max(R0,prev-250),min(R1,prev+250),2)
  sc=[score(S,r) for r in cands]; r=cands[int(np.argmax(sc))]
  out.append((round(t,3),int(r))); prev=r
json.dump(out,open(sys.argv[2],'w'))
for t,r in out[::25]: print(t,r)
