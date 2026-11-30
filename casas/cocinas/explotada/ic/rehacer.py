# Reescribe los renglones de datos de los .xls de iC (hoja LEPTON) con el despiece actual, conservando el formato.
import uno, sys, os, time, subprocess, shutil
exec(open('/home/user/work/build.py').read().split('# ---- packing')[0])
F = {'NL18':'IC NEGRO LISO 18.xls','NT18':'IC NEGRO TEXTURADO 18.xls','B18':'IC BLANCO 18.xls','B15':'IC BLANCO 15.xls','F3':'IC FIBROPLUS BLANCO 3.xls'}
SRC = '/mnt/project-files/cocinas-ic-placas/'; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
p = subprocess.Popen(['soffice','--headless','--invisible','--norestore','--accept=socket,host=localhost,port=2002;urp;'])
ctx = uno.getComponentContext(); res = ctx.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', ctx)
for i in range(60):
    try: c = res.resolve('uno:socket,host=localhost,port=2002;urp;StarOffice.ComponentContext'); break
    except Exception: time.sleep(1)
desk = c.ServiceManager.createInstanceWithContext('com.sun.star.frame.Desktop', c)
from com.sun.star.beans import PropertyValue
def pv(n, v): x = PropertyValue(); x.Name = n; x.Value = v; return x
for m, f in F.items():
    ours = [r for r in rows if r['m'] == m]
    shutil.copy(SRC + f, OUT + '/' + f)
    doc = desk.loadComponentFromURL(uno.systemPathToFileUrl(OUT + '/' + f), '_blank', 0, (pv('Hidden', True),))
    sh = doc.Sheets.getByIndex(0)
    n0 = 0
    while sh.getCellByPosition(0, 5 + n0).getString() != '': n0 += 1
    assert n0 == len(ours), (f, n0, len(ours))
    for i, r in enumerate(ours):
        y = 5 + i
        sh.getCellByPosition(0, y).setValue(r['cant']); sh.getCellByPosition(1, y).setValue(r['L']); sh.getCellByPosition(2, y).setValue(r['A'])
        for j, k in enumerate(['L1', 'L2', 'A1', 'A2']):
            cell = sh.getCellByPosition(4 + j, y)
            if r[k]: cell.setValue(1)
            else: cell.setString('')
    doc.storeToURL(uno.systemPathToFileUrl(OUT + '/' + f), (pv('FilterName', 'MS Excel 97'),)); doc.close(True)
    print('ok', f, len(ours))
desk.terminate(); p.wait(timeout=30)
