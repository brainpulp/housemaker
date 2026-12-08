import json,re,math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon,Rectangle,FancyBboxPatch
from matplotlib import font_manager
for f in font_manager.findSystemFonts():
    if 'Inter' in f: font_manager.fontManager.addfont(f)
plt.rcParams['font.family']='Inter';plt.rcParams['font.size']=9
INK='#1d1d1b';MAD='#c9a46a';MADO='#a8834a';VID='#cfe3ea';GU='#8a6a3a';ACC='#b5532c'
D={q['id']:q for q in json.load(open('/tmp/desp4.json'))}
G=json.load(open('/tmp/geo4.json'))
def mmv(s): return int(s.replace('.','').split()[0])
def glass(id_):
    m=re.search(r'Laminado 3\+3 de ([\d.]+) × ([\d.]+) mm',D[id_]['info']['fn']);return mmv(m.group(1)),mmv(m.group(2))
LUG={'VJ1':'dormitorio secundario','VJ2':'baño','VJ3':'dormitorio principal','VJ4':'estudio'}
def ventana(w):
    cab=mmv(D[w+'-CAB']['info']['med']);par=mmv(D[w+'-PI']['info']['med'])
    ta=mmv(D[w+'-HE-TA']['info']['med']);mi=mmv(D[w+'-HE-MI']['info']['med']);gu=mmv(D[w+'-GU']['info']['med'].replace(' × 6',''))
    gw,gh=glass(w+'-HEv');tm=w+'-TM' in D
    r=dict(w=w,cab=cab,par=par,ta=ta,mi=mi,gu=gu,gw=gw,gh=gh,tm=tm)
    if tm:
        r['tml']=mmv(D[w+'-TM']['info']['med']);l=D[w+'-LFE']['info']['med'];a,b=re.findall(r'[\d.]+',l)[:2];r['lfh']=mmv(a);r['lfv']=mmv(b)
        gz=G[w+'-TM'][0];r['tmz']=round((gz[1]+gz[4])/2*10-G[w+'-UMB'][0][1]*10)  # eje del travesaño desde abajo del umbral (mm)
    return r
# ---------- isometric exploded ----------
C30=math.cos(math.pi/6);S30=.5
def iso(x,y,z):return (x-y)*C30,(x+y)*S30+z
def caja(ax,x0,y0,z0,dx,dy,dz,col,ec=INK,lw=.5,alpha=1):
    P=[(x0,y0,z0),(x0+dx,y0,z0),(x0+dx,y0+dy,z0),(x0,y0+dy,z0),(x0,y0,z0+dz),(x0+dx,y0,z0+dz),(x0+dx,y0+dy,z0+dz),(x0,y0+dy,z0+dz)]
    Q=[iso(*p) for p in P]
    import matplotlib.colors as mc
    c=mc.to_rgb(col)
    def sh(f):return tuple(min(1,max(0,v*f)) for v in c)
    for idx,f in (([4,5,6,7],1.08),([0,1,5,4],.9),([1,2,6,5],.75)):  # arriba, frente (y=y0), costado x+
        ax.add_patch(Polygon([Q[i] for i in idx],closed=True,fc=sh(f),ec=ec,lw=lw,alpha=alpha,joinstyle='round'))
def dibujar(ax,B,lab_side):
    B=sorted(B,key=lambda b:-(b[1]+b[4]/2)+(b[0]+b[3]/2)*1e-4)
    for b in B:caja(ax,*b[:6],b[6])
    # rótulos: a la izquierda o derecha según el lado de la pieza, ordenados en vertical para que las líneas no se crucen
    L=[];R=[]
    xs=[iso(b[0]+b[3]/2,b[1]+b[4]/2,b[2]+b[5]/2)[0] for b in B if b[7]];cx=(min(xs)+max(xs))/2 if xs else 0
    for b in B:
        if not b[7]:continue
        u,vv=iso(b[0]+b[3]/2,b[1]+b[4]/2,b[2]+b[5]/2);(L if u<cx else R).append((vv,u,b[7]))
    allu=[iso(*p)[0] for b in B for p in ((b[0],b[1],b[2]),(b[0]+b[3],b[1]+b[4],b[2]+b[5]),(b[0],b[1]+b[4],b[2]),(b[0]+b[3],b[1],b[2]))]
    allv=[iso(*p)[1] for b in B for p in ((b[0],b[1],b[2]),(b[0]+b[3],b[1]+b[4],b[2]+b[5]))]
    umin,umax=min(allu),max(allu);vmin,vmax=min(allv),max(allv)
    for grp,xt,ha in ((L,umin-250,'right'),(R,umax+250,'left')):
        grp.sort();n=len(grp)
        for k,(vv,u,t) in enumerate(grp):
            yt=vmin+(vmax-vmin)*(k+.5)/max(n,1)
            ax.plot([u,xt+(40 if ha=='right' else -40)],[vv,yt],c=ACC,lw=.6);ax.plot([u],[vv],'o',ms=2.2,c=ACC)
            ax.text(xt,yt,t,ha=ha,va='center',fontsize=9,fontweight='bold',color=ACC)
    ax.set_aspect('equal');ax.axis('off');ax.autoscale_view();ax.set_xlim(umin-900,umax+900)
def explotada_marco(ax,v):
    w=v['w'];W=v['cab'];H=v['par']+38;T=38;Fd=114;E=300;B=[]
    B.append((0,0,H-T+E,W,Fd,T,MAD,w+'-CAB'));B.append((0,0,-E,W,Fd,T,MAD,w+'-UMB'))
    B.append((-E,0,19,T,Fd,H-38,MAD,w+'-PI'));B.append((W-T+E,0,19,T,Fd,H-38,MAD,w+'-PD'))
    zb=T
    if v['tm']:
        tz=v['tmz'];B.append((T,0,tz-19,W-2*T,Fd,T,MAD,w+'-TM'));zb=tz+19
        B.append((T+20,Fd/2-3,T+20,W-2*T-40,6,tz-19-T-40,VID,'vidrio del paño fijo'))
    for zz in (zb+E*.55,H-T-15-E*.55):
        for yy,ww,nm in ((0,10,'tope 10 × 15'),(Fd/2-7,14,'guía 14 × 15'),(Fd-10,10,'tope 10 × 15')):B.append((T,yy,zz,W-2*T,ww,15,GU,(w+'-GU · guías y topes') if zz<H/2 and yy==Fd/2-7 else ''))
    dibujar(ax,B,1)
def explotada_hoja(ax,v):
    w=v['w'];hw=v['ta'];hh=v['mi']+178;E=220;B=[]
    B.append((0,0,hh-89+E,hw,38,89,MAD,'TA · travesaño de arriba'));B.append((0,0,-E,hw,38,89,MAD,'TB · travesaño de abajo (2 ruedas)'))
    B.append((-E,0,89,89,38,hh-178,MAD,'MD · montante'));B.append((hw-89+E,0,89,89,38,hh-178,MAD,'MI · montante'))
    B.append((79,-E*1.2,79,hw-158,6,hh-158,VID,'vidrio laminado 3+3'))
    dibujar(ax,B,1)
# ---------- barras de corte ----------
def barra(ax,y,L,esc,grosor,cab,label,cant,sec,largo,nota):
    """barra en vista lateral, a escala en el largo; grosor exagerado; cab: ('rb',lado) rebaje en las puntas"""
    x0=0;h=grosor
    pts=[(0,0),(L*esc,0),(L*esc,h),(0,h)]
    if cab=='rebaje':
        r=38*esc;d=h/2
        pts=[(0,d),(r,d),(r,0),(L*esc-r,0),(L*esc-r,d),(L*esc,d),(L*esc,h),(0,h)]
    ax.add_patch(Polygon([(x,y+yy) for x,yy in pts],closed=True,fc=MAD if 'vidrio' not in label else VID,ec=INK,lw=.6))
    if cab=='rebaje':
        for xx in (0,L*esc-38*esc):ax.add_patch(Rectangle((xx,y),38*esc,h/2,fc='none',ec=ACC,lw=.6,ls='--'))
    # cota
    yc=y+h+6
    ax.plot([0,0],[y+h+1,yc+2],c=INK,lw=.4);ax.plot([L*esc,L*esc],[y+h+1,yc+2],c=INK,lw=.4)
    ax.annotate('',(0,yc),(L*esc,yc),arrowprops=dict(arrowstyle='<->',lw=.5,color=INK,shrinkA=0,shrinkB=0))
    ax.text(L*esc/2,yc+1.5,f'{largo}',ha='center',va='bottom',fontsize=8,fontweight='bold')
    ax.text(L*esc+14,y+h/2+5,f'{cant} ×',ha='left',va='center',fontsize=11,fontweight='bold',color=ACC)
    ax.text(L*esc+50,y+h/2+9,label,ha='left',va='center',fontsize=8.5,fontweight='bold')
    ax.text(L*esc+50,y+h/2-2,sec,ha='left',va='center',fontsize=7.5,color='#555')
    if nota:ax.text(L*esc+50,y+h/2-12,nota,ha='left',va='center',fontsize=7.5,color=ACC)
def fmt(n):return f'{n:,}'.replace(',','.')+' mm'
def lamina(v,out):
    w=v['w']
    fig=plt.figure(figsize=(16.5,11.7),dpi=110)
    fig.text(.03,.965,f'{w} · {LUG[w]} · corrediza de dos hojas de madera',fontsize=17,fontweight='bold')
    fig.text(.03,.94,f"Marco {fmt(v['cab'])} × {fmt(v['par']+38)} · Carhué 1.1.115 (8/12/2026) · medidas del modelo: medir el vano antes de cortar",fontsize=10,color='#555')
    ax1=fig.add_axes([.01,.40,.47,.49]);explotada_marco(ax1,v);ax1.set_title('Explotada del marco (vista desde adentro)',fontsize=11,loc='left')
    ax3=fig.add_axes([.01,.03,.47,.36]);explotada_hoja(ax3,v);ax3.set_title(f'Explotada de una hoja (son 2 iguales: {w}-HE afuera y {w}-HI adentro)',fontsize=11,loc='left')
    ax2=fig.add_axes([.47,.05,.52,.85]);ax2.set_title('Piezas a cortar (largo a escala; el grosor está exagerado)',fontsize=11,loc='left')
    esc=330/ max(v['cab'],1)
    rows=[('rebaje',f'{w}-CAB y {w}-UMB · cabezal y umbral',2,'eucalipto 2″ × 5″ cepillado (38 × 114), de canto',fmt(v['cab']),v['cab'],'puntas: rebaje 38 × 19 en todo el fondo, cara de adentro del marco'),
          (None,f'{w}-PI y {w}-PD · parantes',2,'eucalipto 2″ × 5″ (38 × 114)',fmt(v['par']),v['par'],'corte recto: entran en los rebajes; 3 tornillos 5 × 70 por esquina')]
    if v['tm']:rows.append((None,f'{w}-TM · travesaño del medio',1,'eucalipto 2″ × 5″ (38 × 114)',fmt(v['tml']),v['tml'],f"corte recto, a tope entre parantes; eje a {v['tmz']} mm de abajo del umbral"))
    rows+= [(None,f'{w}-GU · guías al medio',2,'eucalipto 14 × 15',fmt(v['gu']),v['gu'],'una abajo y una arriba, encoladas y clavadas; la de abajo con ranura de desagüe cada 300'),
            (None,f'{w}-GU · topes de las guías',4,'eucalipto 10 × 15',fmt(v['gu']),v['gu'],'afuera encolados; adentro atornillados cada 300 (se sacan para sacar las hojas)'),
            (None,f'{w}-HE/HI-TA y TB · travesaños de las hojas',4,'eucalipto 2″ × 4″ cepillado (89 × 38), acostado',fmt(v['ta']),v['ta'],'pasantes, corte recto a escuadra; los de abajo llevan 2 ruedas regulables embutidas'),
            (None,f'{w}-HE/HI-MI y MD · montantes de las hojas',4,'eucalipto 2″ × 4″ (89 × 38), acostado',fmt(v['mi']),v['mi'],'corte recto entre travesaños; 2 tornillos 6 × 140 por punta + cola PU'),
            ('vidrio',f'vidrios de las hojas',2,'laminado 3+3',f"{fmt(v['gw'])} × {fmt(v['gh'])}",v['gw'],'en galce de 10 por lado, con contravidrio adentro')]
    if v['tm']:rows+=[(None,f'{w}-LFE / LFI · listones del paño fijo',8,'eucalipto 20 × 20',f"4 de {fmt(v['lfh'])} y 4 de {fmt(v['lfv'])}",v['lfh'],'afuera encolados; contravidrios adentro clavados sin cola'),
                      ('vidrio','vidrio del paño fijo',1,'laminado 3+3',f"{fmt(v['lfh']-6)} × {fmt(v['lfv']+34)}",v['lfh'],'en galce, contravidrio adentro')]
    y=0
    for cab,lab,cant,sec,largo,L,nota in reversed(rows):
        g=14 if 'vidrio' not in lab else 10
        barra(ax2,y,L,esc,g,cab if cab=='rebaje' else None,lab,cant,sec,largo,nota);y+=58
    ax2.set_xlim(-10,900);ax2.set_ylim(-20,y+10);ax2.set_aspect('equal');ax2.axis('off')
    fig.savefig(out,dpi=110);plt.close(fig)
for w in ['VJ1','VJ2','VJ3','VJ4']:
    v=ventana(w);lamina(v,f'/tmp/planos/{w}.png');print(w,v)

def detalles(out):
    fig=plt.figure(figsize=(16.5,11.7),dpi=110)
    fig.text(.03,.965,'Detalles de las corredizas del entrepiso (VJ1 a VJ4)',fontsize=17,fontweight='bold')
    fig.text(.03,.94,'Escala 1:2 aprox. · medidas en mm · Carhué 1.1.115 (8/12/2026)',fontsize=10,color='#555')
    def cota(ax,x0,y0,x1,y1,t,off=(0,0),fs=8):
        ax.annotate('',(x0,y0),(x1,y1),arrowprops=dict(arrowstyle='<->',lw=.5,color=INK,shrinkA=0,shrinkB=0))
        ax.text((x0+x1)/2+off[0],(y0+y1)/2+off[1],t,ha='center',va='center',fontsize=fs,bbox=dict(fc='white',ec='none',pad=.5))
    # A: esquina del marco
    ax=fig.add_axes([.03,.50,.30,.40]);ax.set_title('A · Esquina del marco (rebajo simple)',fontsize=11,loc='left')
    ax.add_patch(Polygon([(0,0),(0,-19),(38,-19),(38,-38),(220,-38),(220,0)],closed=True,fc=MAD,ec=INK,lw=.8))
    ax.add_patch(Polygon([(0,-19),(38,-19),(38,-240),(0,-240)],closed=True,fc=MADO,ec=INK,lw=.8))
    ax.text(130,-19,'cabezal (o umbral, invertido)',ha='center',va='center',fontsize=8)
    ax.text(19,-150,'parante',rotation=90,ha='center',va='center',fontsize=8,color='white')
    for yy in (-8,):
        for xs in (19,):ax.plot([xs,xs],[0,-19-60],ls='--',c=ACC,lw=.8)
    cota(ax,0,12,38,12,'38');cota(ax,-14,0,-14,-19,'19',off=(-8,0));cota(ax,-30,0,-30,-38,'38',off=(-8,0))
    ax.text(60,-60,'rebaje de 38 × 19 en cada punta del cabezal\ny del umbral, en todo el fondo (114),\nen la cara que mira al vano.\nEl parante (corte recto) entra 19 y apoya\nen el fondo del rebaje.\n3 tornillos 5 × 70 por esquina desde\nla cara de afuera del travesaño\n(a 20, 57 y 94 del canto), cola PU D4.',fontsize=8,va='top')
    ax.set_xlim(-60,260);ax.set_ylim(-260,30);ax.set_aspect('equal');ax.axis('off')
    # B: esquina de la hoja
    ax=fig.add_axes([.36,.50,.30,.40]);ax.set_title('B · Esquina de la hoja',fontsize=11,loc='left')
    ax.add_patch(Rectangle((0,-89),260,89,fc=MAD,ec=INK,lw=.8));ax.add_patch(Rectangle((0,-89-200),89,200,fc=MADO,ec=INK,lw=.8))
    ax.add_patch(Rectangle((79,-89-180),170,170,fc=VID,ec=INK,lw=.5,alpha=.6))
    for xs in (25,64):ax.plot([xs,xs],[0,-140],ls='--',c=ACC,lw=.9);ax.plot([xs],[0],'v',c=ACC,ms=5)
    ax.text(170,-45,'travesaño (pasante)',ha='center',va='center',fontsize=8)
    ax.text(44,-200,'montante',rotation=90,ha='center',va='center',fontsize=8,color='white')
    cota(ax,0,14,89,14,'89');cota(ax,-16,0,-16,-89,'89',off=(-9,0));cota(ax,110,-89,110,-140,'50',off=(10,0))
    ax.text(0,-320,'Montante con corte recto, a tope bajo el travesaño.\n2 tornillos 6 × 140 por punta desde el canto\ndel travesaño (pasan sus 89 y entran 50\nen el montante), con cola PU D4.\nVidrio en galce de 10 con contravidrio adentro.',fontsize=8,va='top')
    ax.set_xlim(-50,300);ax.set_ylim(-420,30);ax.set_aspect('equal');ax.axis('off')
    # C: corte por umbral y cabezal
    ax=fig.add_axes([.68,.08,.30,.84]);ax.set_title('C · Corte vertical (umbral y cabezal)',fontsize=11,loc='left')
    def guias(y0,up):
        sgn=1 if up else -1
        for x0,ww in ((0,10),(50,14),(104,10)):ax.add_patch(Rectangle((x0,y0 if up else y0-15),ww,15,fc=GU,ec=INK,lw=.6))
    ax.add_patch(Rectangle((0,-38),114,38,fc=MAD,ec=INK,lw=.8));ax.text(57,-19,'umbral 38 × 114',ha='center',va='center',fontsize=8)
    guias(0,True)
    H=300
    ax.add_patch(Rectangle((0,H),114,38,fc=MAD,ec=INK,lw=.8));ax.text(57,H+19,'cabezal 38 × 114',ha='center',va='center',fontsize=8)
    guias(H,False)
    for x0,nm in ((11,'hoja de adentro'),(65,'hoja de afuera')):
        ax.add_patch(Rectangle((x0,5),38,89,fc=MADO,ec=INK,lw=.7));ax.add_patch(Rectangle((x0,H-5-89),38,89,fc=MADO,ec=INK,lw=.7))
        ax.add_patch(Rectangle((x0+16,94),6,H-5-89-94,fc=VID,ec=INK,lw=.4))
        ax.add_patch(Rectangle((x0+13,2),12,14,fc='#777',ec=INK,lw=.4))
        ax.text(x0+8,150,nm,rotation=90,ha='center',va='center',fontsize=7.5)
    ax.text(-30,-19,'adentro',ha='right',va='center',fontsize=8,color='#555');ax.text(150,-19,'afuera',ha='left',va='center',fontsize=8,color='#555')
    cota(ax,0,-52,10,-52,'10',off=(0,-6),fs=7);cota(ax,10,-52,50,-52,'40',off=(0,-6),fs=7);cota(ax,50,-52,64,-52,'14',off=(0,-6),fs=7);cota(ax,64,-52,104,-52,'40',off=(0,-6),fs=7);cota(ax,104,-52,114,-52,'10',off=(0,-6),fs=7)
    cota(ax,132,0,132,15,'15',off=(9,0),fs=7);cota(ax,132,H-15,132,H,'15',off=(9,0),fs=7);cota(ax,-14,H-15,-14,H-5,'10',off=(-9,0),fs=7);cota(ax,-14,0,-14,5,'5',off=(-9,0),fs=7)
    ax.text(57,-75,'Hojas de 38 en canales de 40 (1 mm por lado).\nAbajo: 2 ruedas regulables embutidas por hoja\nsobre un riel de aluminio en T, en el centro\nde cada canal; 5 mm de luz bajo la hoja.\nArriba: la hoja entra 10 en el canal de 15.\nTopes de adentro atornillados: se sacan\npara sacar las hojas.\nGuías de abajo con ranura de desagüe\ncada 300 hacia afuera.',fontsize=8,va='top',ha='center')
    ax.set_xlim(-90,200);ax.set_ylim(-230,H+60);ax.set_aspect('equal');ax.axis('off')
    fig.savefig(out,dpi=110);plt.close(fig)
detalles('/tmp/planos/detalles.png')
