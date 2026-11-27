# zloží dlaždice z dmp_fetch.py do mozaiky a vyberie zelené pixely (vrstva „DMP 1.0 – Vysoká vegetácia“)
import numpy as np, sys
from PIL import Image
d=sys.argv[1]; N=4; T=1620
A=np.zeros((N*T,N*T,3),np.uint8)
for j in range(N):
  for i in range(N):
    A[j*T:(j+1)*T,i*T:(i+1)*T]=np.asarray(Image.open(f'{d}/t_{j}_{i}.png').convert('RGB'))
r,g,b=[A[...,k].astype(int) for k in range(3)]
np.save(d+'/veg.npy',(g>r+12)&(g>b+8))
