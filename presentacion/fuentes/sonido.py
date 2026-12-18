"""Composición original, efectos y mezcla a 48 kHz. Sin muestras musicales externas."""
import numpy as np,wave,json,sys,math
from scipy.signal import butter,sosfilt,resample_poly
from functools import lru_cache
rng=np.random.default_rng(914)
sr=48000;seq=json.load(open('recursos/montaje.json'));size=seq[-1]['end']*1600
voice=np.zeros(size,np.float32)
for s in seq:
 for start,end,path in s['phrases']:
  with wave.open(path) as a:
   y=np.frombuffer(a.readframes(a.getnframes()),'<i2').astype('f')/32768
  y=sosfilt(butter(2,78,btype='highpass',fs=24000,output='sos'),y)
  y*=.081/np.sqrt(np.mean(y*y))
  y=resample_poly(y,2,1)
  voice[start*1600:start*1600+len(y)]=y
print('Locución',len(voice)/sr,flush=True)
mus=np.zeros((size,2),np.float32)
@lru_cache(350)
def note(key,midi,d):
 t=np.arange(round(sr*d),dtype='f')/sr;w=2*np.pi*440*2**((midi-69)/12)*t
 if key=='pad':
  y=(.6*np.sin(w)+.35*np.sin(w*1.002)+.23*np.sin(w*.998)+.10*np.sin(w*2))
  env=(1-np.exp(-4*t))*np.minimum(1,(d-t)/1.2)
 elif key=='key':
  y=np.sin(w+.33*np.sin(w*2)*np.exp(-7*t))+.27*np.sin(2.002*w)*np.exp(-3*t)+.08*np.sin(3*w)*np.exp(-4*t)
  env=(1-np.exp(-120*t))*np.exp(-2.4*t)
 elif key=='bass':
  y=np.sin(w)+.26*np.sin(w*2)+.06*np.sin(w*3)
  env=(1-np.exp(-43*t))*np.exp(-1.45*t)
 elif key=='kick':
  y=np.sin(2*np.pi*(54*t+1.62*(1-np.exp(-49*t))));env=np.exp(-14*t)*(1-np.exp(-620*t))
 elif key in ('hat','rim','air'):
  y=rng.normal(size=len(t)).astype('f')
  y=sosfilt(butter(2,[4900,11000] if key=='hat' else ([470,2750] if key=='air' else [880,5300]),'bandpass',fs=sr,output='sos'),y)
  if key=='air':env=np.sin(np.pi*t/d)**3
  else:env=np.exp(-(62 if key=='hat' else 39)*t)
 elif key=='tap':
  y=.6*np.sin(w)+.4*np.sin(w*1.53);env=(1-np.exp(-450*t))*np.exp(-28*t)
 return (y*env*np.minimum(1,(d-t)*24)).astype('f')
def play(t,key,pitch,d,level,pan=0,delay=False):
 y=note(key,pitch,d)
 for i in range(3 if delay else 1):
  j=round(sr*(t+.321*i))
  if not 0<=j<size:continue
  z=y[:size-j]*level*.22**i;side=pan*(-1)**i
  mus[j:j+len(z),0]+=z*(1-side)
  mus[j:j+len(z),1]+=z*(1+side)
# Motivo armónico en re mayor. Cambian la inversión, la instrumentación y la densidad.
chords=[(38,57,61,64,66),(33,57,59,61,64),(35,54,57,61,62),(31,54,57,59,62),(40,55,59,62,66),(42,57,61,64,69),(31,55,59,62,69),(33,55,59,62,64)]
orders=[[0,1,2,3,0,5,3,7],[2,3,0,1,4,5,6,1],[0,5,6,1,2,5,4,7],[3,1,2,0,4,6,0,7]]
first=[s for s in seq if s['first']]
for m,s in enumerate(first):
 start=s['start']/30;stop=(first[m+1]['start']/30 if m<9 else size/sr-2.6)
 span=stop-start;bars=round(span*[89,94,104,92,98,101,94,88,90,96][m]/240)
 beat=span/bars/4
 for b in range(bars):
  at=start+b*4*beat;order=orders[(m+b//16)%4];ch=chords[order[b%8]]
  for i,f in enumerate(ch[1:]):play(at+.009*i,'pad',f,4*beat+1.14,.0053,[-.46,.2,-.2,.46][i])
  play(at,'bass',ch[0],2.15*beat,.017)
  if (b+m)%8 not in [0,7]:play(at+beat*2.5,'bass',ch[0],1.1*beat,.0095)
  if m not in [0,7] and b%8 not in [0,7]:
   for j in [0,2.5]:play(at+beat*j,'kick',0,.32,.019)
   for j in [1,3]:play(at+beat*j,'rim',0,.15,.008,.24)
   for j in [.5,1.5,2.5,3.5]:play(at+beat*j,'hat',0,.13,.008,-.27)
  if b%8!=6:
   figures=[[(0,2),(1.5,3),(2,4)],[(.5,1),(2.5,3)],[(0,3),(1,2),(2.5,1),(3.5,2)],[(0,4),(1.5,2)]]
   for j,(offset,i) in enumerate(figures[(b+m)%4]):
    play(at+beat*offset,'key',ch[i]+(12 if b%8 in [3,7] and j==0 else 0),1.73,.0097+float(rng.random())*.003,(-1)**j*.32,True)
 if m:play(start-.19,'air',0,.82,.022,.08)
 for i,key in enumerate([62,69,76]):play(start+.1+i*.122,'key',key,1.9,.016,(-1)**i*.2,True)
 print('Música',m+1,flush=True)
for sc in seq:
 for j,(a,b) in enumerate(zip(sc['marks'],sc['marks'][1:]+[sc['end']])):
  if j:play(a/30-.19,'air',0,.37,.008,.12)
  if sc['shots'][j] in 'alta apertura orden efectivo credito arqueo abono agente precio aceptar proveedor pos pos2 equipo ajustes panel reportes demo'.split():
   play((a+.695*(b-a))/30,'tap',76,.2,.045,.06)
  if sc['shots'][j] in ['cierre','saldo','ticket','ticket2','recibida','aceptada','arm']:
   for i,key in enumerate([74,81]):play(a/30+.14+.117*i,'key',key,.82,.016,.1,True)
for j,f in enumerate([38,57,62,66,69,76]):play(size/sr-3.15+.1*j,'key',f,2.42,.022,-.27+.08*j,True)
# Respiración de la música bajo la voz y salida de marca.
env=np.sqrt(np.mean(voice.reshape(-1,480)**2,axis=1)) if len(voice)%480==0 else np.sqrt(np.mean(voice[:size//480*480].reshape(-1,480)**2,axis=1))
env=np.convolve(np.minimum(env*38,1),np.hanning(80)/39.5,'same')
for a in range(0,size,sr*12):
 b=min(a+sr*12,size);t=np.arange(a,b)/sr
 gain=np.interp(t*100,np.arange(len(env)),env)
 mus[a:b]*=((1.35-.60*gain)*np.clip((size/sr-t)/1.15,0,1))[:,None]
def write(path,x):
 with wave.open(path,'wb') as f:
  f.setparams((2,3,sr,0,'NONE','NONE'))
  for i in range(0,len(x),sr*8):
   v=x[i:i+sr*8];f.writeframes((np.clip(v,-1,1)*8388607).astype('<i4').view('u1').reshape(-1,4)[:,:3].tobytes())
print('Voz y música RMS',np.sqrt(np.mean(voice**2)),np.sqrt(np.mean(mus**2)),flush=True)
mus+=voice[:,None]
for a in range(0,size,sr*6):
 v=mus[a:a+sr*6];v[:]=.85*np.tanh(v*1.62)
write('trabajo/mezcla.wav',mus)
