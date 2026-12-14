export default [
  {
    "id": "implementar-empresa",
    "tema": "guias",
    "submodulo": "Implementación",
    "titulo": "Implementá una empresa desde cero",
    "roles": "Propietario",
    "requisitos": "Cuenta verificada y datos ficticios para practicar",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Prepará el espacio, su equipo y un primer turno verificable.",
    "pasos": [
      "Creá la empresa y completá Preparar empresa con el perfil que corresponde.",
      "Creá sucursales e invitá a quienes serán responsables de inventario y caja.",
      "Creá un producto de prueba con precio y recibí una compra pequeña en esa sucursal.",
      "Abrí caja, vendé una unidad y verificá ticket, stock y arqueo.",
      "Antes de empezar con datos del negocio, pedí a cada miembro que confirme el acceso a su sucursal."
    ],
    "resultado": "Lista de salida. Roles asignados, stock inicial conciliado, precio validado, ticket revisado y caja cerrada sin diferencias.",
    "relacionados": [
      "crear-empresa",
      "preparar-empresa",
      "recibir-compra",
      "abrir-caja",
      "roles"
    ],
    "captura": "empresa"
  },
  {
    "id": "ciclo-compra",
    "tema": "guias",
    "submodulo": "Compras",
    "titulo": "Del pedido a las existencias",
    "roles": "Propietario o Inventario",
    "requisitos": "Proveedor, SKU y sucursal",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Verificá un pedido parcial y su impacto en stock.",
    "pasos": [
      "Creá y aprobá una orden de 20 unidades de Gasa de práctica a Q3.",
      "Cuando lleguen 12, recibí 12 contra la orden con el documento del proveedor y el lote real del ejercicio.",
      "Comprobá 12 disponibles en la sucursal y 8 pendientes en la orden.",
      "Recibí las 8 restantes cuando lleguen o cerrá el pendiente si el proveedor cancela."
    ],
    "resultado": "Registrá el costo real de cada recepción. El margen utiliza el costo conocido de las unidades vendidas.",
    "relacionados": [
      "crear-orden",
      "aprobar-orden",
      "recibir-orden",
      "consultar-lotes"
    ],
    "captura": "recepcion"
  },
  {
    "id": "ciclo-venta",
    "tema": "guias",
    "submodulo": "Ventas",
    "titulo": "De la venta al cierre de caja",
    "roles": "Propietario o Caja",
    "requisitos": "Stock, precio y caja de la misma sucursal",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Practicá un turno de mostrador completo.",
    "pasos": [
      "Abrí la caja con Q100 de fondo.",
      "Vendé dos unidades a Q12 y recibí Q30. Revisá Q6 de cambio y Q24 de venta.",
      "Comprobá que el inventario tiene dos unidades menos y que el ticket esté en el historial.",
      "Cerrá con el efectivo contado. Si no hubo otros movimientos, el efectivo esperado es Q124."
    ],
    "resultado": "Si detectás una diferencia, verificá retiros, devoluciones, abonos y los documentos del turno antes de aprobarla.",
    "relacionados": [
      "abrir-caja",
      "vender-contado",
      "emitir-ticket",
      "cerrar-caja",
      "kardex"
    ],
    "captura": "caja-abierta"
  },
  {
    "id": "ciclo-credito",
    "tema": "guias",
    "submodulo": "Cobranza",
    "titulo": "De la venta al crédito al cobro",
    "roles": "Propietario o Caja según etapa",
    "requisitos": "Cliente con límite suficiente y caja abierta para efectivo",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Aprendé a seguir una obligación desde la venta hasta el abono.",
    "pasos": [
      "El propietario habilita a Taller Horizonte con un límite de Q500 y confirma el plazo.",
      "Registrá una venta de Q120 al crédito y buscá la obligación del mismo cliente en el estado de cuenta.",
      "Cargá un abono de Q50. Revisá el medio y seleccioná caja si es efectivo.",
      "Verificá que quede Q70 pendiente si era la única obligación y que el cobro figure en el historial."
    ],
    "resultado": "Con varias obligaciones, Cuadrevo aplica el pago al vencimiento más próximo. La venta al crédito no suma su saldo pendiente al efectivo.",
    "relacionados": [
      "editar-credito",
      "vender-credito",
      "registrar-abono",
      "consultar-cartera"
    ],
    "captura": "cartera"
  },
  {
    "id": "ciclo-traslado",
    "tema": "guias",
    "submodulo": "Inventario",
    "titulo": "Mové existencias entre dos sucursales",
    "roles": "Propietario o Inventario según permisos",
    "requisitos": "Dos sucursales y stock en origen",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Controlá existencias mientras la mercancía está en tránsito.",
    "pasos": [
      "Verificá 12 unidades del lote F-DEMO-01 en Sucursal principal.",
      "Despachá 4 hacia Jardines y comprobá que el origen tenga 8 disponibles.",
      "En Jardines, contá las 4 unidades, verificá el lote y recibí el traslado.",
      "Confirmá el ingreso en Kardex y la existencia en destino."
    ],
    "resultado": "Si cambia el plan de entrega antes de recibir, revisá si corresponde cancelar desde el origen.",
    "relacionados": [
      "despachar-traslado",
      "recibir-traslado",
      "cancelar-traslado",
      "kardex"
    ],
    "captura": "kardex"
  },
  {
    "id": "ciclo-revision",
    "tema": "guias",
    "submodulo": "Analytics",
    "titulo": "Revisá el rendimiento mensual",
    "roles": "Propietario",
    "requisitos": "Un mes de actividad y un período de comparación equivalente",
    "ruta": "Centro de Ayuda → Guías",
    "objetivo": "Separá cambios en ventas, costos, caja y cartera antes de decidir compras o cobros.",
    "pasos": [
      "Aplicá el mes y las sucursales en Analytics. Compará con un período equivalente.",
      "Confirmá ventas netas y devoluciones. Revisá cobertura de costo antes de leer el margen POS.",
      "Contrastá el ranking POS con el stock actual para identificar candidatos de baja rotación.",
      "Consultá cartera al corte y antigüedad en Cuentas por cobrar para priorizar seguimiento."
    ],
    "resultado": "Un ranking de ventas muestra el período consultado. Para concluir baja rotación, compará existencias, recepciones y ventas entre varios períodos.",
    "relacionados": [
      "indicadores",
      "consultar-cartera",
      "consultar-lotes",
      "reportes"
    ],
    "captura": "analytics"
  }
];
