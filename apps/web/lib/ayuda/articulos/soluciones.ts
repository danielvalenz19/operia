export default [
  {
    "id": "solucion-acceso",
    "tema": "soluciones",
    "submodulo": "Acceso · Operación bloqueada",
    "titulo": "No puedo ingresar o no veo un módulo",
    "roles": "Todos",
    "requisitos": "Acceso al correo y datos de la empresa",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Diagnosticá credenciales, invitación, MFA o una restricción del espacio.",
    "pasos": [
      "Si aparece «Revisá tu correo y contraseña», comprobá la dirección y recuperá la contraseña.",
      "Si aparece Verificá tu identidad, revisá el código actual o usá un código de recuperación válido.",
      "Si podés entrar, confirmá Empresa, rol, sucursal, capacidad y plan con el propietario.",
      "Si el problema sigue, anotá el módulo, la hora y el mensaje exacto y contactá a Soporte."
    ],
    "resultado": "Una cuenta suspendida o una invitación vencida requieren intervención de la persona responsable. Evitá compartir contraseñas o códigos.",
    "relacionados": [
      "recuperar",
      "roles",
      "soporte"
    ],
    "captura": "acceso"
  },
  {
    "id": "solucion-venta",
    "tema": "soluciones",
    "submodulo": "Venta · Cobro bloqueado",
    "titulo": "No encuentro un producto o no puedo confirmar la venta",
    "roles": "Propietario o Caja",
    "requisitos": "POS activo",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Detectá stock, precio, caja o una condición de crédito que impide registrar la venta.",
    "pasos": [
      "Confirmá Empresa, Sucursal y Caja de venta. Si dice Caja cerrada, abrí el turno de esa caja.",
      "Buscá el SKU completo. Si falta, pedí revisar si el producto está archivado, restringido, sin precio o sin existencias disponibles.",
      "Si es serializado, seleccioná una unidad disponible. Si es crédito, comprobá cliente habilitado y límite.",
      "Si la confirmación se interrumpe, verificá Historial de ventas y stock antes de reintentar.",
      "Escalá con hora, sucursal, SKU, método de pago y mensaje exacto."
    ],
    "resultado": "Un lote vencido o no apto puede figurar en consultas de inventario sin estar disponible para venta.",
    "relacionados": [
      "vender-contado",
      "consultar-lotes",
      "soporte"
    ],
    "captura": "pos"
  },
  {
    "id": "solucion-inventario",
    "tema": "soluciones",
    "submodulo": "Inventario · Diferencia",
    "titulo": "El inventario no coincide con el conteo",
    "roles": "Propietario o Inventario",
    "requisitos": "Lote, variante o serie identificados",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Rastreá la diferencia por ubicación y movimiento antes de corregir el saldo.",
    "pasos": [
      "Confirmá empresa y sucursal. Revisá SKU, variante, lote o serie exactos.",
      "Compará Kardex con compras, devoluciones, ventas y traslados pendientes de recibir.",
      "Volvé a contar físicamente y usá Ajustar conteo solo si conocés el saldo correcto y el motivo.",
      "Si no se explica la diferencia, recopilá saldo esperado, saldo físico y referencias de los movimientos y pedí revisión."
    ],
    "resultado": "Cuando un traslado está en tránsito, su disponibilidad no se debe sumar al destino hasta recibirlo.",
    "relacionados": [
      "kardex",
      "ajustar-conteo",
      "recibir-traslado"
    ],
    "captura": "kardex"
  },
  {
    "id": "solucion-caja",
    "tema": "soluciones",
    "submodulo": "Caja · Cierre",
    "titulo": "No puedo cerrar caja o tengo una diferencia",
    "roles": "Propietario o Caja",
    "requisitos": "Turno identificado y recuento físico",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Encontrá el origen de una diferencia o falta de autorización.",
    "pasos": [
      "Revisá sucursal, caja y fecha del turno. Contá efectivo de nuevo.",
      "Sumá fondo, cobros y abonos en efectivo y compará retiros, gastos y devoluciones del turno.",
      "Excluí cobros electrónicos y crédito pendiente del efectivo físico.",
      "Si sos Caja y la diferencia permanece, solicitá al propietario revisar y aprobar el cierre.",
      "Para soporte, registrá fondo, esperado, contado, diferencia y mensajes sin adjuntar datos personales."
    ],
    "resultado": "Cada caja tiene su propio turno. Revisá si el POS cobró en otra caja de la misma sucursal.",
    "relacionados": [
      "cerrar-caja",
      "historial-caja",
      "movimiento-efectivo"
    ],
    "captura": "cerrar-caja"
  },
  {
    "id": "solucion-pago",
    "tema": "soluciones",
    "submodulo": "Cartera · Cobro bloqueado",
    "titulo": "No puedo registrar un abono",
    "roles": "Propietario o Caja",
    "requisitos": "Cliente y obligación visibles",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Identificá si el problema está en el saldo, autorización o caja.",
    "pasos": [
      "Abrí el estado de cuenta correcto, revisá el pendiente y corroborá que el pago no se haya aplicado ya.",
      "Confirmá que el rol puede cobrar y que el monto no excede lo pendiente.",
      "Si es efectivo, confirmá que la caja de la misma sucursal esté abierta.",
      "Si la petición se interrumpió, revisá Abonos recientes antes de reintentar y conservá el mensaje exacto para soporte."
    ],
    "resultado": "El abono en efectivo genera un movimiento de la caja seleccionada. Una referencia del medio facilita la conciliación.",
    "relacionados": [
      "registrar-abono",
      "abrir-caja",
      "soporte"
    ],
    "captura": "cartera"
  },
  {
    "id": "solucion-reportes",
    "tema": "soluciones",
    "submodulo": "Análisis · Revisión",
    "titulo": "Un reporte muestra resultados inesperados",
    "roles": "Propietario",
    "requisitos": "Acceso a Analytics y operaciones de origen",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Comprobá el período, la cobertura de costo y la definición del indicador.",
    "pasos": [
      "Revisá sucursales, canal y fechas aplicadas. Confirmá si comparás períodos equivalentes.",
      "Separá ventas netas, cobros y devoluciones. Comprobá cobertura de costo cuando interpretés el margen.",
      "Si comparás inventario con un período pasado, verificá que representa existencias al momento de consultar.",
      "Si encontrás una operación omitida, guardá filtros, indicador, importe esperado y referencia para revisión."
    ],
    "resultado": "Los valores de corte y los valores actuales usan tiempos distintos. La diferencia puede ser válida aunque ambos aparezcan en el mismo panel.",
    "relacionados": [
      "indicadores",
      "reportes",
      "soporte"
    ],
    "captura": "analytics"
  },
  {
    "id": "solucion-devolucion",
    "tema": "soluciones",
    "submodulo": "Ventas · Permisos",
    "titulo": "No puedo devolver o anular una operación",
    "roles": "Propietario o Caja",
    "requisitos": "Ticket o documento original",
    "ruta": "Centro de Ayuda → Solución de problemas",
    "objetivo": "Confirmá el tipo de operación y el estado que permite corregirla.",
    "pasos": [
      "Abrí el Ticket interno en la sucursal donde se registró.",
      "Revisá el rol del usuario y si la venta ya tiene devoluciones o documentos relacionados.",
      "Si la opción Devolver venta está disponible, verificá las cantidades elegibles con el propietario.",
      "Si no está disponible, registrá referencia, estado y mensaje y pedí revisión antes de compensar por otro módulo."
    ],
    "resultado": "Las devoluciones, cancelaciones de órdenes y cancelaciones de traslados tienen controles distintos.",
    "relacionados": [
      "devolver-venta",
      "consultar-ventas",
      "soporte"
    ],
    "captura": "pos"
  },
  {
    "id": "preguntas-frecuentes",
    "tema": "soluciones",
    "submodulo": "Preguntas frecuentes",
    "titulo": "Respuestas para empezar a operar",
    "roles": "Todos",
    "requisitos": "Acceso al Centro de Ayuda",
    "ruta": "Centro de Ayuda → Preguntas frecuentes",
    "objetivo": "Resolvé dudas comunes sobre empresa, permisos y documentos.",
    "pasos": [
      "¿Por qué cambia mi menú? La empresa, el rol, la sucursal, el plan y el perfil piloto condicionan lo visible.",
      "¿Una orden aumenta stock? Solo cuando confirmás la recepción de lo entregado.",
      "¿Puedo usar un ticket interno como FEL? El ticket es un comprobante interno. FEL de prueba tiene su propio flujo.",
      "¿Por qué veo ventas que no suman a caja? Crédito y cobros electrónicos se separan del efectivo.",
      "¿Qué hago si la operación parecía guardar y perdí conexión? Revisá el historial asociado antes de repetir."
    ],
    "resultado": "Si el problema persiste, guardá el mensaje exacto, la hora y la referencia de la operación.",
    "relacionados": [
      "solucion-acceso",
      "solucion-venta",
      "solucion-pago",
      "glosario"
    ],
    "captura": ""
  },
  {
    "id": "glosario",
    "tema": "soluciones",
    "submodulo": "Glosario",
    "titulo": "Glosario operativo de Cuadrevo",
    "roles": "Todos",
    "requisitos": "Acceso al Centro de Ayuda",
    "ruta": "Centro de Ayuda → Glosario",
    "objetivo": "Usá las mismas definiciones en capacitación y operación diaria.",
    "pasos": [
      "SKU. Identificador de catálogo de producto o variante.",
      "Lote. Grupo de unidades con código, sucursal y, cuando corresponde, vencimiento.",
      "FEFO. Prioridad de salida del lote apto que vence primero.",
      "Kardex. Historial de movimientos de inventario.",
      "Arqueo. Comparación entre efectivo esperado y contado del turno.",
      "Antigüedad. Clasificación de saldos según el vencimiento.",
      "FEL. Factura Electrónica en Línea. El módulo descrito separa documentos de prueba de tickets internos.",
      "RLS. Controles de base de datos que delimitan qué filas puede consultar o modificar una sesión empresarial."
    ],
    "resultado": "Usá las definiciones junto con el procedimiento del módulo para comprobar estados y permisos.",
    "relacionados": [
      "consultar-lotes",
      "cerrar-caja",
      "consultar-cartera",
      "configurar-fel"
    ],
    "captura": ""
  }
];
