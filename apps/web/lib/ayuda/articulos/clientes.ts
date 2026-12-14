export default [
  {
    "id": "crear-cliente",
    "tema": "clientes",
    "submodulo": "Cartera",
    "titulo": "Registrá un cliente para crédito",
    "roles": "Propietario o Inventario con customers.create",
    "requisitos": "Cartera activa y acceso al botón Nuevo cliente",
    "ruta": "Finanzas → Cuentas por cobrar → Nuevo cliente",
    "objetivo": "Creá una ficha del cliente antes de establecer sus condiciones de crédito.",
    "pasos": [
      "Abrí Nuevo cliente.",
      "Ingresá el nombre y, si los tenés, los datos de contacto e identificación.",
      "Guardá. Verificá que puedas encontrar la ficha por nombre.",
      "Pedí al propietario que confirme las condiciones de crédito si el cliente comprará a plazo."
    ],
    "resultado": "Crear una ficha no equivale a aprobar crédito.",
    "relacionados": [
      "editar-credito",
      "crear-contacto"
    ],
    "captura": "cartera"
  },
  {
    "id": "editar-credito",
    "tema": "clientes",
    "submodulo": "Cartera",
    "titulo": "Configurá el límite y plazo de crédito",
    "roles": "Propietario · organization.manage",
    "requisitos": "Cliente registrado y acceso empresarial completo",
    "ruta": "Finanzas → Cuentas por cobrar → Editar crédito",
    "objetivo": "Definí cuánto y por cuánto tiempo puede comprar a plazo un cliente.",
    "pasos": [
      "Buscá al cliente en Cuentas por cobrar.",
      "Abrí Editar crédito.",
      "Revisá si estará habilitado, el límite y los días de plazo que corresponden.",
      "Guardá y revisá el crédito disponible antes de autorizar ventas."
    ],
    "resultado": "El disponible considera saldo usado en la empresa. Las condiciones se aplican a nuevas operaciones autorizadas.",
    "relacionados": [
      "vender-credito",
      "consultar-cartera"
    ],
    "captura": "cartera"
  },
  {
    "id": "consultar-cartera",
    "tema": "clientes",
    "submodulo": "Cartera",
    "titulo": "Consultá saldos y antigüedad",
    "roles": "Propietario, Inventario o Caja · credit.read",
    "requisitos": "Cartera activa y alcance de sucursal",
    "ruta": "Finanzas → Cuentas por cobrar → Aplicar filtros",
    "objetivo": "Priorizá la cobranza y distinguí saldos por vencer de los vencidos.",
    "pasos": [
      "Elegí sucursal y fechas. Buscá al cliente cuando la revisión sea individual.",
      "Pulsá Aplicar filtros.",
      "Leé total pendiente, vencido y tramos de antigüedad.",
      "Pulsá Ver estado para identificar las obligaciones y abonos que explican el saldo."
    ],
    "resultado": "El saldo del estado de cuenta respeta el alcance de sucursal. El límite de crédito se controla para toda la empresa.",
    "relacionados": [
      "registrar-abono",
      "exportar-cartera"
    ],
    "captura": "cartera"
  },
  {
    "id": "exportar-cartera",
    "tema": "clientes",
    "submodulo": "Cartera",
    "titulo": "Exportá la cartera filtrada",
    "roles": "Roles con credit.read y acceso a Exportar",
    "requisitos": "Cartera activa",
    "ruta": "Finanzas → Cuentas por cobrar → Exportar",
    "objetivo": "Compartí una lista controlada para revisar cuentas pendientes.",
    "pasos": [
      "Aplicá los filtros de sucursal y período que necesitás.",
      "Verificá el listado antes de pulsar Exportar.",
      "Abrí el archivo y confirmá que el alcance corresponde al reporte solicitado."
    ],
    "resultado": "El archivo puede contener datos comerciales de clientes. Restringí su distribución a las personas encargadas.",
    "relacionados": [
      "consultar-cartera",
      "registrar-abono"
    ],
    "captura": "cartera"
  },
  {
    "id": "registrar-abono",
    "tema": "clientes",
    "submodulo": "Cartera",
    "titulo": "Registrá un abono de cliente",
    "roles": "Propietario o Caja · credit.receive",
    "requisitos": "Obligación con saldo; caja abierta si el abono es en efectivo",
    "ruta": "Finanzas → Cuentas por cobrar → Ver estado → Registrar abono",
    "objetivo": "Aplicá un pago parcial o total y conservá la referencia del cobro.",
    "pasos": [
      "Buscá al cliente y abrí Ver estado.",
      "Confirmá sucursal y saldo pendiente.",
      "En Registrar abono indicá monto, método y datos del pago. Si es efectivo, confirmá que haya una caja abierta en la sucursal del estado de cuenta.",
      "Pulsá Registrar abono y comprobá el historial y el saldo actualizado."
    ],
    "resultado": "El abono aplica primero al vencimiento más próximo. El efectivo agrega un movimiento a la caja de la sucursal.",
    "relacionados": [
      "vender-credito",
      "solucion-pago"
    ],
    "captura": "cartera"
  }
];
