# Métricas operativas · Tanda 02

## Fuente y alcance

El reporte común de `/operations/reports` consulta ventas minoristas, devoluciones, pagos, costos de asignaciones de lote, recepciones, existencias, vencimientos, abonos del libro compartido y gastos. El filtro es sucursal y rango de fechas (máximo 93 días). La exportación de reporte está disponible en CSV y Excel.

## Definiciones

| Métrica | Cálculo y límite |
|---|---|
| Ventas brutas | Suma de `RetailSale.totalCents` en fecha de negocio; incluye la porción financiada, no abonos posteriores. |
| Devoluciones | Suma de devoluciones asociadas a ventas de la sucursal durante el período. |
| Ventas netas | Ventas brutas menos devoluciones. No incluye despachos Fuel en esta pantalla. |
| Ventas a crédito | `RetailSale.creditCents`; no se vuelve a sumar cuando llega el pago. Fuel usa sus pantallas y reportes de despacho. |
| Abonos | Suma de `CreditPayment` por sucursal y fecha de registro. Incluye pagos de POS y Fuel en el ledger común. |
| Efectivo y electrónico | Desglose de `SalePayment` para ventas nuevas; un abono se presenta aparte. |
| Costos registrados | Unidades asignadas a venta por su costo histórico, neto del costo de devoluciones con dato. |
| Margen bruto | Neto menos costo, solo cuando todas las unidades reportadas tienen costo conocido; de lo contrario se muestra incompleto. No se imputan costos faltantes. |
| Gastos | Gastos operativos por fecha de negocio; efectivo se separa de tarjeta, transferencia y otros. Compras de stock no se suman como gasto. |
| Existencias y alertas | Stock vendible y mínimo, lotes próximos a vencer o vencidos al consultar. Son saldos actuales, aunque el reporte tenga fechas pasadas. |

## Calidad y límites

Ventas, compras, devoluciones, lotes, créditos y caja guardan sucursal y fechas. Costos históricos sin registro permanecen desconocidos y unidades no costeadas se cuentan explícitamente. El reporte no calcula utilidad neta, impuestos, costo promedio universal, margen de combustible, ventas por producto/categoría/empleado ni contabilidad fiscal. Un período con más de 5,000 registros solicita acortar el rango. No se inicia analítica con IA ni SQL generado por modelos.
