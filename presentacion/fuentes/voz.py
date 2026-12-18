import time,os,sys,numpy as np,onnxruntime as rt,wave,re
from kokoro_onnx import Kokoro
from pathlib import Path
opt=rt.SessionOptions()
opt.intra_op_num_threads=4
opt.inter_op_num_threads=1
opt.add_session_config_entry("session.intra_op.allow_spinning","0")
k=Kokoro.from_session(rt.InferenceSession("trabajo/model.onnx",opt,providers=["CPUExecutionProvider"]),"trabajo/voces.bin")
def audio(text,voice,speed,file):
 for a,b in [('CSV','ce ese ve'),('SaaS','sas'),('WhatsApp','guatsáp'),('Intelligence','intél yens'),('Analytics','análitics'),('Digifact','díyifact'),('Excel','éxcel'),('ticket','tíquet'),('software','sóftuer')]:
  text=text.replace(a,b)
 ph=k.tokenizer.phonemize(text,'es-419')
 t=time.time()
 y,sr=k.create(ph,voice,speed,lang='es-419',is_phonemes=True,trim=False,sentence_pause=.19,clause_pause=.075)
 strong=np.where(abs(y)>.005)[0]
 y=y[max(0,strong[0]-1300):strong[-1]+2300]
 y[:240]*=np.linspace(0,1,240)
 y[-240:]*=np.linspace(1,0,240)
 print(file,round(len(y)/sr,2),round(time.time()-t,3),ph,flush=True)
 with wave.open(file,'wb') as w:
  w.setparams((1,2,sr,0,'NONE','NONE'))
  w.writeframes((np.clip(y,-1,1)*32760).astype('<i2').tobytes())
if 'test' in sys.argv:
 for v in ['em_alex','ef_dora','em_santa']:
  audio('Cuadrevo. Imagina que estás por cerrar tu negocio. El cajón tiene diez quetzales menos de lo que esperabas.',v,1.0,'trabajo/'+v+'.wav')
else:
 for n,line in enumerate(s for s in Path('fuentes/guion.txt').read_text().splitlines() if '|' in s):
  for j,part in enumerate(line.split('|')[-1].split('^')):
   fname=f'recursos/voz/{n:02}-{j}.wav'
   if not os.path.exists(fname):audio(part,'ef_dora',0.94,fname)
