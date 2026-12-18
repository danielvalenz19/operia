# Operia Analytics · Tanda 03

## Problema operativo

Una empresa mixta necesita comparar su venta, stock y deuda sin duplicar cobros entre POS y Gasolineras.

## Reglas, datos y contrato

Aplicar [definiciones financieras](../analytics/metricas.md) y [registro de fuentes](../analytics/datasets.md). Los filtros se validan en [API](../analytics/architecture.md). Paneles, programaciones y ejecuciones guardan su estado en AnalyticsDashboard, AnalyticsSchedule y AnalyticsExecution. La deduplicación se apoya en la fecha de ejecución y el identificador de programación.

## Estados visibles

Resumen ejecutivo, ventas, cartera, inventario y combustible. La navegación oculta especializaciones deshabilitadas. Se informa consulta en curso, falta de datos, costos incompletos, conflictos de versión, reportes en cola, disponibles, fallidos y cancelados.

## Criterios de aceptación

Comparar ventas con el reporte de operaciones usando fixtures ficticios. Verificar que abonos no sumen ventas, que la cartera al corte cambie por fecha, que la exportación respete la sucursal y que un panel restaure sus widgets. Comprobar el acceso denegado a cajeros y que dos workers produzcan una única ejecución. Ver [auditoría](../auditoria/tanda-03-resultados.md).
