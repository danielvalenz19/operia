export default [
  {
    "id": "crear-cuenta",
    "tema": "acceso",
    "submodulo": "Cuenta",
    "titulo": "Creá tu cuenta",
    "roles": "Público",
    "requisitos": "Alta habilitada para tu correo",
    "ruta": "Inicio de sesión → Creá una cuenta",
    "objetivo": "Registrá tu identidad para abrir una empresa o aceptar una invitación.",
    "pasos": [
      "Abrí la pantalla de ingreso y pulsá Creá una cuenta.",
      "Escribí Nombre, Correo electrónico y Contraseña.",
      "Pulsá Crear cuenta. Si se solicita verificación, abrí el correo de Cuadrevo y seguí el enlace."
    ],
    "resultado": "En entorno de piloto puede aplicarse una lista de correos autorizados.",
    "relacionados": [
      "ingresar",
      "crear-empresa"
    ],
    "captura": "acceso"
  },
  {
    "id": "ingresar",
    "tema": "acceso",
    "submodulo": "Cuenta",
    "titulo": "Ingresá a Cuadrevo",
    "roles": "Todos",
    "requisitos": "Cuenta activa y correo verificado si el entorno lo exige",
    "ruta": "Inicio de sesión → Ingresar",
    "objetivo": "Abrí la empresa que te corresponde al iniciar una jornada.",
    "pasos": [
      "Escribí Correo electrónico y Contraseña.",
      "Pulsá Ingresar.",
      "Si aparece Verificá tu identidad, ingresá el código de la app o usá un código de recuperación disponible.",
      "Elegí la Empresa en la barra superior."
    ],
    "resultado": "Si aparece «Revisá tu correo y contraseña», comprobá el correo y usá la recuperación de cuenta si hace falta.",
    "relacionados": [
      "recuperar",
      "seguridad-cuenta"
    ],
    "captura": "acceso"
  },
  {
    "id": "recuperar",
    "tema": "acceso",
    "submodulo": "Cuenta",
    "titulo": "Recuperá tu contraseña",
    "roles": "Público",
    "requisitos": "Acceso al buzón asociado a la cuenta",
    "ruta": "Inicio de sesión → Olvidé mi contraseña → /recuperar",
    "objetivo": "Restablecé el acceso después de olvidar la contraseña.",
    "pasos": [
      "Escribí Correo electrónico y pulsá Enviar enlace.",
      "Abrí el mensaje más reciente de Cuadrevo y seguí su enlace.",
      "Ingresá Nueva contraseña y Confirmar contraseña.",
      "Pulsá Cambiar contraseña y después Volver a iniciar sesión."
    ],
    "resultado": "Si el enlace expiró o ya se usó, solicitá uno nuevo. Un mensaje de confirmación tampoco revela si existe la cuenta.",
    "relacionados": [
      "ingresar",
      "seguridad-cuenta"
    ],
    "captura": "recuperar"
  },
  {
    "id": "crear-empresa",
    "tema": "acceso",
    "submodulo": "Empresa",
    "titulo": "Creá una empresa",
    "roles": "Cuenta autenticada",
    "requisitos": "Alta permitida y sesión iniciada",
    "ruta": "Primera sesión o Empresa → Crear otra empresa",
    "objetivo": "Creá un espacio con su sucursal principal para separar las operaciones.",
    "pasos": [
      "Escribí Nombre comercial e Identificador del espacio en Creá tu empresa.",
      "Pulsá Crear empresa.",
      "Comprobá el nombre en el selector Empresa y abrí Preparar empresa."
    ],
    "resultado": "La creación asigna el rol Propietario a quien crea el espacio. Cada empresa tiene su propio catálogo y operación.",
    "relacionados": [
      "preparar-empresa",
      "agregar-sucursal"
    ],
    "captura": "empresa"
  },
  {
    "id": "navegar",
    "tema": "acceso",
    "submodulo": "Espacio de trabajo",
    "titulo": "Cambiá de empresa o módulo",
    "roles": "Todos",
    "requisitos": "Membresía en la empresa",
    "ruta": "Barra superior → Empresa y Buscar módulo",
    "objetivo": "Confirmá dónde estás antes de registrar movimientos en varias empresas.",
    "pasos": [
      "Elegí Empresa en la barra superior.",
      "Abrí el módulo en el menú. También podés pulsar Buscar módulo o usar Ctrl/Comando + K.",
      "En móvil, abrí el selector Módulo.",
      "Si el módulo tiene un selector Sucursal, elegí la sucursal antes de editar o guardar."
    ],
    "resultado": "La empresa activa y la sucursal del módulo son selecciones distintas.",
    "relacionados": [
      "crear-empresa",
      "acceso-sucursal"
    ],
    "captura": "inventario"
  },
  {
    "id": "aceptar-invitacion",
    "tema": "acceso",
    "submodulo": "Equipo",
    "titulo": "Aceptá una invitación",
    "roles": "Cuenta invitada",
    "requisitos": "Invitación vigente y cuenta con el correo invitado verificado",
    "ruta": "Correo de invitación → Invitación a Cuadrevo",
    "objetivo": "Activá la membresía para trabajar en una empresa existente.",
    "pasos": [
      "Abrí la invitación recibida.",
      "Ingresá a Cuadrevo con el mismo correo y verificá la dirección cuando corresponda.",
      "Pulsá Aceptar invitación y verificá la empresa activa.",
      "Confirmá con el propietario el rol y sucursal que esperabas."
    ],
    "resultado": "La invitación incorpora a una empresa existente. La membresía controla el acceso posterior.",
    "relacionados": [
      "ingresar",
      "acceso-sucursal"
    ],
    "captura": ""
  },
  {
    "id": "seguridad-cuenta",
    "tema": "acceso",
    "submodulo": "Cuenta",
    "titulo": "Protegé tu cuenta con verificación en dos pasos",
    "roles": "Cuenta autenticada",
    "requisitos": "Contraseña actual y app de autenticación",
    "ruta": "Barra superior → Tu cuenta → Seguridad de la cuenta",
    "objetivo": "Añadí un segundo factor y guardá una forma de recuperación.",
    "pasos": [
      "Abrí Seguridad de la cuenta.",
      "Iniciá la configuración de autenticación en dos pasos y confirmá tu contraseña.",
      "Vinculá el autenticador y validá el código.",
      "Guardá los códigos de recuperación fuera de Cuadrevo en un lugar seguro."
    ],
    "resultado": "Usá un código de recuperación si perdés el acceso al autenticador. Cada código es de un solo uso.",
    "relacionados": [
      "ingresar",
      "recuperar"
    ],
    "captura": ""
  },
  {
    "id": "solicitar-demo",
    "tema": "acceso",
    "submodulo": "Sitio comercial",
    "titulo": "Solicitá una demostración",
    "roles": "Público",
    "requisitos": "Formulario público habilitado",
    "ruta": "Sitio comercial → Solicitar demostración",
    "objetivo": "Pedí una presentación del producto para tu tipo de negocio.",
    "pasos": [
      "Abrí el sitio comercial y seleccioná el sector si está disponible.",
      "Completá los datos de contacto y empresa solicitados.",
      "Pulsá Solicitar demostración y verificá Solicitud recibida."
    ],
    "resultado": "Una solicitud de demostración no crea una empresa ni activa un plan.",
    "relacionados": [
      "crear-cuenta",
      "crear-empresa"
    ],
    "captura": ""
  },
  {
    "id": "verificar-correo",
    "submodulo": "Cuenta",
    "titulo": "Verificá tu correo",
    "roles": "Cuenta autenticada",
    "requisitos": "Acceso al correo de la cuenta",
    "ruta": "Barra superior → Tu cuenta → Reenviar verificación",
    "objetivo": "Confirmá que podés recibir invitaciones y entrar a los entornos que exigen correo verificado.",
    "pasos": [
      "Abrí Seguridad de la cuenta y revisá si indica Verificación pendiente.",
      "Pulsá Reenviar verificación y guardá la confirmación.",
      "Abrí el mensaje reciente de Cuadrevo y seguí el enlace.",
      "Volvé a Seguridad de la cuenta y comprobá Correo verificado."
    ],
    "resultado": "Si el vínculo ya no funciona, solicitá un enlace nuevo y verificá que el mensaje sea para el mismo correo.",
    "relacionados": [
      "crear-cuenta",
      "aceptar-invitacion",
      "recuperar"
    ],
    "captura": "",
    "tema": "acceso"
  },
  {
    "id": "revocar-sesiones",
    "submodulo": "Cuenta",
    "titulo": "Cerrá otras sesiones",
    "roles": "Cuenta autenticada",
    "requisitos": "Otra sesión activa en tu cuenta",
    "ruta": "Barra superior → Tu cuenta → Sesiones activas",
    "objetivo": "Retirá el acceso de un dispositivo compartido o que ya no usás.",
    "pasos": [
      "Abrí Seguridad de la cuenta y buscá Sesiones activas.",
      "Compará dispositivo y vencimiento para identificar la sesión.",
      "Pulsá Cerrar sesión en la fila de ese dispositivo o Cerrar otras sesiones para todas las demás.",
      "Confirmá en el diálogo y revisá el listado actualizado."
    ],
    "resultado": "El dispositivo retirado tendrá que iniciar sesión nuevamente. La sesión actual permanece abierta cuando cerrás las otras.",
    "relacionados": [
      "seguridad-cuenta",
      "ingresar",
      "recuperar"
    ],
    "captura": "",
    "tema": "acceso"
  }
];
