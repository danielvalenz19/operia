# Inventario universal · Tanda 02

**Estado:** lotes, FEFO, cuarentena, ajustes, traslados y dimensiones serial/variante operativos en su flujo principal. Cantidades base siguen siendo enteras.

## Problema operativo

Los saldos visibles deben coincidir con movimientos trazables, evitar ventas de stock vencido o en cuarentena y respetar el acceso a sucursales.

## Reglas

- Cada entrada, salida, ajuste, venta, devolución o transferencia escribe su movimiento en la misma transacción que cambia el lote.
- El POS descuenta primero el lote elegible que vence antes (FEFO); productos vencidos o en cuarentena no se ofrecen.
- Un traslado requiere recepción de la sucursal destino; las diferencias quedan anotadas.
- El volumen de combustible conserva su unidad y precisión en Operia Fuel; no se mezcla con unidades de producto.
- Los productos serializados se reciben, consultan, venden y trasladan por identificador individual; las variantes comparten el mismo motor de lotes.
- Las unidades serializadas en tránsito solo pasan a disponibles después de confirmar las unidades recibidas. Las devoluciones quedan en revisión/cuarentena.

## Datos y contratos

`Lot` conserva sucursal, código, vencimiento, cantidad entera, costo unitario, cuarentena y variante opcional. `StockMovement` conserva tipo, actor, referencia, fecha y cantidad. `StockTransfer` guarda origen, destino, cantidad enviada y recibida. `SerializedItem` agrega identificación, sucursal/lote actuales, costo, variante y estado individual.

Rutas: `GET /lots`, `GET /operations/stock`, `GET /operations/stock/movements`, `POST /operations/stock/adjustments`, `POST /operations/stock/transfers` y `POST /operations/stock/transfers/receive`. Los contratos están en `packages/contracts/src/operations.ts`.

`GET /operations/serialized-items` consulta unidades por sucursal, producto, lote, traslado, estado y búsqueda. La recepción de compra crea una unidad por identificador. Transferencia y recepción/cancelación conservan la identidad serial.

## Estados visibles

Vigente, por vencer, vencido, cuarentena, disponible por sucursal; traslado en tránsito, recibido, con diferencia o cancelado. Las pantallas incluyen filtros, paginación, Kardex y estados vacíos.

## Criterios de aceptación

- La prueba recibe lotes con vencimientos distintos, vende FEFO y verifica los saldos remanentes.
- No se puede vender cantidad mayor al stock elegible; dos ventas concurrentes de la última unidad producen una válida y otra `409`.
- El traslado no aumenta el saldo destino hasta que se registra su recepción.
- Una sucursal no puede leer ni modificar los lotes ni enumerar las unidades serializadas de otra sucursal.
- La recepción serializada conserva la unidad, el costo individual y el enlace al lote; un traslado solo suma el stock de destino al recibirlo.

## Límites

El inventario usa enteros en la unidad base; conversiones configurables de masa/longitud, bodegas múltiples, reserva operativa, conteo físico, aprobaciones de ajuste y flujos para clasificar mercancía dañada siguen pendientes. `MeasureUnit` y `ProductUnitConversion` aún no tienen operación comercial. Los estados `DEFECTIVE` y `WARRANTY` existen en el modelo serial, pero no tienen flujo de UI.
