# Poskladá hru do jedného HTML súboru (na posielanie / offline bez priečinka):
# každé <script src="…"></script> v levice-3d.html nahradí obsahom súboru
# použitie: python3 tools/bundle.py [výstup.html]   (predvolene dist/levice-3d-jeden-subor.html)
import os, re, sys
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'dist','levice-3d-jeden-subor.html')
html=open(os.path.join(root,'levice-3d.html'),encoding='utf-8').read()
def inline(m):
  src=m.group(1).split('?')[0]
  js=open(os.path.join(root,src),encoding='utf-8').read()
  assert '</script' not in js.lower(), src+' obsahuje </script>'
  return '<script>'+js+'</script>'
res, n=re.subn(r'<script src="([^"]+)"></script>', inline, html)
os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
open(out,'w',encoding='utf-8').write(res)
print(f'{n} skriptov vložených → {out} ({len(res.encode())/1e6:.1f} MB)')
