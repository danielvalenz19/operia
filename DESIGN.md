# Sello para Operia

La interfaz operativa se siente como un registro de inventario ordenado. El producto, lote y vencimiento se leen antes de cualquier adorno. La acción principal en inventario es registrar una entrada. La tabla ordena primero por fecha de vencimiento. Los estados son palabras visibles y el color refuerza su significado.

## Tokens

El kit Sello en `apps/web/public/brand/operia.css` aporta la marca, los logotipos y el ciruela `#632546`. La aplicación usa un fondo papel `#F6F4F1`, superficies claras, navegación tinta `#29252A` y ciruela para la acción principal y la selección. Poppins local en títulos, sans del sistema para navegación, controles y tablas. Los números de inventario usan cifras tabulares. Los iconos Lucide acompañan etiquetas breves.

## Pantallas operativas

La navegación separa General, Operación y Administración. En móvil, un selector abre los módulos disponibles según el rol. Los selectores de empresa y filtros de inventario comparten un menú con selección visible, navegación por teclado y restitución de foco al cerrar. Los formularios conservan valores al fallar y los diálogos usan el comportamiento modal del navegador.

La tabla de inventario presenta fecha y estado de vencimiento juntos. El encabezado indica que el orden es ascendente y el código abre el historial del lote. En móvil, la fecha y el estado quedan al lado del producto. Prioriza el espacio para nombres de producto, la búsqueda por SKU y el cambio de sucursal.

## Gasolineras

Mostrar arriba el precio vigente por combustible y su fecha efectiva, con la estación a la vista. Antes de guardar un despacho, mostrar el precio por galón y el total. Las cuentas por cobrar muestran los saldos de la empresa; el estado de cuenta conserva la estación de cada despacho.

En conciliación física, mostrar el día, las diferencias en galones y el estado de cada combustible antes del detalle de lecturas. El historial de revisiones queda disponible debajo del cierre correspondiente.

## Centro de Ayuda

La ayuda usa Poppins y el logotipo invertido en una cabecera grafito. El inicio presenta la búsqueda junto a cuatro tareas frecuentes. Los artículos dedican una columna al texto, una a temas y otra al índice de secciones. Las capturas llevan título y ampliación por teclado. A 720 px el menú pasa sobre el artículo y las tablas se desplazan dentro de su región. El sitio y las ediciones PDF comparten texto y orden de lectura. Los manuales de plataforma se mantienen en el repositorio técnico.
