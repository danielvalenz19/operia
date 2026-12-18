# Arquitectura de Analytics

`analytics-data.ts` agrega en PostgreSQL con parámetros tipados. La API resuelve empresa, rol, capacidades, sucursales y período antes de consultar. El navegador envía filtros y configuraciones de presentación. El reporte histórico de Tanda 02 se mantiene en Reportes; el nuevo espacio Analytics consolida POS y Fuel.

| Ruta relativa a `/api/v1/organizations/:slug/operations` | Resultado |
| --- | --- |
| `GET /analytics/catalog` | Registro de métricas y dimensiones. |
| `POST /analytics/query` | Resumen, series, rankings, saldos y comparación. Cuerpo `AnalyticsQuery`. `?format=csv` exporta la consulta. |
| `GET/POST /analytics/dashboards` | Lista y guardado versionado de paneles. |
| `POST /analytics/dashboards/delete` | Elimina por ID y versión. |
| `GET/POST /analytics/schedules` | Configura la cadencia y consulta el historial. |
| `POST /analytics/schedules/:id/cancel` | Detiene ejecuciones nuevas y en cola. |
| `GET /analytics/executions/:id` | Recupera una ejecución exitosa con permisos actuales. Acepta `?format=csv`. |
| `GET/POST /analytics/intelligence` | Consumo y análisis asistido. |
| `POST /analytics/intelligence/settings` | Permite habilitar el proveedor para la empresa elegible. |

Ejemplo del cuerpo de una consulta con fechas ficticias:

```json
{"from":"2026-12-01","to":"2026-12-12","branches":[],"channel":"all","comparison":"previous"}
```

Las ejecuciones programadas usan PostgreSQL con una concesión de 90 segundos, reintentos acotados, índice único por programación y fecha, y un worker que consulta cada 30 segundos. El resultado confirmado y la notificación se guardan juntos. El costo por venta se deriva de las asignaciones y se acumula en la misma transacción que la venta para evitar volver a recorrer cada línea al consultar. Los horarios se interpretan a las 08:00 de Guatemala. El reporte diario o de una vez usa el día anterior; el semanal usa los siete días previos; el mensual usa el mes del último día del rango hasta el día anterior a la ejecución. La cancelación conserva ejecuciones completadas.
