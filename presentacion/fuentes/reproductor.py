import json,base64,io
from pathlib import Path
from PIL import Image
import imagen as art
def data(name,mime):return 'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode()
art.setup(1)
art.bg(True,.32)
art.model(0,.47,1375,548,996)
art.logo(107,158,384,True)
art.txt('De la compra',109,490,119,art.paper,2)
art.txt('al cierre',109,622,119,art.paper,2)
art.box(116,710,111,8,4,art.peach)
art.txt('Demostración de Cuadrevo',111,825,48,art.paper,1)
art.txt('Botica Laurel   /   Guatemala',111,898,35,art.peach,1)
Image.fromarray(art.array).convert('RGB').save('entrega/Portada.jpg',quality=95)
chapters=[dict(time=s['start']/30,title=s['title']) for s in json.load(open('recursos/montaje.json')) if s['first']]
html=Path('fuentes/sala.html').read_text()
for k,v in {'@indice':json.dumps(chapters,ensure_ascii=False),'@vtt':data('entrega/Cuadrevo.vtt','text/vtt'),'@portada':data('entrega/Portada.jpg','image/jpeg'),'@logo':data('recursos/brand/logos/cuadrevo-invertido.png','image/png'),'@letra':data('recursos/brand/fonts/Poppins-Medium.ttf','font/ttf')}.items():html=html.replace(k,v)
Path('entrega/Reproducir.html').write_text(html)
