# Definiciones de métricas

Los importes se intercambian en centavos GTQ. La plataforma usa los importes internos de venta, sin reconciliación tributaria. Los despachos se expresan en milésimas de galón y no se agregan a unidades de catálogo.

- **Venta bruta** suma los totales confirmados más descuentos. **Venta neta** resta devoluciones POS por fecha de devolución. Los abonos, compras de inventario y retiros de caja quedan en sus propias fuentes.
- **Ticket promedio** divide monto confirmado antes de devoluciones entre número de transacciones. Si el divisor es cero devuelve nulo.
- **Margen bruto POS** resta de la venta neta el costo de lotes y unidades aplicado a cada venta, con reversión del costo registrado en la devolución. Si faltan asignaciones o costos queda incompleto. El margen Fuel y la utilidad neta requieren fuentes adicionales.
- **Cartera a fecha de corte** usa obligaciones emitidas hasta el corte, resta aplicaciones asociadas a pagos hasta el corte y suma ajustes por devoluciones posteriores que estaban incluidos en el saldo actual. Vencida significa que la fecha de vencimiento es anterior al corte.
- **Cobros** suma abonos por fecha y sucursal del pago en el ledger compartido. El total se presenta en vista de todos los canales. Los gastos son de la sucursal y no se reparten artificialmente entre POS y combustible.
- **Inventario valorizado** suma costos conocidos de lotes vendibles y costos individuales de unidades serializadas disponibles. Los faltantes se cuentan explícitamente. Las alertas de vencimiento miran el estado actual al consultar.
- **Diferencia de caja** suma efectivo contado menos efectivo esperado de turnos cerrados. El número de cierres con diferencia permite detectar diferencias compensadas entre cajas.
- **Crecimiento** divide el cambio neto por una base previa positiva. Sin base positiva se informa falta de comparación relativa.

El registro de las métricas seleccionables vive en `packages/contracts/src/analytics.ts`. Las métricas del resumen con fuentes y necesidades distintas se calculan por separado.
