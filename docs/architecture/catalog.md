# Catálogo universal y precisión

`Product` mantiene el SKU único por empresa, nombre, marca, categoría, descripción, modelo, mínimo, precio, unidad base, estado y reglas existentes. `Presentation` conserva código de barras, equivalencia entera y precio. `Lot` conserva fecha, cantidad, costo, cuarentena y movimientos. Los productos serializados se marcan con `trackSerialized`; las recepciones crean una fila por unidad, enlazada a lote, sucursal, costo individual y compra. Los datos históricos conservan su unidad y su política de seguimiento.

La migración de catálogo agrega esta estructura relacional con claves compuestas por empresa.

| Entidad | Regla |
| --- | --- |
| `MeasureUnit` | Código único por empresa, dimensión y entre 0 y 6 decimales. Sirve para declarar unidad, caja, blister, galón, litro y otras unidades. |
| `ProductUnitConversion` | Una equivalencia positiva por producto y unidad, almacenada como `DECIMAL(18,6)` en unidades base. |
| `ProductVariant` | SKU y código de barras únicos por empresa; combinación de atributos normalizada única por producto; precio, costo, activo y nombre visibles en catálogo/POS. Stock se calcula por lote de la variante o por sus unidades serializadas. |
| `SerializedItem` | Identificador de serie único por producto e IMEI1/IMEI2 únicos por empresa; sucursal y lote actuales, variante opcional, costo, compra, línea de venta, traslado y estado. |

La API ofrece `GET /operations/serialized-items` con filtros por sucursal, producto, lote, traslado, estado, búsqueda y página; `POST /operations/catalog/products/:id/variants` crea variantes y `POST /operations/catalog/products/:id/variants/:variantId` las edita o desactiva. Compras reciben identificadores por unidad cuando el producto tiene seguimiento serializado. POS vende una sola unidad seleccionada y guarda su relación con la línea del ticket. Los traslados conservan el identificador hasta la recepción o cancelación.

`SerializedItem` tiene RLS obligatorio por empresa y sucursal. Escrituras de recepción, devolución y traslado requieren membresía con escritura; la política acotada de caja permite al cajero mover una unidad disponible a vendida solo dentro del checkout. Las variantes requieren escritura de catálogo de empresa. Servicios, productos compuestos, garantías posventa, conversiones fraccionarias y bodegas múltiples aún requieren contratos y flujos propios. Los datos viejos conservan sus equivalencias y no se trasladan por inferencia.

El dinero circula en centavos enteros. En combustible se calcula con milésimas de galón y se redondean el importe bruto y el descuento al centavo conforme al contrato existente. Los reportes tienen que distinguir importes confirmados, estimaciones y montos sin costo. Los reportes tributarios de combustible son estimaciones operativas que requieren validación fiscal antes de usarse para declarar impuestos.
