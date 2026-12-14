export default [
  {
    "id": "crear-contacto",
    "tema": "crm",
    "submodulo": "CRM",
    "titulo": "Creá un contacto comercial",
    "roles": "Propietario · customers.manage",
    "requisitos": "CRM activo",
    "ruta": "Clientes → CRM → Crear contacto",
    "objetivo": "Registrá los datos de una persona o empresa con relación comercial.",
    "pasos": [
      "Pulsá Crear contacto.",
      "Ingresá el nombre y los datos comerciales disponibles.",
      "Guardá y usá Ver perfil para confirmar que es la ficha correcta."
    ],
    "resultado": "Un perfil puede vincular actividades, oportunidades y cotizaciones.",
    "relacionados": [
      "actividad-crm",
      "crear-cotizacion"
    ],
    "captura": "crm"
  },
  {
    "id": "actividad-crm",
    "tema": "crm",
    "submodulo": "CRM",
    "titulo": "Registrá una actividad o tarea",
    "roles": "Propietario · customers.manage",
    "requisitos": "Contacto registrado y CRM activo",
    "ruta": "Clientes → CRM → Ver perfil → Registrar actividad",
    "objetivo": "Conservá el seguimiento comercial y su próximo compromiso.",
    "pasos": [
      "Abrí Ver perfil del contacto.",
      "Pulsá Registrar actividad.",
      "Elegí Tipo, escribí Asunto e indicá Vencimiento en Guatemala si corresponde.",
      "Guardá. Cuando terminés una tarea pendiente, usá Completar tarea."
    ],
    "resultado": "La actividad queda vinculada al contacto y puede consultarse desde su perfil.",
    "relacionados": [
      "crear-contacto",
      "crear-oportunidad"
    ],
    "captura": "crm"
  },
  {
    "id": "crear-oportunidad",
    "tema": "crm",
    "submodulo": "CRM",
    "titulo": "Creá y mové una oportunidad",
    "roles": "Propietario · customers.manage",
    "requisitos": "Contacto y sucursal disponibles",
    "ruta": "Clientes → CRM → Crear oportunidad y Ver tablero",
    "objetivo": "Dale seguimiento a una negociación antes del cierre comercial.",
    "pasos": [
      "Pulsá Crear oportunidad y elegí contacto, sucursal y los datos del negocio que pide el diálogo.",
      "Guardá y abrí Ver tablero.",
      "Ubicá la oportunidad en su etapa y usá el control de etapa cuando cambie.",
      "Volvé al perfil para verificar el seguimiento."
    ],
    "resultado": "Mover una oportunidad no confirma una venta. La cotización debe seguir su propia aceptación y conversión.",
    "relacionados": [
      "actividad-crm",
      "crear-cotizacion"
    ],
    "captura": "crm"
  },
  {
    "id": "crear-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Prepará una cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotizaciones, CRM y POS incluidos; contacto y catálogo disponibles",
    "ruta": "Clientes → Cotizaciones → Crear cotización",
    "objetivo": "Prepará una propuesta con fecha de vigencia, productos e importes.",
    "pasos": [
      "Seleccioná sucursal y pulsá Crear cotización.",
      "Elegí Cliente y, si corresponde, Oportunidad asociada.",
      "Indicá Válida hasta. Buscá y seleccioná los artículos con sus cantidades.",
      "Ingresá descuento y motivo cuando aplique.",
      "Pulsá Guardar y revisá el detalle del borrador."
    ],
    "resultado": "Crear una cotización por sí solo no consume stock ni abre un movimiento de caja.",
    "relacionados": [
      "emitir-cotizacion",
      "convertir-cotizacion"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "emitir-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Emití y compartí una cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Borrador revisado con vigencia válida",
    "ruta": "Clientes → Cotizaciones → Emitir cotización",
    "objetivo": "Compartí una propuesta aprobada internamente con su destinatario.",
    "pasos": [
      "Abrí el borrador y confirmá artículos, cliente y vencimiento.",
      "Pulsá Emitir cotización y Guardar.",
      "Generá el enlace si se compartirá una página de consulta, o usá la opción de impresión.",
      "Para retirar el acceso, revocá el enlace desde el detalle."
    ],
    "resultado": "El enlace autoriza una vista limitada hasta su expiración o revocación. Compartilo solo con el destinatario previsto.",
    "relacionados": [
      "crear-cotizacion",
      "aceptar-cotizacion"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "aceptar-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Registrá la aceptación de una cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotización emitida vigente y respuesta del cliente",
    "ruta": "Clientes → Cotizaciones → Registrar aceptación",
    "objetivo": "Dejá constancia de que el cliente aceptó la propuesta.",
    "pasos": [
      "Abrí la cotización emitida.",
      "Pulsá Registrar aceptación.",
      "Indicá la referencia o evidencia comercial solicitada y guardá.",
      "Confirmá su estado antes de pasar a la venta."
    ],
    "resultado": "La aceptación prepara la siguiente etapa. Existencias y caja cambian al convertir.",
    "relacionados": [
      "emitir-cotizacion",
      "convertir-cotizacion"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "convertir-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Convertí una cotización aceptada en venta",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotización aceptada, stock válido y caja del local abierta",
    "ruta": "Clientes → Cotizaciones → Registrar venta en efectivo",
    "objetivo": "Cerrá la propuesta como venta efectiva con trazabilidad.",
    "pasos": [
      "Abrí la propuesta aceptada.",
      "Verificá artículos, disponibilidad y caja de la sucursal.",
      "Pulsá Registrar venta en efectivo y revisá el diálogo.",
      "Guardá y consultá la referencia de la venta."
    ],
    "resultado": "La conversión genera una venta POS. Si falta stock o caja, resolvé ese requisito antes de volver a intentar.",
    "relacionados": [
      "aceptar-cotizacion",
      "vender-contado"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "completar-tarea",
    "tema": "crm",
    "submodulo": "CRM",
    "titulo": "Completá una tarea de contacto",
    "roles": "Propietario · customers.manage",
    "requisitos": "Tarea de CRM pendiente",
    "ruta": "Clientes → CRM → Ver perfil → Actividades → Completar tarea",
    "objetivo": "Marcá terminado un seguimiento comercial que ya realizaste.",
    "pasos": [
      "Abrí el perfil del contacto y localizá la tarea por asunto y vencimiento.",
      "Pulsá Completar tarea y confirmá el diálogo.",
      "Revisá que se muestre como completada en el perfil."
    ],
    "resultado": "Las notas o llamadas históricas se conservan como actividades. La acción Completar tarea se aplica al tipo tarea.",
    "relacionados": [
      "actividad-crm",
      "crear-oportunidad"
    ],
    "captura": "crm"
  },
  {
    "id": "compartir-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Generá, renová o revocá el enlace de una cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotización emitida o aceptada para generar el enlace",
    "ruta": "Clientes → Cotizaciones → Generar enlace",
    "objetivo": "Compartí una vista limitada con un cliente y controlá su vigencia.",
    "pasos": [
      "En el detalle de la cotización pulsá Generar enlace.",
      "Copiá el Enlace público y compartilo por el canal acordado con el cliente.",
      "Si necesitás sustituirlo, pulsá Renovar enlace y compartí el nuevo.",
      "Si terminaste de usarlo, pulsá Revocar enlace y comprobá que el enlace dejó de estar disponible."
    ],
    "resultado": "La vista pública tiene una proyección limitada y queda inaccesible cuando expira o se revoca. No incluyas el enlace en capturas o documentos que se distribuyan sin control.",
    "relacionados": [
      "emitir-cotizacion",
      "aceptar-cotizacion"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "rechazar-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Registrá un rechazo de cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotización emitida y respuesta del cliente",
    "ruta": "Clientes → Cotizaciones → Registrar rechazo",
    "objetivo": "Dejá constancia de que un cliente decidió no aceptar una propuesta vigente.",
    "pasos": [
      "Abrí la cotización emitida y pulsá Registrar rechazo.",
      "Completá Evidencia de la decisión con una referencia de la respuesta recibida.",
      "Pulsá Guardar y revisá el cambio de estado."
    ],
    "resultado": "Registrá el rechazo contra la versión correcta. Este estado tiene consecuencias sobre el seguimiento y la posibilidad de convertir la propuesta.",
    "relacionados": [
      "compartir-cotizacion",
      "crear-cotizacion"
    ],
    "captura": "cotizaciones"
  },
  {
    "id": "cancelar-cotizacion",
    "tema": "crm",
    "submodulo": "Cotizaciones",
    "titulo": "Cancelá una cotización",
    "roles": "Propietario · customers.manage",
    "requisitos": "Cotización en borrador, emitida o aceptada",
    "ruta": "Clientes → Cotizaciones → Cancelar cotización",
    "objetivo": "Cerrá una propuesta que el negocio ya no está en posición de mantener.",
    "pasos": [
      "Abrí el detalle y verificá el cliente y los artículos.",
      "Pulsá Cancelar cotización si aparece para ese estado.",
      "Comprobá el estado en el listado y avisá al contacto por el canal que corresponda."
    ],
    "resultado": "Una cotización ya convertida requiere revisar la venta, el ticket y las acciones válidas del POS.",
    "relacionados": [
      "compartir-cotizacion",
      "devolver-venta"
    ],
    "captura": "cotizaciones"
  }
];
