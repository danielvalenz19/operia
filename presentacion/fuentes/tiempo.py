from pathlib import Path
import math,wave,json,sys,textwrap
import numpy as np
from collections import Counter
def stamp(t,srt=False):
 m=round(t*1000);h,m=divmod(m,3600000);mi,m=divmod(m,60000);s,m=divmod(m,1000)
 return (f'{h:02}:' if h or srt else '')+f'{mi:02}:{s:02}'+(f',{m:03}' if srt else '')
def captions(text,z):
 words=text.split()
 count=max(1,math.ceil(len(text)/79),round(len(z)/24000/4.7))
 for n in range(count,len(words)+1):
  cuts=[0]
  for b in range(1,n):
   i=cuts[-1]
   choices=range(i+1,len(words)-(n-b)+1)
   j=min(choices,key=lambda k:abs(len(' '.join(words[:k]))-b*len(text)/n)-(9 if words[k-1][-1] in ',.!?' else 0))
   cuts.append(j)
  cuts.append(len(words))
  parts=[' '.join(words[i:j]) for i,j in zip(cuts,cuts[1:])]
  if max(map(len,parts))<=84:break
 # Use punctuation and nearby valleys in the waveform to break long phrases.
 energy=np.abs(z[:len(z)//240*240].astype(float).reshape(-1,240)).mean(axis=1)
 pen=np.convolve(np.sqrt(energy),np.ones(6)/6,mode='same')
 t=0
 for i,p in enumerate(parts):
  end=len(z)/24000
  if i<n-1:
   estimate=len(' '.join(parts[:i+1]))/len(text)*len(energy)
   dist=np.abs(np.arange(len(energy))-estimate)
   end=np.argmin(dist+pen*.72)/100
   end=max(t+.85,end)
  lines=[p]
  if len(p)>44:
   pairs=[(' '.join(p.split()[:k]),' '.join(p.split()[k:])) for k in range(1,len(p.split()))]
   lines=min(pairs,key=lambda ab:max(map(len,ab))*3+(ab[0].split()[-1].lower() in ('de','el','la','un','y','para','con','en','al','los','que'))*4)
  yield t,end,'\n'.join(lines)
  t=end
def timeline(preview=False):
 seq=[];chapter=0;frame=0;subs=[];index=[];script=['# Cuadrevo · Guion de locución'];board=['# Cuadrevo · Storyboard de producción','','Las imágenes de interfaz son estados reales. Los movimientos de cámara, el cursor y las anotaciones se componen en edición. El orden de los planos sigue la voz.','','| Tiempo | Escena | Acción y recursos | Énfasis |','|---|---|---|---|']
 for ln in Path('fuentes/guion.txt').read_text().splitlines():
  if ln.startswith('#'):
   chapter+=1; title=ln[2:];first=True
   index.append((frame,title)); script+=['',f'## {chapter:02} · {title}',''];continue
  if not ln:continue
  assets,head,sub,txt=ln.split('|');shots=assets.split(',');n=len(seq)
  start=frame; frame+=14 if first else 6; phrases=[]
  for j,p in enumerate(txt.split('^')):
   f=f'recursos/voz/{n:02}-{j}.wav';a=frame
   if Path(f).exists():
    with wave.open(f) as wav:
     z=np.frombuffer(wav.readframes(wav.getnframes()),'<i2')
    duration=len(z)/24000
    for s,e,line in captions(p,z):
     subs.append(f'{len(subs)+1}\n{stamp(frame/30+s,True)} --> {stamp(frame/30+e,True)}\n{line}\n')
   elif preview:duration=len(p)/15
   else:raise ValueError(f)
   frame+=math.ceil(duration*30);phrases.append([a,frame,f]);frame+=8
  frame+=3 if n!=82 else 62
  if len(shots)==len(phrases):marks=[start]+[i[0]-3 for i in phrases[1:]]
  elif len(shots)==3:marks=[start,start+int((frame-start)*.29),start+int((frame-start)*.63)]
  else:marks=[start+(frame-start)*j//len(shots) for j in range(len(shots))]
  if 'ayuda' in shots: marks=[start,phrases[1][0]-3,frame-91]
  if 'arqueo' in shots:marks=[start,start+int((frame-start)*.28),phrases[1][0]-3]
  if 'prueba' in shots:marks=[start,start+int((frame-start)*.28),phrases[1][0]-3]
  seq.append(dict(n=n,chapter=chapter,title=title,head=head,sub=sub,shots=shots,marks=marks,phrases=phrases,start=start,end=frame,first=first))
  first=False
  script+=[f'**{stamp(start/30)} · {head}**','',txt.replace('^',' '),'']
  def action(x):
   if x[0] in '@!':return 'Movimiento orbital del comercio '+x[1]+' y aparición de cifras'
   return {'net':'Conexión animada de sucursales con la marca','flow':'Secuencia animada de compras, inventario, venta y cobro','balance':'Contadores de cierre','roles':'Permisos por responsabilidad','fin':'Logotipo y llamada a la acción','barras':'Barras de ingresos por producto'}.get(x,'Enfoque en '+x)
  board.append(f'| {stamp(start/30)} – {stamp(frame/30)} | {chapter:02}.{n+1:02} · {head} | '+ ' → '.join(action(x) for x in shots)+' | '+sub+' |')
 if not preview:
  for file,data in [('Guion.md',script),('Storyboard.md',board),('Capitulos.txt',[stamp(f/30)+' '+t for f,t in index]),('Cuadrevo.srt',subs)]:
   Path('entrega/'+file).write_text('\n'.join(data)+'\n')
  meta=[';FFMETADATA1','title=Cuadrevo | Presentación y demostración comercial']
  for (a,t),(b,_) in zip(index,index[1:]+[(frame,'')]):meta+=['[CHAPTER]','TIMEBASE=1/30','START='+str(a),'END='+str(b),'title='+t]
  Path('trabajo/chapters.txt').write_text('\n'.join(meta)+'\n')
  Path('recursos/montaje.json').write_text(json.dumps(seq,indent=1,ensure_ascii=False))
 return seq
if __name__=='__main__':
 ss=timeline('--previa' in sys.argv)
 for c in range(1,11):
  sec=[s for s in ss if s['chapter']==c]
  print(c,len(sec),stamp(sec[0]['start']/30),stamp((sec[-1]['end']-sec[0]['start'])/30))
 print(len(ss),stamp(ss[-1]['end']/30))
