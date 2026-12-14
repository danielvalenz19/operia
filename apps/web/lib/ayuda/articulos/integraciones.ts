export default [
  {
    "id": "configurar-fel",
    "tema": "integraciones",
    "submodulo": "Facturación FEL",
    "titulo": "Configurá y verificá un establecimiento FEL de prueba",
    "roles": "Propietario · integrations.manage",
    "requisitos": "FEL habilitada y credenciales de Digifact sandbox",
    "ruta": "Finanzas → Facturación FEL → Configurar establecimiento",
    "objetivo": "Prepará la sucursal para certificar documentos en ambiente de prueba.",
    "pasos": [
      "Elegí sucursal y pulsá Configurar establecimiento.",
      "Completá los datos del emisor, del establecimiento y de dirección.",
      "Ingresá las credenciales de prueba y guardá.",
      "Ejecutá la verificación y revisá el estado del establecimiento."
    ],
    "resultado": "Una configuración de prueba no habilita emisión fiscal de producción. En piloto web esta capacidad puede estar bloqueada.",
    "relacionados": [
      "crear-fel",
      "integracion-pagos"
    ],
    "captura": "fel"
  },
  {
    "id": "crear-fel",
    "tema": "integraciones",
    "submodulo": "Facturación FEL",
    "titulo": "Creá y certificá un documento FEL de prueba",
    "roles": "Propietario · integrations.manage",
    "requisitos": "Ticket contado elegible y establecimiento de esa sucursal verificado",
    "ruta": "Punto de venta → Ticket interno → Crear documento FEL de prueba",
    "objetivo": "Practicá el flujo de certificación con una venta apta.",
    "pasos": [
      "Abrí el Ticket interno y pulsá Crear documento FEL de prueba.",
      "Completá los datos del receptor que pide el diálogo y guardá.",
      "Abrí Facturación FEL y localizá el documento en Documentos de prueba.",
      "Solicitá la certificación y revisá su estado. Cuando esté disponible, descargá el archivo correspondiente."
    ],
    "resultado": "El documento se presenta como prueba. La opción no se ofrece a ventas que ya tienen devolución o saldo de crédito.",
    "relacionados": [
      "emitir-ticket",
      "configurar-fel"
    ],
    "captura": "fel"
  },
  {
    "id": "integracion-pagos",
    "tema": "integraciones",
    "submodulo": "Integraciones",
    "titulo": "Consultá cobros de suscripción",
    "roles": "Propietario",
    "requisitos": "Integración Recurrente disponible en el entorno",
    "ruta": "Administración → Integraciones → Suscripción · Recurrente",
    "objetivo": "Verificá el estado de un pago por Cuadrevo.",
    "pasos": [
      "Abrí Integraciones y localizá la sección Recurrente.",
      "Si tu entorno habilita el checkout, seguí el enlace desde la preparación correspondiente.",
      "Volvé a Cuadrevo y consultá el estado confirmado. Revisá Pagos confirmados de Cuadrevo cuando aparezca.",
      "Contrastá el resultado con el contrato en Suscripción."
    ],
    "resultado": "Regresar desde el proveedor no confirma por sí solo la activación. El estado de Cuadrevo depende del reconocimiento del evento de pago.",
    "relacionados": [
      "suscripcion",
      "configurar-fel"
    ],
    "captura": ""
  },
  {
    "id": "vincular-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Vinculá un canal de WhatsApp",
    "roles": "Propietario · communications.manage",
    "requisitos": "CRM y WhatsApp efectivos y asociación oficial de Meta disponible",
    "ruta": "Clientes → WhatsApp → Canales vinculados",
    "objetivo": "Prepará un número empresarial para recibir y responder conversaciones.",
    "pasos": [
      "Abrí WhatsApp y consultá Canales vinculados.",
      "Seguí el alta oficial del número cuando esté habilitada.",
      "Confirmá que el número y el canal pertenezcan a la empresa activa.",
      "Revisá que una conversación de prueba figure en la bandeja antes de anunciar el canal."
    ],
    "resultado": "El alta y la entrega requieren configuración de Meta. El perfil piloto puede desactivar esta capacidad.",
    "relacionados": [
      "atender-whatsapp",
      "publicar-arm"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "atender-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Atendé una conversación en WhatsApp",
    "roles": "Propietario asignado · communications.manage",
    "requisitos": "Canal activo, conversación, ventana válida y consentimiento",
    "ruta": "Clientes → WhatsApp → Bandeja",
    "objetivo": "Respondé a un cliente o dejá información para seguimiento interno.",
    "pasos": [
      "Seleccioná una conversación y comprobá su asignación.",
      "Leé historial, estado de consentimiento y vencimiento de la ventana.",
      "Escribí y enviá la respuesta si el control está disponible.",
      "Para un comentario del equipo, usá la opción de nota interna y verificala en el historial."
    ],
    "resultado": "Una nota interna permanece en el equipo. El envío depende del estado de la conversación y la entrega de Meta.",
    "relacionados": [
      "vincular-whatsapp",
      "supervisar-arm"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "publicar-arm",
    "tema": "integraciones",
    "submodulo": "ARM",
    "titulo": "Configurá y publicá una versión de ARM",
    "roles": "Propietario sin restricción de sucursal · arm.manage",
    "requisitos": "ARM, CRM e Inventario habilitados",
    "ruta": "Clientes → ARM → Guardar nueva versión",
    "objetivo": "Delimitá la asistencia comercial antes de probarla con el equipo.",
    "pasos": [
      "Abrí Guardar nueva versión.",
      "Escribí nombre y presentación. Elegí las sucursales y definí los topes de consultas y cotizaciones.",
      "Guardá la nueva versión.",
      "Usá Publicar o restaurar versión, elegí la versión y guardá.",
      "Confirmá cuál está activa. Usá Pausar agente si necesitás detenerla."
    ],
    "resultado": "Guardar una versión permite revisarla. Publicar cambia la versión activa para la operación supervisada.",
    "relacionados": [
      "probar-arm",
      "supervisar-arm"
    ],
    "captura": "arm"
  },
  {
    "id": "probar-arm",
    "tema": "integraciones",
    "submodulo": "ARM",
    "titulo": "Probá el agente en Playground",
    "roles": "Propietario sin restricción de sucursal · arm.manage",
    "requisitos": "Versión disponible, sucursal permitida y catálogo",
    "ruta": "Clientes → ARM → Probar en Playground",
    "objetivo": "Comprobá respuestas sobre existencia y precio con un caso controlado.",
    "pasos": [
      "Pulsá Probar en Playground.",
      "Elegí versión, sucursal y Acción.",
      "Escribí Producto, SKU o consulta e indicá Cantidad.",
      "Guardá y examiná Resultado con su sucursal y hora. Compará contra el catálogo."
    ],
    "resultado": "Playground permite evaluar la propuesta sin crear una venta ni descontar existencias.",
    "relacionados": [
      "publicar-arm",
      "supervisar-arm"
    ],
    "captura": "arm"
  },
  {
    "id": "supervisar-arm",
    "tema": "integraciones",
    "submodulo": "ARM",
    "titulo": "Revisá una propuesta de ARM en una conversación",
    "roles": "Propietario sin restricción de sucursal · arm.manage",
    "requisitos": "ARM publicado; WhatsApp y Cotizaciones cuando apliquen",
    "ruta": "Clientes → ARM → Consultar en conversación",
    "objetivo": "Intervení cuando la conversación necesita revisión comercial humana.",
    "pasos": [
      "Elegí la conversación y una sucursal autorizada.",
      "Ejecutá la consulta y leé el Resultado.",
      "Si la propuesta es elegible, revisá importe, disponibilidad y versión y usá el control de aprobación.",
      "Tomá el control cuando el caso requiera atención humana."
    ],
    "resultado": "La aprobación comercial comprueba el estado actual de la conversación. Una propuesta de cotización no es una venta confirmada.",
    "relacionados": [
      "probar-arm",
      "atender-whatsapp"
    ],
    "captura": "arm"
  },
  {
    "id": "revocar-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Revocá un canal de WhatsApp",
    "roles": "Propietario · communications.manage",
    "requisitos": "Canal activo de la empresa",
    "ruta": "Clientes → WhatsApp → Canales vinculados → Revocar canal",
    "objetivo": "Detené el uso de un número empresarial vinculado a Cuadrevo.",
    "pasos": [
      "Comprobá la empresa y el número en Canales vinculados.",
      "Pulsá Revocar canal y leé el número mostrado en la confirmación.",
      "Pulsá Guardar y verificá que el registro figure Revocado."
    ],
    "resultado": "Antes de revocar, revisá las conversaciones que necesitan seguimiento para informar al equipo que la atención del canal cambiará.",
    "relacionados": [
      "vincular-whatsapp",
      "atender-whatsapp"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "nota-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Agregá una nota interna a una conversación",
    "roles": "Propietario · communications.manage",
    "requisitos": "Conversación visible para tu cuenta",
    "ruta": "Clientes → WhatsApp → Historial → Agregar nota interna",
    "objetivo": "Dejá contexto para la siguiente persona responsable sin enviarlo al contacto.",
    "pasos": [
      "Elegí la conversación y revisá el historial.",
      "Pulsá Agregar nota interna. Escribí el seguimiento en Nota.",
      "Guardá y verificá que aparezca como nota en el historial."
    ],
    "resultado": "La nota se distingue de una respuesta al cliente. Registrá solo información pertinente para la operación.",
    "relacionados": [
      "atender-whatsapp",
      "asignar-whatsapp"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "asignar-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Asigná una conversación de WhatsApp",
    "roles": "Propietario · communications.manage",
    "requisitos": "Conversación existente y persona elegible en el selector",
    "ruta": "Clientes → WhatsApp → Atención → Asignar conversación",
    "objetivo": "Definí quién se responsabiliza de dar seguimiento al caso.",
    "pasos": [
      "Seleccioná la conversación. En Atención, comprobá su asignación actual.",
      "Pulsá Asignar conversación y seleccioná Persona responsable.",
      "Guardá y verificá el nombre que muestra Asignación."
    ],
    "resultado": "El control de respuesta puede depender de la asignación. Sin asignar deja el caso disponible según las reglas del equipo.",
    "relacionados": [
      "atender-whatsapp",
      "nota-whatsapp"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "consentimiento-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Registrá el consentimiento operativo de WhatsApp",
    "roles": "Propietario · communications.manage",
    "requisitos": "Conversación y evidencia de la preferencia de contacto",
    "ruta": "Clientes → WhatsApp → Atención → Registrar consentimiento",
    "objetivo": "Conservá la autorización o revocación comunicada por el contacto.",
    "pasos": [
      "Elegí la conversación y abrí Registrar consentimiento.",
      "En Decisión seleccioná la opción que coincide con la preferencia comunicada.",
      "Indicá su procedencia en Fuente y evidencia y guardá.",
      "Verificá el nuevo estado antes de responder."
    ],
    "resultado": "La autorización y la ventana de atención son condiciones distintas. Revisá las dos antes de enviar una respuesta.",
    "relacionados": [
      "atender-whatsapp",
      "cerrar-whatsapp"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "cerrar-whatsapp",
    "tema": "integraciones",
    "submodulo": "WhatsApp",
    "titulo": "Cerrá o reabrí una conversación de WhatsApp",
    "roles": "Propietario · communications.manage",
    "requisitos": "Conversación identificada",
    "ruta": "Clientes → WhatsApp → Atención → Cerrar conversación o Reabrir conversación",
    "objetivo": "Separá las atenciones terminadas de las que requieren seguimiento.",
    "pasos": [
      "Seleccioná la conversación y verificá si hay asuntos pendientes.",
      "Pulsá Cerrar conversación y guardá la confirmación. Buscala con Estado en Cerradas.",
      "Para retomarla, seleccionala, pulsá Reabrir conversación y guardá.",
      "Comprobá su estado y las condiciones de envío antes de responder."
    ],
    "resultado": "Reabrir una conversación en Cuadrevo no extiende la ventana de respuesta de WhatsApp.",
    "relacionados": [
      "atender-whatsapp",
      "consentimiento-whatsapp"
    ],
    "captura": "whatsapp"
  },
  {
    "id": "pausar-arm",
    "tema": "integraciones",
    "submodulo": "ARM",
    "titulo": "Pausá el agente supervisado",
    "roles": "Propietario sin restricción de sucursal · arm.manage",
    "requisitos": "Agente publicado en la empresa",
    "ruta": "Clientes → ARM → Pausar agente",
    "objetivo": "Detené la atención supervisada cuando haya cambios de disponibilidad o configuración por revisar.",
    "pasos": [
      "Abrí ARM y comprobá el agente y su versión activa.",
      "Pulsá Pausar agente y verificá el estado presentado.",
      "Cuando corresponda retomar, revisá la versión en Playground y publicá la versión aprobada."
    ],
    "resultado": "La pausa conserva versiones y ejecuciones. Antes de reactivar, verifica los ámbitos de sucursal y límites comerciales.",
    "relacionados": [
      "publicar-arm",
      "probar-arm"
    ],
    "captura": "arm"
  }
];
