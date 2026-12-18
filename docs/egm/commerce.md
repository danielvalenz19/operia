# Comercio · Tanda 02

**Estado:** núcleo operativo reutilizable; no equivale a una certificación sectorial. Datos de ejemplo inventados.

## Problema operativo

Una empresa comercial necesita administrar productos, proveedores, compras, existencias, ventas y caja en sucursales distintas, sin duplicar clientes ni saldos por sector.

## Reglas

- La empresa delimita los datos; la sucursal delimita las operaciones y el acceso del equipo.
- Entradas, ventas, devoluciones y ajustes se registran como operaciones compensatorias e idempotentes. No se editan existencias directamente.
- Las ventas conservan precios y costos asignados en el momento de la transacción.
- El importe final y la disponibilidad se recalculan en el API.
- Una compra de inventario no se registra como gasto operativo.

## Datos y contratos

`Product`, `Supplier`, `PurchaseOrder`, `PurchaseReceipt`, `PurchaseItem`, `Lot`, `StockMovement`, `RetailSale`, `SaleLine` y `SaleAllocation` conservan el catálogo y su historial. Las recepciones parciales llevan el costo por unidad y, cuando se usa seguimiento, lote y vencimiento.

La API comercial vive en `/api/v1/organizations/:slug/operations`: `/catalog`, `/suppliers`, `/orders`, `/purchases`, `/stock`, `/sales`, `/sales/returns` y `/cash`. Sus esquemas Zod están en `packages/contracts/src/operations.ts`.

## Estados visibles

Catálogo activo o archivado; orden abierta, aprobada, parcialmente recibida o recibida; lote disponible, vencido o en cuarentena; traslado en tránsito, recibido o con diferencia; caja abierta o cerrada; formularios muestran validación, conflicto y reintento.

## Criterios de aceptación

- Recibir inventario actualiza lote y Kardex en una sola transacción.
- Un producto con historial conserva unidad base y modo de seguimiento.
- Repetir el mismo identificador devuelve la operación original; reutilizarlo con otro contenido produce conflicto.
- Una devolución conserva la venta y registra el cambio de inventario o caja correspondiente.
- La prueba de integración cubre compra, FEFO, concurrencia de la última unidad, devoluciones y caja (`apps/api/test/operations.test.ts`).

## Límites

La solicitud formal de compra, aprobación, recepción parcial, costos por lote y devolución al proveedor existen. La importación de catálogo está disponible; importación de clientes, proveedores e inventario serializado no. El motor no calcula contabilidad fiscal.
