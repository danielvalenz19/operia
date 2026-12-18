"""Valida todos los segmentos antes de ensamblar, después prueba el máster."""
import time,av,subprocess as sp,os,sys,json,re,math,hashlib,wave
from pathlib import Path
from PIL import Image, ImageStat
import numpy as np
k=int(sys.argv[1]);seq=json.load(open('recursos/montaje.json'));total=seq[-1]['end']
quality='4K' if k==2 else '1080p'
dest='entrega/Cuadrevo-'+quality+'.mp4'
out=Path('trabajo/qa'+str(k));out.mkdir(exist_ok=True)
def probe(path):
 return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_chapters','-show_format','-of','json',path]))
def cmd(*args):sp.run(['ffmpeg','-nostdin','-y','-v','error','-xerror',*args],check=True)
def st(s):
 h,m,q=s.split(':');return int(h)*3600+int(m)*60+float(q.replace(',','.'))
def subtitles():
 doc=Path('entrega/Cuadrevo.srt').read_text().strip();end=0;subs=doc.split('\n\n');txt=[]
 for i,sub in enumerate(subs):
  num,line,*words=sub.splitlines();a,b=map(st,line.split(' --> '))
  assert i+1==int(num) and end<=a<b<=total/30 and len(words)<=2 and max(map(len,words))<=46,(num,line)
  end=b;txt.extend(words)
 speech=' '.join(s.split('|')[-1].replace('^',' ') for s in Path('fuentes/guion.txt').read_text().splitlines() if '|' in s)
 assert ' '.join(txt)==speech
 Path('entrega/Cuadrevo.vtt').write_text('WEBVTT\n\n'+re.sub(r'(\d\d:\d\d:\d\d),(\d{3})',r'\1.\2',doc)+'\n')
 print('Subtítulos y locución',len(subs),'bloques',len(speech.split()),'palabras')
def check(filename,count):
 info=probe(filename);s=info['streams'][0]
 assert (s['width'],s['height'],s['avg_frame_rate'],s['codec_name'],int(s['nb_frames']))==(1920*k,1080*k,'30/1','h264',count),filename
 assert abs(float(s['duration'])-count/30)<.03
 return info
def preflight():
 subtitles()
 files=[];report=[];differences=[]
 for ch in range(1,11):
  sections=[s for s in seq if s['chapter']==ch];parts=[sections] if ch!=5 else [sections[j:j+5] for j in range(0,len(sections),5)]
  for pi,p in enumerate(parts):
   file=f'c{k}-{ch:02}'+(f'-{pi}' if ch==5 else '')+'.mp4';path='trabajo/'+file
   count=p[-1]['end']-p[0]['start']
   if os.getenv('WAIT_LOG'):
    for _ in range(360):
     if 'OK '+path in Path(os.environ['WAIT_LOG']).read_text():break
     time.sleep(1)
   files.append("file '"+file+"'");check(path,count)
   frames={}
   for s in p:
    for j,(a,b) in enumerate(zip(s['marks'],s['marks'][1:]+[s['end']])):
     frames[int(a+.72*(b-a))-p[0]['start']]=f"{s['n']:02}-{j}-{s['shots'][j]}.jpg"
   with av.open(path) as container:
    video=container.streams.video[0];video.cctx.thread_type='AUTO'
    for frame,name in frames.items():
     container.seek(int(frame/30/video.time_base),stream=video)
     v=next(f for f in container.decode(video) if f.time>=frame/30-.01)
     assert abs(v.time-frame/30)<.036,(frame,v.time)
     img=v.to_image(width=960,height=540)
     assert min(ImageStat.Stat(img).stddev)>12,name
     img.save(out/name,quality=92)
     reference=Path('trabajo/qa1')/name
     if k==2 and reference.exists():
      diff=np.abs(np.array(img.resize((240,135)),float)-np.array(Image.open(reference).resize((240,135)),float)).mean()
      differences.append([round(float(diff),3),name])
   print('Segmento validado',file,count,len(frames),flush=True)
   report.append([ch,file,count,len(frames)])
 if differences:
  Path('trabajo/diferencias.json').write_text(json.dumps(sorted(differences,reverse=True),indent=2))
  print('Mayor diferencia media con HD',max(differences),flush=True)
  assert max(differences)[0]<10
 Path(f'trabajo/lista{k}.txt').write_text('\n'.join(files)+'\n')
 Path(f'trabajo/control{k}.json').write_text(json.dumps(report))
def join():
 assert Path(f'trabajo/control{k}.json').exists()
 # La copia UHD puede compartir la misma mezcla codificada con la edición Full HD.
 master='entrega/Cuadrevo-1080p.mp4'
 same=k==2 and Path(master).exists() and Path(master).stat().st_mtime>=Path('trabajo/mezcla.wav').stat().st_mtime
 cmd('-f','concat','-safe','0','-i',f'trabajo/lista{k}.txt','-i',master if same else 'trabajo/mezcla.wav','-i','entrega/Cuadrevo.srt','-f','ffmetadata','-i','trabajo/chapters.txt','-map','0:v:0','-map','1:a:0','-map','2:s:0','-map_metadata','3','-map_chapters','3','-c:v','copy',*(['-c:a','copy'] if same else ['-c:a','aac','-b:a','256k','-ar','48000']),'-c:s','mov_text','-metadata:s:a:0','language=spa','-metadata:s:s:0','language=spa','-metadata:s:s:0','handler_name=Español','-disposition:s:0','default','-movie_timescale','30000','-movflags','+faststart',dest)
def final():
 data=check(dest,total);v,a,sub=data['streams'][:3]
 assert len(data['chapters'])==10 and sub['codec_name']=='mov_text' and a['channels']==2 and a['codec_name']=='aac' and a['sample_rate']=='48000'
 assert abs(float(a['duration'])-float(v['duration']))<.05
 for chapter,s in zip(data['chapters'],[s for s in seq if s['first']]):
  assert abs(float(chapter['start_time'])-s['start']/30)<.01 and chapter['tags']['title']==s['title']
 cmd(*(['-hwaccel','videotoolbox'] if sys.platform=='darwin' and k==2 else []),'-i',dest,'-map','0:v:0','-map','0:a:0','-f','null','-')
 with open(dest,'rb') as f:sha=hashlib.file_digest(f,'sha256').hexdigest()
 Path('entrega/'+quality+'.sha256').write_text(sha+'  '+Path(dest).name+'\n')
 captions=sp.check_output(['ffmpeg','-v','error','-i',dest,'-map','0:s:0','-f','srt','-']).decode().strip()
 assert captions==Path('entrega/Cuadrevo.srt').read_text().strip()
 Path('trabajo/final'+str(k)+'.json').write_text(json.dumps(data,indent=1))
 print('Verificado',dest,sha,flush=True)
for action in sys.argv[2:]:{'pre':preflight,'unir':join,'final':final,'srt':subtitles}[action]()
