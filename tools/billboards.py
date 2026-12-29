#!/usr/bin/env python3
"""Pripraví plagáty na bilbordy oproti Deska baru -> data/billboards.js (window.LEVICE_BILLBOARDS).

Použitie: python3 tools/billboards.py <fotka bilbordu.jpg> <plagát.jpg>
Prvý obrázok je fotka celého bilbordu, vyreže a vyrovná sa z nej len plocha plagátu; druhý je samotný plagát, po bokoch sa doplní farbou pozadia.
"""
import base64, io, os, sys
from PIL import Image
W, H = 1024, 482                                      # pomer bilbordu 5,1 x 2,4 m

def enc(im):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=86, optimize=True); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

def main():
    a = Image.open(sys.argv[1]).convert('RGB')
    a = a.transform((W, H), Image.QUAD, (16, 109, 8, 342, 524, 341, 519, 106), Image.BICUBIC)        # rohy plagátu na fotke: vľavo hore, vľavo dolu, vpravo dolu, vpravo hore
    p = Image.open(sys.argv[2]).convert('RGB'); w = round(p.height * W / H)
    b = Image.new('RGB', (w, p.height), p.getpixel((p.width - 4, 6))); b.paste(p, ((w - p.width) // 2, 0)); b = b.resize((W, H), Image.LANCZOS)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'billboards.js')
    with open(out, 'w', encoding='ascii') as f:
        f.write('/* Satiricke plagaty na bilbordoch oproti Deska baru, generuje tools/billboards.py */\nwindow.LEVICE_BILLBOARDS=["%s",\n"%s"];\n' % (enc(a), enc(b)))

main()
