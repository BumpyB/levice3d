#!/usr/bin/env python3
"""Oficiálne maďarské označenia obcí a ich častí v okresoch Levice a Nové Zámky podľa prílohy nariadenia vlády SR č. 35/2023 Z. z.
(obce, v ktorých maďarská menšina tvorí najmenej 15 % obyvateľov) → data/hu-names.js.
Dvojjazyčný názov (tabule obcí, bublina s názvom) majú len tieto obce – OSM name:hu má aj obec bez práva na dvojjazyčné označenie.
  curl -L -o pril.pdf https://static.slov-lex.sk/pdf/prilohy/SK/ZZ/2023/35/20230301_5510248-2.pdf
  pdftotext -layout pril.pdf pril.txt
  python3 tools/hu_names.py pril.txt > data/hu-names.js
"""
import sys, re, json

lines = open(sys.argv[1], encoding='utf-8').read().split('\n')
item = re.compile(r'(\d+)\.\s+(.+?)(?=\s{2,}\d+\.\s|\s*$)')
obce, casti, cur = {}, {}, None
# okres Levice + okres Nové Zámky (Bardoňovo za západnou hranicou mapy)
rows = []
for okres in ('402 Levice', '404 Nové Zámky'):
    a = next(i for i, l in enumerate(lines) if re.search(r'\b' + okres + r'\b', l))
    b = next(i for i in range(a + 1, len(lines)) if re.search(r'^\s*\d{3} [A-ZÁČĎÉÍĽĹŇÓŔŠŤÚÝŽ]', lines[i]))
    rows += [re.sub(r'^\s*' + okres, lambda m: ' ' * len(m.group(0)), l) for l in lines[a:b]]
for l in rows:
    its = [(m.start(), m.group(2).strip()) for m in item.finditer(l)]
    if not its: continue
    if len(its) == 4: (_, sk), (_, hu), (_, psk), (_, phu) = its; cur = sk; obce[sk] = hu; casti[sk + '|' + psk] = phu
    elif len(its) == 2:
        if its[0][0] > 40: casti[cur + '|' + its[0][1]] = its[1][1]       # ďalšia časť tej istej obce (stĺpce vpravo)
        else: cur = its[0][1]; obce[cur] = its[1][1]
    else: sys.exit('nečakaný riadok: ' + l)
print('/* oficiálne maďarské označenia obcí a ich častí v okresoch Levice a Nové Zámky – nariadenie vlády SR č. 35/2023 Z. z., príloha (tools/hu_names.py) */')
print('window.LEVICE_HU_NAMES=' + json.dumps({'obce': obce, 'casti': casti}, ensure_ascii=False, separators=(',', ':')) + ';')
print(len(obce), 'obcí,', len(casti), 'častí', file=sys.stderr)
