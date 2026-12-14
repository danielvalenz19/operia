export default [
  {
    "id": "mobile-ingreso",
    "tema": "mobile",
    "submodulo": "Cuadrevo Mobile",
    "titulo": "Accedé desde la app móvil",
    "roles": "Cuenta autorizada para Mobile",
    "requisitos": "Aplicación instalada, conexión y cuenta activa",
    "ruta": "Cuadrevo Mobile → Iniciar sesión",
    "objetivo": "Consultá datos operativos desde un dispositivo autorizado.",
    "pasos": [
      "Abrí Cuadrevo Mobile e iniciá sesión con la cuenta empresarial.",
      "Elegí empresa y sucursal en el encabezado.",
      "Entrá a las pestañas habilitadas para tu rol y comprobá que la sucursal sea la correcta."
    ],
    "resultado": "Las operaciones requieren conexión. La disponibilidad depende de la distribución autorizada de la app.",
    "relacionados": [
      "mobile-consultas",
      "mobile-venta"
    ],
    "captura": ""
  },
  {
    "id": "mobile-consultas",
    "tema": "mobile",
    "submodulo": "Cuadrevo Mobile",
    "titulo": "Consultá el negocio desde el móvil",
    "roles": "Según rol y capacidades",
    "requisitos": "Sesión móvil y sucursal seleccionada",
    "ruta": "Cuadrevo Mobile → Inicio, Inventario, Comercial o Conversaciones",
    "objetivo": "Revisá datos de un local durante una visita o una atención.",
    "pasos": [
      "Confirmá Empresa y Sucursal en el encabezado.",
      "Abrí la pestaña disponible y seleccioná el dato que necesitás consultar.",
      "En Inventario buscá el producto. En Comercial o Conversaciones, abrí el registro correspondiente.",
      "Confirmá fecha, sucursal y conectividad antes de compartir el resultado."
    ],
    "resultado": "Las pestañas dependen del rol y plan. La consulta móvil cubre un subconjunto de los módulos web.",
    "relacionados": [
      "mobile-ingreso",
      "mobile-venta"
    ],
    "captura": ""
  },
  {
    "id": "mobile-venta",
    "tema": "mobile",
    "submodulo": "Cuadrevo Mobile",
    "titulo": "Registrá una venta móvil en efectivo",
    "roles": "Propietario o Caja con sales.create",
    "requisitos": "Caja abierta, conexión y productos disponibles",
    "ruta": "Cuadrevo Mobile → Comercial → Venta",
    "objetivo": "Atendé una venta sencilla sin regresar a la estación de trabajo web.",
    "pasos": [
      "Revisá empresa, sucursal y caja.",
      "Escaneá o buscá el producto, revisá precio y existencias y agregalo.",
      "Comprobá el total y el efectivo recibido.",
      "Confirmá y esperá el resultado de la operación antes de entregar la mercadería."
    ],
    "resultado": "Si se pierde la conexión, consultá el historial antes de repetir una confirmación. Usá la web para los flujos que la app no ofrece.",
    "relacionados": [
      "vender-contado",
      "mobile-ingreso"
    ],
    "captura": ""
  }
];
