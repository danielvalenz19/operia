# Cuadrevo · Registro naranja

La interfaz operativa se siente como un registro de inventario ordenado. El producto, lote y vencimiento se leen antes de cualquier adorno. La acción principal en inventario es registrar una entrada. La tabla ordena primero por fecha de vencimiento. Los estados son palabras visibles y el color refuerza su significado.

## Tokens

El kit en `apps/web/public/brand/cuadrevo/` aporta los logotipos de Registro, Poppins local y los colores. El nombre y las rutas públicas están en `apps/web/lib/marca.ts`. Sobre el fondo de papel `#FFF7F0` se usan superficies blancas, texto `#2C221D`, acciones `#B63D0D` y navegación grafito `#2D2925` con acentos `#FF9D65`. El logo invertido identifica la navegación y el símbolo identifica el menú plegado. Los iconos Lucide acompañan nombres breves. Usar controles de 44 px, bordes de 8 px de radio y paneles de 12 px. Poppins 400 para lectura, 500 en controles, 600 en encabezados y cifras tabulares en dinero, fechas y cantidades.

## Inicio y reportes por sucursal

Antes, los siete importes tenían igual peso y quedaba una fila incompleta. Dirección necesita distinguir ventas de cobros, abrir caja y detectar faltantes en la sucursal elegida. La primera sección muestra el neto y separa devoluciones del reparto de ventas brutas entre efectivo, medios electrónicos y crédito. Cada tramo conserva el monto en texto. La segunda sección distingue abonos, egresos, recepciones y margen. Abajo se muestran existencias actuales, aunque el reporte cubra otro período. Caja y Ver existencias conservan la sucursal al navegar desde el resumen.

Se conserva el contrato de reportes y el cálculo de importes en el servidor. La presentación no requiere migraciones, permisos adicionales ni cambios de emisor fiscal. Los nombres técnicos de paquetes, rutas, almacenamiento y autenticación permanecen estables. Las exportaciones nuevas llevan la marca Cuadrevo.

## Pantallas operativas

La barra lateral plegable agrupa operación comercial, inventario, finanzas, clientes, análisis y administración. Buscar módulo admite Comando+K o Ctrl+K, flechas, Intro y Escape. La búsqueda usa la misma lista autorizada que el menú. En móvil, un selector abre los módulos disponibles según el rol. Los selectores de empresa y filtros de inventario comparten un menú con selección visible, navegación por teclado y restitución de foco al cerrar. Los formularios conservan valores al fallar y los diálogos usan el comportamiento modal del navegador.

La tabla de inventario presenta fecha y estado de vencimiento juntos. El encabezado indica que el orden es ascendente y el código abre el historial del lote. En móvil, la fecha y el estado quedan al lado del producto. Prioriza el espacio para nombres de producto, la búsqueda por SKU y el cambio de sucursal.

## Gasolineras

Mostrar arriba el precio vigente por combustible y su fecha efectiva, con la estación a la vista. Antes de guardar un despacho, mostrar el precio por galón y el total. Las cuentas por cobrar muestran los saldos de la empresa; el estado de cuenta conserva la estación de cada despacho.

En conciliación física, mostrar el día, las diferencias en galones y el estado de cada combustible antes del detalle de lecturas. El historial de revisiones queda disponible debajo del cierre correspondiente.

## Cobranza y gastos · Tanda 02

La pantalla de cuentas por cobrar abre con el resumen de pendiente, vencido, cobros y crédito disponible. La antigüedad usa cinco tramos visibles y texto de estado además del color. La tabla conserva el nombre como enlace al estado de cuenta; abonos se aplican primero al vencimiento más próximo. En móvil, el buscador ocupa todo el ancho, las fechas y las métricas se agrupan en pares y la tabla conserva desplazamiento horizontal con su encabezado.

Gastos distingue categoría y descripción, medio de pago y monto. Un gasto en efectivo requiere caja abierta y reduce el efectivo esperado; otros medios no mueven el efectivo. En reportes, el margen se muestra como incompleto si hay unidades sin costo registrado. No se sustituyen faltantes con estimaciones.

## Catálogo por variante y unidad serial

La recepción conserva un campo por identificador de cada unidad serializada y costo unitario. En el POS, el selector busca serie/IMEI y expone solo unidades disponibles; el comprobante conserva el identificador. Los traslados diferencian unidades en tránsito de las confirmadas al recibir. En productos de moda, SKU, atributos y disponibilidad quedan juntos por variante para que la selección y el stock correspondan a la misma combinación. El feedback de auditoría visual debe comprobar foco visible, contraste y navegación por teclado en esos controles.

## Analytics, autoservicio y consola

En Analytics la venta neta y su tendencia ocupan el primer bloque. El rango y las sucursales se eligen antes de leer resultados. Cifras financieras usan GTQ y los galones conservan su unidad. Las barras tienen valor explícito; la línea ofrece sus valores en una tabla. El ancho y orden de widgets se guardan; en móvil se apilan y pueden moverse por botones.

Preparar empresa muestra el paso en curso y los pasos guardados con nombres cortos. La lista de preparación abre el módulo responsable. Suscripción distingue preferencia, contrato y solicitudes con estados en texto. La consola usa navegación propia y una tabla para el directorio. Acciones administrativas mantienen el título de la empresa junto al motivo y al código de autenticación. El sitio comercial usa Registro y muestra una captura del producto con datos ficticios rotulados.

## Facturación, cotizaciones y bandeja

Facturación FEL agrupa por sucursal, distingue el sandbox en el título de los documentos y muestra los pasos de configuración, verificación y certificación como acciones distintas. Cotizaciones separa lista y documento imprimible. Los cambios de etapa se pueden realizar por teclado desde el tablero y desde la lista.

WhatsApp conserva el orden conversaciones, historial y atención. En escritorio las tres áreas pueden verse juntas. En anchos reducidos se apilan en orden de lectura. Las notas internas tienen borde discontinuo y etiqueta explícita. Se muestran el vencimiento de la ventana de atención y el estado de consentimiento antes de responder.

## ARM y Mobile

ARM muestra la versión activa, un control para pausarla y la diferencia entre Playground y atención supervisada. El resultado conserva sucursal, hora de consulta y disponibilidad. El botón de aprobación se muestra únicamente en propuestas comerciales aptas para revisión.

Mobile lleva la paleta de Registro a controles nativos. El encabezado concentra empresa y sucursal. Las pestañas visibles dependen del rol y del plan. Las existencias y el precio acompañan a cada producto escaneado. Los estados de conexión, caja y confirmación aparecen cerca de la acción.

## Verificación de Registro naranja · 13 de diciembre de 2026

En Chromium se comprobó que la sesión local previa siguiera abriendo las cuatro empresas de prueba, que el menú plegado mantuviera los nombres accesibles, que el buscador respondiera al teclado y que al abrir Caja o Inventario desde Inicio se mantuviera Sucursal Jardines. Se verificó el acceso al carrito en vista móvil. Los 23 módulos disponibles en Farmacia Brisa Demo se recorrieron con anchos de 320, 390, 768, 1024 y 1366 px para verificar que la página no excediera el ancho del navegador. Las tablas extensas conservan su propio desplazamiento.

Pasaron la compilación web, los controles de TypeScript, 10 pruebas de API y 7 de navegador. Las invitaciones, el restablecimiento y los comprobantes se probaron con correo local. Expo generó los paquetes para Android e iOS. Quedan fuera de esta verificación las pruebas en dispositivos físicos, los proveedores reales y la publicación.

## Cargas de la aplicación web

Una espera se podía confundir con una consulta sin resultados. El componente `Skeleton` reserva el espacio de la información mientras se resuelve una petición. El inicio de sesión y el acceso a la empresa tienen una vista completa. Los paneles de indicadores, el punto de venta, las tablas, las listas y los precios usan la forma de su contenido. A 740 px de espacio disponible o menos, las columnas se apilan y la tabla se simplifica.

El brillo recorre el contenedor cada 1,55 segundos y se desactiva con movimiento reducido. Las figuras son decorativas. La región de estado tiene nombre accesible. Al terminar la consulta se muestra el resultado, el estado vacío o el error con las acciones del módulo. No se añaden esperas al producto ni se modifican contratos de API, datos, permisos o persistencia.

En Chromium, el recorrido de Inventario retiene las respuestas de sesión y de búsqueda. Comprueba la aparición y retirada del estado, la animación en modo normal, el modo estático con movimiento reducido y la transición a cero coincidencias. Pasaron los siete recorridos web y la compilación. Las comprobaciones de carga adicionales usaron datos ficticios de Inicio, Inventario y Punto de venta. Queda sin verificar la experiencia con lectores de pantalla físicos.

## Centro de Ayuda

La ayuda usa Poppins y el logotipo invertido en una cabecera grafito. El inicio presenta la búsqueda junto a cuatro tareas frecuentes. Los artículos dedican una columna al texto, una a temas y otra al índice de secciones. Las capturas llevan título y ampliación por teclado. A 720 px el menú pasa sobre el artículo y las tablas se desplazan dentro de su región. El sitio y las ediciones PDF comparten texto y orden de lectura. Los manuales de plataforma se mantienen en el repositorio técnico.
