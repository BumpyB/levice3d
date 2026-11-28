import numpy as np, sys, json
x=np.load(sys.argv[1]); sr=48000
N=16384; hop=sr//100; win=np.hanning(N); fr=np.fft.rfftfreq(N,1/sr)
def spec(i): return np.abs(np.fft.rfft(x[i:i+N]*win))
orders=[2.5,5,7.5,10]; wts=[1,1,.7,.5]
def score(S,rpm):
  f0=rpm/60; s=0
  for o,w in zip(orders,wts):
    b=f0*o*N/sr; k=int(round(b)); s+=w*np.log(S[max(0,k-1):k+2].max()+1e-9)
  return s
out=[]; prev=None
for i in range(0,len(x)-N,hop):
  t=(i+N/2)/sr; S=spec(i)
  if prev is None: cands=np.arange(500,9200,5)
  else: cands=np.arange(max(500,prev-250),min(9300,prev+250),2)
  sc=[score(S,r) for r in cands]; r=cands[int(np.argmax(sc))]
  # vylúč subharmonické omyly: porovnaj r a 2r
  out.append((round(t,3),int(r))); prev=r
  if t>13.5: break
json.dump(out,open(sys.argv[2],'w'))
for t,r in out[::25]: print(t,r)
