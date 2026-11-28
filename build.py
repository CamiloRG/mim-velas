"""Genera google/Codigo.gs y docs/catalog.js a partir de catalog.json."""
import json
d = json.load(open('catalog.json'))
rows = []
for p in d:
    for i, (lab, price) in enumerate(p['variants']):
        rows.append([f"{p['key']}|{i}", p['cat'], p['name'], lab, price])
t = open('google/Codigo.template.gs').read()
open('google/Codigo.gs', 'w').write(t.replace('/*CATALOGO*/[]', json.dumps(rows, ensure_ascii=False)))
open('docs/catalog.js', 'w').write('// Catálogo base (fotos, nombres y precios). Los precios y el inventario de la hoja de Google tienen prioridad.\nwindow.MIM_DATA = ' + json.dumps(d, ensure_ascii=False) + ';\n')
print(len(rows), 'variantes')
