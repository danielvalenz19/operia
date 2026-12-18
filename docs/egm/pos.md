# Punto de venta · Tanda 02

**Estado:** venta minorista operativa con pagos mixtos, devoluciones y crédito compartido.

## Problema operativo

Registrar rápido una venta con cálculo definitivo en el servidor, conservar evidencia histórica y no duplicar stock, ingreso o caja en reintentos.

## Reglas

- El servidor valida precio, sucursal, caja, producto, stock y suma de pagos.
- Los medios disponibles son efectivo, tarjeta y transferencia; nunca se guardan número de tarjeta ni CVV.
- Descuentos requieren autorización de propietario. El crédito exige cliente habilitado y límite transaccional.
- Cobrar una obligación antigua no cambia el importe de la venta de origen.
- El comprobante actual es interno y declara que no es factura FEL.
- La venta selecciona exactamente una variante activa y/o unidad serial disponible cuando el producto lo requiere; el servidor valida precio, sucursal, estado y stock.

## Datos y contratos

`RetailSale` conserva total, descuento, pagos y fecha de negocio. `SaleLine` y `SaleAllocation` conservan variante, unidades, precio, costo y lotes; la línea puede referenciar una unidad serializada. `RetailReturn` guarda motivo, unidades, efectivo devuelto y ajuste de deuda.

Rutas: `POST /operations/sales`, `GET /operations/sales/:id`, `POST /operations/sales/returns`, `POST /operations/receipt-emails`, `POST /operations/cash/open`, `POST /operations/cash/movements` y `POST /operations/cash/close`.

Para producto con variantes, el cuerpo de venta incluye `variantId`; para producto serializado incluye `serializedItemId` y cantidad uno. El ticket devuelve SKU/nombre/precio histórico e identificadores seriales cuando aplican.

## Estados visibles

Carrito, datos de cliente, selección de caja, método y total; ticket confirmado con opción de imprimir; correo interno en cola, enviado o con revisión; devolución parcial o completa; caja abierta, arqueada o cerrada.

## Criterios de aceptación

- Los pagos más el crédito deben sumar exactamente el total aprobado.
- Una solicitud duplicada de venta devuelve el mismo ticket y no vuelve a descontar stock.
- La devolución exige motivo y unidades no devueltas; registra el movimiento compensatorio.
- Las pruebas API y Playwright verifican el flujo de compra y venta minorista, caja e impresión; además reciben/venden una unidad serializada y venden una variante seleccionada.

## Límites

Promociones, vendedor por línea, impuestos configurables y servicios sin stock siguen pendientes. No emite FEL; una venta interna no se presenta como documento tributario.
