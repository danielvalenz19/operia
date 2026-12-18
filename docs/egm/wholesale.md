# Mayorista y ferreterías · Tanda 02

**Estado:** presentaciones enteras y compras/POS compartidos; conversiones generales, bodegas y listas de precio pendientes.

## Problema operativo

Una distribuidora necesita vender el mismo producto por unidad o empaque y preservar cantidades, costos y precios coherentes en el Kardex.

## Reglas actuales

- `Presentation.baseUnits` expresa un número entero de unidades base.
- La venta de una presentación descuenta unidades base y conserva nombre, factor y precio histórico en la línea.
- El backend valida el stock y el precio vigente antes de cerrar la venta.
- No se aplican conversiones fraccionarias a los lotes actuales, que cuentan unidades enteras.

## Datos y API

`Product.baseUnit` y `Presentation` cubren productos por unidad y cajas de unidades enteras. `MeasureUnit` y `ProductUnitConversion` están creados en la base pero no tienen endpoints ni UI.

Rutas: `/operations/catalog/presentations`, `/operations/orders`, `/operations/purchases`, `/operations/stock` y `/operations/sales`.

## Estados visibles

Producto, presentaciones con factor y precio, disponibilidad vendible, órdenes y recepciones parciales. La presentación aparece como botón en el POS.

## Criterios de aceptación

- La prueba registra una presentación de 12 unidades, la vende y verifica que baja el stock base correcto.
- Cambiar luego el precio no modifica el precio de la venta guardada.

## Límites

No hay precio por cliente/lista, reglas de volumen, venta por peso/longitud fraccionaria, bodegas múltiples, reservas ni aprobación de descuentos mayoristas. Ferretería y distribuidora pueden probarse solo en el flujo básico de unidades y presentaciones enteras.
