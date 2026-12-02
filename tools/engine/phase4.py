# fáza kľuky pre 4-valec (rády 2 a 4) – úprava phase.py
# presná fáza kľuky: zo stopy otáčok (rpm.json) demodulácia vybraného rádu → oprava fázy → uhol kľuky θ(t) v otáčkach
import numpy as np, json, sys
from scipy.signal import butter, sosfiltfilt
x=np.load(sys.argv[1]); sr=48000; tr=json.load(open(sys.argv[2])); T0,T1=float(sys.argv[3]),float(sys.argv[4]); out=sys.argv[5]
t=np.arange(int(T0*sr),int(T1*sr))/sr; xs=x[int(T0*sr):int(T1*sr)]
tt=np.array([a for a,b in tr]); rr=np.array([b for a,b in tr],float)
from scipy.ndimage import uniform_filter1d
rr=uniform_filter1d(rr,5)
r=np.interp(t,tt,rr)
res={}
for order in [2,4]:
  ph=2*np.pi*np.cumsum(order*r/60)/sr
  for it,bw in enumerate([8,5]):
    z=xs*np.exp(-1j*ph); sos=butter(2,bw,fs=sr,output='sos'); b=sosfiltfilt(sos,z.real)+1j*sosfiltfilt(sos,z.imag)
    e=np.unwrap(np.angle(b)); ph=ph+e
  # SNR: amplitúda rádu vs. okolie (posun o ±0.5 rádu)
  amp=np.abs(b)
  zoff=xs*np.exp(-1j*(ph*(order+.5)/order)); bo=sosfiltfilt(sos,zoff.real)+1j*sosfiltfilt(sos,zoff.imag)
  snr=20*np.log10(np.median(amp)/np.median(np.abs(bo)))
  res[order]=(snr,ph); print('rad',order,'SNR ~',round(snr,1),'dB')
best=max(res,key=lambda o:res[o][0]); ph=res[best][1]; th=ph/(2*np.pi*best)
# okamžité otáčky z opravenej fázy (kontrola)
inst=np.gradient(th)*sr*60; k=sr//100
print('rad',best,'| porovnanie otáčok (stopa vs. z fázy):')
for ti in np.arange(T0+.5,T1,1.0):
  i=int((ti-T0)*sr); print(round(ti,1), int(r[i]), int(np.median(inst[i-k:i+k])))
np.save(out,np.stack([t,th]).astype(np.float64)[:, ::4])   # θ každú 4. vzorku (12 kHz) stačí na interpoláciu
print('monotónne:', bool(np.all(np.diff(th[::48])>0)))
