# Cuadrevo · De la compra al cierre

La película sigue a Botica Laurel desde la recepción de mercancía hasta el arqueo. El proyecto audiovisual está aislado del código de producción.

## Proyección

Abre [Reproducir.html](entrega/Reproducir.html) en Chrome con el contenido de la carpeta de entrega junto al reproductor. Reproduce el [MP4 de 1080p](entrega/Cuadrevo-1080p.mp4) y ofrece índice interactivo, subtítulos y un enlace al [MP4 4K](entrega/Cuadrevo-4K.mp4). Los dos videos se pueden usar por separado. Para una página web usa la pista [WebVTT](entrega/Cuadrevo.vtt). Para una plataforma de video usa el [SRT](entrega/Cuadrevo.srt) y el [índice](entrega/Capitulos.txt). Se incluye [portada](entrega/Portada.jpg).

El [libro de escenas](entrega/Cuadrevo-Storyboard.pdf) combina texto y fotogramas. También hay [guion](entrega/Guion.md) y [storyboard editable](entrega/Storyboard.md). Antes de presentar, consulta el [inventario funcional](Inventario.md) y las [condiciones de la demostración](Limitaciones.md).

## Volver a renderizar

La carpeta de fuentes incluye los originales de voz y las capturas. No requiere cuentas, secretos, el modelo de voz ni acceso al producto para reproducir el montaje. Se utilizó macOS arm64, Python 3.12.16, FFmpeg y FFprobe 9.0.2. PyAV codifica H.264 con VideoToolbox. El motor alternativo libx264 admite render por CPU. Las versiones de paquetes corresponden al equipo de producción.

Ejecuta los comandos desde esta carpeta en una copia de trabajo para conservar la entrega. La segunda escala es opcional.

```bash
python3.12 -m venv trabajo/py
source trabajo/py/bin/activate
python -m pip install -r fuentes/requisitos.txt
bash fuentes/recrear.sh 1 2
```

Para generar únicamente Full HD usa `bash fuentes/recrear.sh 1`. Para un equipo de menos recursos usa `JOBS=1 ENCODER=libx264 bash fuentes/recrear.sh 1`. Los archivos intermedios quedan en trabajo. Si cambias texto o recursos utiliza un directorio de trabajo nuevo. El render reutiliza segmentos del mismo número de fotogramas, por lo que el conteo por sí solo no detecta un cambio de diseño. Las duraciones, la composición y el orden son reproducibles. El archivo binario puede variar por codificador.

## Editar y comprobar

- `fuentes/guion.txt` organiza capítulos y escenas. Cada fila define los planos, el título breve, el dato destacado y la narración. El signo ^ separa fragmentos sonoros. El prefijo @ usa una maqueta y ! presenta un problema. La carpeta `recursos/sets` contiene 32 vistas de cada uno de los siete modelos. Los nombres restantes corresponden a pantallas, vistas ampliadas o composiciones de `fuentes/imagen.py`.
- `fuentes/tiempo.py` lee las 156 tomas de audio, calcula las entradas de los 142 planos y crea la línea de tiempo a 30 fps, el guion, los capítulos y los subtítulos. `fuentes/imagen.py preview` exporta una muestra previa por plano al ejecutarse con Python. `fuentes/sonido.py` crea música, efectos y mezcla a 48 kHz.
- `python fuentes/render.py 1 6` renderiza el capítulo seis en Full HD después de generar la línea de tiempo. El capítulo cinco se divide en seis bloques. `python fuentes/validar.py 1 pre` valida todos los segmentos y extrae fotogramas a trabajo/qa1. Revisa las imágenes antes de ejecutar `python fuentes/validar.py 1 unir final`. La escala 2 opera sobre los segmentos UHD.
- Para regrabar una frase, instala las dependencias y ejecuta `bash fuentes/modelo.sh`. Este paso descarga el modelo y las voces y comprueba las sumas. Aparta las tomas modificadas de `recursos/voz` y ejecuta `python fuentes/voz.py`. Los nombres empiezan en 00-0. Si se inserta una escena hay que renumerar o regenerar los audios posteriores. Vuelve a ejecutar el montaje. Los textos de portada y las pruebas de duración de la sala corresponden a esta edición.
- `python fuentes/libro.py` prepara el PDF usando los fotogramas de control en Full HD. `python fuentes/reproductor.py` genera la portada y la sala local con subtítulos integrados en HTML. El reproductor de esta edición espera ambos MP4 y el PDF en la misma carpeta.

## Renovar capturas en el repositorio

Este paso opcional depende del monorepositorio, Node 24, paquetes de desarrollo instalados, Prisma generado, Docker y Chromium de Playwright. Coloca el proyecto en la carpeta presentacion de la raíz. Desde presentacion ejecuta `bash fuentes/entorno.sh` en una terminal. Se levantan una copia web, API, correo local y base efímera en puertos 3086, 4086, 11086 y 55486. No se carga el archivo de credenciales del proyecto. Usa un entorno de shell sin variables de proveedores. Cuando Next esté disponible ejecuta en otra terminal los siguientes comandos.

```bash
node fuentes/captura.mjs
node fuentes/ayuda.mjs
```

Detén la terminal del entorno con Ctrl+C para cerrar la copia y los contenedores efímeros. La captura crea otra empresa ficticia con fechas y folios nuevos. Revisa los focos de cámara si cambia la interfaz. La prueba del reproductor se puede repetir en el monorepositorio con Chrome instalado mediante `node fuentes/probar-sala.mjs`.

## Créditos

Identidad, iconos, maquetas 3D y pantallas de Cuadrevo. Los originales de las maquetas están en motion/src/sets.tsx en el repositorio. Se incluyen las vistas prerenderizadas que usa esta producción. Poppins y Lucide conservan los avisos de licencia en recursos/brand. La voz usa Kokoro v1.0, perfil ef_dora con fonética es-419, velocidad 0,94 y motor kokoro-onnx. El [modelo](https://huggingface.co/hexgrad/Kokoro-82M) y los [archivos ONNX](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) no se redistribuyen. Música y efectos compuestos y sintetizados por código, sin pistas de terceros.

## Paquete de producción

El ZIP de fuentes se distribuye por separado de los dos videos. Si lo extraes, copia los archivos MP4 en su subcarpeta entrega para utilizar el reproductor sin volver a renderizar. [Verificación de las dos versiones](Verificacion.md). Las instrucciones anteriores también funcionan desde la carpeta original.

Puedes repetir los controles de entrega con `python fuentes/verificar-entrega.py` una vez terminados los dos renderizados con sus archivos intermedios. Para empaquetar ejecuta `python fuentes/paquete.py`. Los MP4, el ZIP y el directorio temporal quedan fuera del control de versiones. La carpeta de trabajo no se incluye en el ZIP.
