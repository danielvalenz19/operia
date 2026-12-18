# Cuadrevo · Control de la entrega

Edición del 14 de diciembre de 2026. Ambos archivos se decodificaron completos y se verificaron con FFprobe. MP4 con H.264 High a 30 fps, relación 16∶9, color BT.709, audio AAC estéreo a 48 kHz y subtítulos seleccionables en español.

| Archivo | Resolución | Fotogramas | Duración | Tamaño decimal |
|---|---|---:|---:|---:|
| Cuadrevo-1080p.mp4 | 1920 × 1080 | 27206 | 906.866667 s | 676.1 MB |
| Cuadrevo-4K.mp4 | 3840 × 2160 | 27206 | 906.866667 s | 1418.1 MB |

## Verificaciones

- Las diez entradas del índice incrustado coinciden con los fotogramas de inicio del montaje. Los tiempos del índice de texto se expresan en segundos enteros.
- Se revisaron las 83 escenas por capítulo. Se verificó el conteo de fotogramas de 15 segmentos en cada resolución y se extrajo un fotograma de cada uno de los 142 planos en cada escala antes de ensamblar. También se compararon las vistas reducidas en ambas resoluciones. El detalle ampliado del abono utiliza un encuadre ligeramente más cerrado en UHD.
- Los 249 subtítulos se comprobaron contra el texto íntegro de la locución, sin cruces de tiempo y en un máximo de dos líneas. Las pistas recuperadas de ambos MP4 coinciden con el SRT. El audio AAC de ambas ediciones tiene la misma huella digital.
- La medición EBU R128 del archivo final de 1080p dio −16,5 LUFS integrados, 2,5 LU de rango y −1,7 dB de pico verdadero. La única pausa bajo −53 dB superior a 0,95 segundos ocurre al final sobre el logotipo. Se escucharon muestras de voz y mezcla. La revisión humana no se ha realizado.
- Se recorrió el reproductor en Chrome con ventanas de 1440 y 390 píxeles. Se comprobó carga local, diez accesos de capítulo, saltos, reproducción, aparición y desactivación de subtítulos y ausencia de desplazamiento horizontal. Las pruebas de navegador no cubren televisores, proyectores ni todos los reproductores externos.
- Las capturas pertenecen a una instancia local con nombres y direcciones de ejemplo. Se revisaron las pantallas y textos de la película para descartar referencias ajenas a la marca. La gramática de las etiquetas originales se conserva, incluidas algunas concordancias automáticas en plural con cantidad uno. Las capturas no se retocaron para corregir los textos del producto.
- Los archivos de huella SHA-256 se entregan junto a los MP4. Se puede comprobar la integridad ejecutando `shasum -a 256 -c 1080p.sha256 4K.sha256` desde la carpeta de entrega.
