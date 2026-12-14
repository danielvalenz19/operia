# Informe de entrega del Centro de Ayuda de Cuadrevo

Edición 1.0, 13 de diciembre de 2026. Trabajo realizado y comprobado en local. El código y los archivos descargables se entregan en el repositorio.

## Alcance medido

| Medida | Resultado |
| --- | --- |
| Destinos de módulo en el menú empresarial | 25 |
| Rutas web operativas y públicas existentes, antes de la ayuda | 8 archivos de página |
| Pantallas y layouts del cliente móvil | 8 archivos |
| Componentes existentes de web revisados en el inventario | 29 archivos |
| Declaraciones de rutas o montajes de API indexadas | 162 |
| Persistencia | 88 modelos, 13 enumeraciones y 47 migraciones |
| Documentación publicada en el sitio local | 135 artículos en 16 categorías con 62 etiquetas de submódulo y uso |
| Tareas operativas documentadas | 110 |
| Tareas asociadas con evidencia ejecutada | 55 de 110, 50 % |
| Capturas de pantalla únicas | 41 |
| Artículos con diccionario de campos | 43 |
| Diagramas de procesos | 6 |
| Manuales descargables | 18 · 422 páginas y 329 enlaces internos comprobados |

Las 110 tareas constituyen el denominador de la matriz actual. Todas tienen un artículo. Los porcentajes de la matriz no acreditan que sean todas las tareas del producto. La evidencia enumera el caso ejecutado, con recorridos de navegador y pruebas de API a distintos niveles. Cuando una evidencia cubre una parte de la tarea, se conserva como evidencia asociada y no como certificación completa del procedimiento.

[Inventario de implementación](inventario.json) · [Matriz con módulo, submódulo, permiso, recurso y estado por fila](matriz.csv) · [Asociación de pruebas](validacion.json)

## Seguimiento por tanda

| Tanda | Entrega y verificación pendiente |
| --- | --- |
| 1 · Auditoría y cobertura | Se inventariaron rutas, componentes, capacidades, modelos y migraciones. Falta cerrar la conciliación tarea por tarea frente a toda la interfaz y todos los estados disponibles. |
| 2 · Centro de Ayuda | Rutas, navegación, buscador, visor y descargas implementados. El alcance verificado está en las pruebas de ayuda. |
| 3 · Preparación y administración | Se entregaron alta, recuperación, empresa, equipo, sucursales, capacidades y suscripción. Quedan controles y estados secundarios por validar en navegador. |
| 4 · Operación comercial | Hay procedimientos de catálogo, compras, inventario y POS. Quedan formularios secundarios, casos de conflicto y capturas específicas por tarea. |
| 5 · Finanzas e inteligencia | Hay guías de caja, cartera, gastos, Analytics, el asistente y Fuel. Quedan configuraciones, integraciones y acciones avanzadas por recorrer con evidencia propia. |
| 6 · Sectores, roles y procesos | Hay siete guías sectoriales, tres rutas por rol y seis procesos diagramados. Queda validar de principio a fin con todos los perfiles y sus permisos. |
| 7 · Recursos visuales y PDF | Se entregaron capturas de la interfaz con datos ficticios y los 18 manuales. Faltan secuencias dedicadas para varios estados y flujos secundarios. |
| 8 · Técnica y auditoría final | Se entregó la guía técnica interna y la sección de solución de problemas. La comprobación integral por funcionalidad sigue abierta. |

## Verificación y límites

- Pasaron 10 pruebas de API. Incluyen aislamiento, operaciones comerciales, crédito, precios y saldos Fuel, ARM, SaaS y proveedores simulados.
- Pasaron 7 recorridos de negocio web en la instancia operativa local. El conjunto incluyó identidad, inventario, POS y arqueo, Gasolineras, cotizaciones, SaaS y ARM.
- Las tres pruebas existentes del video comercial se volvieron a ejecutar en la versión actual. La prueba de recuperación ahora identifica el mensaje del reproductor dentro de las alertas de página y las tres pasaron.
- Pasaron las tres pruebas nuevas de ayuda. Comprueban búsqueda sin tildes y por teclado, navegación interna, visor de capturas, ancho de 320 px y el formato de las 18 descargas.
- Pasaron las verificaciones de tipos del workspace, la compilación web, la validación de identificadores y relacionados, la existencia de imágenes y descargas y la revisión de `git diff --check`.
- Las pruebas de proveedor cubren dobles locales. Quedan pendientes la verificación con proveedores reales, dispositivos móviles físicos, permisos de todos los entornos y operaciones sujetas a aprobación.
- Los procedimientos de pago a proveedores, garantías, inventario fraccionario de comercio, listas mayoristas, impuestos configurables y hardware de combustible no se presentan como funciones disponibles. Los manuales antiguos de demostración siguen en el historial documental del repositorio. La nueva ayuda usa Cuadrevo en las vistas y los manuales de cliente.
- Las capturas reflejan pantallas reales con datos ficticios. En la matriz se distingue si el artículo usa una vista asociada o carece de una captura específica. Los PDF se validaron en formato, numeración, densidad de texto y enlaces internos, con revisión de páginas en hojas de contacto y lectura de páginas representativas a mayor resolución. [Verificación por PDF](pdf-verificacion.json)
- Se usó el tema claro del producto y se eligió imprimir desde el mismo contenido con Chromium. El contacto de soporte inicial remite al módulo Soporte.

## Archivos creados y modificados

| Área | Archivos |
| --- | --- |
| Sitio y lectura | Nuevas rutas y componentes en `apps/web/app/ayuda/` |
| Contenido | Artículos por tema, diccionarios y catálogo de manuales en `apps/web/lib/ayuda/` |
| Recursos públicos | Índice de búsqueda, capturas reales y 18 PDF en `apps/web/public/ayuda/` |
| Evidencia y operación | Inventario, matriz CSV, auditoría, guía de mantenimiento y guía técnica en `docs/ayuda/` |
| Generación y comprobación | `scripts/audit-help.mjs`, `scripts/capture-help.mjs`, `scripts/check-help.mjs`, `scripts/render-help-pdfs.mjs` y `scripts/check-help-pdfs.py` |
| Integración y pruebas | Se editaron `apps/web/app/page.tsx`, `apps/web/app/comercial/landing.tsx`, `apps/web/tsconfig.json`, `README.md`, `DESIGN.md` y el selector de alerta de `tests/e2e/product-video.spec.ts`. Se creó `tests/e2e/help.spec.ts`. |

## Descargas y mantenimiento

[Manual general](../../apps/web/public/ayuda/manuales/general.pdf) · [Implementación](../../apps/web/public/ayuda/manuales/implementacion.pdf) · [Administración](../../apps/web/public/ayuda/manuales/administracion.pdf) · [Ventas](../../apps/web/public/ayuda/manuales/ventas.pdf) · [Inventario](../../apps/web/public/ayuda/manuales/inventario.pdf) · [Compras](../../apps/web/public/ayuda/manuales/compras.pdf) · [Caja](../../apps/web/public/ayuda/manuales/caja.pdf) · [Cobranza](../../apps/web/public/ayuda/manuales/cobranza.pdf) · [Analytics](../../apps/web/public/ayuda/manuales/analisis.pdf) · [Seguridad](../../apps/web/public/ayuda/manuales/seguridad.pdf)

[Farmacias](../../apps/web/public/ayuda/manuales/farmacias.pdf) · [Gasolineras](../../apps/web/public/ayuda/manuales/gasolineras.pdf) · [Tecnología](../../apps/web/public/ayuda/manuales/tecnologia.pdf) · [Distribuidoras y ferreterías](../../apps/web/public/ayuda/manuales/distribuidoras.pdf) · [Minoristas](../../apps/web/public/ayuda/manuales/minoristas.pdf) · [Moda](../../apps/web/public/ayuda/manuales/moda.pdf) · [Empleados](../../apps/web/public/ayuda/manuales/empleados.pdf) · [Solución de problemas](../../apps/web/public/ayuda/manuales/soluciones.pdf)

Editá el contenido del tema, actualizá los registros de evidencia y regenerá la matriz, el índice y los PDF antes de publicar una edición. [Instrucciones de mantenimiento](README.md) · [Guía técnica interna](tecnica.md)
