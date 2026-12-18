# Boutique y moda · Tanda 02

**Estado:** variantes por atributos con precio, costo, stock y selección en POS operativas en el flujo principal.

## Problema operativo

Una boutique debe consultar y vender existencias por combinación de talla, color y modelo. El stock del producto base no basta para prometer una talla o color determinados.

## Reglas

- Cada combinación normalizada de atributos es única dentro del producto.
- Cada variante puede tener SKU, código de barras, nombre, precio, costo y estado propios.
- La compra, recepción, stock y venta enlazan la variante seleccionada; el stock se calcula desde lotes o unidades serializadas de esa variante.
- Una variante con actividad conserva su identidad y sus relaciones históricas; puede desactivarse sin borrar ventas ni movimientos.
- Un producto con variantes activas requiere seleccionar una variante en recepción y POS.

## Datos y contrato API

`ProductVariant` guarda atributos JSON y su clave normalizada, SKU, código de barras, precio, costo y estado. `Lot`, `PurchaseOrderLine`, `SaleLine` y `SerializedItem` pueden apuntar a esa variante.

- `POST /operations/catalog/products/:id/variants` crea una combinación.
- `POST /operations/catalog/products/:id/variants/:variantId` actualiza o desactiva una variante; las combinaciones duplicadas devuelven `409`.
- `GET /operations/catalog?branch=...&q=...` devuelve atributos, precio y stock por variante; `q` busca también SKU/código de barras de variante.
- Las órdenes y recepciones aceptan `variantId`; `POST /operations/sales` guarda la selección y el precio histórico.

## Estados visibles

El catálogo muestra atributos, SKU, precio y stock disponible por variante. La pantalla de recepción permite elegir variante. El POS presenta cada variante como opción de venta y refleja su precio; un SKU/código de barras puede localizarla. Las variantes activas e inactivas se conservan en el catálogo.

## Criterios de aceptación

- La suite API crea una combinación, rechaza otra con atributos repetidos, recibe cinco unidades y al vender una deja cuatro.
- Playwright crea una prenda ficticia con talla y color, la recibe y vende la variante elegida desde POS.
- La suite API combina variante y serie/IMEI en el mismo producto y verifica que la venta conserve ambos vínculos.
- Un cambio de precio no altera el precio guardado en líneas históricas.

## Límites

No hay fotos por variante, promociones, selección de color/talla dentro de un selector visual único, importación de variantes ni listas de precio por cliente. La devolución mantiene su `SaleLine` y asignaciones históricas, pero falta un escenario de aceptación específico que verifique el reingreso a la variante exacta. Moda ya permite venta básica por variante; no se declara lista para piloto comercial completo.
