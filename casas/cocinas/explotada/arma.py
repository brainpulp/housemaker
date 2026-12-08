#!/usr/bin/env python3
# Cocinas de Arcos y Carhué: cada placa en 3D, numerada, para la vista explotada y el control del pedido de placas (Maxi 29/11/2026).
# Arma cada mueble placa por placa (laterales, piso, techo, travesaños, fondo, estantes, cajas de cajón, frentes, zócalo) con las medidas
# de los modelos (las mismas constantes de casas/arcos/cocina-muebles/gen.py y casas/carhue/cocina-muebles/gen.py), saca de la geometría
# la medida de corte de cada placa y la busca en el despiece (corte.py / gen.py) y en los archivos que se le mandan a iC Placas.
# Numeración: la de los archivos de iC. A-N4 = Arcos, archivo NEGRO LISO, fila 4; C-N1 = Carhué, mismo archivo, fila 21 (las de Carhué
# van después de las de Arcos). Cada placa física lleva además su número dentro de la fila: A-N4·2 = la 2.ª de las 4.
# Uso: python3 arma.py <arcos corte.json> <carhue data.json> <carpeta con los IC *.xls o -> <salida.json>
import json, sys, math, glob, os
from collections import OrderedDict, Counter, defaultdict

def mmr(x): return int(math.floor(x * 10 + 0.5 + 1e-7))

class K:
    def __init__(s, nombre): s.nombre = nombre; s.placas = []; s.muebles = OrderedDict(); s.fantasmas = []
    def mueble(s, mid, nombre, caja, dx=(0, 0, 0), fy=1):   # dx: hacia dónde se aleja el mueble al explotar (cm); fy: hacia dónde mira su frente (±y)
        s.muebles[mid] = dict(id=mid, nombre=nombre, caja=caja, dx=dx, fy=fy); return mid
    def p(s, m, mat, x0, x1, y0, y1, z0, z1, nombre, sub=None, rol=''):
        ext = [x1 - x0, y1 - y0, z1 - z0]
        s.placas.append(dict(m=m, mat=mat, b=[round(v, 3) for v in (x0, x1, y0, y1, z0, z1)], nombre=nombre, sub=sub, rol=rol, ext=ext))
    def fantasma(s, nombre, x0, x1, y0, y1, z0, z1, col='#888'):
        s.fantasmas.append(dict(nombre=nombre, b=[x0, x1, y0, y1, z0, z1], col=col))

# ---------- piezas comunes ----------
# cajonera: caja de W de ancho, H de alto, D de fondo (con el fibroplus de 3 atrás), apoyada en z0, contra la pared en y0 (frente hacia +y);
# si frente=-1 el frente mira a -y (la isla).
def cajonera(k, m, x0, W, z0, H, D, y0=0, frente=1, techo=False, estantes=(), vista=None, mat='NL18', nom=''):
    # y: fondo de fibroplus de 0 a 0,3; laterales y piso de 0,3 a D
    def Y(a, b): return (y0 + a, y0 + b) if frente > 0 else (y0 + D - b, y0 + D - a)
    yl = Y(.3, D)
    lad = [('izq', x0, x0 + 1.8), ('der', x0 + W - 1.8, x0 + W)]
    for lado, a, b in lad:
        mt = vista[0] if vista and vista[1] == lado else mat
        k.p(m, mt, a, b, *yl, z0, z0 + H, f'{nom}: lateral{" a la vista" if mt != mat else ""} ({lado})', rol='lateral')
    k.p(m, mat, x0 + 1.8, x0 + W - 1.8, *yl, z0, z0 + 1.8, f'{nom}: piso', rol='piso')
    if techo: k.p(m, mat, x0 + 1.8, x0 + W - 1.8, *yl, z0 + H - 1.8, z0 + H, f'{nom}: techo', rol='techo')
    else:
        k.p(m, mat, x0 + 1.8, x0 + W - 1.8, *Y(D - 10, D), z0 + H - 1.8, z0 + H, f'{nom}: travesaño de adelante', rol='trav')
        k.p(m, mat, x0 + 1.8, x0 + W - 1.8, *Y(.3, 10.3), z0 + H - 1.8, z0 + H, f'{nom}: travesaño de atrás', rol='trav')
    for ze, dd, n, fijo in estantes:   # estante: altura, cuánto más corto de fondo, nombre, fijo (entre laterales) o regulable (1 mm de luz por lado)
        h = 1.8 if fijo else 1.9
        k.p(m, mat, x0 + h, x0 + W - h, *Y(.3, D - dd), ze, ze + 1.8, f'{nom}: {n}', rol='estante')
    k.p(m, 'F3', x0 + .2, x0 + W - .2, *Y(0, .3), z0 + .2, z0 + H - .2, f'{nom}: fondo', rol='fondo')

# caja de cajón: ancho exterior a_mm, fondo f_mm, alto h_mm, espesor e (mm) de laterales/frente; piso de fibroplus abajo (o de melamina entre laterales)
def caja(k, m, sub, xc, yf, z0, a_mm, f_mm, h_mm, e, mat, frente=1, piso18=False, nom=''):
    a, f, h, t = a_mm / 10, f_mm / 10, h_mm / 10, e / 10
    xa, xb = xc - a / 2, xc + a / 2
    def Y(p, q): return (yf - q, yf - p) if frente > 0 else (yf + p, yf + q)   # yf = cara delantera de la caja; p, q medidos hacia atrás
    zb = z0 + (1.8 if piso18 else .3)
    k.p(m, mat, xa, xa + t, *Y(0, f), zb, zb + h, f'{nom}: lateral (izq)', sub, 'lateral')
    k.p(m, mat, xb - t, xb, *Y(0, f), zb, zb + h, f'{nom}: lateral (der)', sub, 'lateral')
    k.p(m, mat, xa + t, xb - t, *Y(0, t), zb, zb + h, f'{nom}: frente', sub, 'frente-caja')
    k.p(m, mat, xa + t, xb - t, *Y(f - t, f), zb, zb + h, f'{nom}: contrafrente', sub, 'frente-caja')
    # piso de melamina (extraíble de basura): gen.py lo pide del ancho y el fondo exteriores de la caja (864 × 450), así que va abajo de los
    # laterales y del frente, no entre ellos (la nota del despiece dice «entre los laterales»: no entra; ver notas)
    if piso18: k.p(m, mat, xa, xb, *Y(0, f), z0, z0 + 1.8, f'{nom}: piso (melamina 18, abajo de los laterales)', sub, 'piso')
    else: k.p(m, 'F3', xa, xb, *Y(0, f), z0, z0 + .3, f'{nom}: piso', sub, 'piso')

def fr(k, m, mat, x0, x1, y0, z0, z1, nombre, esp=2.0, frente=1, sub=None):
    y = (y0, y0 + esp) if frente > 0 else (y0 - esp, y0)
    k.p(m, mat, x0 + .2, x1 - .2, *y, z0 + .2, z1 - .2, nombre, sub, 'frente')

# =================== ARCOS ===================
def arcos():
    k = K('Arcos')
    H_CAJ, ZOC, D_CAJ = 77.0, 10.0, 60.0
    MODS = [92.625] * 4; BAND = 17.0; PUERTA_IDX, TACHO_IDX = 2, 1
    ROWS = [36.19, 25.41, 15.40]
    COL_W, COL_D, COL_H = 60.0, 62.0, 228.0
    HEL_W, HUECO = 80.0, 82.0
    ALH_W, ALH_D, ALH_H, ALH_Z = 81.5, 62.0, 33.0, 195.0
    AL_D, AL_H, AL_Z = 35.0, 78.0, 150.0
    AL_P = [89.375] * 4; AL_BAND = 30.0
    IB = 180.0  # bloque de la isla (Maxi 29/11: 1,60 → 2,20 → 2,00 → 1,80, se achica del lado del jardín)
    I_W, I_H, I_D = (IB - 8) / 2, 76.0, 64.0; I_ROWS = [35.72, 25.08, 15.20]
    PET = 'PET'
    # x: desde la pared del depósito (este) hacia el ventanal; y: desde la medianera sur hacia el estar; z: desde el piso de la cocina
    k.fantasma('heladera 0,80 × 1,90', 1, 81, 0, 70, 0, 190, '#3a3d42')
    k.fantasma('horno', 84, 140, 3, 59, 81, 138, '#555')
    k.fantasma('mesada de piedra (no va en el pedido)', 142, 529.5, 0, 62, 87, 90, '#2b2b2b')
    k.fantasma('pared de inox (no va en el pedido)', 142, 529.5, -0.15, 0, 90, 150, '#9aa0a6')
    x_col = HUECO; x_mes = x_col + COL_W
    # --- columna del horno
    m = k.mueble('col', 'Columna del horno (0,60)', [x_col, x_col + COL_W, 0, COL_D, 0, COL_H], (-60, 30, 0))
    cajonera(k, m, x_col, COL_W, ZOC, COL_H - ZOC, COL_D - 2, techo=True, vista=('NT18', 'der'), nom='Columna del horno',
             estantes=[(79 - 1.8, 0, 'estante fijo bajo el horno', True), (140, 0, 'estante fijo sobre el horno', True)])
    # los estantes fijos de la columna son de fondo completo (D-0,3): gen.py los pide de COL_D-2-0,3
    xc = x_col + COL_W / 2
    caja(k, m, 'col-c1', xc, COL_D - 2 - 1, ZOC + 3, mmr(COL_W - 3.6 - 2.6), 450, 280, 18, 'B18', nom='Caja abajo, columna del horno')
    caja(k, m, 'col-c2', xc, COL_D - 2 - 1, ZOC + 41 + 3, mmr(COL_W - 3.6 - 2.6), 450, 180, 18, 'B18', nom='Caja arriba, columna del horno')
    fr(k, m, 'NT18', x_col, x_col + COL_W, COL_D - 2, ZOC, ZOC + 41, 'Columna del horno: frente del cajón de abajo', 1.8, sub='col-c1')
    fr(k, m, 'NT18', x_col, x_col + COL_W, COL_D - 2, ZOC + 41, ZOC + 69, 'Columna del horno: frente del cajón de arriba', 1.8, sub='col-c2')
    fr(k, m, 'NT18', x_col, x_col + COL_W, COL_D - 2, 142, COL_H, 'Columna del horno: puerta de arriba', 1.8)
    # --- alacena sobre la heladera
    m = k.mueble('alh', 'Alacena sobre la heladera', [.5, .5 + ALH_W, 0, ALH_D, ALH_Z, ALH_Z + ALH_H], (-60, 30, 40))
    cajonera(k, m, .5, ALH_W, ALH_Z, ALH_H, ALH_D - 2, techo=True, nom='Alacena sobre la heladera')
    fr(k, m, 'NT18', .5, .5 + ALH_W, ALH_D - 2, ALH_Z, ALH_Z + ALH_H, 'Alacena sobre la heladera: puerta', 1.8)
    # --- mesada: 4 columnas + bandejero
    xs = [x_mes]
    for W in MODS: xs.append(xs[-1] + W)
    for i, W in enumerate(MODS):
        x0 = xs[i]; mid = f'm{i+1}'
        m = k.mueble(mid, f'Mesada, columna {i+1}' + (' (bacha)' if i == PUERTA_IDX else ' (basura)' if i == TACHO_IDX else ''), [x0, x0 + W, 0, D_CAJ + 2, 0, ZOC + H_CAJ], (-40 + 25 * i, 60, 0))
        est = [(ZOC + 36, 2.5, 'estante', False)] if i == PUERTA_IDX else []
        cajonera(k, m, x0, W, ZOC, H_CAJ, D_CAJ, estantes=est, nom=f'Mesada, columna {i+1}')
        xc = x0 + W / 2; a = mmr(W - 3.6 - 2.6)
        if i == PUERTA_IDX:
            fr(k, m, PET, x0, x0 + W / 2, D_CAJ, ZOC, ZOC + H_CAJ, f'Puerta izq., columna {i+1} (bacha)')
            fr(k, m, PET, x0 + W / 2, x0 + W, D_CAJ, ZOC, ZOC + H_CAJ, f'Puerta der., columna {i+1} (bacha)')
            continue
        if i == TACHO_IDX:
            caja(k, m, f'{mid}-c1', xc, D_CAJ - 1, ZOC + 4, a, 450, 180, 18, 'B18', piso18=True, nom=f'Extraíble de basura, columna {i+1}')
            caja(k, m, f'{mid}-c2', xc, D_CAJ - 1, ZOC + ROWS[0] + ROWS[1] + 3, a, 450, 90, 18, 'B18', nom=f'Caja arriba, columna {i+1}')
            fr(k, m, PET, x0, x0 + W, D_CAJ, ZOC, ZOC + ROWS[0] + ROWS[1], f'Extraíble de basura, columna {i+1}: frente', sub=f'{mid}-c1')
            fr(k, m, PET, x0, x0 + W, D_CAJ, ZOC + ROWS[0] + ROWS[1], ZOC + H_CAJ, f'Cajón arriba, columna {i+1}: frente', sub=f'{mid}-c2')
            continue
        z = ZOC
        for r, n, alto in zip(ROWS, ['abajo', 'medio', 'arriba'], [240, 190, 90]):
            caja(k, m, f'{mid}-{n}', xc, D_CAJ - 1, z + 3, a, 450, alto, 18, 'B18', nom=f'Caja {n}, columna {i+1}')
            fr(k, m, PET, x0, x0 + W, D_CAJ, z, z + r, f'Cajón {n}, columna {i+1}: frente', sub=f'{mid}-{n}'); z += r
    x0 = xs[-1]
    m = k.mueble('mb', 'Mesada, bandejero de 0,17', [x0, x0 + BAND, 0, D_CAJ + 2, 0, ZOC + H_CAJ], (70, 60, 0))
    cajonera(k, m, x0, BAND, ZOC, H_CAJ, D_CAJ, vista=(PET, 'der'), nom='Mesada, bandejero')
    fr(k, m, 'NL18', x0, x0 + BAND, D_CAJ, ZOC, ZOC + H_CAJ, 'Bandejero bajo mesada: frente', 1.8)
    # el lateral a la vista del bandejero es de petiribí de 20 (lo hace el carpintero): se corrige el espesor
    for p in k.placas:
        if p['m'] == 'mb' and p['mat'] == PET and p['rol'] == 'lateral':
            p['b'][0] = round(x0 + BAND - 2.0, 3); p['ext'][0] = 2.0
    # --- zócalo de la mesada y la columna
    m = k.mueble('zoc', 'Zócalo de la mesada y la columna', [x_col, xs[-1] + BAND, 0, 62, 0, 10], (0, 90, -25))
    Lz = (sum(MODS) + BAND + COL_W) / 2
    k.p(m, 'NL18', x_col, x_col + Lz, 52 - 1.8, 52, 0, 10, 'Zócalo, tramo 1')
    k.p(m, 'NL18', x_col + Lz, x_col + 2 * Lz, 52 - 1.8, 52, 0, 10, 'Zócalo, tramo 2')
    # --- estante de pared de petiribí
    m = k.mueble('est', 'Estante de pared (petiribí)', [x_mes, xs[-1] + BAND, 0, 15, 130, 132], (0, 30, 15))
    k.p(m, PET, x_mes, xs[-1] + BAND, 0, 15, 130, 132, 'Estante de pared de 3,875')
    # --- alacenas altas: 4 de 89,375 + bandejero de 30
    xa = x_mes
    for j, W in enumerate(AL_P):
        m = k.mueble(f'a{j+1}', f'Alacena alta {j+1}', [xa, xa + W, 0, AL_D, AL_Z, AL_Z + AL_H], (-40 + 25 * j, 30, 60))
        cajonera(k, m, xa, W, AL_Z, AL_H, AL_D - 2, techo=True, estantes=[(AL_Z + 38, 2.5, 'estante', False)], nom=f'Alacena alta {j+1}')
        fr(k, m, 'NT18', xa, xa + W, AL_D - 2, AL_Z, AL_Z + AL_H, f'Alacena alta {j+1}: puerta', 1.8)
        xa += W
    m = k.mueble('ab', 'Alacena alta, bandejero de 0,30', [xa, xa + AL_BAND, 0, AL_D, AL_Z, AL_Z + AL_H], (70, 30, 60))
    cajonera(k, m, xa, AL_BAND, AL_Z, AL_H, AL_D - 2, techo=True, vista=('NT18', 'der'), nom='Alacena alta, bandejero')
    fr(k, m, 'NT18', xa, xa + AL_BAND, AL_D - 2, AL_Z, AL_Z + AL_H, 'Alacena alta, bandejero: frente', 1.8)
    # --- isla: bloque de IB (1,80) × 0,70 con 2 columnas de cajones de 0,86 (Maxi 29/11: 1,60 con 0,76 → 2,20 con 1,06 → 2,00 → 1,80); los cajones miran a la mesada (−y)
    v0 = 167.0
    k.fantasma('chapa del bloque de la isla (no va en el pedido)', 76.5, 80.5, v0, v0 + 70, 0, 90, '#5b6068')
    xb = 76.5 + IB
    k.fantasma('chapa del bloque de la isla', xb - 4, xb, v0, v0 + 70, 0, 90, '#5b6068')
    k.fantasma('tapa de piedra del bloque', 76.5, xb, v0, v0 + 70, 87, 90, '#2b2b2b')
    k.fantasma('mesa de madera (no va en el pedido)', 76.5, 376.5, v0 + 70, v0 + 120, 72, 75, '#6e4a2e')
    k.fantasma('mesa de madera', xb, 376.5, v0, v0 + 70, 72, 75, '#6e4a2e')
    for j in range(2):
        x0 = 80.5 + j * I_W; mid = f'i{j+1}'
        m = k.mueble(mid, f'Isla, columna {j+1}', [x0, x0 + I_W, v0, v0 + 2 + I_D, 0, ZOC + I_H], (-30 + 60 * j, 110, 0), fy=-1)
        cajonera(k, m, x0, I_W, ZOC, I_H, I_D, y0=v0 + 2, frente=-1, nom=f'Isla, columna {j+1}')
        xc = x0 + I_W / 2; a = mmr(I_W - 3.6 - 2.6); z = ZOC
        for r, n, alto in zip(I_ROWS, ['abajo', 'medio', 'arriba'], [240, 180, 90]):
            caja(k, m, f'{mid}-{n}', xc, v0 + 2 + 1, z + 3, a, 500, alto, 18, 'B18', frente=-1, nom=f'Caja {n}, isla columna {j+1}')
            fr(k, m, PET, x0, x0 + I_W, v0 + 2, z, z + r, f'Isla: cajón {n}, columna {j+1}: frente', frente=-1, sub=f'{mid}-{n}'); z += r
    m = k.mueble('zi', 'Zócalo de la isla', [80.5, xb - 4, v0, v0 + 70, 0, 10], (0, 150, -25), fy=-1)
    k.p(m, 'NL18', 80.5, 80.5 + 2 * I_W, v0 + 2 + 8, v0 + 2 + 8 + 1.8, 0, 10, 'Zócalo de la isla')
    return k

# =================== CARHUÉ ===================
def carhue():
    # Maxi 2-4/12: lavavajillas de 60 (sólo el panel), bacha en la columna de 80, mesada hasta la arcada, escalón existente de 12 (sin zócalo),
    # suplemento de rincón de 9 y 2 alacenas bajo el altillo. Mismas constantes que casas/carhue/cocina-muebles/gen.py.
    k = K('Carhué')
    H_CAJ, ZOC, D_CAJ = 75.0, 12.0, 60.0
    MODS = [46.0, 60.0, 80.0, 93.0, 93.0, 93.0]; SUP = 9.0
    ROWS = [35.25, 24.75, 15.0]; BACHA_IDX, PUERTA_IDX, LAVA_IDX = 2, 0, 1
    MAD = 'MAD'
    # x: desde el rincón de la península a lo largo de la pared de las ventanas; y: desde la pared; z: desde el piso
    CIEGO = 75.5 - SUP
    k.fantasma('península con el horno (se hace en obra, fuera del pedido)', 0, 70, 62, 222, 0, 90, '#3b3f45')
    k.fantasma('rincón ciego tapado por la península (sin muebles)', 0, CIEGO, 0, 62, ZOC, ZOC + H_CAJ, '#cfd3d6')
    k.fantasma('escalón existente', 0, CIEGO + SUP + sum(MODS), 0, 62, 0, ZOC, '#b9b2a6')
    L = sum(MODS)
    k.fantasma('mesada de hierro (no va en el pedido)', 0, CIEGO + SUP + L, 0, 62, ZOC + H_CAJ, 90, '#2b2b2b')
    xs = [CIEGO + SUP]
    for W in MODS: xs.append(xs[-1] + W)
    m = k.mueble('sup', 'Suplemento de rincón (madera)', [CIEGO, CIEGO + SUP, 0, 62, ZOC, ZOC + H_CAJ], (-60, 60, 0))
    fr(k, m, MAD, CIEGO, CIEGO + SUP + .4, D_CAJ, ZOC, ZOC + H_CAJ, 'Suplemento de rincón (madera de Maxi)')
    for i, W in enumerate(MODS):
        x0 = xs[i]; mid = f'm{i+1}'
        nom = f'columna {i+1} ({("%.2f" % W).rstrip("0").rstrip(".").replace(".", ",")})'
        tipo = ' (tacho)' if i == PUERTA_IDX else ' (bacha)' if i == BACHA_IDX else ' (lavavajillas)' if i == LAVA_IDX else ''
        m = k.mueble(mid, f'Mesada, {nom}' + tipo, [x0, x0 + W, 0, D_CAJ + 2, ZOC, ZOC + H_CAJ], (-50 + 25 * i, 60, 0))
        if i == LAVA_IDX:
            k.fantasma('lavavajillas integrable de 60 (no es de carpintería)', x0 + .5, x0 + W - .5, 2, 57, ZOC, ZOC + H_CAJ - 1, '#9aa0a6')
            fr(k, m, MAD, x0, x0 + W, D_CAJ, ZOC, ZOC + H_CAJ, f'Panel del lavavajillas, {nom}'); continue
        cajonera(k, m, x0, W, ZOC, H_CAJ, D_CAJ, mat='B18', nom=f'Mesada, {nom}')
        xc = x0 + W / 2; a = mmr(W - 3.6 - 2.6)
        if i == PUERTA_IDX:
            k.fantasma('doble tacho extraíble (herraje)', x0 + 3, x0 + W - 3, 5, 55, ZOC + 4, ZOC + 60, '#777')
            fr(k, m, MAD, x0, x0 + W, D_CAJ, ZOC, ZOC + H_CAJ, f'Frente del tacho, {nom}'); continue
        if i == BACHA_IDX:
            caja(k, m, f'{mid}-abajo', xc, D_CAJ - 1, ZOC + 3, a, 450, 240, 15, 'B15', nom=f'Caja abajo, {nom}')
            caja(k, m, f'{mid}-medio', xc, D_CAJ - 1, ZOC + ROWS[0] + 2, a, 450, 130, 15, 'B15', nom=f'Caja medio, {nom}')
            fr(k, m, MAD, x0, x0 + W, D_CAJ, ZOC, ZOC + ROWS[0], f'Cajón abajo, {nom}: frente', sub=f'{mid}-abajo')
            fr(k, m, MAD, x0, x0 + W, D_CAJ, ZOC + ROWS[0], ZOC + ROWS[0] + ROWS[1] - 5.6, f'Cajón medio, {nom}: frente', sub=f'{mid}-medio')
            k.fantasma('bacha farm (su frente tapa el resto)', x0 + 1, x0 + W - 1, 10, 62, ZOC + ROWS[0] + ROWS[1] - 5.6, 90, '#e8e6e0')
            continue
        z = ZOC
        for r, n, alto in zip(ROWS, ['abajo', 'medio', 'arriba'], [240, 190, 90]):
            caja(k, m, f'{mid}-{n}', xc, D_CAJ - 1, z + 3, a, 450, alto, 15, 'B15', nom=f'Caja {n}, {nom}')
            fr(k, m, MAD, x0, x0 + W, D_CAJ, z, z + r, f'Cajón {n}, {nom}: frente', sub=f'{mid}-{n}'); z += r
    # alacenas bajo el altillo: del lado de la arcada, de 1,50 a 2,25, 35 de fondo, puerta que abre hacia arriba
    AL_W, AL_H, AL_D = 88.24, 75.0, 35.0   # 88,25 en el modelo: 0,1 mm menos para que las medidas de corte redondeen como el despiece (gen.py)
    xa = CIEGO + SUP + L - 2 * AL_W
    for j in range(2):
        x0 = xa + j * AL_W; mid = f'al{j+1}'
        m = k.mueble(mid, f'Alacena {j+1}', [x0, x0 + AL_W, 0, AL_D + 2, 150, 150 + AL_H], (20 + 30 * j, 50, 60))
        cajonera(k, m, x0, AL_W, 150, AL_H, AL_D, techo=True, estantes=[(150 + 36, 2.2, 'estante', False)], mat='B18', nom=f'Alacena {j+1}')
        fr(k, m, MAD, x0, x0 + AL_W, AL_D, 150, 150 + AL_H, f'Puerta de la alacena {j+1}')
    return k

# =================== el pedido (filas del despiece / de iC) ===================
CODE = {'NL18': 'N', 'NT18': 'T', 'B18': 'B', 'B15': 'C', 'F3': 'F'}
ARCH = {'NL18': 'IC NEGRO LISO 18.xls', 'NT18': 'IC NEGRO TEXTURADO 18.xls', 'B18': 'IC BLANCO 18.xls', 'B15': 'IC BLANCO 15.xls', 'F3': 'IC FIBROPLUS BLANCO 3.xls'}
NOMBRE = {'NL18': 'Melamina negra lisa 18', 'NT18': 'Melamina negra texturada 18 (con veta)', 'B18': 'Melamina blanca 18', 'B15': 'Melamina blanca 15',
          'F3': 'Fibroplus blanco 3', 'PET': 'Petiribí macizo (carpintero, no va a iC)', 'MAD': 'Madera maciza (la pone Maxi, no va a iC)'}
ESP = {'NL18': 18, 'NT18': 18, 'B18': 18, 'B15': 15, 'F3': 3}

def filas_arcos(cj):
    mp = {'Melamina negra lisa 18 mm': 'NL18', 'Melamina negra texturada 18 mm': 'NT18', 'Melamina blanca 18 mm': 'B18', 'Fibroplus 3 mm blanco': 'F3'}
    return [dict(k='A', id='A-' + f['id'], mat=mp[f['color']], cant=f['cant'], L=f['L'], A=f['A'], esp=f['esp'],
                 cantos=[x for x in ('L1', 'L2', 'A1', 'A2') if f[x]], desc=f['desc']) for f in cj['filas']]

def filas_carhue(cd):   # mismo agrupado que la planilla del 26/11 (cocinas-ic-placas): sin la península
    mp = {'Melamina blanca 18': 'B18', 'Melamina blanca 15': 'B15', 'Fibroplus blanco 3': 'F3', 'Melamina negra 18': 'NL18'}
    g = OrderedDict()
    for p in cd['piezas']:
        if p['mat'] not in mp or 'península' in p['pieza']: continue
        m = mp[p['mat']]; L, A = p['L'], p['A']; ls = ['L1'] if p['canto'].lower().startswith('1 largo') else []
        if L < A: L, A = A, L; ls = ['A1'] if ls else []
        key = (m, L, A, p['esp'], tuple(ls)); e = g.setdefault(key, dict(cant=0, n=[])); e['cant'] += p['cant']; e['n'].append(p['pieza'])
    out = []; cnt = Counter(); orden = list(CODE)
    for key in sorted(g, key=lambda k: (orden.index(k[0]), -k[1], -k[2])):
        m, L, A, esp, ls = key; cnt[m] += 1
        out.append(dict(k='C', id=f'C-{CODE[m]}{cnt[m]}', mat=m, cant=g[key]['cant'], L=L, A=A, esp=esp, cantos=list(ls), desc='; '.join(OrderedDict.fromkeys(g[key]['n']))))
    return out

def leer_ic(carpeta):
    import xlrd
    out = {}
    for m, f in ARCH.items():
        s = xlrd.open_workbook(os.path.join(carpeta, f)).sheet_by_index(0); fl = []
        for r in range(5, s.nrows):
            v = [s.cell_value(r, c) for c in range(s.ncols)]
            if v[0] == '': continue
            fl.append(dict(fila=len(fl) + 1, renglon=r + 1, cant=int(v[0]), L=int(v[1]), A=int(v[2]),
                           cantos=[n for n, x in zip(('L1', 'L2', 'A1', 'A2'), v[4:8]) if x], veta=v[15]))
        out[m] = fl
    return out

# ---------- control ----------
def control(k, filas, pre):
    nots = []
    # 1) medida de corte de cada placa, desde su caja 3D
    for p in k.placas:
        e = sorted(((mmr(v), ax) for ax, v in enumerate(p['ext'])), reverse=True)
        p['esp_mm'] = e[2][0]; p['L'], p['A'] = e[0][0], e[1][0]; p['eje_fino'] = e[2][1]
        if p['mat'] == 'NT18':   # texturada: el largo de la fila es el sentido de la veta = el vertical (z)
            vz = mmr(p['ext'][2]); otro = p['L'] if p['A'] == vz else p['A']
            p['L'], p['A'] = vz, otro
    # 2) cada placa contra su fila
    cola = defaultdict(list)
    for f in filas:
        f['asig'] = []
        cola[(f['mat'], f['L'], f['A'])].append(f)
        if f['mat'] != 'NT18': cola[(f['mat'], f['A'], f['L'])].append(f)
    sin = []
    for p in k.placas:
        if p['mat'] not in CODE: p['id'] = None; continue
        if p['esp_mm'] != ESP[p['mat']]: nots.append(f'{pre}: espesor de «{p["nombre"]}» = {p["esp_mm"]} mm')
        cand = [f for f in cola[(p['mat'], p['L'], p['A'])] if len(f['asig']) < f['cant']]
        if not cand: p['id'] = None; sin.append(p); continue
        f = cand[0]; f['asig'].append(p); p['fila'] = f['id']; p['id'] = f"{f['id']}·{len(f['asig'])}"
    for p in sin: nots.append(f'FALTA EN EL PEDIDO: {pre} {NOMBRE[p["mat"]]} {p["L"]}×{p["A"]} («{p["nombre"]}»)')
    for f in filas:
        if len(f['asig']) != f['cant']: nots.append(f'SOBRA EN EL PEDIDO: {f["id"]} pide {f["cant"]} y el modelo tiene {len(f["asig"])} ({f["L"]}×{f["A"]})')
    # 3) choques entre placas (dos placas en el mismo lugar)
    pl = [p for p in k.placas]
    for i in range(len(pl)):
        for j in range(i + 1, len(pl)):
            a, b = pl[i]['b'], pl[j]['b']
            ov = [min(a[2*t+1], b[2*t+1]) - max(a[2*t], b[2*t]) for t in range(3)]
            if all(o > .05 for o in ov): nots.append(f'{pre}: se pisan «{pl[i]["nombre"]}» y «{pl[j]["nombre"]}» ({ov[0]:.1f}×{ov[1]:.1f}×{ov[2]:.1f} cm)')
    return nots

def main():
    cj, cd, carpeta, salida = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3], sys.argv[4]
    A, C = arcos(), carhue()
    fa, fc = filas_arcos(cj), filas_carhue(cd)
    notas = control(A, fa, 'Arcos') + control(C, fc, 'Carhué')
    # 4) el pedido a iC: mismas filas, en el mismo orden (Arcos primero, Carhué después)
    ic = leer_ic(carpeta) if carpeta != '-' else None
    if ic:
        for m in CODE:
            nuestras = [f for f in fa + fc if f['mat'] == m]
            if len(nuestras) != len(ic[m]): notas.append(f'iC {ARCH[m]}: {len(ic[m])} filas y el despiece tiene {len(nuestras)}')
            for f, g in zip(nuestras, ic[m]):
                f['ic'] = dict(archivo=ARCH[m], fila=g['fila'], renglon=g['renglon'])
                if (f['cant'], f['L'], f['A'], sorted(f['cantos'])) != (g['cant'], g['L'], g['A'], sorted(g['cantos'])):
                    notas.append(f'iC {ARCH[m]} fila {g["fila"]}: {g["cant"]}× {g["L"]}×{g["A"]} cantos {g["cantos"]}; el despiece ({f["id"]}) dice {f["cant"]}× {f["L"]}×{f["A"]} cantos {f["cantos"]}')
                if m == 'NT18' and 'VETA' not in str(g['veta']).upper(): notas.append(f'iC {ARCH[m]} fila {g["fila"]}: sin el sentido de la veta')
    def kit(k, filas):
        return dict(nombre=k.nombre, muebles=list(k.muebles.values()), fantasmas=k.fantasmas,
                    placas=[{x: p[x] for x in ('m', 'mat', 'b', 'nombre', 'sub', 'rol', 'id', 'L', 'A', 'esp_mm', 'eje_fino') if x in p} | {'fila': p.get('fila')} for p in k.placas],
                    filas=[{x: f[x] for x in ('id', 'mat', 'cant', 'L', 'A', 'esp', 'cantos', 'desc')} | {'en_modelo': len(f['asig']), 'ic': f.get('ic')} for f in filas])
    out = dict(fecha=os.environ.get('FECHA', ''), nombres=NOMBRE, archivos=ARCH, notas=notas, cocinas=[kit(A, fa), kit(C, fc)])
    json.dump(out, open(salida, 'w'), ensure_ascii=False)
    for k, f in ((A, fa), (C, fc)):
        n = sum(1 for p in k.placas if p['mat'] in CODE)
        print(f'{k.nombre}: {n} placas del pedido en el modelo, {sum(x["cant"] for x in f)} en el despiece; {sum(1 for p in k.placas if p["mat"] not in CODE)} de madera maciza')
    print(f'{len(notas)} observaciones'); [print(' -', x) for x in notas]

if __name__ == '__main__': main()
