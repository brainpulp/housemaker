#!/usr/bin/env python3
# Genera la página «Cocina de Carhué: muebles» (diagrama para el carpintero + despiece) desde las medidas del modelo (escenario E, 20/11/2026).
import json, math, html, os

# ---------- medidas del modelo (cm) ----------
H_CAJ = 77.0      # alto de la caja de la mesada (de 10 a 87)
ZOC = 10.0        # zócalo
D_CAJ = 60.0      # fondo de la caja (sin frente)
MODS = [46.0, 80.0, 60.0, 93.0, 93.0, 93.0]   # columnas, desde el rincón hacia la pared de la arcada (Maxi 2/12: lavavajillas de 60, mesada hasta la arcada)
SUP = 9.0         # suplemento de rincón (Maxi 2/12: 5 cm más, para que el tacho abra sin rozar las perillas del horno)
ROWS = [36.19, 25.41, 15.40]  # paso de filas: abajo, medio, arriba (47 / 33 / 20 %)
BACHA_IDX = 1     # la columna de 80 va bajo la bacha farm
PUERTA_IDX = 0    # Maxi 25/11: la columna 1 (46) es el tacho extraíble (antes puerta con estante)
LAVA_IDX = 2      # Maxi 2/12: la columna 3 (60) es el hueco del lavavajillas integrable: sólo el panel de frente
# península
P_W, P_H, P_D = 90.0, 76.0, 64.0   # módulo de cajones (de 10 a 86)
P_FALSO = 14.0
P_ROWS = [37.2, 24.8]              # abajo, arriba (60 / 40 % de 62)
HORNO = True      # Maxi 26/11: bajo el anafe va el horno empotrado; el mueble de la península se hace en obra (fuera de este despiece)
J = 0.4           # junta entre frentes (cm), 2 mm por lado

def mm(x): return int(round(x * 10))

piezas = []  # dict: grupo, cod, pieza, cant, L, A, esp, mat, canto, nota
def add(g, pieza, cant, L, A, esp, mat, canto='', nota=''):
    piezas.append(dict(g=g, pieza=pieza, cant=cant, L=L, A=A, esp=esp, mat=mat, canto=canto, nota=nota))

ROBLE = 'Madera maciza (la pone Maxi)'; MEL18 = 'Melamina blanca 18'; MEL15 = 'Melamina blanca 15'; FIB = 'Fibroplus blanco 3'; NEG = 'Melamina negra 18'

# ---------- frentes ----------
nom_mod = lambda i: 'columna {} ({})'.format(i+1, ('%.1f' % MODS[i]).rstrip('0').rstrip('.').replace('.', ','))
for i, W in enumerate(MODS):
    w = mm(W - J)
    if i == LAVA_IDX:
        add('Frentes', f'Panel del lavavajillas, {nom_mod(i)}', 1, mm(H_CAJ - J), w, 20, ROBLE, '', 'veta vertical; se atornilla a la puerta del lavavajillas integrable (plantilla del fabricante); uñero fresado arriba')
        continue
    if i == PUERTA_IDX:
        add('Frentes', f'Frente del tacho, {nom_mod(i)}', 1, mm(H_CAJ - J), w, 20, ROBLE, '', 'veta vertical; se atornilla al bastidor del doble tacho; uñero fresado arriba')
        continue
    if i == BACHA_IDX:
        add('Frentes', f'Cajón abajo, {nom_mod(i)}', 1, w, mm(ROWS[0] - J), 20, ROBLE, '', 'uñero fresado arriba')
        add('Frentes', f'Cajón medio, {nom_mod(i)}', 1, w, mm(ROWS[1] - 5.6 - J), 20, ROBLE, '', 'bajo el frente de la bacha farm; uñero fresado')
    else:
        for r, n in zip(ROWS, ['abajo', 'medio', 'arriba']):
            add('Frentes', f'Cajón {n}, {nom_mod(i)}', 1, w, mm(r - J), 20, ROBLE, '', 'uñero fresado arriba')
add('Frentes', 'Suplemento de rincón (mesada)', 1, mm(SUP), mm(H_CAJ - J), 20, ROBLE, '', 'fijo, veta vertical, entre la península y la columna 1')
if not HORNO:
  add('Frentes', 'Frente fijo bajo el anafe (península)', 1, mm(P_W - J), mm(P_FALSO - J), 20, ROBLE, '', 'fijo; detrás va la caja del anafe y el gas')
  add('Frentes', 'Cajón arriba (península)', 1, mm(P_W - J), mm(P_ROWS[1] - J), 20, ROBLE, '', 'uñero fresado arriba')
  add('Frentes', 'Cajón de ollas abajo (península)', 1, mm(P_W - J), mm(P_ROWS[0] - J), 20, ROBLE, '', 'uñero fresado arriba')

# ---------- cajoneras (cajas del mueble) ----------
for i, W in enumerate(MODS):
    if i == LAVA_IDX: continue  # hueco libre para el lavavajillas
    t = f'Cajonera {nom_mod(i)}'
    add('Cajoneras', f'{t}: lateral', 2, mm(H_CAJ), mm(D_CAJ - .3), 18, MEL18, '1 largo (adelante)')
    add('Cajoneras', f'{t}: piso', 1, mm(W - 3.6), mm(D_CAJ - .3), 18, MEL18, '1 largo')
    add('Cajoneras', f'{t}: travesaño arriba', 2, mm(W - 3.6), 100, 18, MEL18, '1 largo')
    add('Cajoneras', f'{t}: fondo', 1, mm(W - .4), mm(H_CAJ - .4), 3, FIB, '', 'clavado y encolado atrás')
t = 'Cajonera península (90)'
if not HORNO:
  add('Cajoneras', f'{t}: lateral', 2, mm(P_H), mm(P_D - .3), 18, MEL18, '1 largo (adelante)')
  add('Cajoneras', f'{t}: piso', 1, mm(P_W - 3.6), mm(P_D - .3), 18, MEL18, '1 largo')
  add('Cajoneras', f'{t}: travesaño arriba', 2, mm(P_W - 3.6), 100, 18, MEL18, '1 largo')
  add('Cajoneras', f'{t}: fondo', 1, mm(P_W - .4), mm(P_H - .4), 3, FIB, '', 'clavado y encolado atrás')

# ---------- cajas de los cajones ----------
# ancho exterior = luz interior de la cajonera (W − 3,6) − 2,6 de guías (12,5–13 mm por lado)
def caja(nombre, ancho, fondo, alto, nota=''):
    add('Cajas de cajón', f'{nombre}: lateral', 2, fondo, alto, 15, MEL15, '1 largo (arriba)', nota)
    add('Cajas de cajón', f'{nombre}: frente y contrafrente', 2, ancho - 30, alto, 15, MEL15, '1 largo (arriba)', nota)
    add('Cajas de cajón', f'{nombre}: piso', 1, ancho, fondo, 3, FIB, '', 'clavado y encolado abajo')
FONDO_M, FONDO_P = 450, 500
for i, W in enumerate(MODS):
    a = mm(W - 3.6 - 2.6)
    if i in (PUERTA_IDX, LAVA_IDX):
        continue
    if i == BACHA_IDX:
        caja(f'Caja abajo, {nom_mod(i)}', a, FONDO_M, 240, 'recorte en U atrás para el desagüe (medir con el sifón)')
        caja(f'Caja medio, {nom_mod(i)}', a, FONDO_M, 130, 'recorte en U atrás para el desagüe (medir con el sifón)')
    else:
        for alto, n in [(240, 'abajo'), (190, 'medio'), (90, 'arriba')]:
            caja(f'Caja {n}, {nom_mod(i)}', a, FONDO_M, alto)
a = mm(P_W - 3.6 - 2.6)
if not HORNO:
  caja('Caja de ollas abajo (península)', a, FONDO_P, 240)
  caja('Caja arriba (península)', a, FONDO_P, 180)

# ---------- alacenas bajo el altillo (Maxi 2/12): 2 de 88,25 × 35 × 75, puerta que se abre hacia arriba con pistones ----------
AL_W, AL_H, AL_D = 88.25, 75.0, 35.0
for k in (1, 2):
    t = f'Alacena {k}'
    add('Alacenas', f'{t}: lateral', 2, mm(AL_H), mm(AL_D - .3), 18, MEL18, '1 largo (adelante)')
    add('Alacenas', f'{t}: techo y piso', 2, mm(AL_W - 3.6), mm(AL_D - .3), 18, MEL18, '1 largo')
    add('Alacenas', f'{t}: estante', 1, mm(AL_W - 3.8), mm(AL_D - 2.5), 18, MEL18, '1 largo')
    add('Alacenas', f'{t}: fondo', 1, mm(AL_W - .4), mm(AL_H - .4), 3, FIB, '', 'clavado y encolado atrás')
    add('Frentes', f'Puerta de la alacena {k}', 1, mm(AL_W - J), mm(AL_H - J), 20, ROBLE, '', 'abre hacia arriba: 2 bisagras cazoleta arriba y 2 pistones; uñero abajo')
add('Estante', 'Estante sobre las ventanas', 1, 3480, 300, 30, ROBLE, '', 'de la punta del living a la boca bajo el altillo, a 1,95; ménsulas ocultas (varillas embutidas en la pared); deja lugar para el perfil LED abajo')

# ---------- zócalo ----------
L_MES = sum(MODS) + SUP
add('Zócalo', 'Zócalo de la mesada (en 2 tramos)', 2, mm(L_MES / 2), 100, 18, NEG, '1 largo', 'rehundido 8 cm; va con clips a las patas')
if not HORNO: add('Zócalo', 'Zócalo de la península', 1, mm(P_W), 100, 18, NEG, '1 largo', 'rehundido 8 cm')

# ---------- frentes: tablas empalmadas (Maxi 20/11: la madera la pone Maxi, tablas de 20–25 cm de ancho como mucho) ----------
import math as _m
for p in piezas:
    if p['g'] != 'Frentes': continue
    vert = p['pieza'].startswith(('Puerta', 'Frente del tacho'))
    across = p['A'] if not vert else p['L']   # ancho a cubrir con tablas, perpendicular a la veta
    # en la puerta el largo es el alto (veta vertical): lo que se cubre con tablas es el ancho
    across = p['L'] if p['pieza'].startswith('Suplemento') else p['A']  # el suplemento va con la veta vertical: se cubre su ancho (L)
    n = max(1, _m.ceil(across / 210))
    p['tablas'] = n
    p['nota'] = (f'{n} tabla{"s" if n > 1 else ""} encolada{"s" if n > 1 else ""} de canto' if n > 1 else '1 tabla') + ('; ' + p['nota'] if p['nota'] else '')

# ---------- herrajes ----------
n_caj_m = sum(0 if i in (PUERTA_IDX, LAVA_IDX) else 2 if i == BACHA_IDX else 3 for i in range(len(MODS)))
herr = [
    ('Guías Häfele telescópicas de extracción total con cierre suave, 45 kg, 450 mm (laterales, 12,7 mm)', n_caj_m, 'par', 'mesada. En Mercado Libre, unos $29.600 el par (11/2026). Las cajas del despiece están medidas para estas guías'),
] + ([] if HORNO else [('Guías Häfele telescópicas de extracción total con cierre suave, 45 kg, 500 mm', 2, 'par', 'península')]) + [
    ('Doble tacho extraíble para módulo de 45, con guías de extracción total y cierre suave', 1, 'u', 'columna 1. Genérico unos ARS 80.000; Sueve 27 + 27 L unos ARS 238.000 (Mercado Libre, 11/2026)'),
    ('Pistones a gas de 80–100 N para puerta rebatible, con soportes', 4, 'u', '2 por alacena. En Easy, el de 100 N unos $2.430 (12/2026)'),
    ('Bisagras cazoleta para puerta rebatible hacia arriba', 4, 'u', '2 por alacena'),
    ('Varillas roscadas para ménsulas ocultas del estante', 6, 'u', 'cada ~60 cm, embutidas en la pared'),
    ('Lavavajillas integrable de 60 (panelable)', 1, 'u', 'no es de carpintería; precio a cotizar'),
    ('Patas regulables de 10 cm para zócalo', 4 * (len(MODS) - 1 + (0 if HORNO else 1)), 'u', '4 por cajonera (el lavavajillas trae las suyas)'),
    ('Clips de zócalo', 12, 'u', ''),
    ('Tornillos de unión / minifix para cajoneras', 1, 'juego', 'a criterio del carpintero'),
]

# ---------- totales por material ----------
tot = {}
for p in piezas:
    k = (p['mat'], p['esp'])
    tot[k] = tot.get(k, 0) + p['cant'] * p['L'] * p['A'] / 1e6
PLACA = {MEL18: (2.60, 1.83), MEL15: (2.60, 1.83), FIB: (2.60, 1.83), NEG: (2.60, 1.83)}  # Maxi 29/11 (Arcos): las de Easy/Egger vienen de 1,83 × 2,60
tot_rows = []
for (mat, esp), m2 in sorted(tot.items()):
    if mat in PLACA:
        a = PLACA[mat][0] * PLACA[mat][1]
        placas = math.ceil(m2 / (a * .8))
        tot_rows.append((mat, esp, round(m2, 2), f'{placas} placa{"s" if placas > 1 else ""} de {PLACA[mat][0]:.2f} × {PLACA[mat][1]:.2f}'.replace('.', ',') + ' (con 20 % de desperdicio)'))
    else:
        ml = sum(p['cant'] * p.get('tablas', 1) * p['L'] for p in piezas if p['mat'] == mat and p['esp'] == esp) / 1000 * 1.15
        tot_rows.append((mat, esp, round(m2, 2), f'unos {ml:.0f} m lineales de tabla de 21 cm de ancho cepillada (≈ 25 mm en bruto), con 15 % de despunte'.replace('.', ',')))

n_caj_total = n_caj_m + (0 if HORNO else 2)
resumen = dict(L_MES=L_MES, n_caj_m=n_caj_m, n_caj_total=n_caj_total, n_frentes=sum(p['cant'] for p in piezas if p['g'] == 'Frentes'))
json.dump(dict(piezas=piezas, herr=herr, tot=tot_rows, resumen=resumen), open(os.environ.get('DESP', '/tmp/desp') + '/data.json', 'w'), ensure_ascii=False, indent=1)
print(resumen, len(piezas))
for r in tot_rows: print(r)
