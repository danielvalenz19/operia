# Cuadrevo

SaaS de operación comercial con farmacias de Guatemala como primer mercado. La persona encargada de inventario recibe mercadería, localiza lotes y decide qué atender antes de que venza. El personal de caja necesita registrar ventas con teclado o pantalla táctil. Cada persona trabaja con la empresa y sucursal que le corresponden.

## Primera entrega local

Registro, sesión, creación de empresa con sucursal principal y registro de una entrada de inventario. Consultar por nombre del producto, SKU, código de lote, sucursal y vencimiento. El API considera vencido un lote cuya fecha es anterior al día local de Guatemala. El rango «Por vencer» incluye hoy hasta 30 días, inclusive.

## Orden de módulos

1. Fundación local, identidad y empresas.
2. Inventario, catálogo, lotes, compras y movimientos.
3. Punto de venta, caja, devoluciones y reportes operativos.
4. FEL y cobros SaaS.
5. CRM y WhatsApp.
6. Asistente de IA.
7. Preparación del piloto, web responsiva y aplicaciones móviles. El modo offline transaccional corresponde a una ampliación posterior.

## Gasolineras · Precios diarios

El precio de venta por galón puede cambiar cada día y se configura por estación y tipo de combustible, en GTQ. Cada cambio registra su fecha de vigencia en Guatemala y quién lo autorizó. Si un día no se registra un cambio, se mantiene el último precio vigente.

Cada despacho guarda el precio por galón aplicado, el descuento y el total en el momento de la venta. Si la venta es a crédito, esa misma información alimenta el saldo y el estado de cuenta del cliente.

Criterio de aceptación. Si el precio pasa de Q30 a Q32 por galón de un día al siguiente, un despacho de 10 galones sin descuento genera Q300 el primer día y Q320 el segundo. El saldo del despacho anterior sigue siendo Q300, antes de abonos.

[Alcance del piloto y decisiones del módulo](docs/egm/gasolineras.md)

## Fundación multisectorial

Las empresas pueden combinar comercio, farmacia y combustible. El perfil sugiere capacidades y las operaciones disponibles dependen del estado de cada módulo, del plan y del alcance del miembro. Consultá la [arquitectura multisectorial](docs/architecture/multisector.md) y el [estado verificado de la Tanda 01](docs/auditoria/tanda-01-resultados.md).

## Tanda 02 · Comercio y sectores

El núcleo comercial conserva catálogo, compras, lotes, Kardex, POS, caja, devoluciones y proveedores. Cuentas por cobrar usa un libro compartido entre POS y Gasolineras; los gastos operativos se registran separados de compras y retiros. El reporte muestra cobros, gastos y costos conocidos sin imputar costos ausentes.

La [auditoría de Tanda 02](docs/auditoria/tanda-02-resultados.md) es la fuente del alcance y las pruebas. Series/IMEI ya cubre recepción, stock, venta individual y traslado; variantes cubren precio, recepción y venta por combinación. Garantías posventa, conversiones fraccionarias, listas de precio mayorista, servicios/combos e impuestos configurables siguen pendientes. Gasolineras mantiene captura manual, sin integración de hardware ni FEL certificada. Farmacia reutiliza FEFO y cuarentena, sin autorización farmacéutica regulatoria. El repositorio no declara esos sectores listos para producción.

Módulos: [Comercio](docs/egm/commerce.md) · [Inventario](docs/egm/inventory.md) · [POS](docs/egm/pos.md) · [Crédito](docs/egm/credit.md) · [Fuel](docs/egm/gasolineras.md) · [Farmacia](docs/egm/pharmacy.md) · [Electrónica](docs/egm/electronics.md) · [Moda](docs/egm/fashion.md) · [Mayorista](docs/egm/wholesale.md) · [Métricas operativas](docs/analytics/operational-metrics.md)

## Tandas 03 y 04 · Decisiones y autoservicio

Analytics reúne ventas POS y Fuel, márgenes POS con cobertura de costo, cartera al corte y existencias actuales. Los paneles y reportes programados se guardan por empresa. Intelligence trabaja con agregados autorizados y cuota por organización. [Alcance de Tanda 03](docs/auditoria/tanda-03-resultados.md)

El sitio comercial ofrece alta y solicitudes de demostración. Preparar empresa conserva el progreso y Suscripción muestra preferencia, contrato, uso e historial. Cuadrevo Console separa el rol de plataforma del rol empresarial, requiere MFA y registra los cambios administrativos. [Alcance de Tanda 04](docs/auditoria/tanda-04-resultados.md)

## Tandas 05 a 07 · Facturación, CRM y WhatsApp

Un propietario puede preparar un documento FEL de prueba desde POS y certificarlo con un establecimiento verificado de Digifact sandbox. Integraciones muestra los pagos de Recurrente reconocidos por el webhook de producción. El CRM incorpora perfil comercial, actividades, tablero y cotizaciones que pasan por aceptación antes de convertirse en una venta. WhatsApp ofrece atención manual con asociación oficial de número, ventana y consentimiento operativo.

Las auditorías registran el alcance local y los pendientes de cada proveedor. [Facturación](docs/auditoria/tanda-05-resultados.md) · [CRM](docs/auditoria/tanda-06-resultados.md) · [WhatsApp](docs/auditoria/tanda-07-resultados.md)

## Tandas 08 a 10 · ARM, QA y Mobile

ARM incorpora un agente supervisado, versiones publicables, Playground, revisión de cotizaciones y toma de control. QA incluye sondas, restauración y medición local. Cuadrevo Mobile comparte el backend y permite consultas operativas y venta en efectivo desde un cliente nativo. Las auditorías documentan el alcance de cada entrega y las dependencias de los pilotos. [ARM](docs/auditoria/tanda-08-resultados.md) · [QA](docs/auditoria/tanda-09-resultados.md) · [Mobile](docs/auditoria/tanda-10-resultados.md)
