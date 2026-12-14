export default [
  {
    "id": "rol-propietario",
    "tema": "equipo",
    "submodulo": "Propietario",
    "titulo": "Ruta de aprendizaje para propietarios",
    "roles": "Propietario",
    "requisitos": "Empresa activa con acceso empresarial",
    "ruta": "Centro de Ayuda → Equipo",
    "objetivo": "Aprendé a preparar y supervisar el negocio con una cuenta propietaria.",
    "pasos": [
      "Completá el alta y revisá el sector, plan y capacidades.",
      "Invitá al equipo y asigná sucursales. Separá las cuentas personales.",
      "Practicá una devolución y un arqueo con discrepancia para conocer las tareas de revisión.",
      "Consultá ventas, margen, gastos y cartera al corte. Usá Soporte para incidencias reproducibles."
    ],
    "resultado": "El rol reúne responsabilidades de empresa. Console tiene permisos de plataforma independientes.",
    "relacionados": [
      "implementar-empresa",
      "roles",
      "indicadores",
      "soporte"
    ],
    "captura": "configuracion"
  },
  {
    "id": "rol-inventario",
    "tema": "equipo",
    "submodulo": "Inventario",
    "titulo": "Ruta de aprendizaje para inventario",
    "roles": "Inventario",
    "requisitos": "Invitación aceptada y sucursal autorizada",
    "ruta": "Centro de Ayuda → Equipo",
    "objetivo": "Practicá las tareas necesarias para sostener un stock confiable.",
    "pasos": [
      "Confirmá el acceso a tu empresa y sucursal.",
      "Creá un producto de práctica si tenés acceso de empresa. Recibí una compra y verificá el lote o la serie.",
      "Consultá el Kardex y practicá un ajuste documentado.",
      "Despachá o recibí un traslado según el acceso de tu sucursal."
    ],
    "resultado": "Si una acción de catálogo de empresa no aparece, pedí al propietario comprobar el alcance antes de cambiar el flujo.",
    "relacionados": [
      "aceptar-invitacion",
      "recibir-compra",
      "ajustar-conteo",
      "ciclo-traslado"
    ],
    "captura": "inventario"
  },
  {
    "id": "rol-caja",
    "tema": "equipo",
    "submodulo": "Caja",
    "titulo": "Ruta de aprendizaje para caja",
    "roles": "Caja",
    "requisitos": "Invitación aceptada, sucursal y caja asignadas",
    "ruta": "Centro de Ayuda → Equipo",
    "objetivo": "Practicá el turno básico, sus comprobantes y abonos.",
    "pasos": [
      "Entrá con tu cuenta y verificá empresa y sucursal.",
      "Abrí caja con el fondo contado y simulá una venta en efectivo.",
      "Consultá el ticket y practicá un abono en una cuenta de prueba cuando el módulo esté activo.",
      "Cerrá caja y escalá las diferencias o devoluciones al propietario."
    ],
    "resultado": "El cajero tiene controles de venta y cobro. El propietario administra condiciones de crédito y aprueba operaciones restringidas.",
    "relacionados": [
      "ingresar",
      "ciclo-venta",
      "registrar-abono",
      "solucion-caja"
    ],
    "captura": "caja"
  }
];
