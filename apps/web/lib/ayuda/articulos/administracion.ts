export default [
  {
    "id": "preparar-empresa",
    "tema": "administracion",
    "submodulo": "Preparar empresa",
    "titulo": "Completá la preparación de la empresa",
    "roles": "Propietario · organization.manage",
    "requisitos": "Empresa creada",
    "ruta": "Administración → Preparar empresa",
    "objetivo": "Guardá el sector y las preferencias de inicio antes de empezar a operar.",
    "pasos": [
      "Abrí Preparar empresa.",
      "Completá los datos del negocio y pulsá Guardar y continuar.",
      "Revisá Preferencias y los pasos siguientes. Guardá cada pantalla.",
      "Pulsá Finalizar configuración y seguí los enlaces de la lista de preparación."
    ],
    "resultado": "Podés salir y retomar el último paso guardado. Finalizar la preparación no activa por sí solo una suscripción pagada.",
    "relacionados": [
      "editar-perfil",
      "agregar-sucursal"
    ],
    "captura": "onboarding"
  },
  {
    "id": "editar-perfil",
    "tema": "administracion",
    "submodulo": "Configuración",
    "titulo": "Editá el perfil y el plan solicitado",
    "roles": "Propietario · organization.manage",
    "requisitos": "Acceso empresarial completo",
    "ruta": "Administración → Configuración → Editar perfil y plan",
    "objetivo": "Actualizá el sector, la información de empresa o la preferencia de plan.",
    "pasos": [
      "Abrí Configuración y localizá Perfil de la empresa.",
      "Pulsá Editar perfil y plan.",
      "Revisá cada dato antes de pulsar Guardar.",
      "Consultá Suscripción si necesitás confirmar el plan efectivo."
    ],
    "resultado": "El plan solicitado expresa una preferencia. Los derechos efectivos dependen de la suscripción y las capacidades.",
    "relacionados": [
      "preparar-empresa",
      "suscripcion"
    ],
    "captura": "configuracion"
  },
  {
    "id": "agregar-sucursal",
    "tema": "administracion",
    "submodulo": "Configuración",
    "titulo": "Agregá una sucursal",
    "roles": "Propietario · organization.manage",
    "requisitos": "Acceso empresarial completo",
    "ruta": "Administración → Configuración → Empresa y sucursales → Agregar sucursal",
    "objetivo": "Separá las existencias y la caja de un nuevo local.",
    "pasos": [
      "Abrí Agregar sucursal.",
      "Ingresá Nombre de la sucursal.",
      "Pulsá Guardar y comprobá la nueva sucursal en el selector de Inventario.",
      "Si el personal trabaja solo ahí, configurá su acceso por separado."
    ],
    "resultado": "Crear una sucursal no mueve existencias ni abre caja.",
    "relacionados": [
      "acceso-sucursal",
      "despachar-traslado"
    ],
    "captura": "configuracion"
  },
  {
    "id": "capacidades",
    "tema": "administracion",
    "submodulo": "Configuración",
    "titulo": "Habilitá o desactivá una capacidad",
    "roles": "Propietario · organization.manage",
    "requisitos": "Módulo configurable incluido en el plan",
    "ruta": "Administración → Configuración → Capacidades de la empresa",
    "objetivo": "Ajustá el menú operativo a los procesos que usan en el negocio.",
    "pasos": [
      "Buscá la capacidad en Configuración y revisá su estado.",
      "Pulsá Habilitar o Desactivar junto al nombre.",
      "Confirmá con Guardar.",
      "Comprobá el menú y los módulos dependientes antes de continuar."
    ],
    "resultado": "Deshabilitar Inventario puede impedir el acceso a módulos que dependen de él como POS y Compras.",
    "relacionados": [
      "suscripcion",
      "navegar"
    ],
    "captura": "configuracion"
  },
  {
    "id": "invitar",
    "tema": "administracion",
    "submodulo": "Equipo",
    "titulo": "Invitá a personal de caja o inventario",
    "roles": "Propietario · members.invite",
    "requisitos": "Correo del miembro y envío de correo disponible",
    "ruta": "Administración → Configuración → Equipo",
    "objetivo": "Incorporá a cada persona con una cuenta propia.",
    "pasos": [
      "Pulsá Invitar a inventario o Invitar a caja.",
      "Completá Correo de la persona invitada y pulsá Guardar.",
      "Pedile que abra la invitación con una cuenta del mismo correo ya verificado."
    ],
    "resultado": "La invitación expira y solo puede consumirse una vez. Su correo debe corresponder a la cuenta que la acepta.",
    "relacionados": [
      "aceptar-invitacion",
      "acceso-sucursal"
    ],
    "captura": "configuracion"
  },
  {
    "id": "acceso-sucursal",
    "tema": "administracion",
    "submodulo": "Equipo",
    "titulo": "Asigná sucursales a un miembro",
    "roles": "Propietario · members.manage",
    "requisitos": "Miembro activo y sucursales creadas",
    "ruta": "Administración → Configuración → Equipo → Sucursales de la persona",
    "objetivo": "Limitá la operación de una cuenta de caja o inventario a sus locales.",
    "pasos": [
      "Abrí Sucursales junto al nombre de la persona.",
      "Seleccioná el alcance completo o las sucursales concretas.",
      "Pulsá Guardar y pedí al miembro confirmar qué sucursales puede elegir."
    ],
    "resultado": "El propietario conserva el acceso de empresa. Las operaciones y las consultas se restringen en servidor.",
    "relacionados": [
      "agregar-sucursal",
      "roles"
    ],
    "captura": "configuracion"
  },
  {
    "id": "roles",
    "tema": "administracion",
    "submodulo": "Equipo",
    "titulo": "Identificá qué puede hacer cada rol",
    "roles": "Todos",
    "requisitos": "Membresía activa",
    "ruta": "Nombre de cuenta en barra superior y menú de módulos",
    "objetivo": "Asigná una tarea al perfil que puede ejecutarla.",
    "pasos": [
      "Identificá si el miembro es Propietario, Caja o Inventario.",
      "Para tareas de empresa, devoluciones POS y aprobación de diferencias de caja, consultá al propietario.",
      "Para catálogo y compras, usá una cuenta de inventario habilitada. Para ventas, turnos y abonos, confirmá el acceso de Caja.",
      "Comprobá el plan, la capacidad y la sucursal además del rol."
    ],
    "resultado": "Caja puede consultar cartera y cobrar. Inventario puede leer cartera y crear clientes cuando el acceso efectivo lo permite.",
    "relacionados": [
      "acceso-sucursal",
      "solucion-acceso"
    ],
    "captura": "configuracion"
  },
  {
    "id": "actividad",
    "tema": "administracion",
    "submodulo": "Actividad",
    "titulo": "Consultá y marcá actividad como leída",
    "roles": "Todos con activity.read y alcance de empresa",
    "requisitos": "Membresía sin restricción de sucursal",
    "ruta": "General → Actividad",
    "objetivo": "Revisá hechos operativos y distinguí los registros atendidos.",
    "pasos": [
      "Abrí Actividad y leé la operación junto con su fecha y referencia.",
      "Marcá como leídos los registros ya revisados.",
      "Consultá el historial de la operación original cuando necesités comprobar el detalle."
    ],
    "resultado": "La marca de lectura corresponde a tu cuenta. No altera la operación que generó la actividad.",
    "relacionados": [
      "roles",
      "kardex"
    ],
    "captura": "actividad"
  },
  {
    "id": "suscripcion",
    "tema": "administracion",
    "submodulo": "Suscripción",
    "titulo": "Revisá el plan, contrato y solicitudes",
    "roles": "Propietario · organization.manage",
    "requisitos": "Empresa creada",
    "ruta": "Administración → Suscripción",
    "objetivo": "Confirmá el estado contractual y las solicitudes antes de planificar nuevos módulos.",
    "pasos": [
      "Abrí Suscripción.",
      "Compará preferencia de plan, contrato, uso e historial.",
      "Para pedir un cambio, usá Nueva solicitud, elegí el tipo disponible, describí el motivo y guardá.",
      "Volvé a la lista para seguir el estado de atención."
    ],
    "resultado": "Una solicitud registrada no acredita el cobro ni cambia el plan por sí sola. Un propietario de empresa suspendida conserva acceso a Suscripción y Soporte.",
    "relacionados": [
      "capacidades",
      "soporte"
    ],
    "captura": "suscripcion"
  },
  {
    "id": "soporte",
    "tema": "administracion",
    "submodulo": "Soporte",
    "titulo": "Registrá una solicitud de soporte",
    "roles": "Propietario",
    "requisitos": "Empresa seleccionada",
    "ruta": "Administración → Soporte → Nueva solicitud",
    "objetivo": "Dejá registro de una incidencia que no se resolvió con el manual.",
    "pasos": [
      "Abrí Nueva solicitud.",
      "Incluí la operación, sucursal, fecha, referencia y el mensaje exacto.",
      "Guardá el formulario.",
      "Volvé a Solicitudes de la empresa para consultar el estado."
    ],
    "resultado": "Compartí únicamente identificadores operativos y, si hace falta, imágenes sin datos personales ni contraseñas.",
    "relacionados": [
      "solucion-acceso",
      "solucion-venta"
    ],
    "captura": "soporte"
  }
];
