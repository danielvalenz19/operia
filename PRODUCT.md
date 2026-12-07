# Operia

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
7. Piloto y ampliaciones de la web responsiva. App nativa y modo offline quedan para otra fase.

## Gasolineras · Precios diarios

El precio de venta por galón puede cambiar cada día y se configura por estación y tipo de combustible, en GTQ. Cada cambio registra su fecha de vigencia en Guatemala y quién lo autorizó. Si un día no se registra un cambio, se mantiene el último precio vigente.

Cada despacho guarda el precio por galón aplicado, el descuento y el total en el momento de la venta. Si la venta es a crédito, esa misma información alimenta el saldo y el estado de cuenta del cliente.

Criterio de aceptación. Si el precio pasa de Q30 a Q32 por galón de un día al siguiente, un despacho de 10 galones sin descuento genera Q300 el primer día y Q320 el segundo. El saldo del despacho anterior sigue siendo Q300, antes de abonos.

[Alcance del piloto y decisiones del módulo](docs/egm/gasolineras.md)
