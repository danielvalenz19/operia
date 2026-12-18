# Tanda 03 · Analytics e Intelligence

## Línea base

Se revisaron las dos tandas previas, el maestro v1.0, el PRD ARM v1.0 y los módulos, contratos, fuentes y políticas de PostgreSQL. El PRD independiente de CRM sigue sin aparecer en los archivos de proyecto y referencias disponibles. Se apartaron cuatro copias duplicadas de tipos generados en la caché local de Next.js. Las suites anteriores pasaron con 6 pruebas de API y 4 de Playwright antes de implementar.

## Alcance implementado

- Consulta transaccional agregada por PostgreSQL para POS y combustible. Incluye comparaciones, series por día, sucursal, canal y combustible, rankings brutos POS, inventario al consultar y cartera reconstruida al corte.
- Dashboards predeterminados y constructor con orden, ancho, versión, duplicado, archivo y eliminación, bajo derecho Connect o Intelligence en producción.
- Exportación CSV con saneamiento, Excel con celdas tipadas y PDF por impresión.
- Intelligence de solo lectura con cuatro selecciones de datos, reserva atómica de consultas, registro de tokens y fuentes del servidor. El flujo nuevo usa configuración por empresa.
- Programaciones diarias, semanales, mensuales y de una vez con cola PostgreSQL, reintentos, cancelación, historial, notificación interna y descarga autorizada. Alertas de inventario, cartera, caja y costo se derivan de la consulta.
- Pruebas API verifican totales POS, abonos, cartera al corte, rechazo de sucursales ajenas, CSV y persistencia de paneles.

## Alcance pendiente

Faltan reglas de alertas persistentes con responsables, más visualizaciones, personalización con cuadrícula libre, historial de conversaciones, tarifas verificadas y presupuesto IA por costo. Los márgenes Fuel requieren registrar costos históricos por despacho. Garantías y bodegas dependen de datos y flujos todavía pendientes de Tanda 02. Esta relación no certifica producción.


## Verificación

La medición local final dio una mediana de 47 ms para 10.000 ventas y de 402 ms para 100.000. Se midió el servicio de agregación con datos ficticios; [el registro de rendimiento](../analytics/performance.md) describe método y límites.

La suite de API pasó 7 de 7 pruebas y Playwright pasó 5 de 5. La compilación de producción pasó. Las pruebas cubren al cajero y al propietario fuera de alcance, precio y costo preservados, consolidación mixta POS/Fuel, estado de cartera, widgets, generación única en dos workers concurrentes y disponibilidad de Analytics durante una caída simulada de IA. Los proveedores externos quedaron simulados en las pruebas.

[Escritorio](tanda-03-evidencia/analytics-desktop.png) · [Móvil](tanda-03-evidencia/analytics-mobile.png) · [Arquitectura y contrato](../analytics/architecture.md) · [Medición de rendimiento](../analytics/performance.md)
