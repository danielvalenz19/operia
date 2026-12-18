# Rendimiento local

Medición del servicio real `readAnalytics` contra Postgres 17 local en Docker. Una transacción reversible carga una empresa ficticia, una sucursal, ventas y líneas con costo conocido a lo largo de 30 días. Las lecturas se hacen como `operia_app` y con la sesión de propietario de esa empresa. Se descarta la primera lectura y se registran tres lecturas calientes.

| Confirmadas | Servicio completo | Mediana | Plan de consulta comparativa bajo RLS |
| --- | --- | --- | --- |
| 10.000 | 44, 47 y 49 ms | 47 ms | Secuencial, 513 ms |
| 100.000 | 375, 402 y 557 ms | 402 ms | Secuencial, 5.862 ms |

El plan comparativo es un `EXPLAIN ANALYZE` de un agregado directo sobre RetailSale bajo el rol operativo. Es un control separado del servicio completo, que usa proyecciones autorizadas. Con la distribución del fixture, el optimizador eligió lectura secuencial para ese control. La consulta de producción puede elegir el índice por empresa, sucursal y fecha según sus estadísticas.

Después del primer intento de volumen, se acotaron las proyecciones de ventas y rankings, se precalcularon los costos aplicados por venta en la transacción del ticket y se agregó la serie por día/sucursal/canal antes de preparar los grupos de presentación. La migración calcula esos costos a partir de las asignaciones históricas disponibles. Las devoluciones siguen usando el costo revertido registrado. Si no existe evidencia de costo, Analytics señala cobertura incompleta.

Para repetir desde la raíz con PostgreSQL local y `.env` de desarrollo:

```sh
pnpm --filter @operia/api exec tsx --import ../../scripts/api-env.mjs test/benchmark-analytics.ts
```

No incluye latencia HTTP, navegador, exportaciones ni concurrencia entre muchas empresas. Los escenarios de volumen mixto POS/Fuel y los resultados sostenidos en producción requieren medición específica. Los primeros intentos encontraron planes lentos y se cancelaron. Las cifras de la tabla corresponden a la versión final, con los cambios de índices, proyecciones y costo por venta.
