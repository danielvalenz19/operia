# Telefonía y electrónica · Tanda 02

**Estado:** recepción, consulta, traslado y venta individual de unidades serializadas operativos. Garantía posventa e historial de reparación pendientes.

## Problema operativo

La tienda necesita identificar cada unidad recibida, conocer su sucursal y lote actuales, comprobar su costo individual y evitar que el mismo serial o IMEI se venda dos veces. Los accesorios sin serial deben mantener inventario normal.

## Reglas

- `Product.trackSerialized` decide si la recepción exige un identificador por unidad.
- La serie es única por producto; IMEI 1 e IMEI 2 son únicos por empresa y se comparan entre ambas columnas. El alta serializada se protege además con bloqueo transaccional.
- Cada venta selecciona exactamente una unidad disponible, conserva su identificador con la línea del ticket y descuenta su lote y costo individual en la misma transacción.
- El traslado conserva la unidad y su costo; `IN_TRANSIT` termina en recepción o cancelación.
- Una devolución del POS no devuelve el artículo al stock vendible: crea lote en cuarentena y deja la unidad en `IN_REVIEW`.

## Datos y contrato API

`SerializedItem` enlaza producto, variante opcional, sucursal, lote, recepción de compra, línea de venta y traslado. Guarda serie, IMEI 1/2, estado, costo y fecha de recepción. Los estados del modelo son `AVAILABLE`, `RESERVED`, `SOLD`, `RETURNED`, `IN_REVIEW`, `DEFECTIVE`, `WARRANTY` e `IN_TRANSIT`; no todos tienen todavía un flujo de usuario.

- `POST /operations/catalog/products` habilita `trackSerialized` al crear el producto.
- La recepción de compra acepta un serial o uno/dos IMEI por unidad, costo y línea de orden/compra.
- `GET /operations/serialized-items` filtra por sucursal, producto, lote, traslado, estado, búsqueda y página. Requiere `inventory.read` y respeta RLS de empresa y sucursal.
- `POST /operations/sales` recibe `serializedItemId`; `GET /operations/sales/:id` devuelve los identificadores del ticket.
- Los endpoints de traslado seleccionan unidades y registran cuáles llegaron o si el traslado se cancela.

## Estados visibles

El selector del POS lista unidades disponibles y permite buscar por serie/IMEI; el ticket muestra el identificador asociado. El traslado muestra unidades en tránsito y recibidas. La devolución muestra la cuarentena por medio del lote. No existe aún una pantalla de reclamaciones de garantía.

## Criterios de aceptación

- La suite API recibe teléfonos ficticios, rechaza IMEI duplicados entre ambas columnas y permite vender una unidad una sola vez.
- Dos intentos concurrentes de vender el mismo identificador producen una venta y un conflicto.
- El traslado conserva identidad hasta confirmar recepción; una unidad recibida en otra sucursal se puede vender allí.
- La devolución coloca la unidad en revisión y una caja restringida no puede enumerar unidades de otra sucursal.
- Playwright cubre recepción y venta por IMEI en el POS.

## Límites

No hay condiciones de cobertura vinculadas a la fecha de venta, proveedor/cliente de garantía, reclamaciones, reparaciones, reemplazo con historial, cambio de estado `DEFECTIVE`/`WARRANTY` desde UI ni importación/exportación de series. Electrónica no está lista para un piloto que dependa de garantías.
