# Tanda 02 V2 · resultados y alcance verificado

**Corte:** 8 de diciembre de 2026 · **Zona de negocio:** Guatemala. Este informe separa los flujos implementados, lo que verifican las suites y los pendientes del brief. Las pruebas usan información ficticia. No declara ningún sector listo para producción.

## Resultado

Se consolidó el libro de crédito de POS y Gasolineras, cobranza, gastos operativos, reportes financieros y controles de sucursal. Esta continuación añadió los flujos principales de recepción, consulta, traslado y venta individual de series/IMEI, además de alta, recepción, stock y venta de variantes. No se completó todo el brief multisectorial: garantías, conversiones fraccionarias, listas mayoristas, servicios/combos, fiscalidad e integraciones siguen pendientes.

## Cambios entregados

| Área | Resultado |
|---|---|
| Datos | Las migraciones `202612080001_shared_credit_ledger` a `202612080003_operational_expenses` consolidan crédito y gastos. `202612080004_serialized_inventory` a `202612080005_serialized_transfers` agregan costo individual, lote/sucursal, IMEI 2, estados y movimientos seriales. `202612080006_product_variants` y `202612080007_variant_stock_keys` agregan atributos, SKU, código de barras, precio/costo y stock de variantes. |
| API y contratos | Compras exigen un identificador por unidad serializada. `GET /operations/serialized-items` filtra por sucursal/producto/lote/traslado/estado/búsqueda. POS selecciona una unidad individual y conserva serie/IMEI en el ticket. Traslados eligen unidades al despachar y recibir. Catálogo crea/edita/desactiva variantes; compras, stock y POS conservan `variantId`. |
| Inventario | La serie es única por producto; IMEI 1/2 son únicos por empresa y se comparan entre columnas bajo bloqueo de inventario. Venta cambia unidad disponible a vendida y descuenta costo/lote en la misma transacción. Devolución serializada reingresa a cuarentena y estado `IN_REVIEW`. |
| Seguridad | `SerializedItem` aplica RLS forzado y sucursal en lectura/escritura. El cajero solo puede cambiar una unidad disponible a vendida dentro del contexto de checkout. La consulta requiere `inventory.read`; variantes requieren edición de catálogo a nivel de empresa. `apps/api/test/core.test.ts` verifica aislamiento empresarial y de sucursal. |
| Crédito y finanzas | El ledger preserva obligaciones POS/Fuel, abonos y devoluciones. El uso agregado global valida límites aunque el cajero no pueda leer obligaciones de otras sucursales. Gastos en efectivo requieren caja abierta y afectan el efectivo esperado. Reportes distinguen costos ausentes. |
| Interfaz y evidencia | Catálogo expone editor y stock de variantes; recepción pide identificadores por unidad; POS permite buscar y seleccionar serie/IMEI o variante. Las pantallas de crédito, gastos y stock conservan estados de carga, error, vacío y móvil. |

## Criterios y escenarios del brief

| Escenario | Resultado comprobable y límite |
|---|---|
| Comercio general | Catálogo, compras, lotes, FEFO, ventas, devoluciones y caja existen. La cobertura de métricas por producto/categoría/empleado y reglas fiscales completas sigue pendiente. |
| Farmacia | Lotes, vencimientos, cuarentena y FEFO se reutilizan. No se valida autorización sanitaria ni producto controlado. |
| Telefonía y electrónica | Se prueba recepción con serie/IMEI ficticio, rechazo de duplicados, concurrencia de venta, costo individual, transferencia, venta y devolución a revisión. Playwright cubre recepción y venta por IMEI. No hay garantía/reparación. |
| Boutique | API rechaza combinaciones duplicadas y verifica stock por variante después de recibir y vender; también prueba producto con variante y seguimiento serializado simultáneos. Playwright crea, recibe y vende una variante de talla/color. Falta escenario de devolución por variante, imágenes y precios promocionales. |
| Mayorista/ferretería | Presentaciones enteras siguen disponibles. No hay venta fraccionaria por peso/longitud, conversión activa ni lista por cliente. |
| Gasolineras | Precio histórico, recepciones, despachos, crédito, abonos, caja y conciliación manual; no hay integración automática de surtidor/tanque. |
| Crédito | Límite, saldo, fecha de vencimiento, pagos mixtos, abonos parciales, idempotencia y concurrencia de límites. El ledger previo de Fuel se migra sin sumar cobros duplicados. |
| Empresa mixta | POS/Fuel comparten cliente y obligaciones bajo empresa. Falta un recorrido único de tienda de conveniencia con conciliación consolidada. |
| Seguridad | Pruebas de empresa, sucursal, permisos, capacidades y RLS; el cajero restringido no ve unidad serializada de otra sucursal dentro de la empresa ni edita variantes. |
| Costos históricos | Recepción guarda costo y serial guarda costo unitario. Reporte indica cuando hay unidades sin costo. Falta un escenario que cambie costo posterior y compare formalmente margen histórico. |

## Verificación

- `pnpm check`: aprobado.
- `pnpm test`: **6 aprobadas, 0 fallidas**. PostgreSQL aún emite el aviso deprecado por llamadas concurrentes a `client.query()`; no falla las suites.
- `pnpm test:e2e`: **4 aprobadas, 0 fallidas** con Chromium local. Incluye operación de compra/venta, serie/IMEI, variantes, crédito, gastos y reporte móvil.
- `pnpm build`: aprobado; Next.js compiló y generó las rutas estáticas.
- `pnpm --filter @operia/database migrate status`: **29 migraciones encontradas, ninguna pendiente**. Prisma generó el cliente y el esquema no tiene migraciones sin aplicar.

## Límites pendientes del brief

- Catálogo: fotografías, impuestos configurables, precio mínimo autorizado, lista de precio mayorista, servicio/combos y flujos completos de importación/exportación por producto, cliente, proveedor, lote y serial.
- Inventario: conversiones fraccionarias activas, bodegas, reservas, conteo físico, aprobación de ajustes y flujos de clasificación de dañados.
- Electrónica: vigencia/condiciones de garantía, reclamaciones, reparaciones, sustituciones con historial e interfaz para estados `DEFECTIVE`/`WARRANTY`.
- POS: promociones, vendedor por línea, impuestos, servicios sin stock, combos, impresión fiscal y anulación autorizada.
- Reportes: dimensiones por producto/categoría/empleado, consolidación detallada Fuel/POS, rentabilidad y tendencias completas.
- Demostración y piloto: fixtures repetibles para todos los perfiles, reglas regulatorias, FEL certificada, correo/hardware reales, despliegue y restauración de respaldos externos.

## Datos e integraciones

Los registros de prueba son ficticios y no se instalan como datos de empresas reales. La suite no equivale a aceptación del negocio. FEL conserva preparación y comprobantes internos sin certificación. Las lecturas manuales de Fuel no equivalen a integración con hardware. Suscripciones, despliegue, respaldos externos cifrados y requisitos fiscales/regulatorios requieren validación en un piloto.

## Estado para piloto

| Sector | Estado verificable |
|---|---|
| Comercio general | Flujos locales para probar con un negocio; integración fiscal y validación de cierre/costos pendientes. |
| Farmacia | Lotes y FEFO disponibles; requiere validación regulatoria y de productos controlados por establecimiento. |
| Gasolineras | Captura manual de precio, recepción, despacho, crédito, caja y conciliación; hardware y validación productiva pendientes. |
| Electrónica | Recepción, consulta, traslado y venta por serie/IMEI; no usar como piloto de garantías. |
| Boutique | Recepción, stock y venta básicos por variante; quedan devolución validada, imágenes, promociones y piloto comercial. |
| Ferretería/mayorista | Presentaciones enteras; no usar como piloto por peso/longitud ni precios por cliente. |
| Empresa mixta | Base compatible con POS y Fuel; falta recorrido combinado y conciliación antes del piloto. |

No se declara ningún sector listo para despliegue productivo.

## Referencias

- [Estado de entrega](../estado-entrega.md)
- [Arquitectura Core](../architecture/core.md), [catálogo](../architecture/catalog.md), [multisectorial](../architecture/multisector.md) y [capacidades](../architecture/capabilities.md)
- [Permisos](../security/permissions.md)
- [Skills de diseño del proyecto](../skills.md)

## Evidencia visual

- [Cuentas por cobrar · escritorio](tanda-02-evidencia/credit-desktop.png)
- [Gastos operativos · móvil](tanda-02-evidencia/expenses-mobile.png)
- [Gasolineras · escritorio](tanda-02-evidencia/fuel-1440.png) y [móvil](tanda-02-evidencia/fuel-390.png)
- [Inventario · escritorio](tanda-02-evidencia/inventory-1440.png) y [móvil](tanda-02-evidencia/inventory-390.png)
- [POS · unidad serializada](tanda-02-evidencia/serialized-pos.png)
