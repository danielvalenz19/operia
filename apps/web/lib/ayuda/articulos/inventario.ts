export default [
  {
    "id": "crear-producto",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Creá un producto",
    "roles": "Propietario o Inventario · products.create",
    "requisitos": "Inventario activo y acceso de empresa",
    "ruta": "Inventario → Catálogo → Nuevo producto",
    "objetivo": "Definí el SKU, unidad y trazabilidad antes de recibir mercancía.",
    "pasos": [
      "Pulsá Nuevo producto.",
      "Completá el nombre, SKU, unidad base y datos comerciales.",
      "Elegí control de lotes o serie según cómo se maneja el artículo.",
      "Pulsá Guardar y buscá el SKU en Catálogo."
    ],
    "resultado": "Un producto creado puede quedar sin existencias y sin precio para vender. Registrá después su entrada o recepción.",
    "relacionados": [
      "editar-producto",
      "recibir-compra"
    ],
    "captura": "producto"
  },
  {
    "id": "editar-producto",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Editá un producto, su precio o estado",
    "roles": "Propietario o Inventario · products.update",
    "requisitos": "Producto existente y acceso de empresa",
    "ruta": "Inventario → Catálogo → Editar producto",
    "objetivo": "Actualizá la referencia, precio o estado cuando cambia el catálogo.",
    "pasos": [
      "Buscá por nombre o SKU y pulsá Buscar.",
      "Abrí Editar producto en la fila.",
      "Cambiá los atributos permitidos y revisá el estado activo.",
      "Pulsá Guardar. Confirmá el cambio y verificá la venta de prueba antes de atender a clientes."
    ],
    "resultado": "El precio guardado afecta ventas posteriores. El historial conserva los importes de la operación original.",
    "relacionados": [
      "crear-producto",
      "agregar-variante"
    ],
    "captura": "catalogo"
  },
  {
    "id": "agregar-presentacion",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Agregá una presentación de venta",
    "roles": "Propietario o Inventario · products.manage_prices",
    "requisitos": "Producto existente y acceso de empresa",
    "ruta": "Inventario → Catálogo → Agregar presentación",
    "objetivo": "Vendé paquetes compuestos por un número entero de unidades base.",
    "pasos": [
      "Buscá el producto y abrí Agregar presentación.",
      "Indicá el nombre de la presentación, sus unidades base y precio.",
      "Guardá. En Punto de venta, comprobá el nombre y la disponibilidad del paquete."
    ],
    "resultado": "La venta de una presentación consume las unidades base que configuraste.",
    "relacionados": [
      "crear-producto",
      "vender-contado"
    ],
    "captura": "catalogo"
  },
  {
    "id": "agregar-variante",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Creá o editá una variante",
    "roles": "Propietario o Inventario · products.update",
    "requisitos": "Producto base y una combinación distinguible",
    "ruta": "Inventario → Catálogo → Agregar variante o Editar variante",
    "objetivo": "Separá talla, color o capacidad con SKU y existencias propios.",
    "pasos": [
      "Abrí el producto y elegí Agregar variante.",
      "Ingresá nombre, SKU, atributos y precio de la combinación.",
      "Guardá y verificá el SKU al recibir mercadería.",
      "Para corregir una alternativa existente, abrí Editar variante en esa combinación."
    ],
    "resultado": "Una variante activa se elige explícitamente en recepción y venta. No registres sus unidades como si fueran del producto base.",
    "relacionados": [
      "recibir-compra",
      "manual-moda"
    ],
    "captura": "catalogo"
  },
  {
    "id": "importar-catalogo",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Importá el catálogo con vista previa",
    "roles": "Propietario o Inventario · products.create",
    "requisitos": "Archivo preparado y sucursal elegida si incluye stock",
    "ruta": "Inventario → Catálogo → Importar catálogo",
    "objetivo": "Cargá referencias en lote y corregí las filas antes de escribir cambios.",
    "pasos": [
      "Abrí Importar catálogo y usá la plantilla del diálogo como modelo.",
      "Elegí Archivo de catálogo y pulsá Ver vista previa.",
      "Corregí las filas reportadas y validá de nuevo.",
      "Cuando las filas sean válidas, pulsá Confirmar importación y revisá el catálogo."
    ],
    "resultado": "Si el archivo incluye inventario inicial, comprobá la sucursal, el lote, el vencimiento y el costo antes de confirmar.",
    "relacionados": [
      "crear-producto",
      "consultar-lotes"
    ],
    "captura": "importacion"
  },
  {
    "id": "exportar-catalogo",
    "tema": "inventario",
    "submodulo": "Catálogo",
    "titulo": "Descargá el catálogo",
    "roles": "Propietario o Inventario · products.update",
    "requisitos": "Catálogo activo y acceso de empresa",
    "ruta": "Inventario → Catálogo → Exportar CSV",
    "objetivo": "Revisá referencias fuera de la aplicación o prepará una conciliación.",
    "pasos": [
      "Abrí Catálogo y comprobá la empresa activa.",
      "Pulsá Exportar CSV.",
      "Abrí el archivo y localizá las filas por SKU."
    ],
    "resultado": "Guardá el archivo en un espacio de la empresa con permisos adecuados.",
    "relacionados": [
      "importar-catalogo",
      "consultar-lotes"
    ],
    "captura": "catalogo"
  },
  {
    "id": "consultar-lotes",
    "tema": "inventario",
    "submodulo": "Inventario",
    "titulo": "Consultá existencias, lotes y vencimientos",
    "roles": "Propietario o Inventario · inventory.read",
    "requisitos": "Inventario activo y sucursal autorizada",
    "ruta": "Inventario → Inventario → Lotes y vencimientos",
    "objetivo": "Localizá mercadería y priorizá lotes próximos a vencer.",
    "pasos": [
      "Elegí Sucursal y buscá por producto, SKU o código de lote.",
      "Aplicá el estado Por vencer, Vencido o Vigente según la consulta.",
      "Abrí el código de lote para revisar cantidad y movimientos.",
      "Compará la ubicación física con la sucursal indicada antes de mover unidades."
    ],
    "resultado": "Por vencer abarca hoy y los próximos 30 días. Un vencimiento anterior al día local de Guatemala figura como Vencido.",
    "relacionados": [
      "registrar-entrada",
      "kardex"
    ],
    "captura": "inventario"
  },
  {
    "id": "registrar-entrada",
    "tema": "inventario",
    "submodulo": "Inventario",
    "titulo": "Registrá una entrada de lote",
    "roles": "Propietario o Inventario · inventory.receive",
    "requisitos": "Sucursal autorizada, código y fecha del lote",
    "ruta": "Inventario → Inventario → Registrar entrada",
    "objetivo": "Incorporá un lote inicial o una entrada directa sin documentar una compra.",
    "pasos": [
      "Pulsá Registrar entrada.",
      "Completá Producto, SKU y Código de lote.",
      "Seleccioná Sucursal, indicá Vencimiento y Unidades.",
      "Pulsá Guardar entrada y buscá el código para confirmar el saldo."
    ],
    "resultado": "Si aparece «Revisá los campos del lote», comprobá los obligatorios y que unidades sea un entero positivo.",
    "relacionados": [
      "consultar-lotes",
      "recibir-compra"
    ],
    "captura": "entrada"
  },
  {
    "id": "kardex",
    "tema": "inventario",
    "submodulo": "Kardex",
    "titulo": "Consultá movimientos de inventario",
    "roles": "Propietario o Inventario · inventory.read",
    "requisitos": "Sucursal autorizada",
    "ruta": "Inventario → Kardex → Movimientos de inventario",
    "objetivo": "Rastreá diferencias entre lo contado y lo disponible.",
    "pasos": [
      "Elegí la sucursal e ingresá el texto de búsqueda si hace falta.",
      "Pulsá Buscar y compará fecha, operación, cantidad y referencia.",
      "Para aislar un lote, abrí su código desde Inventario y revisá el historial del lote."
    ],
    "resultado": "Un saldo puede incluir compras, ventas, devoluciones, ajustes y traslados. Contrastá los movimientos en la misma sucursal.",
    "relacionados": [
      "ajustar-conteo",
      "consultar-lotes"
    ],
    "captura": "kardex"
  },
  {
    "id": "ajustar-conteo",
    "tema": "inventario",
    "submodulo": "Kardex",
    "titulo": "Ajustá la existencia de un lote",
    "roles": "Propietario o Inventario · inventory.adjust",
    "requisitos": "Conteo físico completo y lote de la sucursal",
    "ruta": "Inventario → Inventario → Código de lote → Ajustar conteo",
    "objetivo": "Corrigí una diferencia documentada entre el sistema y la mercancía real.",
    "pasos": [
      "Abrí el lote y anotá la existencia esperada.",
      "Pulsá Ajustar conteo.",
      "Escribí el total contado y el motivo. Para una salida por merma, calculá el saldo físico restante.",
      "Pulsá Guardar y revisá el nuevo saldo y el movimiento."
    ],
    "resultado": "El conteo representa el saldo final del lote, no las unidades que querés sumar o restar. Si el lote es serializado, revisá las unidades individuales antes de ajustar el saldo.",
    "relacionados": [
      "kardex",
      "solucion-inventario"
    ],
    "captura": "kardex"
  },
  {
    "id": "despachar-traslado",
    "tema": "inventario",
    "submodulo": "Traslados",
    "titulo": "Despachá un traslado",
    "roles": "Propietario o Inventario · inventory.transfer",
    "requisitos": "Stock en origen y una sucursal de destino permitida",
    "ruta": "Inventario → Inventario → Código de lote → Despachar traslado",
    "objetivo": "Registrá la salida de mercadería que viajará a otro local.",
    "pasos": [
      "Abrí el lote de la sucursal de origen.",
      "Si es serializado, el formulario incluye la lista de unidades a mover.",
      "Pulsá Despachar traslado, seleccioná destino e indicá Unidades a trasladar o marcá las series. Completá Motivo del traslado.",
      "Guardá y buscá el traslado en Kardex."
    ],
    "resultado": "El stock despachado sale del disponible del origen y queda en tránsito hasta recibirlo o cancelarlo.",
    "relacionados": [
      "recibir-traslado",
      "cancelar-traslado"
    ],
    "captura": "kardex"
  },
  {
    "id": "recibir-traslado",
    "tema": "inventario",
    "submodulo": "Traslados",
    "titulo": "Recibí un traslado",
    "roles": "Propietario · inventory.transfer",
    "requisitos": "Traslado en tránsito y acceso al destino",
    "ruta": "Inventario → Kardex → Traslados → Recibir traslado",
    "objetivo": "Reconocé en destino lo que llegó físicamente.",
    "pasos": [
      "Seleccioná la sucursal de destino.",
      "Encontrá el despacho por origen y referencia.",
      "Compará cantidad y series con lo entregado.",
      "Pulsá Recibir traslado. Indicá Unidades recibidas, verificá las series que llegaron y escribí el motivo si hay diferencia. Guardá."
    ],
    "resultado": "La recepción incorpora la mercadería al destino. Investigá una diferencia antes de confirmar.",
    "relacionados": [
      "despachar-traslado",
      "kardex"
    ],
    "captura": "kardex"
  },
  {
    "id": "cancelar-traslado",
    "tema": "inventario",
    "submodulo": "Traslados",
    "titulo": "Cancelá un traslado en tránsito",
    "roles": "Propietario cuando el control está disponible · inventory.transfer",
    "requisitos": "Traslado pendiente de recepción y acceso al origen",
    "ruta": "Inventario → Kardex → Traslados → Cancelar traslado",
    "objetivo": "Dejá sin efecto un despacho que no se debe recibir.",
    "pasos": [
      "Localizá el traslado en la sucursal de origen.",
      "Verificá que siga en tránsito y que el origen conserve físicamente la mercadería.",
      "Pulsá Cancelar traslado, completá el motivo que solicita el diálogo y guardá.",
      "Verificá el estado y el saldo del origen."
    ],
    "resultado": "Un traslado recibido ya completó el movimiento. Revisá un nuevo traslado si la mercadería debe volver.",
    "relacionados": [
      "despachar-traslado",
      "recibir-traslado"
    ],
    "captura": "kardex"
  },
  {
    "id": "cuarentena",
    "submodulo": "Inventario",
    "titulo": "Poné un lote en cuarentena",
    "roles": "Propietario o Inventario · inventory.adjust",
    "requisitos": "Lote identificado; protocolo interno para separar mercadería",
    "ruta": "Inventario → Inventario → Código de lote → Ajustar conteo",
    "objetivo": "Retené un lote físicamente separado mientras comprobás si se puede vender.",
    "pasos": [
      "Abrí el detalle del lote en la sucursal que lo tiene.",
      "Pulsá Ajustar conteo. Comprobá las Unidades contadas con el conteo físico.",
      "Marcá Mantener en cuarentena y completá Motivo del ajuste.",
      "Guardá. Verificá el estado del lote y revisá la elegibilidad en POS antes de autorizar su venta."
    ],
    "resultado": "Conservá el registro del lote y su motivo. Si después autorizás liberarlo según tu proceso, revisá conteo y estado antes de desmarcar la casilla.",
    "relacionados": [
      "ajustar-conteo",
      "consultar-lotes",
      "manual-farmacia"
    ],
    "captura": "kardex",
    "tema": "inventario"
  },
  {
    "id": "stock-bajo",
    "submodulo": "Catálogo",
    "titulo": "Detectá productos bajo el mínimo",
    "roles": "Propietario o Inventario · products.read",
    "requisitos": "Umbral de stock mínimo definido por producto",
    "ruta": "Inventario → Catálogo → Buscar",
    "objetivo": "Ubicá referencias a reponer y validá el saldo antes de ordenar.",
    "pasos": [
      "Elegí sucursal y buscá por SKU o grupo.",
      "Compará las unidades disponibles con el mínimo. Revisá las filas señaladas Bajo mínimo.",
      "Consultá órdenes y traslados pendientes para saber si hay unidades en camino.",
      "Si falta mercadería, prepará una orden con el proveedor."
    ],
    "resultado": "Bajo mínimo compara la disponibilidad con el umbral guardado. Un mínimo de cero puede dejar sin señal un producto que todavía necesita reposición según la política del negocio.",
    "relacionados": [
      "editar-producto",
      "crear-orden",
      "consultar-lotes"
    ],
    "captura": "catalogo",
    "tema": "inventario"
  }
];
