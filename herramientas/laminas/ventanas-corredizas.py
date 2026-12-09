import json,re,math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon,Rectangle,FancyBboxPatch
from matplotlib import font_manager
for f in font_manager.findSystemFonts():
    if 'Inter' in f: font_manager.fontManager.addfont(f)
plt.rcParams['font.family']='Inter';plt.rcParams['font.size']=9
FSL=12  # rótulos de las explotadas (Maxi 8/12: las láminas van en el documento, al ancho de la columna: letra grande)
VER='Carhué 1.1.119 (8/12/2026)'
import textwrap
INK='#1d1d1b';MAD='#c9a46a';MADO='#a8834a';VID='#cfe3ea';GU='#8a6a3a';ACC='#b5532c'
D={q['id']:q for q in json.load(open('/tmp/desp4.json'))}
G=json.load(open('/tmp/geo4.json'))
def mmv(s): return int(s.replace('.','').split()[0])
def glass(id_):
    m=re.search(r'Laminado 3\+3 de ([\d.]+) × ([\d.]+) mm',D[id_]['info']['fn']);return mmv(m.group(1)),mmv(m.group(2))
LUG={'VJ1':'dormitorio secundario','VJ2':'baño','VJ3':'dormitorio principal','VJ4':'estudio'}
def ventana(w):
    """Maxi 8/12: la estructura es el marco: soleras corridas (FRE-SB/SA) y postes VJk-PD/PI, todos del mismo largo"""
    par=mmv(D[w+'-PI']['info']['med']);gu=mmv(D[w+'-GU']['info']['med'].replace(' × 6',''))
    ta=mmv(D[w+'-HE-TA']['info']['med']);mi=mmv(D[w+'-HE-MI']['info']['med'])
    gw,gh=glass(w+'-HEv');tm=w+'-TM' in D
    simple=round((G[w+'-PD'][0][3]-G[w+'-PD'][0][0])*10)<50 and len(G[w+'-PD'])==1
    r=dict(w=w,par=par,gu=gu,ta=ta,mi=mi,gw=gw,gh=gh,tm=tm,npz=3 if simple else 4,simple=simple)
    if tm:
        r['tml']=mmv(D[w+'-TM']['info']['med']);l=D[w+'-LFE']['info']['med'];a,b=re.findall(r'[\d.]+',l)[:2];r['lfh']=mmv(a);r['lfv']=mmv(b)
        gz=G[w+'-TM'][0];r['tmz']=round((gz[1]+gz[4])/2*10-G['FRE-SB'][0][4]*10)  # eje del travesaño desde arriba de la solera baja (mm)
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
            ax.text(xt,yt,t,ha=ha,va='center',fontsize=FSL,fontweight='bold',color=ACC)
    ax.set_aspect('equal');ax.axis('off');ax.autoscale_view();sp=umax-umin;ax.set_xlim(umin-max(2000,1.0*sp),umax+max(1500,.9*sp))
def explotada_marco(ax,v):
    """postes, guías y (VJ2) travesaño; las soleras corridas, de contexto"""
    w=v['w'];W=v['gu'];H=v['par'];T=38;Fd=114;E=300;B=[];SOL='#7a5a34'
    B.append((-200,0,H+E*1.6,W+400,Fd,T,SOL,'FRE-SA · solera alta'));B.append((-200,0,-T-E*1.2,W+400,Fd,T,SOL,'FRE-SB · solera baja'))
    if v['simple']:B.append((-T-E,0,0,T,Fd,H,MAD,w+'-PD · poste simple'))
    else:B.append((-2*T-E,0,0,2*T,Fd,H,MAD,w+'-PD · poste doble'))
    B.append((W+E,0,0,2*T,Fd,H,MAD,w+'-PI · poste doble'))
    zb=0
    if v['tm']:
        tz=v['tmz'];B.append((0,0,tz-19,W,Fd,T,MAD,w+'-TM'));zb=tz+19
        B.append((20,Fd/2-3,20,W-40,6,tz-19-40,VID,'vidrio del paño fijo'))
    for zz in (zb+E*.55,H-15-E*.55):
        for yy,ww,nm in ((0,10,'tope 10 × 15'),(Fd/2-7,14,'guía 14 × 15'),(Fd-10,10,'tope 10 × 15')):B.append((0,yy,zz,W,ww,15,GU,(w+'-GU · guías y topes') if zz<H/2 and yy==Fd/2-7 else ''))
    dibujar(ax,B,1)
def explotada_hoja(ax,v):
    w=v['w'];hw=v['ta'];hh=v['mi']+178;E=220;B=[]
    B.append((0,0,hh-89+E,hw,38,89,MAD,'TA · travesaño de arriba'));B.append((0,0,-E,hw,38,89,MAD,'TB · travesaño de abajo\ncon 2 ruedas'))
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
def filas(v):
    w=v['w']
    pz='3 (el de la piedra va simple)' if v['simple'] else '4'
    rows=[(None,f'{w}-PD y {w}-PI · postes',v['npz'],'eucalipto 2″ × 5″ cepillado (38 × 114), de canto',fmt(v['par']),v['par'],'Todos los postes del frente son de este largo, corte recto. De a dos, encolados y atornillados (dobles de 76 × 114). Arriba, 2 tornillos 6 × 120 por pieza desde la solera alta; abajo, 2 de 5 × 90 en diagonal por costado libre.')]
    if v['tm']:rows.append((None,f'{w}-TM · travesaño del medio',1,'eucalipto 2″ × 5″ cepillado (38 × 114)',fmt(v['tml']),v['tml'],f"Corte recto, a tope entre los postes; eje a {v['tmz']} mm de arriba de la solera baja. Es el umbral de la corrediza."))
    rows+= [(None,f'{w}-GU · guías del medio',2,'eucalipto 14 × 15',fmt(v['gu']),v['gu'],'Una abajo y una arriba, encoladas y clavadas. La de abajo, con ranura de desagüe cada 300.'),
            (None,f'{w}-GU · topes de las guías',4,'eucalipto 10 × 15',fmt(v['gu']),v['gu'],'Los de afuera, encolados. Los de adentro, atornillados cada 300 (se sacan para sacar las hojas).'),
            (None,f'{w}-HE/HI-TA y TB · travesaños de las hojas',4,'eucalipto 2″ × 4″ cepillado (89 × 38), acostado',fmt(v['ta']),v['ta'],'Pasantes, corte recto a escuadra. Los de abajo llevan 2 ruedas regulables embutidas, a 100 de cada punta.'),
            (None,f'{w}-HE/HI-MI y MD · montantes de las hojas',4,'eucalipto 2″ × 4″ cepillado (89 × 38), acostado',fmt(v['mi']),v['mi'],'Corte recto, entre los travesaños. 2 tornillos 6 × 140 por punta + cola PU.'),
            ('vidrio','vidrios de las hojas',2,'laminado 3+3',f"{fmt(v['gw'])} × {fmt(v['gh'])}",v['gw'],'En galce de 10 por lado, con contravidrio adentro.')]
    if v['tm']:rows+=[(None,f'{w}-LFE / LFI · listones del paño fijo',8,'eucalipto 20 × 20',f"4 de {fmt(v['lfh'])} y 4 de {fmt(v['lfv'])}",v['lfh'],'Los de afuera, encolados. Los contravidrios de adentro, clavados sin cola.'),
                      ('vidrio','vidrio del paño fijo',1,'laminado 3+3',f"{fmt(v['lfh']-6)} × {fmt(v['lfv']+34)}",v['lfh'],'En galce, con contravidrio adentro.')]
    return rows
def encab(fig,v,sub):
    w=v['w'];fig.text(.03,1-.32/fig.get_figheight(),f'{w} · {LUG[w]} · {sub}',fontsize=16,fontweight='bold',va='top')
    fig.text(.03,1-.68/fig.get_figheight(),f"Vano {fmt(v['gu'])} × {fmt(v['par'])} entre postes y soleras · {VER} · medir antes de cortar",fontsize=10.5,color='#555',va='top')
def lamina(v,base):
    """Maxi 8/12: tres imágenes por ventana, cada una al ancho del documento, en vez de una lámina apaisada con letra chica"""
    w=v['w']
    fig=plt.figure(figsize=(8,6.4));encab(fig,v,'explotada de postes y guías')
    ax=fig.add_axes([.0,.0,1,.86]);explotada_marco(ax,v);fig.savefig(base+'-postes.png',dpi=200);plt.close(fig)
    fig=plt.figure(figsize=(8,5.6));encab(fig,v,'explotada de una hoja (son 2 iguales)')
    ax=fig.add_axes([.0,.0,1,.84]);explotada_hoja(ax,v);fig.savefig(base+'-hoja.png',dpi=200);plt.close(fig)
    rows=filas(v);RH=15.5;H=len(rows)*RH+10
    fig=plt.figure(figsize=(8,H/12.5+.9));encab(fig,v,'piezas a cortar')
    ax=fig.add_axes([0,0,1,H/12.5/(H/12.5+.9)]);ax.set_xlim(0,100);ax.set_ylim(-H,0);ax.axis('off')
    esc=88/max(r[5] for r in rows);y=-3
    for cab,lab,cant,sec,largo,L,nota in rows:
        ax.text(3,y,f'{cant} ×',fontsize=14,fontweight='bold',color=ACC,va='top');ax.text(11,y,lab,fontsize=12.5,fontweight='bold',va='top')
        ax.text(11,y-2.6,sec,fontsize=10.5,color='#555',va='top')
        ax.text(11,y-4.9,textwrap.fill(nota,92),fontsize=10.5,color=ACC,va='top',linespacing=1.2)
        nl=textwrap.fill(nota,92).count('\n');yb=y-8.4-nl*2.3;h=1.5;x0=6;Lx=L*esc
        col=VID if cab=='vidrio' else MAD
        if cab=='rebaje':
            r=max(38*esc,.9);ax.add_patch(Polygon([(x0,yb-h/2),(x0+r,yb-h/2),(x0+r,yb-h),(x0+Lx-r,yb-h),(x0+Lx-r,yb-h/2),(x0+Lx,yb-h/2),(x0+Lx,yb),(x0,yb)],closed=True,fc=col,ec=INK,lw=.7))
        else:ax.add_patch(Rectangle((x0,yb-h),Lx,h,fc=col,ec=INK,lw=.7))
        yc=yb-h-1.3;ax.plot([x0,x0],[yb-h-.3,yc-.5],c=INK,lw=.5);ax.plot([x0+Lx,x0+Lx],[yb-h-.3,yc-.5],c=INK,lw=.5)
        ax.annotate('',(x0,yc),(x0+Lx,yc),arrowprops=dict(arrowstyle='<->',lw=.7,color=INK,shrinkA=0,shrinkB=0))
        ax.text(x0+Lx/2,yc-.5,largo,ha='center',va='top',fontsize=11.5,fontweight='bold',bbox=dict(fc='white',ec='none',pad=1))
        y-=RH+nl*2.3
    ax.set_ylim(min(y-3,-H),0)
    ax.text(3,y-1,'Largos a escala entre sí; el grosor de las barras está exagerado.',fontsize=9.5,color='#777')
    fig.savefig(base+'-piezas.png',dpi=200);plt.close(fig)
for w in ['VJ1','VJ2','VJ3','VJ4']:
    v=ventana(w);lamina(v,f'/tmp/planos/{w}');print(w)

def frente(out):
    """Maxi 8/12: el frente entero, visto desde adentro: soleras corridas con sus empalmes y los postes, todos del mismo largo"""
    sb=G['FRE-SB'][0];sa=G['FRE-SA'][0];X0,X1=sb[0],sb[3];P=[]
    for k in ['VJ1','VJ2','VJ3','VJ4']:
        for c in ('PD','PI'):
            bs=G[f'{k}-{c}'];P.append((min(q[0] for q in bs),max(q[3] for q in bs),len(bs)))
    P.sort();cortes=[550.5,1016.0];par=mmv(D['VJ1-PI']['info']['med'])
    fig=plt.figure(figsize=(8,5.2))
    fig.text(.03,1-.3/5.2,'Frente de las ventanas: soleras y postes',fontsize=16,fontweight='bold',va='top')
    fig.text(.03,1-.66/5.2,'Visto desde adentro · medidas en mm · '+VER,fontsize=10.5,color='#555',va='top')
    ax=fig.add_axes([.02,.02,.96,.78]);z0=sb[1];h=lambda z:(z-z0)*10
    def R(x0,x1,z0_,z1_,c):ax.add_patch(Rectangle((x0*10,z0_),(x1-x0)*10,z1_-z0_,fc=c,ec=INK,lw=.6))
    R(X0,X1,0,38,MAD);R(X0,X1,h(sa[1]),h(sa[4]),MAD)
    for x0,x1,n in P:
        R(x0,x1,38,h(sa[1]),MAD)
        if n==2:ax.plot([(x0+x1)/2*10]*2,[38,h(sa[1])],c=INK,lw=.4)
    for xc in cortes:
        for zz in (0,h(sa[1])):ax.plot([xc*10,xc*10],[zz-60,zz+38+60],c=ACC,lw=1.4)
    tr=[X0]+cortes+[X1]
    for a_,b_ in zip(tr[:-1],tr[1:]):ax.text((a_+b_)/2*10,h(sa[4])+90,f'{mmv(str(round((b_-a_)*10)))} mm',ha='center',fontsize=11,fontweight='bold')
    ax.text(X0*10,h(sa[4])+420,'Soleras en 3 tramos (los mismos arriba y abajo); los empalmes (rojo) caen en el medio de un poste doble',fontsize=10.5)
    for k,(x0,x1,n) in enumerate(P[:-1]):
        nx=P[k+1][0]
        if nx-x1>30:ax.text((x1+nx)/2*10,h(sa[1])*.3,f"vano {mmv(str(round((nx-x1)*10)))}",ha='center',va='center',fontsize=10.5,color='#555')
    ax.annotate('',((P[0][1])*10+40,38),((P[0][1])*10+40,h(sa[1])),arrowprops=dict(arrowstyle='<->',lw=.7))
    ax.text(P[0][1]*10+90,h(sa[1])*.68,f'{par:,}'.replace(',','.')+' mm\ntodos los postes',fontsize=11,fontweight='bold',va='center')
    ax.text(X0*10,-260,f"15 piezas de 2″ × 5″ de {par:,} mm".replace(',','.')+': 7 postes dobles encolados y atornillados, y uno simple junto a la piedra.\nDebajo de cada vano, su ancho libre entre postes (largo de las guías).',fontsize=10.5,va='top')
    ax.set_xlim(X0*10-150,X1*10+150);ax.set_ylim(-520,h(sa[4])+560);ax.set_aspect('equal');ax.axis('off')
    fig.savefig(out,dpi=200);plt.close(fig)
def detalles(out):
    # Maxi 8/12: un detalle por imagen, con letra grande (van al ancho del documento)
    F=[]
    def panel(t,size):
        if F:F[-1][0].savefig(F[-1][1],dpi=200);plt.close(F[-1][0])
        fig=plt.figure(figsize=size);fig.text(.03,1-.3/size[1],t,fontsize=15,fontweight='bold',va='top')
        fig.text(.03,1-.62/size[1],'Corredizas del entrepiso, VJ1 a VJ4 · medidas en mm · '+VER,fontsize=10,color='#555',va='top')
        F.append((fig,out.replace('.png','-'+t[0]+'.png')));return fig,fig.add_axes([.03,.02,.94,1-.95/size[1]])
    def cota(ax,x0,y0,x1,y1,t,off=(0,0),fs=11):
        ax.annotate('',(x0,y0),(x1,y1),arrowprops=dict(arrowstyle='<->',lw=.5,color=INK,shrinkA=0,shrinkB=0))
        ax.text((x0+x1)/2+off[0],(y0+y1)/2+off[1],t,ha='center',va='center',fontsize=fs,bbox=dict(fc='white',ec='none',pad=.5))
    # A: poste y soleras (Maxi 8/12)
    fig,ax=panel('A · Poste entre las soleras',(8,9))
    Hp=420;W6=50
    ax.add_patch(Rectangle((-170,-38),416,38,fc=MAD,ec=INK,lw=.8));ax.text(38,-19,'solera baja 38 × 114',ha='center',va='center',fontsize=11.5)
    ax.add_patch(Rectangle((-170,Hp),416,38,fc=MAD,ec=INK,lw=.8));ax.text(-80,Hp+19,'solera alta',ha='center',va='center',fontsize=11.5)
    ax.add_patch(Rectangle((-170,Hp+38),416,150,fc='#8a6a3a',ec=INK,lw=.8));ax.text(38,Hp+38+75,'2″ × 6″ de canto (ya está)',ha='center',va='center',fontsize=11.5,color='white')
    for x0 in (0,38):ax.add_patch(Rectangle((x0,0),38,Hp,fc=MADO,ec=INK,lw=.8))
    ax.text(38,Hp/2,'poste doble 76 × 114',rotation=90,ha='center',va='center',fontsize=11.5,color='white')
    for xs in (19,57):ax.plot([xs,xs],[Hp+38+8,Hp-80],c=ACC,lw=2,ls='--');ax.plot([xs-6,xs+6],[Hp+38+8,Hp+38+8],c=ACC,lw=3)
    for xf,sg in ((0,1),(76,-1)):
        x1=xf+sg*45;ax.plot([xf-sg*0,x1],[40,-38],c=ACC,lw=2,ls='--');ax.plot([xf],[40],'o',c=ACC,ms=5)
    ax.text(-160,-80,'Arriba: 2 tornillos estructurales 6 × 120 por pieza, verticales, desde\narriba de la solera alta (no desde el 2″ × 6″: van por los 64 mm que\nquedan libres por adentro, ver el corte C). Pre-agujerear con mecha de 5.\nAbajo: 2 tornillos 5 × 90 en diagonal por costado libre, a 30° de la\nvertical, entrando a 40 mm de la solera y bajando hacia el poste.\nPoste con corte recto, a presión entre las soleras y a plomo.',fontsize=11,va='top')
    ax.set_xlim(-180,260);ax.set_ylim(-300,Hp+220);ax.set_aspect('equal');ax.axis('off')
    # B: esquina de la hoja
    fig,ax=panel('B · Esquina de la hoja',(8,8.5))
    ax.add_patch(Rectangle((0,-89),260,89,fc=MAD,ec=INK,lw=.8));ax.add_patch(Rectangle((0,-89-200),89,200,fc=MADO,ec=INK,lw=.8))
    ax.add_patch(Rectangle((79,-89-180),170,170,fc=VID,ec=INK,lw=.5,alpha=.6))
    for xs in (25,64):ax.plot([xs,xs],[0,-140],ls='--',c=ACC,lw=.9);ax.plot([xs],[0],'v',c=ACC,ms=5)
    ax.text(170,-45,'travesaño (pasante)',ha='center',va='center',fontsize=11.5)
    ax.text(44,-200,'montante',rotation=90,ha='center',va='center',fontsize=11.5,color='white')
    cota(ax,0,14,89,14,'89');cota(ax,-16,0,-16,-89,'89',off=(-9,0));cota(ax,110,-89,110,-140,'50',off=(10,0))
    ax.text(0,-320,'Montante con corte recto, a tope bajo el travesaño.\n2 tornillos 6 × 140 por punta desde el canto\ndel travesaño (pasan sus 89 y entran 50\nen el montante), con cola PU D4.\nVidrio en galce de 10 con contravidrio adentro.',fontsize=11.5,va='top')
    ax.set_xlim(-50,300);ax.set_ylim(-420,30);ax.set_aspect('equal');ax.axis('off')
    # C: corte por umbral y cabezal
    fig,ax=panel('C · Corte vertical por las soleras',(8,12))
    def guias(y0,up):
        sgn=1 if up else -1
        for x0,ww in ((0,10),(50,14),(104,10)):ax.add_patch(Rectangle((x0,y0 if up else y0-15),ww,15,fc=GU,ec=INK,lw=.6))
    ax.add_patch(Rectangle((0,-38),114,38,fc=MAD,ec=INK,lw=.8));ax.text(57,-19,'solera baja 38 × 114',ha='center',va='center',fontsize=11.5)
    guias(0,True)
    H=300
    ax.add_patch(Rectangle((0,H),114,38,fc=MAD,ec=INK,lw=.8));ax.text(57,H+19,'solera alta 38 × 114',ha='center',va='center',fontsize=11.5)
    ax.add_patch(Rectangle((64,H+38),50,150,fc='#8a6a3a',ec=INK,lw=.8));ax.text(89,H+113,'2″×6″',rotation=90,ha='center',va='center',fontsize=11,color='white')
    cota(ax,0,H+52,64,H+52,'64 libres',off=(0,10),fs=10.5)
    guias(H,False)
    for x0,nm in ((11,'hoja de adentro'),(65,'hoja de afuera')):
        ax.add_patch(Rectangle((x0,5),38,89,fc=MADO,ec=INK,lw=.7));ax.add_patch(Rectangle((x0,H-5-89),38,89,fc=MADO,ec=INK,lw=.7))
        ax.add_patch(Rectangle((x0+16,94),6,H-5-89-94,fc=VID,ec=INK,lw=.4))
        ax.add_patch(Rectangle((x0+13,2),12,14,fc='#777',ec=INK,lw=.4))
        ax.text(x0+8,150,nm,rotation=90,ha='center',va='center',fontsize=11)
    ax.text(-30,-19,'adentro',ha='right',va='center',fontsize=11.5,color='#555');ax.text(150,-19,'afuera',ha='left',va='center',fontsize=11.5,color='#555')
    cota(ax,0,-52,10,-52,'10',off=(0,-6),fs=10.5);cota(ax,10,-52,50,-52,'40',off=(0,-6),fs=10.5);cota(ax,50,-52,64,-52,'14',off=(0,-6),fs=10.5);cota(ax,64,-52,104,-52,'40',off=(0,-6),fs=10.5);cota(ax,104,-52,114,-52,'10',off=(0,-6),fs=10.5)
    cota(ax,132,0,132,15,'15',off=(9,0),fs=10.5);cota(ax,132,H-15,132,H,'15',off=(9,0),fs=10.5);cota(ax,-14,H-15,-14,H-5,'10',off=(-9,0),fs=10.5);cota(ax,-14,0,-14,5,'5',off=(-9,0),fs=10.5)
    ax.text(57,-75,'Hojas de 38 en canales de 40 (1 mm por lado).\nAbajo: 2 ruedas regulables embutidas por hoja\nsobre un riel de aluminio en T, en el centro\nde cada canal; 5 mm de luz bajo la hoja.\nArriba: la hoja entra 10 en el canal de 15.\nTopes de adentro atornillados: se sacan\npara sacar las hojas.\nGuías de abajo con ranura de desagüe\ncada 300 hacia afuera.',fontsize=11.5,va='top',ha='center')
    ax.set_xlim(-90,200);ax.set_ylim(-230,H+210);ax.set_aspect('equal');ax.axis('off')
    F[-1][0].savefig(F[-1][1],dpi=200);plt.close(F[-1][0])
detalles('/tmp/planos/detalles.png')
frente('/tmp/planos/frente.png')

# tablas del documento (punto 1 bis), con las mismas filas que las láminas
def tablas(out):
    L=[]
    for w in ['VJ1','VJ2','VJ3','VJ4']:
        v=ventana(w);L.append(f"### {w} · {LUG[w]} · vano de {fmt(v['gu'])} × {fmt(v['par'])}\n")
        L.append('{{IMG:'+w+'}}\n')
        L.append('| Pieza | Cant. | Sección | Largo | Cortes y unión |\n|---|---|---|---|---|')
        for cab,lab,cant,sec,largo,Lq,nota in filas(v):L.append(f'| {lab} | {cant} | {sec} | {largo} | {nota} |')
        L.append('')
    open(out,'w').write('\n'.join(L))
tablas('/tmp/planos/tablas.md')
