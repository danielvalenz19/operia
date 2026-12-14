export default [
  {
    "id": "agregar-caja",
    "tema": "caja",
    "submodulo": "Caja",
    "titulo": "Agregá una caja por sucursal",
    "roles": "Propietario · cash.approve",
    "requisitos": "Sucursal creada y POS activo",
    "ruta": "Finanzas → Caja → Agregar caja",
    "objetivo": "Separá el efectivo cuando más de un mostrador atiende en el mismo local.",
    "pasos": [
      "Elegí la sucursal y pulsá Agregar caja.",
      "Ingresá Nombre de la caja y pulsá Guardar.",
      "Seleccioná la nueva Caja y verificá que se muestre cerrada hasta registrar el fondo."
    ],
    "resultado": "El nombre ayuda a elegir correctamente el punto de cobro en POS y en arqueos.",
    "relacionados": [
      "abrir-caja",
      "vender-contado"
    ],
    "captura": "caja"
  },
  {
    "id": "abrir-caja",
    "tema": "caja",
    "submodulo": "Caja",
    "titulo": "Abrí una caja con fondo inicial",
    "roles": "Propietario o Caja · cash.open",
    "requisitos": "Caja cerrada y sucursal autorizada",
    "ruta": "Finanzas → Caja → Abrir caja",
    "objetivo": "Habilitá el turno de cobro y registrá físicamente el efectivo de partida.",
    "pasos": [
      "Elegí Sucursal y Caja.",
      "Pulsá Abrir caja.",
      "Ingresá Fondo inicial (Q) con lo que contaste antes de la primera venta.",
      "Guardá y comprobá Caja abierta."
    ],
    "resultado": "Los cobros en efectivo y los movimientos del turno se concilian contra esta caja.",
    "relacionados": [
      "cerrar-caja",
      "vender-contado"
    ],
    "captura": "abrir-caja"
  },
  {
    "id": "movimiento-efectivo",
    "tema": "caja",
    "submodulo": "Caja",
    "titulo": "Registrá un ingreso o retiro de efectivo",
    "roles": "Propietario o Caja · cash.move",
    "requisitos": "Caja abierta en la sucursal",
    "ruta": "Finanzas → Caja → Movimiento de efectivo",
    "objetivo": "Explicá cambios físicos de efectivo ajenos a una venta o abono.",
    "pasos": [
      "Confirmá la caja activa y pulsá Movimiento de efectivo.",
      "En Movimiento seleccioná Ingreso o Egreso según el sentido del efectivo.",
      "Ingresá el monto y el motivo del movimiento.",
      "Guardá y revisá que el efectivo esperado cambie en la dirección correcta."
    ],
    "resultado": "Para un gasto operativo, usá Gastos. Registrar también un retiro duplicaría el efecto en caja.",
    "relacionados": [
      "registrar-gasto",
      "cerrar-caja"
    ],
    "captura": "caja-abierta"
  },
  {
    "id": "cerrar-caja",
    "tema": "caja",
    "submodulo": "Caja",
    "titulo": "Cerrá el turno y registrá el arqueo",
    "roles": "Propietario o Caja · cash.close",
    "requisitos": "Caja abierta y efectivo contado",
    "ruta": "Finanzas → Caja → Cerrar caja",
    "objetivo": "Compará el efectivo físico con el esperado al terminar un turno.",
    "pasos": [
      "Confirmá la sucursal y caja que vas a entregar.",
      "Contá el efectivo físico y abrí Cerrar caja.",
      "Ingresá el total contado y revisá si hay diferencia.",
      "Pulsá Guardar. Si hay diferencia, escalá al propietario antes de aprobar.",
      "Comprobá Caja cerrada y la fila correspondiente en Arqueos anteriores."
    ],
    "resultado": "El cajero carece de autorización para aprobar diferencias. La diferencia queda registrada en el historial.",
    "relacionados": [
      "movimiento-efectivo",
      "solucion-caja"
    ],
    "captura": "cerrar-caja"
  },
  {
    "id": "historial-caja",
    "tema": "caja",
    "submodulo": "Caja",
    "titulo": "Revisá arqueos anteriores",
    "roles": "Propietario o Caja · cash.read",
    "requisitos": "Turnos cerrados para esa caja",
    "ruta": "Finanzas → Caja → Arqueos anteriores",
    "objetivo": "Comprobá el cierre registrado antes de iniciar otro turno o resolver una diferencia.",
    "pasos": [
      "Elegí sucursal y caja.",
      "Buscá el turno en Arqueos anteriores.",
      "Compará fecha, efectivo esperado, efectivo contado y diferencia.",
      "Si la cifra necesita aclaración, revisá tickets, abonos y movimientos del mismo turno."
    ],
    "resultado": "Las ventas al crédito y cobros electrónicos se controlan por separado del efectivo físico.",
    "relacionados": [
      "cerrar-caja",
      "consultar-ventas"
    ],
    "captura": "caja"
  },
  {
    "id": "registrar-gasto",
    "tema": "caja",
    "submodulo": "Gastos",
    "titulo": "Registrá un gasto operativo",
    "roles": "Propietario · expenses.create",
    "requisitos": "Sucursal válida; caja abierta si se paga con efectivo",
    "ruta": "Finanzas → Gastos → Registrar gasto",
    "objetivo": "Registrá una erogación como transporte, mantenimiento o servicios.",
    "pasos": [
      "Elegí sucursal y método de pago.",
      "Si es efectivo, comprobá que la sucursal tenga una caja minorista abierta.",
      "Pulsá Registrar gasto y completá categoría, descripción, fecha y monto según el formulario.",
      "Guardá y buscá el comprobante en Registro de gastos."
    ],
    "resultado": "Un gasto en efectivo reduce el efectivo esperado del turno. Un medio electrónico no lo reduce.",
    "relacionados": [
      "consultar-gastos",
      "movimiento-efectivo"
    ],
    "captura": "gastos"
  },
  {
    "id": "consultar-gastos",
    "tema": "caja",
    "submodulo": "Gastos",
    "titulo": "Consultá el registro de gastos",
    "roles": "Propietario · expenses.read",
    "requisitos": "Sucursal con acceso y fechas del período",
    "ruta": "Finanzas → Gastos → Registro de gastos",
    "objetivo": "Revisá en qué se gastó antes de conciliar caja o revisar rentabilidad.",
    "pasos": [
      "Elegí la sucursal y las fechas.",
      "Pulsá Aplicar fechas.",
      "Compará fecha, categoría, descripción, método y monto entre registros.",
      "Para efectivo, cotejá la caja que figuraba al registrar el gasto."
    ],
    "resultado": "Los gastos y las recepciones de mercadería se muestran en grupos distintos en los reportes.",
    "relacionados": [
      "registrar-gasto",
      "resumen-operativo"
    ],
    "captura": "gastos"
  }
];
