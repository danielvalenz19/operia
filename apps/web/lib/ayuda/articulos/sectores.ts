export default [
  {
    "id": "manual-farmacia",
    "tema": "sectores",
    "submodulo": "Farmacia",
    "titulo": "Manual para farmacias",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Perfil Farmacia, sucursal, proveedor y productos de práctica",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Prepará un mostrador con lotes y revisá diariamente qué unidades requieren atención.",
    "pasos": [
      "Creá Farmacia Brisa y configurá una sucursal de prueba.",
      "Creá Gasa de práctica con lote y vencimiento, categoría Insumos y mínimo de 5.",
      "Recibí dos lotes con vencimientos distintos y costos conocidos. Buscá ambos en Inventario.",
      "Abrí caja y vendé una unidad apta. Verificá el lote que se consumió y las existencias.",
      "Filtrá Por vencer y Vencido. Separá físicamente los lotes no aptos y revisá la disposición registrada.",
      "Cerrá caja. Revisá faltantes y prepará una orden de reposición cuando se acerque al mínimo."
    ],
    "resultado": "FEFO prioriza existencias aptas por vencimiento. El control farmacéutico regulatorio requiere procesos adicionales del establecimiento.",
    "relacionados": [
      "crear-producto",
      "recibir-compra",
      "consultar-lotes",
      "vender-contado",
      "cerrar-caja"
    ],
    "captura": "inventario"
  },
  {
    "id": "manual-gasolinera",
    "tema": "sectores",
    "submodulo": "Gasolineras",
    "titulo": "Manual para gasolineras",
    "roles": "Propietario para el módulo Gasolineras",
    "requisitos": "Capacidad, estación, precios y lecturas de práctica",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Abrí una estación, registrá despachos y conciliá por galón y por efectivo.",
    "pasos": [
      "Activá Gasolineras y configurá Estación Horizonte. Definí si permitirá crédito.",
      "Cargá Regular a Q30 por galón y registrá una entrada de 500 galones con documento de proveedor.",
      "Abrí Caja de estación y registrá un despacho de 10 galones sin descuento. Verificá Q300.",
      "Al día siguiente aplicá Q32 y repetí el despacho. El nuevo total es Q320 y el histórico conserva Q300.",
      "Para crédito, creá una flotilla de práctica, registrá un despacho y aplicá un abono identificado.",
      "Al cierre, ingresá las lecturas manuales de tanques y surtidores, revisá diferencias y cerrá la caja monetaria."
    ],
    "resultado": "La conciliación admite lecturas manuales y archivo cuando corresponde. Surtidores y tanques no se conectan automáticamente.",
    "relacionados": [
      "activar-fuel",
      "precio-fuel",
      "despachar-fuel",
      "conciliar-fuel",
      "caja-estacion",
      "abono-fuel"
    ],
    "captura": "fuel"
  },
  {
    "id": "manual-tecnologia",
    "tema": "sectores",
    "submodulo": "Tecnología",
    "titulo": "Manual para tiendas de tecnología",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Perfil Electrónica y producto serializado de práctica",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Vinculá cada unidad recibida, trasladada y vendida con su serie.",
    "pasos": [
      "Creá Teléfono Aurora con SKU TEL-DEMO y activá Controlar cada unidad por serie o IMEI.",
      "Recibí dos unidades con series ficticias AUR-001 y AUR-002 y el costo de compra.",
      "Si corresponde, despachá una unidad a otro local y verificá su serie al recibirla.",
      "En POS elegí serie o IMEI y agregá solo la unidad que entregás.",
      "Buscá el identificador en el ticket y el costo conocido en el reporte POS."
    ],
    "resultado": "La serie aporta trazabilidad operativa. El seguimiento de garantías posventa queda fuera del flujo disponible.",
    "relacionados": [
      "crear-producto",
      "recibir-compra",
      "despachar-traslado",
      "vender-contado",
      "indicadores"
    ],
    "captura": "producto"
  },
  {
    "id": "manual-mayorista",
    "tema": "sectores",
    "submodulo": "Mayoristas",
    "titulo": "Manual para distribuidoras y mayoristas",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Perfil Mayorista, sucursales y clientes autorizados",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Prepará compras, cajas de producto y cobranza por cliente empresarial.",
    "pasos": [
      "Creá catálogo con SKU y una presentación Caja x12 para un producto de unidad base.",
      "Cargá una orden de compra y recibí por sucursal lo que llega del proveedor.",
      "Para enviar stock al punto de entrega, registrá y recibí un traslado.",
      "Registrá el cliente, acordá plazo y límite y hacé una venta de práctica al crédito.",
      "Revisá antigüedad de cartera, registrá abonos y compará reportes por sucursal."
    ],
    "resultado": "Las presentaciones gestionan agrupaciones de unidades. Las listas de precio por segmento siguen sin flujo visible.",
    "relacionados": [
      "agregar-presentacion",
      "crear-orden",
      "ciclo-traslado",
      "ciclo-credito",
      "indicadores"
    ],
    "captura": "compras"
  },
  {
    "id": "manual-minorista",
    "tema": "sectores",
    "submodulo": "Comercio minorista",
    "titulo": "Manual para comercios minoristas",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Catálogo, proveedor y mostrador de práctica",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Implementá un día de tienda desde la recepción hasta el arqueo.",
    "pasos": [
      "Creá el espacio y una sucursal. Asigná usuarios de caja e inventario.",
      "Cargá productos con SKU, precio y mínimo. Revisá la vista previa si importás.",
      "Registrá la compra inicial y comprobá cantidad disponible.",
      "Abrí caja y registrá una venta. Entregá ticket y probá una devolución con el propietario.",
      "Comprobá saldo de stock y arqueo. Revisá al final del día ventas, devoluciones y faltantes."
    ],
    "resultado": "Para practicar, usá productos y clientes ficticios y una caja cuya actividad sea fácil de conciliar.",
    "relacionados": [
      "implementar-empresa",
      "importar-catalogo",
      "ciclo-venta",
      "devolver-venta",
      "resumen-operativo"
    ],
    "captura": "pos"
  },
  {
    "id": "manual-moda",
    "tema": "sectores",
    "submodulo": "Moda",
    "titulo": "Manual para tiendas de moda",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Producto base y variantes definidas",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Separá tallas y colores desde la compra hasta el ticket.",
    "pasos": [
      "Creá Camisa Horizonte como producto base.",
      "Añadí las variantes Azul M y Azul L con SKU distintos. Revisá los atributos y el precio de cada una.",
      "Recibí las cantidades por variante y corroborá el stock en Catálogo.",
      "Vendé Azul M y comprobá que solo disminuya su saldo.",
      "Si hay devolución, abrí el ticket de la combinación que realmente se entregó."
    ],
    "resultado": "Las variantes distinguen existencias por combinación. Escribí sus SKU y atributos de forma consistente.",
    "relacionados": [
      "agregar-variante",
      "recibir-compra",
      "vender-contado",
      "devolver-venta"
    ],
    "captura": "catalogo"
  },
  {
    "id": "manual-ferreteria",
    "submodulo": "Ferretería",
    "titulo": "Manual para ferreterías",
    "roles": "Propietario, Inventario y Caja según paso",
    "requisitos": "Perfil Ferretería y un producto de demostración",
    "ruta": "Centro de Ayuda → Industrias",
    "objetivo": "Organizá consumibles y herramientas por unidad, paquete, sucursal y proveedor.",
    "pasos": [
      "Creá Tornillo de práctica como una unidad base con marca, categoría, SKU y mínimo.",
      "Agregá Caja x12 como presentación. Confirmá que se descuenta en múltiplos enteros de la unidad base.",
      "Emití una orden de práctica y recibí el pedido en la sucursal que vende.",
      "Vendé una caja y verificá el ticket y las 12 unidades descontadas del inventario.",
      "Revisá los mínimos y transferí stock si un local necesita reposición."
    ],
    "resultado": "Empleá unidades enteras y presentaciones de conversión entera. La venta fraccionaria de material medido sigue fuera de este flujo.",
    "relacionados": [
      "agregar-presentacion",
      "crear-orden",
      "recibir-compra",
      "stock-bajo",
      "ciclo-traslado"
    ],
    "captura": "catalogo",
    "tema": "sectores"
  }
];
