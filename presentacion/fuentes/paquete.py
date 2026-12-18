from pathlib import Path
import zipfile
root=Path('.')
files=[p for p in root.rglob('*') if p.is_file() and p.parts[0] in ['fuentes','recursos','entrega'] and p.suffix not in ['.mp4','.zip','.pyc'] and p.name!='.DS_Store']
files+=list(Path('.').glob('*.md'))+[Path('.gitignore')]
name='Cuadrevo-Produccion.zip'
with zipfile.ZipFile(name,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
 for p in sorted(files):
  z.write(p,Path('presentacion')/p)
with zipfile.ZipFile(name) as z:
 assert z.testzip()==None
 assert not any('trabajo/' in f or '.env' in f for f in z.namelist())
 print(len(z.namelist()),'archivos verificados')
