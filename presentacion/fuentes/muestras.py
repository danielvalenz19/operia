from PIL import Image,ImageDraw
import glob,os,sys
paths=sorted(glob.glob(sys.argv[1]))
w=int(sys.argv[2]); h=int(w*float(sys.argv[3])); n=int(sys.argv[4])
out=Image.new('RGB',(n*w,((len(paths)+n-1)//n)*(h+16)),'#2D2925')
for i,f in enumerate(paths):
 a=Image.open(f);a.thumbnail((w,h));x=w*(i%n);y=(h+16)*(i//n)
 out.paste(a,(x,y)); ImageDraw.Draw(out).text((x+4,y+h),os.path.basename(f),fill='white')
out.save(sys.argv[5],quality=92)
