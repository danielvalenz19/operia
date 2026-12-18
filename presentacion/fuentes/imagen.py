"""Composición de planos a 30 fps. Todas las distancias están en unidades de 1080p."""
import skia as sk,numpy as np, math,json,os,sys,time,functools
from pathlib import Path
from math import sin,cos,pi
from tiempo import timeline
W,H=1920,1080
paper='FFF7F0'; white='FFFFFF'; coal='2D2925'; ink='2C221D'; terra='B63D0D';peach='FF9D65';gray='685C54';sage='176B5C'
focus=json.load(open('recursos/focos.json'))
back=None
cache=functools.lru_cache
R=sk.Rect.MakeXYWH
smooth=sk.SamplingOptions(sk.FilterMode.kLinear)
def clip(x):return min(1,max(0,x))
def ease(x):
 x=clip(x);return x*x*(3-2*x)
def out(x):return 1-(1-clip(x))**4
def mix(a,b,f):return a+(b-a)*f
def color(hex,a=1):return (round(clip(a)*255)<<24)+int(hex,16)
def brush(h,a=1,stroke=0):
 p=sk.Paint(AntiAlias=True,Color=color(h,a))
 if stroke:p.setStyle(sk.Paint.kStroke_Style);p.setStrokeWidth(stroke);p.setStrokeCap(sk.Paint.kRound_Cap)
 return p
def box(x,y,w,h,r,col,a=1,s=0):c.drawRoundRect(R(x,y,w,h),r,r,brush(col,a,s))
def dot(x,y,r,col,a=1,s=0):c.drawCircle(x,y,r,brush(col,a,s))
def line(x,y,u,v,col,a=1,s=2):c.drawLine(x,y,u,v,brush(col,a,s))
faces=[sk.Typeface.MakeFromFile(f'recursos/brand/fonts/Poppins-{i}.ttf') for i in ['Regular','Medium','SemiBold','Bold']]
@cache(512)
def font(sz,wt):
 f=sk.Font(faces[wt],sz);f.setSubpixel(True);f.setHinting(sk.FontHinting.kNone);return f
def txt(val,x,y,sz,col=ink,wt=1,align=0,a=1,lim=1800):
 f=font(sz,wt);width=f.measureText(val)
 if width>lim:f=font(int(sz*lim/width),wt);width=f.measureText(val)
 c.drawSimpleText(val,x-width*align,y,f,brush(col,a))
def para(val,x,y,w,sz,col,wt=2,space=1.16,a=1):
 lines=['']
 for k in val.split():
  q=(lines[-1]+' '+k).strip()
  if font(sz,wt).measureText(q)>w and lines[-1]:lines.append(k)
  else:lines[-1]=q
 for i,t in enumerate(lines):txt(t,x,y+i*sz*space,sz,col,wt,0,a,w)
 return y+(len(lines)-1)*sz*space
@cache(28)
def load(path):
 im=sk.Image.open('recursos/'+path)
 if not path.startswith('pantallas/'):return im.makeRasterImage()
 return sk.Image.fromarray(im.toarray(colorType=sk.ColorType.kRGBA_8888_ColorType),colorType=sk.ColorType.kRGBA_8888_ColorType,alphaType=sk.AlphaType.kOpaque_AlphaType)
def pic(path,x,y,w,h,a=1):
 im=load(path);p=sk.Paint(Alphaf=clip(a))
 c.drawImageRect(im,R(x,y,w,h),smooth,p)
def logo(x,y,w,dark=False,a=1):pic('brand/logos/cuadrevo-'+('invertido' if dark else 'principal')+'.png',x,y,w,w*320/1372,a)
def model(i,p,x,y,w):
 # Mezcla de ángulos vecinos de las maquetas modeladas en Three.js.
 v=clip(p)*30.99;j=int(v);m=v-j
 h=w*1080/1260
 pic(f'sets/{i}-{j}.png',x-w/2,y-h/2,w,h)
 if m>.02:pic(f'sets/{i}-{j+1}.png',x-w/2,y-h/2,w,h,m)
def shade(x,y,w,h,r):
 if scale==2:
  for j in [4,10,18,27,38]:box(x-j/2,y-j/2+11,w+j,h+j,r+j/2,'160E09',.037 if j<20 else .017,j+2)
  return
 for j in [4,10,18,27,38]:box(x-j,y-j+12,w+j*2,h+j*2,r+j,'160E09',.037 if j<20 else .017)
def icon(which,x,y,sz,col):
 dom=svg(which);c.save();c.translate(x,y);c.scale(sz/24,sz/24);dom.render(c);c.restore()
@cache(25)
def svg(which):
 data=Path(f'recursos/brand/iconos/{which}.svg').read_text().replace('currentColor','#B63D0D')
 return sk.SVGDOM.MakeFromStream(sk.MemoryStream(data.encode(),True))
def setup(k):
 global c,surface,array,scale
 scale=k;array=np.zeros((H*k,W*k,4),np.uint8)
 surface=sk.Surface.MakeRasterDirect(sk.ImageInfo.MakeN32Premul(W*k,H*k),array);c=surface.getCanvas();c.scale(k,k)
def bg(dark,p,grids=True):
 c.clear(color(coal if dark else paper))
 if not grids:return
 x=1390-50*p;y=525+14*sin(p*4)
 for j in [0,1,2,3]:dot(x,y,332+j*102+18*p,peach if dark else terra,.14 if dark else .105,1.4)
 for j in range(6):
  a=j*pi/3+p*.39;dot(x+536*cos(a),y+536*sin(a),6,peach if dark else terra,.65)
def header(S,dark,t):
 col=paper if dark else ink;acc=peach if dark else terra
 logo(72,43,202,dark);line(313,53,313,85,col,.25)
 txt(f"{S['chapter']:02}",354,79,30,acc,2);txt(S['title'],422,78,28,col,1)
 txt("DEMOSTRACIÓN   /   DATOS FICTICIOS",1843,75,20,col,1,1,.82)
def business(S,shot,p,t,dark):
 i=int(shot[1]);issue=shot.startswith('!');acc=peach if dark else terra;col=white if dark else ink
 bg(dark,p);header(S,dark,t)
 u=out(t/.9);xx=109-(1-u)*110
 model(i,ease(p),1372+155*(1-u)-27*p,531+25*(1-u)-14*p,935+60*p)
 txt(('BOTICA LAUREL' if S['chapter']==6 else 'FIN DE JORNADA') if issue else 'POR SECTOR' if S['chapter']==3 else 'ALCANCE',xx,312,25,acc,2,0,u)
 end=para(S['head'],xx,441,795,92,col,2,1.11,u)
 g=out((t-.38)/.7)
 box(xx,end+49,105*g,7,3,acc)
 para(S['sub'],xx,end+123+(1-g)*28,750,38,col,1,1.38,g)
 if issue:
  labels={0:('Efectivo esperado','Q160','Conteo','Q150'),1:('En la hoja','12','En tienda','9'),2:('Venta','Registrada','Abono','¿Aplicado?'),3:('Ventas','Q100','Margen','¿Cuánto?'),54:('Turno','Apertura','Fondo','Q100')}
  l=labels[S['n']]
 else:l=[('Lote','LV-120','Estado','Por vencer'),('Regular','10 gal','Precio','Q32 / gal'),('Equipo','Aurora','Serie','AX-024'),('Orden','24 cajas','Entrega','12 cajas'),('Ticket','Interno','Medio','Efectivo'),('Pieza','Tornillo','Caja','12 unidades'),('Color','Azul','Talla','M')][i]
 for j in range(2):
  v=out((p-.13-j*.29)/.13);x=1020+337*j;y=774+360*(1-v)-12*p
  if v>.01:
   shade(x,y,316,144,21);box(x,y,316,144,21,white)
   txt(l[2*j],x+28,y+48,23,gray,1);txt(l[2*j+1],x+28,y+105,38,terra if j else ink,2,0,1,260)
def network(S,p,t):
 bg(True,p,False);header(S,True,t)
 for k in range(3):c.drawOval(R(960-540-100*k,536-215-65*k,1080+200*k,430+130*k),brush(peach,.16,1.5))
 for k in range(7):
  v=out((t-.06*k)/.9);a=k*2*pi/7-.18+.33*p
  x=960+700*cos(a)*v;y=536+315*sin(a)*v
  line(960,536,x,y,peach,.43,2)
  r=(p*2.4+k/7)%1;dot(mix(960,x,r),mix(536,y,r),6,peach)
  if v:model(k,.3+.38*p,x,y,260*v)
 box(607,436,706,196,55,coal);logo(658,461,604,True)
 txt(S['sub'],960,982,36,paper,1,.5,out((t-.8)/.65))
def diagram(S,k,p,t):
 dark=k in ('roles','balance');bg(dark,p,False);header(S,dark,t)
 col=white if dark else ink;acc=peach if dark else terra
 txt(S['head'],960,266,70,col,2,.5,out(t/.48))
 if k=='barras':
  for j,(name,value) in enumerate([('Botiquín de viaje',60),('Venda elástica',40)]):
   y=399+235*j;v=out((p-.08-.28*j)/.35);x=245
   txt(name,x,y,36,ink,2);box(x,y+31,1410,92,14,'F4DDCC');box(x,y+31,1410*v*value/60,92,14,terra if not j else sage)
   txt(f'Q{round(value*v)}',x+1410,y,42,ink,2,1)
  txt('1 unidad de cada artículo',960,931,35,gray,1,.5);return
 rows={'roles':[('users','Propietario','Administra accesos'),('package','Inventario','Recibe y ajusta'),('wallet','Caja','Vende y cobra')],
 'flow':[('truck','Compra','12 vendas'),('package','Inventario','+12 unidades'),('shopping-cart','Venta','1 venda'),('wallet','Cobro','Q40 en efectivo')],
 'balance':[('receipt-text','Ventas',100),('users','Por cobrar',40),('wallet','En caja',150)]}[k]
 n=len(rows);gap=1680/n;w=gap-58
 line(269,567,1650,567,acc,.3,4)
 for j,(ic,name,value) in enumerate(rows):
  x=149+gap*j;v=out((p-.035-.54*j/n)/.16);y=362+800*(1-v)
  if v<.03:continue
  shade(x,y,w,421,30);box(x,y,w,421,30,white)
  box(x+38,y+37,98,98,25,paper);icon(ic,x+58,y+57,58,terra)
  txt(f'0{j+1}',x+w-42,y+94,31,terra,2,1)
  txt(name,x+38,y+229,45,ink,2,0,1,w-66)
  if k=='balance':txt('Q'+str(round(value*out((p-.085-.54*j/n)/.17))),x+36,y+355,85,terra,2)
  else:txt(value,x+38,y+322,32,gray,1,0,1,w-62)
  if j<n-1:dot(x+w+29,567,8,acc)
 txt(S['sub'],960,932,35,col,1,.5)
def endcard(S,p,t):
 bg(True,p,False);q=out(t/1.1)
 for j in range(5):dot(960,437,540+j*130+54*p,peach,.115,1.6)
 logo(960-459*q,305,918*q,True,q)
 txt(S['sub'],960,631+30*(1-out((t-.4)/.9)),51,paper,1,.5,out((t-.4)/.9))
 v=out((t-1.6)/.74);box(690,751,540,96,48,peach,v);txt('Solicita una demostración',960,812,33,ink,2,.5,v)
# Regiones en píxeles CSS. Se conserva la captura entera detrás de la ampliación.
zones={
 'inicio':(264,193,535,380),'margen':(801,197,490,373),'existencias':(263,577,1028,185),
 'lotes':(261,192,1032,373),'actual':(261,278,1032,247),'preparar':(266,194,805,516),
 'ajustes':(774,192,516,155),'equipo':(260,658,1036,187),'asistenteInfo':(267,416,500,89),
 'plan':(260,184,1030,270),'alta':(265,88,1036,223),'importar':(400,455,520,352),
 'catalogo':(259,304,1037,224),'compras':(263,183,1032,511),'recibida':(260,328,1036,203),
 'caja':(261,176,1034,261),'abierta':(257,301,1036,312),'movimientos':(268,281,1023,464),
 'pos':(260,261,606,292),'pos2':(261,255,600,288),'carrito':(855,258,438,624),'mixto':(859,539,428,337),
 'efectivo':(852,520,444,354),'credito':(851,477,446,423),'cartera':(264,413,1025,406),
 'abono':(200,444,920,249),'saldo':(201,143,917,347),'gastos':(266,314,1025,203),
 'kardex':(261,177,1039,457),'cierre':(261,459,1034,130),'reportes':(260,181,1033,159),
 'analytics':(257,170,1040,668),'ranking':(780,403,519,262),'carteraFinal':(267,647,512,226),
 'programar':(258,751,1042,149),'panel':(272,474,1020,296),'perfil':(268,384,1026,474),'crm':(765,0,535,390),
 'emitida':(746,219,541,483),'aceptada':(757,181,536,553),'whatsapp':(261,179,1037,418),
 'agente':(259,172,1038,227),'arm':(767,366,516,298),'estacion':(256,287,1041,271),
 'fel':(263,178,1030,386),'conexiones':(264,181,1029,540),'soporte':(264,83,1035,292),
 'actividad':(262,176,1035,473),'ia':(264,175,1034,208),'demo':(31,327,1249,457),
 'ayuda':(12,72,1295,450),'empresa':(253,88,544,433),'acceso':(625,99,504,523),
 'sucursal':(400,343,520,214),'detalle':(399,253,522,392),'cotizar':(400,130,520,594)
}
aliases={'asistenteInfo':'equipo','carteraFinal':'ranking'}
marks={'inicio':(287,240,250,94),'margen':(843,487,401,64),'existencias':(783,651,266,85),'actual':(865,346,112,137),
 'abierta':(299,401,426,66),'cierre':(1043,497,228,62),'movimientos':(288,399,969,69),
 'demo':(633,669,202,58),'asistenteInfo':(285,424,371,65),'carteraFinal':(285,768,475,79),
 'analytics':(267,198,1015,84),'ia':(282,279,685,67),'plan':(267,222,493,139),
 'soporte':(1100,109,187,52),'fel':(286,298,241,52),'cartera':(1015,735,106,54),
 'whatsapp':(1127,213,129,49),'actividad':(1078,220,177,47),'catalogo':(284,331,241,69),
 'gastos':(289,454,946,49),'arm':(795,562,248,61),'ranking':(804,502,451,109),
 'posHist':(1157,641,104,49),'kardex':(282,330,977,127)}
def pointer(x,y,pr):
 c.save();c.translate(x,y);c.scale(1-.16*pr,1-.16*pr)
 path=sk.Path();path.moveTo(0,0)
 for a,b in [(12,45),(20,33),(32,52),(41,46),(29,28),(45,26)]:path.lineTo(a,b)
 path.close();c.drawPath(path,brush(white,1,6));c.drawPath(path,brush(ink));c.restore()
def app(S,k,p,t,loc,dur,j):
 key=aliases.get(k,k);picfile='pantallas/'+key+'.png'
 dark=S['chapter']==6 or (S['n']%5==0 and S['chapter'] not in (4,7)) or k=='movil'
 col=paper if dark else ink;acc=peach if dark else terra
 bg(dark,p,False);header(S,dark,t)
 for i in range(3):dot(1560,582,517+99*i+50*p,acc,.116,1.3)
 g=out(t/.66)
 sx=76-(1-g)*90
 bar=104*out((t-.2)/.8)
 box(sx,304,bar,8,4,acc)
 end=para(S['head'],sx,407,492,57,col,2,1.17,g)
 v=out((t-.4)/.75)
 para(S['sub'],sx,end+83+18*(1-v),463,34,acc,1,1.36,v)
 if S['chapter']==6 and 55<=S['n']<=61:
  vals=[0,100,100,140,140,160,150,150];index=S['n']-55
  now=round(mix(vals[index],vals[index+1],ease((t-.65)/1.45)))
  txt("EFECTIVO EN CAJA",80,697,22,paper,1,0,g)
  txt(f"Q{now}",76,783,78,peach,2,0,g)
 if len(S['shots'])>1:
  for ii in range(len(S['shots'])):
   box(80+ii*80,838,66,7,4,col,.16)
   if ii<=j:box(80+ii*80,838,66*(1 if ii<j else p),7,4,acc)
 if k=='movil':
  w=395+19*p;x=1250-w/2+63*(1-g);h=w*844/390;y=565-h/2
  shade(x,y,w,h,42);box(x-12,y-12,w+24,h+24,45,ink);c.save();c.clipRRect(sk.RRect.MakeRectXY(R(x,y,w,h),34,34),True);pic(picfile,x,y,w,h);c.restore();return
 # Base completa, con desplazamiento de entrada y un segundo plano de detalle.
 w=1206+18*(min(.39,p) if scale==2 else p);h=w*900/1320;X=1224;Y=558
 x=X-w/2+(1-out(loc/.5))*65;y=Y-h/2+12*(1-out(loc/.65))
 global back
 token=(S['n'],j) if scale==2 and p>.39 and loc>.65 else None
 keep=token and back and token==back[0]
 if keep:
  array[scale*117:scale*1016,scale*568:scale*1886]=back[1]
 else:
  shade(x,y,w,h,18)
 c.save();c.clipRRect(sk.RRect.MakeRectXY(R(x,y,w,h),17,17),True)
 if not keep:pic(picfile,x,y,w,h)
 z=ease((p-.145)/.226)
 if j>0:z=ease((p-.05)/.25)
 if S['n'] in (38,) and k=='pos2': k='posHist'
 q=focus.get(key);a=zones.get(k,q)
 if k=='posHist':a=(264,562,1029,173)
 if k=='ranking' and S['n']==67:a=(265,659,513,231)
 if k=='lotes' and S['n']==30:a=(767,224,524,275)
 if k in ('producto','cliente','recibir','orden','lecturas'):
  a=(400,{'producto':226,'cliente':455,'recibir':343,'orden':290,'lecturas':125}[k],520,{'producto':446,'cliente':380,'recibir':458,'orden':509,'lecturas':551}[k])
 if k=='buscar':a=(400,107,520,375)
 if k=="equipo":a=(260,699,1031,176)
 if k=='prueba':a=(400,244,520,457)
 if k=="abono":a=(200,535,920,167) if scale==2 else (200,501,920,201)
 if k=="ticket" and S["n"]==38:a=(400,383,520,351)
 if not keep and z>0:box(x,y,w,h,0,'211912',.54*z)
 c.restore()
 if token and not keep:back=(token,array[scale*117:scale*1016,scale*568:scale*1886].copy())
 if not a:return
 ax,ay,aw,ah=a
 factor=min(1200/aw,805/ah,2.08)*(1+.038*ease((p-.39)/.61))
 w2=mix(w*aw/1320,aw*factor,z);h2=w2*ah/aw
 x2=mix(x+w*ax/1320,X-w2/2,z);y2=mix(y+h*ay/900,Y-h2/2,z)
 if z>0:
  if z>.4:shade(x2,y2,w2,h2,22)
  box(x2-4*z,y2-4*z,w2+8*z,h2+8*z,18*z,white,z)
  c.save();c.clipRRect(sk.RRect.MakeRectXY(R(x2,y2,w2,h2),15*z,15*z),True)
  c.drawImageRect(load(picfile),R(2*ax,2*ay,2*aw,2*ah),R(x2,y2,w2,h2),smooth);c.restore()
 b=marks.get(k,q)
 if k=='ranking' and S['n']==67:b=(286,682,343,46)
 if k=='lotes' and S['n']==30:b=(1044,340,162,72)
 if k=='ticket' and S['n']==38:b=(423,661,162,56)
 if k=="ticket" and S["n"]==37:b=(423,540,264,54)
 if k=='acceso' and S['n']!=18:b=(673,419,410,49)
 if k=="fel":b=(286,355,238,54)
 if k=='recibida':b=(284,391,515,66)
 if k=='catalogo' and S['n']==24:b=(286,431,211,68)
 if k=='asistenteInfo':b=(282,425,337,71)
 if k=="programar":b=(291,857,166,43)
 if k=='orden' or k=='cuarentena':b=(426,412,298,47) if k=="cuarentena" else None
 if b and b[3]>160:b=None
 if not b and q and q[3]>155 and k not in ['buscar','producto','cliente','cotizar','prueba','lecturas','cuarentena','galones','traslado','carrito','mixto','orden']:
  b=(q[0]+q[2]-122,q[1]+q[3]-72,101,49)
 if b and p>.35:
  x0,y0,ww,hh=b;sc=w2/aw;xx=x2+(x0-ax)*sc;yy=y2+(y0-ay)*sc
  if xx<x2-10 or yy<y2-10 or xx+ww*sc>x2+w2+12 or yy+hh*sc>y2+h2+12:return
  vv=ease((p-.42)/.18);pulse=ease((p-.61)/.18);amp=sin(pi*pulse)
  box(xx-7,yy-7,ww*sc+14,hh*sc+14,14,peach,.9*vv,4)
  tx=xx+ww*sc*.76;ty=yy+hh*sc*.78
  if p<.91 and ww<390 and k not in ('actual','inicio','margen','arm','asistenteInfo','catalogo','cierre','gastos','crm','perfil','saldo','ranking','estacion','aceptada','galones','cliente','invitar','carteraFinal'):
   if pulse:dot(tx,ty,12+56*pulse,terra,1-pulse,5)
   c.save();c.translate(tx-130*(1-vv),ty+97*(1-vv));bump=ease((p-.35)/.1)*(1-ease((p-.83)/.08));c.scale(bump,bump);pointer(0,0,amp);c.restore()
def draw(S,f):
 marks=S['marks']+[S['end']];j=max(i for i,v in enumerate(marks[:-1]) if v<=f)
 k=S['shots'][j];u=f-marks[j];dur=marks[j+1]-marks[j];p=u/dur;t=(f-S['start'])/30
 if k[0] in '!@':business(S,k,p,t,(S['chapter']==1 and S['n']%2==0) or S['chapter']==6 or S['n'] in (11,14,17,78))
 elif k=='net':network(S,p,t)
 elif k=='fin':endcard(S,p,t)
 elif k in ['roles','balance','flow','barras']:diagram(S,k,p,t)
 else:app(S,k,p,t,u/30,dur/30,j)
 if k!='fin':
  box(76,1027,1768,4,2,gray,.18);box(76,1027,1768*(f-S['start'])/(S['end']-S['start']),4,2,peach,.93)
 # Cortinilla breve en las transiciones de capítulo.
 if S['first'] and t<.6 and S['n']:
  x=W*ease(t/.6);box(x,0,W,1080,0,peach);box(x+93,0,W,1080,0,terra)
 elif u<8 and (j or not S['first']):box(0,0,W,H,0,paper,.28*(1-ease(u/8)))
 if not S['n'] and t<.4:box(0,0,W,H,0,coal,1-ease(t/.4))
def previews(seq):
 from PIL import Image
 Path('trabajo/stills').mkdir(exist_ok=True)
 setup(1)
 for S in seq:
  for j,(a,b) in enumerate(zip(S['marks'],S['marks'][1:]+[S['end']])):
   draw(S,int(mix(a,b,.72)))
   im=Image.frombuffer('RGBA',(W,H),array,'raw','RGBA',0,1).convert('RGB')
   im.resize((960,540),Image.Resampling.LANCZOS).save(f"trabajo/stills/{S['n']:02}-{j}-{S['shots'][j]}.jpg",quality=92)
def encode(seq,name,k=1,limit=0):
 import av
 setup(k);start=time.time()
 dest=av.open(name,'w')
 codec=os.environ.get('ENCODER','h264_videotoolbox')
 stream=dest.add_stream(codec,rate=30)
 ctx=stream.cctx;ctx.width=W*k;ctx.height=H*k;ctx.pix_fmt='yuv420p';ctx.gop_size=60;ctx.colorspace=1;ctx.color_primaries=1;ctx.color_trc=1
 if codec=='libx264':ctx.options={'preset':'veryfast','crf':'16','threads':'4'}
 else:ctx.bit_rate=6500000*k*k;ctx.options={'realtime':'1','allow_sw':'1'}
 count=0
 for S in seq:
  for f in range(S['start'],S['end']):
   draw(S,f)
   video=av.VideoFrame.from_numpy_buffer(array,format='rgba')
   video=video.reformat(format='yuv420p',dst_colorspace='ITU709')
   video.pts=count
   for packet in stream.encode(video):dest.mux(packet)
   count+=1
   if limit and count>=limit:break
  print(name,S['n'],count,round(count/(time.time()-start),1),'fps',flush=True)
  if limit and count>=limit:break
 for packet in stream.encode():dest.mux(packet)
 dest.close()
if __name__=='__main__':
 if sys.argv[1]=='preview':previews(timeline(True))
 elif sys.argv[1]=='test':encode(timeline(True)[24:28],'trabajo/velocidad.mp4',int(sys.argv[2]),180)
 else:
  k=int(sys.argv[1]);chap=int(sys.argv[2])
  seq=[s for s in json.load(open('recursos/montaje.json')) if s['chapter']==chap]
  if len(sys.argv)>3:
   part=int(sys.argv[3]);seq=seq[part*5:part*5+5]
   encode(seq,f'trabajo/c{k}-{chap:02}-{part}.mp4',k)
  else:encode(seq,f'trabajo/c{k}-{chap:02}.mp4',k)
