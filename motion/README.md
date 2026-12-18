# Cuadrevo · Diferentes negocios. Una sola plataforma.

El proyecto de lanzamiento se puede editar sin conectar la aplicación ni iniciar sesión. Incluye la identidad de Registro naranja, las capturas de la demo, los modelos programados en Three.js, 224 vistas de cámara con transparencia y las pistas de audio. Se mantiene separado de las dependencias del producto.

## Entregas

| Composición | Archivo en `out/` | Duración | Formato |
| --- | --- | --- | --- |
| Film | Cuadrevo-70s.mp4 | 70 s | Horizontal |
| Film | Cuadrevo-Web-70s.mp4 | 70 s | Horizontal sin pista de audio |
| Comercial | Cuadrevo-30s.mp4 | 30 s | Horizontal |
| Vertical | Cuadrevo-Reels-30s.mp4 | 30 s | Vertical 9∶16 |
| Corto | Cuadrevo-15s.mp4 | 15 s | Horizontal |
| Logo | Cuadrevo-Logo.mp4 | 5 s | Horizontal sobre fondo oscuro |

Se generan MP4 H.264 a 30 fps, de 1920 × 1080 o 1080 × 1920. Las cinco versiones sonoras llevan audio AAC estéreo a 48 kHz. Los archivos finales se entregan por separado del ZIP editable.

## Edición local

Usamos Node.js 24, npm, Chromium, FFmpeg y FFprobe. Los dos últimos deben estar en el PATH. En macOS o Linux, desde esta carpeta, ejecutá los siguientes comandos.

```sh
npm ci
npx playwright install chromium
export CHROME_PATH="$(node -p "require('playwright').chromium.executablePath()")"
npm run check
npm run studio
```

En Remotion Studio, elegí la composición y mové el cabezal a la escena. Para exportar, cerrá Studio o usá otra terminal con la misma variable CHROME_PATH.

```sh
npm run render
npm run verify
npm run player
```

Para una sola composición usá `npm run render -- Vertical`. Con `npm run render -- Film` se producen ambos cortes de 70 segundos. Para revisar encuadres sin exportar todo usá `STILLS=2.4,13.7,33.8,59,68 npm run render -- Film`. Si hay poca memoria, usá `WORKERS=2 npm run render`.

El verificador decodifica las seis entregas, comprueba formato, duración, dimensiones, cuadros y pistas, extrae una portada y genera hojas de contacto y un informe en `out/qa`. Para revisar un solo corte usá, por ejemplo, `npm run verify -- 30s`.

## Mapa de edición

| Tramo del original | Propósito | Componente |
| --- | --- | --- |
| 0–5 s | Apertura y formación del tablero | Intro |
| 5–12 s | Ventas y existencias | Dashboard |
| 12–27 s | Siete tipos de comercio | Sectors |
| 27–42 s | Búsqueda, venta a crédito y reflejo en la operación | Sale |
| 42–55 s | Tendencia, sucursales, productos y sugerencia simulada | Analytics |
| 55–65 s | Negocios conectados a Cuadrevo | Network |
| 65–70 s | Marca y solicitud de demostración | End |

- `src/config.ts` centraliza colores, tiempos, industrias, curva diaria y pantallas de cada operación. Las posiciones de las industrias corresponden a los índices de los modelos. Para destacar una industria cambiá el orden de los índices de `bank` en Sectors, manteniendo los intervalos de `divs`.
- `src/index.tsx` registra los montajes, coordina la cámara entre escenas, carga Poppins y selecciona la pista. Conservá una duración total que tenga pista o generá la nueva pista antes de exportar.
- `src/elements.tsx` reúne el logotipo por trazos, las máscaras de texto, las ventanas, las tarjetas, las filas, el cursor y la gráfica SVG.
- `src/scenes.tsx` y `src/finale.tsx` controlan la narrativa, los importes y la disposición horizontal y vertical. Los textos y los datos destacados son editables independientemente de las capturas.
- `src/sets.tsx` contiene geometría, luces, materiales y cámara. Después de editarlo, ejecutá `npm run sets` con WebGL disponible. La caché de 32 ángulos por negocio permite repetir la composición sin recalcular la escena 3D en cada fotograma.
- `scripts/music.mjs` sintetiza música, bajos, percusión, barridos y pulsos de interacción con una semilla fija. Para revisar los acentos modificá los tiempos por duración y ejecutá `npm run music`. Los dos cortes de 30 segundos comparten pista.
- `public/screens` contiene capturas de empresas ficticias. Para actualizar las pantallas de farmacia y estación, iniciá la demo local en el puerto 3000, definí DEMO_PASSWORD en tu terminal y ejecutá `node scripts/capture.mjs`. El script también comprueba los estados de carga. Las capturas de catálogo y compras se conservan por separado como `tech.png` y `orders.png`. Evitá capturas de clientes reales.

## Alcance de la demostración

La operación ilustra una venta a crédito de Q95. Las existencias bajan de cuatro a tres, la cartera sube de Q140 a Q235 y las ventas pasan de Q298 a Q393. El montaje combina pantallas de referencia y capas de demostración. No genera una transacción, factura ni movimiento de caja real. El análisis mensual usa otro período ficticio, con Q125,450 y dos sucursales. La recomendación de Intelligence está rotulada como simulación y no se consultó a un proveedor externo.

La identidad proviene del kit de Cuadrevo. Poppins incluye su licencia en `public/brand/fonts/OFL.txt` y los iconos de Lucide en `public/brand/LUCIDE-LICENSE`. La música y los efectos se generaron para esta pieza sin muestras externas. Las maquetas 3D se construyeron con geometría propia. Las dependencias de desarrollo conservan sus respectivas licencias. Antes de producir futuras versiones comerciales, comprobá la modalidad de Remotion que corresponda a tu organización.

## Reproductor local

Después de verificar los archivos, `npm run player` copia el reproductor y prueba las seis versiones en Chromium, en dos tamaños. Abrí `out/Cuadrevo.html` y conservá los MP4, la portada, las fuentes y el logotipo en la misma carpeta. Si recibiste el ZIP de entrega, extraelo por completo antes de abrir el reproductor.
