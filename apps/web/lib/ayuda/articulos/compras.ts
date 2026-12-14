export default [
  {
    "id": "agregar-proveedor",
    "tema": "compras",
    "submodulo": "Proveedores",
    "titulo": "Registrá un proveedor",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Compras activo y acceso de empresa",
    "ruta": "Comercial → Compras → Agregar proveedor",
    "objetivo": "Creá la referencia del proveedor antes de la recepción u orden.",
    "pasos": [
      "Pulsá Agregar proveedor.",
      "Ingresá el Nombre del proveedor y los datos disponibles en el formulario.",
      "Pulsá Guardar y confirmá que aparece en el directorio.",
      "Buscá el nombre en el selector Proveedor de la recepción."
    ],
    "resultado": "El alta habilita la asociación de compras y órdenes. Las obligaciones a proveedores requieren un proceso externo al flujo documentado.",
    "relacionados": [
      "recibir-compra",
      "crear-orden"
    ],
    "captura": "compras"
  },
  {
    "id": "recibir-compra",
    "tema": "compras",
    "submodulo": "Recepciones",
    "titulo": "Recibí una compra en inventario",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Proveedor registrado, artículos de catálogo y sucursal receptora",
    "ruta": "Comercial → Compras → Recibir compra",
    "objetivo": "Incorporá mercadería de proveedor con costo y trazabilidad.",
    "pasos": [
      "Elegí Sucursal y pulsá Recibir compra.",
      "Seleccioná Proveedor e ingresá No. de documento.",
      "Buscá por nombre o SKU y elegí Producto del catálogo. Seleccioná variante si corresponde.",
      "Indicá unidades, costo y lote/vencimiento o series según el producto.",
      "Si hay más líneas, pulsá Agregar artículo y repetí la carga.",
      "Pulsá Guardar y verificá Recepción confirmada e inventario."
    ],
    "resultado": "La recepción aumenta existencias de la sucursal y registra los costos de esas unidades para análisis posterior.",
    "relacionados": [
      "devolver-proveedor",
      "crear-orden"
    ],
    "captura": "recepcion"
  },
  {
    "id": "devolver-proveedor",
    "tema": "compras",
    "submodulo": "Recepciones",
    "titulo": "Devolvé artículos a un proveedor",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Recepción registrada y unidades devueltas físicamente en stock",
    "ruta": "Comercial → Compras → Recepciones de compra",
    "objetivo": "Retirá mercadería rechazada y vinculá la salida con su recepción original.",
    "pasos": [
      "Buscá la recepción y abrí su detalle.",
      "Elegí Devolver al proveedor en la línea o Devolver esta unidad para una serie disponible.",
      "Completá el motivo y cantidad donde aplique.",
      "Pulsá Guardar y revisá el saldo y el historial de la línea."
    ],
    "resultado": "Las unidades vendidas, no disponibles o ya devueltas no pueden devolverse por este flujo.",
    "relacionados": [
      "recibir-compra",
      "kardex"
    ],
    "captura": "compras"
  },
  {
    "id": "crear-orden",
    "tema": "compras",
    "submodulo": "Órdenes",
    "titulo": "Creá una orden de compra",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Proveedor, catálogo y sucursal definidos",
    "ruta": "Comercial → Compras → Órdenes de compra → Nueva orden",
    "objetivo": "Prepará el pedido antes de que llegue la mercadería.",
    "pasos": [
      "Seleccioná la sucursal y abrí Nueva orden.",
      "Elegí proveedor y completá los datos del pedido.",
      "Seleccioná producto, cantidad y costo por línea.",
      "Pulsá Guardar y verificá que aparezca como borrador."
    ],
    "resultado": "El borrador no incorpora inventario. La recepción posterior registra las cantidades efectivamente entregadas.",
    "relacionados": [
      "aprobar-orden",
      "recibir-orden"
    ],
    "captura": "compras"
  },
  {
    "id": "aprobar-orden",
    "tema": "compras",
    "submodulo": "Órdenes",
    "titulo": "Aprobá y marcá enviada una orden",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Orden en borrador y datos revisados",
    "ruta": "Comercial → Compras → Órdenes de compra",
    "objetivo": "Dejá constancia de la aprobación interna y de que el pedido se comunicó al proveedor.",
    "pasos": [
      "Abrí la orden en borrador y revisá sus líneas.",
      "Pulsá Aprobar orden y guardá.",
      "Cuando envíes el pedido por tu canal habitual, pulsá Marcar enviada y guardá.",
      "Verificá la etapa de la orden en el historial."
    ],
    "resultado": "Marcar enviada registra una etapa. El proveedor debe recibir el pedido por el canal comercial correspondiente.",
    "relacionados": [
      "crear-orden",
      "recibir-orden"
    ],
    "captura": "compras"
  },
  {
    "id": "recibir-orden",
    "tema": "compras",
    "submodulo": "Órdenes",
    "titulo": "Recibí mercadería contra una orden",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Orden pendiente de recibir y documento del proveedor",
    "ruta": "Comercial → Compras → Órdenes de compra → Recibir contra orden",
    "objetivo": "Compará entrega con pedido y dejá pendiente lo que aún falta.",
    "pasos": [
      "Seleccioná la orden aprobada, enviada o parcialmente recibida.",
      "Pulsá Recibir contra orden.",
      "Cargá el número de documento y las cantidades efectivamente entregadas.",
      "Completá lote, vencimiento o series si se solicitan y pulsá Guardar.",
      "Revisá el pendiente de cada línea y la recepción en inventario."
    ],
    "resultado": "La orden puede quedar parcial cuando llegan menos unidades de las pendientes.",
    "relacionados": [
      "cerrar-orden",
      "recibir-compra"
    ],
    "captura": "compras"
  },
  {
    "id": "cerrar-orden",
    "tema": "compras",
    "submodulo": "Órdenes",
    "titulo": "Cerrá el saldo pendiente de una orden",
    "roles": "Propietario o Inventario · purchases.manage",
    "requisitos": "Orden abierta con unidades sin recibir",
    "ruta": "Comercial → Compras → Órdenes de compra → Cerrar saldo de la orden",
    "objetivo": "Cerrá pedidos que el proveedor ya no completará.",
    "pasos": [
      "Revisá entregas previas y cantidades pendientes.",
      "Pulsá Cerrar saldo de la orden.",
      "Confirmá el motivo según el diálogo y guardá.",
      "Verificá el estado y conservá la recepción previa para conciliación."
    ],
    "resultado": "Cerrar el saldo impide recibir cantidades adicionales contra esa orden. Las entradas anteriores permanecen registradas.",
    "relacionados": [
      "recibir-orden",
      "devolver-proveedor"
    ],
    "captura": "compras"
  }
];
