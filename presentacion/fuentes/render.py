import sys,subprocess as sp,os,concurrent.futures as cf,math,json,time
k=sys.argv[1];chs=list(map(int,sys.argv[2:])) or [5,6,1,3,7,2,4,8,9,10]
target=json.load(open('recursos/montaje.json'))
def execute(args):
 c,i=args
 file=f'trabajo/c{k}-{c:02}'+('' if i==None else f'-{i}')+'.mp4'
 seq=[s for s in target if s['chapter']==c]
 if i!=None:seq=seq[5*i:5*i+5]
 count=seq[-1]['end']-seq[0]['start']
 def check():
  if not os.path.isfile(file):return False
  return sp.getoutput(f'ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 {file}').strip()==str(count)
 if not check():
  sp.run([sys.executable,'fuentes/imagen.py',k,str(c)]+([] if i==None else [str(i)]),check=True)
 assert check(),file
 print('OK',file,flush=True)
jobs=[(c,i) for c in chs for i in (range(6) if c==5 else [None])]
with cf.ThreadPoolExecutor(int(os.getenv('JOBS','3'))) as pool:list(pool.map(execute,jobs))
