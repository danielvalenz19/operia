# Herramientas autorizadas de Intelligence

La interfaz selecciona una de cuatro consultas. El servidor valida los argumentos con Zod y recoge los hechos desde Analytics antes de solicitar una interpretación al proveedor.

| Selección | Hechos entregados |
| --- | --- |
| sales | Ventas, descuentos, devoluciones, transacciones, costo, margen POS y período de comparación. |
| portfolio | Cartera pendiente, vencida y cobros agregados. |
| inventory | Valor registrado, alertas y cantidades de cobertura. |
| cash | Cierres, diferencias y gastos registrados. |

El proveedor recibe texto de la consulta y los agregados, sin nombres de clientes, sucursales ni productos extraídos de la base. El modelo no elige SQL, tenant, permisos ni herramientas. La respuesta incluye por separado los hechos calculados por el servidor. El asistente anterior de catálogo conserva su configuración aislada.
