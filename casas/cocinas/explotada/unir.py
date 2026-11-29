#!/usr/bin/env python3
# Arma la página única de las cocinas (Maxi 29/11/2026: «consolidar la documentación»):
# explotada + pedido a iC (pagina.html, data.json de arma.py) y la hoja para el carpintero y el despiece de cada cocina
# (plano.html, la que deja casas/arcos/cocina-muebles/armar.py). Uso: python3 unir.py <plano.html> <salida.html>
import re, sys
plano, out = sys.argv[1:3]
s = open(plano).read(); t = open(__file__.replace('unir.py', 'pagina.html')).read()
css = re.search(r'<style[^>]*>(.*?)</style>', s, re.S).group(1)
main = s[s.index('<main>') + len('<main>'):s.index('</main>')]
csv = re.search(r'const CSV=(.*?);\n', s, re.S).group(1)
assert csv.startswith('{ch:') and 'data-view="ar-despiece"' in main
t = t.replace('/*PLANO_CSS*/', css, 1).replace('<!--PLANO_MAIN-->', main, 1).replace('/*PLANO_CSV*/', csv, 1)
open(out, 'w').write(t); print('ok', len(t))
