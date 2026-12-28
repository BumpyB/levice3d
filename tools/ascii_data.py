#!/usr/bin/env python3
"""Prepíše dátové súbory data/*.js do čistého ASCII, obsah ostane rovnaký.

Prečo: jediný znak s diakritikou (stačí v komentári) prinúti prehliadač držať celý text súboru po 2 bajtoch na znak.
Pri 40 MB dát je to na telefóne desiatky MB navyše. V reťazcoch sa znaky zapíšu ako \\uXXXX, v komentároch bez diakritiky.
Použitie: python3 tools/ascii_data.py [súbory]   – spustiť po každom generovaní dát, zmení len súbory, ktoré to potrebujú.
"""
import glob, os, re, sys, unicodedata
TOK = re.compile(r'''"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|/\*.*?\*/|//[^\n]*''', re.S)
MAP = str.maketrans({'–': '-', '—': '-', '©': '(c)', '„': '"', '“': '"', '”': '"', '’': "'", '×': 'x', '→': '->', '°': ' st.', '±': '+-', '…': '...', '·': '.', '²': '2', '≈': '~', '≥': '>=', '≤': '<='})

def esc(m):
    s = m.group(0)
    if s.isascii(): return s
    if s[0] in '"\'':
        return ''.join(c if ord(c) < 128 else ''.join('\\u%04x' % int.from_bytes(c.encode('utf-16-be')[i:i + 2], 'big') for i in range(0, len(c.encode('utf-16-be')), 2)) for c in s)
    t = unicodedata.normalize('NFKD', s.translate(MAP))
    return ''.join(c if ord(c) < 128 else '' if unicodedata.combining(c) else '?' for c in t)

def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
    for f in sys.argv[1:] or sorted(glob.glob(os.path.join(root, '*.js'))):
        s = open(f, encoding='utf-8', newline='').read()
        if s.isascii(): continue
        o = TOK.sub(esc, s)
        if not o.isascii():
            print('PRESKOČENÉ (znak mimo reťazca a komentára):', os.path.basename(f)); continue
        with open(f + '.tmp', 'w', encoding='ascii', newline='') as h: h.write(o)
        os.replace(f + '.tmp', f); print(os.path.basename(f), len(s))

if __name__ == '__main__': main()
