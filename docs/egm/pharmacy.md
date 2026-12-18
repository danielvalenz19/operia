# Farmacia · Tanda 02

**Estado:** inventario por lotes y vencimiento reutilizado; requiere revisión regulatoria antes del piloto.

## Problema operativo

Un establecimiento necesita localizar lotes, despachar primero el que vence antes y evitar vender inventario vencido o en cuarentena.

## Reglas

- Los productos pueden registrar principio activo, presentaciones, restricción y seguimiento por lote.
- Las recepciones con seguimiento requieren código de lote y fecha de vencimiento.
- FEFO asigna los lotes elegibles en el POS; vencido y cuarentena quedan fuera del stock vendible.
- Una devolución de producto regulado no vuelve automáticamente al inventario vendible.
- `restricted` bloquea la venta en el POS; no es una autorización de dispensación ni una validación de receta.

## Datos y API

Se usan `Product.activeIngredient`, `Product.restricted`, `Presentation`, `Lot.expiresAt`, `Lot.quarantined`, `SaleAllocation` y `StockMovement`. La API es la común de catálogo, compras, inventario, POS y devoluciones: `/operations/catalog`, `/operations/purchases`, `/operations/stock` y `/operations/sales`.

## Estados visibles

Producto activo o restringido, lote vigente, próximo a vencer, vencido o en cuarentena; disponibilidad por sucursal; movimientos FEFO en Kardex.

## Criterios de aceptación

- La suite API recibe vencimientos distintos, asigna FEFO y deja intacto el lote vencido.
- Una salida no puede usar un lote expirado o en cuarentena.
- Un producto marcado restringido no puede venderse con la ruta minorista.

## Límites y piloto

No hay presentaciones farmacológicas estructuradas (concentración, forma y laboratorio), permisos de dispensación, receta, devolución a proveedor por lote ni reporte específico de caducidad dentro de un flujo farmacéutico. No afirmar cumplimiento normativo. Pilotear solo tras validar clasificación, controles y proceso fiscal del establecimiento.
