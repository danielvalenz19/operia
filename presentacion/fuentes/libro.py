"""Storyboard y guion de sala sobre fotogramas de los segmentos validados."""
import json,glob,textwrap
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
for k,n in enumerate(['Regular','Medium','SemiBold','Bold']):pdfmetrics.registerFont(TTFont('P'+str(k),f'recursos/brand/fonts/Poppins-{n}.ttf'))
W,H=960,720
doc=canvas.Canvas('entrega/Cuadrevo-Storyboard.pdf',pagesize=(W,H),pageCompression=1)
doc.setTitle('Cuadrevo | Storyboard y guion de locución');doc.setAuthor('Cuadrevo')
coal='#2D2925';terra='#B63D0D';ink='#2C221D';muted='#655148';accent='#FF9D65';paper='#FFF7F0';white='#FFFFFF'
seq=json.load(open('recursos/montaje.json'))
lines=[s.split('|')[-1].replace('^',' ') for s in Path('fuentes/guion.txt').read_text().splitlines() if '|' in s]
def txt(x,y,s,z=14,w=1,col=ink,end=False):
 doc.setFillColor(HexColor(col));doc.setFont('P'+str(w),z)
 if end:doc.drawRightString(x,H-y,s)
 else:doc.drawString(x,H-y,s)
def box(x,y,w,h,col):
 doc.setFillColor(HexColor(col));doc.rect(x,H-y-h,w,h,stroke=0,fill=1)
def img(path,x,y,w,h):doc.drawImage(path,x,H-y-h,width=w,height=h,mask='auto')
def logo(dark=True):img('recursos/brand/logos/cuadrevo-'+('invertido' if dark else 'principal')+'.png',39,25,150,35)
def tm(f):return f'{f//1800:02}:{(f//30)%60:02}'
def wrap(text,x,y,w,size,maxlines,weight=0,col=ink):
 while True:
  parts=['']
  for t in text.split():
   l=(parts[-1]+' '+t).strip()
   if pdfmetrics.stringWidth(l,'P'+str(weight),size)>w:parts.append(t)
   else:parts[-1]=l
  if len(parts)<=maxlines:break
  size-=.5
 assert size>10,(size,text)
 for i,line in enumerate(parts):txt(x,y+i*size*1.41,line,size,weight,col)
def still(s,j):return glob.glob(f"trabajo/qa1/{s['n']:02}-{j}-*.jpg")[0]
def page(num):
 txt(42,696,'Presentación comercial    /    Demostración con datos ficticios',11,1,muted)
 txt(916,696,str(num).zfill(2),12,2,terra,True);doc.showPage()
box(0,0,W,H,coal);logo()
txt(916,51,'PRODUCCIÓN AUDIOVISUAL     /     14 DIC 2026',12,1,paper,True)
txt(40,165,'De la compra al cierre',55,2,paper)
txt(43,213,'Guion de locución y storyboard',25,1,accent)
txt(43,253,'83 escenas    /    10 capítulos    /    15 min 07 s',15,1,paper)
for i in range(10):
 s=next(s for s in seq if s['chapter']==i+1);x=44+(i//5)*452;y=343+59*(i%5)
 txt(x,y,tm(s['start']),15,2,accent);txt(x+75,y,s['title'],16,1,paper);doc.linkRect('',str(i+1),(x,H-y-10,x+419,H-y+24),relative=0,thickness=0)
box(43,643,872,1,'#655148');txt(43,678,'Selecciona un capítulo para ir a sus escenas.',13,0,paper);doc.showPage()
num=2
for ch in range(1,11):
 ss=[s for s in seq if s['chapter']==ch];doc.bookmarkPage(str(ch));doc.addOutlineEntry(ss[0]['title'],str(ch))
 for j in range(0,len(ss),2):
  box(0,0,W,H,paper);logo(False);txt(916,50,f"{ch:02}    /    {ss[0]['title']}",17,2,ink,True)
  for z,s in enumerate(ss[j:j+2]):
   y=86+z*294;box(40,y,880,276,white);n=s['n']
   txt(58,y+32,f"{tm(s['start'])} – {tm(s['end'])}",14,2,terra);txt(897,y+32,f"ESCENA   {n+1:02}",11,1,muted,True)
   img(still(s,len(s['shots'])-1),58,y+52,353,198.56)
   txt(435,y+72,s['head'],20,2,ink)
   wrap(lines[n],435,y+105,457,14,6)
   txt(435,y+245,s['sub'],12,1,terra)
  if j+1==len(ss):
   y=393;img(still(ss[0],0),40,y,411,231.2)
   txt(486,y+38,'En este capítulo',18,2,terra)
   for ii,scene in enumerate(ss):
    txt(486,y+72+ii*20,tm(scene['start'])+'    '+scene['head'],12,1)
  page(num);num+=1
doc.save()
