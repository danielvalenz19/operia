export default [
  {
    "id": "vender-contado",
    "tema": "ventas",
    "submodulo": "Punto de venta",
    "titulo": "Registrá una venta al contado",
    "roles": "Propietario o Caja · sales.create",
    "requisitos": "Caja abierta, productos disponibles y precios definidos",
    "ruta": "Comercial → Punto de venta → Carrito",
    "objetivo": "Cobrá una venta y entregá un ticket interno.",
    "pasos": [
      "Elegí sucursal y Caja de venta.",
      "Buscá el artículo por nombre, SKU o código de barras cuando esté cargado.",
      "Agregá la unidad, presentación, variante o serie disponible y confirmá cantidades.",
      "Seleccioná el medio de pago. Si es efectivo, ingresá Efectivo recibido (Q) y verificá el cambio.",
      "Revisá el total y pulsá Confirmar venta.",
      "Esperá el Ticket interno antes de entregar los artículos."
    ],
    "resultado": "POS descuenta existencias y registra el cobro. El efectivo incide en el arqueo, y el ticket conserva precios y unidades de la venta.",
    "relacionados": [
      "abrir-caja",
      "emitir-ticket"
    ],
    "captura": "carrito-pos"
  },
  {
    "id": "vender-credito",
    "tema": "ventas",
    "submodulo": "Punto de venta",
    "titulo": "Registrá una venta al crédito",
    "roles": "Propietario o Caja · sales.create",
    "requisitos": "Caja abierta, módulo de crédito y cliente habilitado con saldo disponible",
    "ruta": "Comercial → Punto de venta → Carrito → Crédito",
    "objetivo": "Registrá una venta cuyo saldo se cobrará después.",
    "pasos": [
      "Agregá los artículos al carrito y elegí la condición Crédito comercial.",
      "Buscá y elegí el cliente autorizado. Revisá su crédito antes de confirmar.",
      "Verificá importe y las condiciones que se muestran. Pulsá Confirmar venta.",
      "Abrí Cuentas por cobrar y comprobá la obligación en el estado de cuenta."
    ],
    "resultado": "El crédito afecta existencias y cartera. La porción pendiente no aumenta el efectivo esperado en caja.",
    "relacionados": [
      "editar-credito",
      "registrar-abono"
    ],
    "captura": "pos"
  },
  {
    "id": "cobrar-combinado",
    "tema": "ventas",
    "submodulo": "Punto de venta",
    "titulo": "Cobrá una venta con medios combinados",
    "roles": "Propietario o Caja · sales.create",
    "requisitos": "Caja abierta y carrito con total mayor que cero",
    "ruta": "Comercial → Punto de venta → Carrito",
    "objetivo": "Distribuí un cobro entre efectivo y tarjeta o transferencia cuando el cliente lo pide.",
    "pasos": [
      "En Forma de pago elegí Tarjeta, transferencia o pago mixto.",
      "Ingresá los importes y la referencia que solicita la sección de pago electrónico.",
      "Comprobá que el total de los medios coincida con la venta.",
      "Pulsá Confirmar venta y revisá el reparto en el ticket."
    ],
    "resultado": "Solo los importes que corresponden a efectivo entran en el cálculo de efectivo esperado.",
    "relacionados": [
      "vender-contado",
      "cerrar-caja"
    ],
    "captura": "error-pago-pos"
  },
  {
    "id": "consultar-ventas",
    "tema": "ventas",
    "submodulo": "Historial de ventas",
    "titulo": "Localizá una venta en el historial",
    "roles": "Propietario o Caja · sales.read",
    "requisitos": "Sucursal y venta registradas",
    "ruta": "Comercial → Punto de venta → Historial de ventas",
    "objetivo": "Volvé a abrir el ticket cuando el cliente necesita una copia o reporta un problema.",
    "pasos": [
      "Elegí la sucursal en la que se registró la venta.",
      "Buscá la referencia y el monto en Historial de ventas.",
      "Abrí el detalle para comparar artículos, cobros y datos de devolución.",
      "Usá la referencia del ticket para explicar una discrepancia."
    ],
    "resultado": "La sucursal debe coincidir con el origen de la venta, aunque el cliente opere con varios locales.",
    "relacionados": [
      "emitir-ticket",
      "devolver-venta"
    ],
    "captura": "pos"
  },
  {
    "id": "emitir-ticket",
    "tema": "ventas",
    "submodulo": "Ticket interno",
    "titulo": "Imprimí un ticket de venta",
    "roles": "Propietario o Caja · sales.read",
    "requisitos": "Venta confirmada",
    "ruta": "Comercial → Punto de venta → Ticket interno → Imprimir ticket",
    "objetivo": "Entregá una copia interna al cliente o archivá un comprobante de la operación.",
    "pasos": [
      "Abrí el ticket después de confirmar o desde Historial de ventas.",
      "Pulsá Imprimir ticket.",
      "Elegí la impresora o destino PDF en el diálogo del navegador.",
      "Revisá total, forma de pago y referencia en la copia."
    ],
    "resultado": "Ticket interno y documento FEL tienen procedimientos y estados distintos.",
    "relacionados": [
      "enviar-ticket",
      "crear-fel"
    ],
    "captura": "ticket-pos"
  },
  {
    "id": "enviar-ticket",
    "tema": "ventas",
    "submodulo": "Ticket interno",
    "titulo": "Enviá un comprobante por correo",
    "roles": "Propietario o Caja · sales.email",
    "requisitos": "Venta registrada, dirección autorizada y correo configurado",
    "ruta": "Comercial → Punto de venta → Ticket interno → Enviar comprobante por correo",
    "objetivo": "Entregá al cliente una copia cuando solicita recibirla por correo.",
    "pasos": [
      "Abrí el Ticket interno y pulsá Enviar comprobante por correo.",
      "Ingresá Correo del cliente y guardá.",
      "Usá Consultar estado del correo para revisar el último intento.",
      "Si figura Aceptado por correo, corroborá con el cliente si necesita confirmar recepción."
    ],
    "resultado": "La aceptación del mensaje por el servicio de correo no confirma que el destinatario lo haya leído.",
    "relacionados": [
      "emitir-ticket",
      "consultar-ventas"
    ],
    "captura": "pos"
  },
  {
    "id": "devolver-venta",
    "tema": "ventas",
    "submodulo": "Ticket interno",
    "titulo": "Procesá una devolución de venta",
    "roles": "Propietario · sales.refund",
    "requisitos": "Ticket de la sucursal, devolución válida y acceso de propietario",
    "ruta": "Comercial → Punto de venta → Ticket interno → Devolver venta",
    "objetivo": "Registrá la devolución contra el ticket original para conservar la trazabilidad.",
    "pasos": [
      "Abrí la venta en Historial de ventas y localizá Devolver venta.",
      "Seleccioná las unidades devueltas y la disposición que permita el formulario.",
      "Dejá el motivo y confirmá el monto de devolución.",
      "Guardá y revisá el ticket, Kardex y la caja correspondiente."
    ],
    "resultado": "La devolución impacta reportes y puede afectar caja e inventario según el pago y la disposición. Las unidades no aptas no deben volver como disponibles.",
    "relacionados": [
      "consultar-ventas",
      "kardex"
    ],
    "captura": "pos"
  }
];
