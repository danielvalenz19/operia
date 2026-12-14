export default [
  {
    "id": "activar-fuel",
    "tema": "combustible",
    "submodulo": "Gasolineras",
    "titulo": "Activá Gasolineras",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Capacidad habilitable en Configuración o perfil de estación",
    "ruta": "Comercial → Gasolineras → Activar Gasolineras",
    "objetivo": "Prepará una estación para operar combustibles separados del catálogo comercial.",
    "pasos": [
      "Si Gasolineras no aparece, revisá Capacidades de la empresa.",
      "Abrí Gasolineras y pulsá Activar Gasolineras.",
      "Si la estación venderá a plazo, marcá Permitir ventas a crédito.",
      "Guardá y confirmá que aparece Precios vigentes."
    ],
    "resultado": "Podés cambiar la preferencia desde Configurar crédito. La caja de estación es distinta de la caja POS.",
    "relacionados": [
      "agregar-estacion",
      "precio-fuel"
    ],
    "captura": "activar-fuel"
  },
  {
    "id": "agregar-estacion",
    "tema": "combustible",
    "submodulo": "Gasolineras",
    "titulo": "Agregá una estación",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Gasolineras activa",
    "ruta": "Comercial → Gasolineras → Agregar estación",
    "objetivo": "Distinguí el precio, los despachos y el cierre físico de cada estación.",
    "pasos": [
      "Pulsá Agregar estación.",
      "Escribí Nombre de la estación y pulsá Guardar.",
      "Elegí la estación nueva y verificá que el tarifario y los movimientos correspondan a su operación."
    ],
    "resultado": "Antes de despachar, definí precios y prepará la caja de estación si corresponde.",
    "relacionados": [
      "activar-fuel",
      "precio-fuel"
    ],
    "captura": "fuel"
  },
  {
    "id": "precio-fuel",
    "tema": "combustible",
    "submodulo": "Precios",
    "titulo": "Cambiá el precio por galón",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Estación seleccionada y tarifa autorizada",
    "ruta": "Comercial → Gasolineras → Precios vigentes → Cambiar precio",
    "objetivo": "Aplicá un precio vigente por estación, combustible y fecha.",
    "pasos": [
      "Elegí Estación y pulsá Cambiar precio.",
      "Seleccioná Combustible, ingresá Precio por galón (Q) y fecha Vigente desde.",
      "Guardá y revisá el precio efectivo para la fecha local.",
      "Comprobá el precio que aparece en el formulario antes del próximo despacho."
    ],
    "resultado": "Sin un cambio nuevo se conserva el último precio vigente. Los despachos anteriores mantienen el precio aplicado al registrarlos.",
    "relacionados": [
      "despachar-fuel",
      "conciliar-fuel"
    ],
    "captura": "precio-fuel"
  },
  {
    "id": "entrada-fuel",
    "tema": "combustible",
    "submodulo": "Movimientos",
    "titulo": "Registrá una entrada de combustible",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Estación activa, entrega medida y datos del proveedor",
    "ruta": "Comercial → Gasolineras → Entradas y salidas → Registrar entrada",
    "objetivo": "Registrá galones descargados para explicar el inventario y la conciliación del día.",
    "pasos": [
      "Confirmá Estación y pulsá Registrar entrada.",
      "Elegí Combustible y completá Galones recibidos y Fecha de recepción.",
      "Indicá Proveedor, referencia y costo total cuando estén disponibles.",
      "Guardá y consultá Fecha de movimientos para ver la entrada del día correspondiente."
    ],
    "resultado": "Las entradas se suman al saldo teórico del combustible en la conciliación física.",
    "relacionados": [
      "conciliar-fuel",
      "precio-fuel"
    ],
    "captura": "fuel"
  },
  {
    "id": "despachar-fuel",
    "tema": "combustible",
    "submodulo": "Despachos",
    "titulo": "Registrá un despacho de combustible",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Precio vigente; caja de estación o cliente habilitado según medio",
    "ruta": "Comercial → Gasolineras → Registrar despacho",
    "objetivo": "Registrá galones e importe con la tarifa del momento.",
    "pasos": [
      "Elegí Estación y pulsá Registrar despacho.",
      "Seleccioná Combustible, completá Galones y descuento por galón si fue autorizado.",
      "Elegí tipo de venta y cliente si es a crédito. Indicá placa o vale si tenés la referencia.",
      "Revisá precio, total y medio de pago antes de guardar.",
      "Confirmá el despacho en el historial de la estación."
    ],
    "resultado": "Si se actualiza el precio mientras el diálogo está abierto, revisá el importe vigente antes de confirmar nuevamente.",
    "relacionados": [
      "precio-fuel",
      "abono-fuel"
    ],
    "captura": "despacho-fuel"
  },
  {
    "id": "conciliar-fuel",
    "tema": "combustible",
    "submodulo": "Conciliación física",
    "titulo": "Cerrá o revisá la conciliación física",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Lecturas del día por tanque y surtidor, en galones",
    "ruta": "Comercial → Gasolineras → Conciliación física → Cerrar combustible",
    "objetivo": "Compará movimientos registrados, volumen físico y lecturas de despacho.",
    "pasos": [
      "Elegí estación y Fecha de movimientos.",
      "Para el combustible correcto, pulsá Cerrar y su nombre.",
      "Ingresá lecturas iniciales y finales por tanque y surtidor o cargá un archivo de lecturas con el formato del formulario.",
      "Revisá diferencias, anotá el motivo cuando corresponda y guardá.",
      "Si hace falta corregir un cierre guardado, usá Revisar cierre y su nombre, documentá la razón y consultá el historial."
    ],
    "resultado": "La captura de lecturas es manual. El área conserva revisiones y diferencias en galones. El arqueo monetario se hace en Caja de estación.",
    "relacionados": [
      "entrada-fuel",
      "caja-estacion"
    ],
    "captura": "conciliacion-fuel"
  },
  {
    "id": "caja-estacion",
    "tema": "combustible",
    "submodulo": "Caja de estación",
    "titulo": "Operá la caja de estación",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Estación activa y fondo disponible",
    "ruta": "Comercial → Gasolineras → Caja de estación",
    "objetivo": "Separá el efectivo de despachos de la caja de mostrador.",
    "pasos": [
      "Seleccioná la estación y abrí Caja de estación.",
      "Pulsá Abrir caja, ingresá Fondo inicial y guardá.",
      "Durante el turno registrá los movimientos de efectivo que correspondan.",
      "Al terminar, pulsá Cerrar caja e ingresá el efectivo contado.",
      "Guardá y revisá el arqueo de esa estación."
    ],
    "resultado": "El cierre físico en galones se registra en Conciliación física por combustible.",
    "relacionados": [
      "abrir-caja",
      "conciliar-fuel"
    ],
    "captura": "fuel"
  },
  {
    "id": "cliente-fuel",
    "tema": "combustible",
    "submodulo": "Cuentas por cobrar",
    "titulo": "Habilitá un cliente de combustible a crédito",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Permitir ventas a crédito activado",
    "ruta": "Comercial → Gasolineras → Cuentas por cobrar → Agregar cliente",
    "objetivo": "Identificá una flotilla o entidad que paga sus despachos después.",
    "pasos": [
      "Revisá Configurar crédito y marcá Permitir ventas a crédito si aplica.",
      "Pulsá Agregar cliente.",
      "Completá el nombre y los datos que pide el diálogo.",
      "Guardá y confirmá el nombre antes de seleccionarlo en un despacho a crédito."
    ],
    "resultado": "Cada despacho conserva la estación y el precio aplicado al saldo de ese momento.",
    "relacionados": [
      "despachar-fuel",
      "abono-fuel"
    ],
    "captura": "fuel"
  },
  {
    "id": "abono-fuel",
    "tema": "combustible",
    "submodulo": "Cuentas por cobrar",
    "titulo": "Registrá un abono sobre un despacho",
    "roles": "Propietario · fuel.manage",
    "requisitos": "Despacho al crédito con saldo y medio admitido",
    "ruta": "Comercial → Gasolineras → Estado de cuenta → Registrar abono",
    "objetivo": "Aplicá un pago a un despacho identificado.",
    "pasos": [
      "Abrí Estado de cuenta del cliente en Gasolineras.",
      "Localizá el despacho por estación, fecha y saldo.",
      "Pulsá Registrar abono, completá importe y datos del medio según el diálogo y guardá.",
      "Verificá el nuevo saldo del despacho y el abono en el historial."
    ],
    "resultado": "El precio y total originales del despacho se conservan. El saldo pendiente disminuye al aplicar el abono.",
    "relacionados": [
      "despachar-fuel",
      "registrar-abono"
    ],
    "captura": "fuel"
  }
];
