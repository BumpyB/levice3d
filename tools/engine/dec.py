import av, numpy as np, sys
c=av.open(sys.argv[1]); st=c.streams.audio[0]; fr=[]
for f in c.decode(st):
  a=f.to_ndarray().astype(np.float32)
  if a.ndim==2 and f.format.is_planar: a=a.mean(0)
  elif a.ndim==2: a=a.reshape(-1,f.layout.nb_channels).mean(1) if False else a.reshape(-1,len(f.layout.channels)).mean(1)
  fr.append(a.ravel())
x=np.concatenate(fr); sr=st.rate; np.save(sys.argv[2],x); print(sr,len(x)/sr,'s', 'peak',float(np.abs(x).max()))
