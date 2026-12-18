# Núcleo empresarial de Operia

El monorepo conserva Next.js y React para la web, Express para la API, PostgreSQL y Prisma para datos, Better Auth para sesiones, Zod para contratos compartidos y Docker Compose para desarrollo. Mailpit recibe correos ficticios en local. La interfaz móvil usa la misma web responsiva. La aplicación nativa y el trabajo sin conexión quedan fuera de esta entrega.

## Contrato HTTP

Las rutas de negocio conservan el prefijo `/api/v1`. El servidor deriva la identidad de la sesión y busca la membresía antes de establecer el contexto de empresa. Los esquemas de entrada viven en `packages/contracts/src`. Las rutas Express y sus pruebas de integración documentan los contratos vigentes junto con esta tabla.

| Ruta relativa a `/api/v1/organizations/:slug` | Contrato |
| --- | --- |
| `GET /access` | Rol, alcance por sucursal, permisos, industria, plan efectivo y estados de capacidades. |
| `POST /operations/capabilities` | `id`, `capability` y `enabled`. Cambio idempotente para el propietario. |
| `GET /operations/team/access` | Miembros y sucursales asignables. |
| `POST /operations/team/access` | `id`, `userId` y `branchIds`. `null` devuelve alcance a toda la empresa. |
| `POST /fuel/customers/:customerId/link` | `customerId` en la ruta identifica el perfil de combustible. En el cuerpo identifica el cliente común elegido. |
| `/operations/credit` | Cartera y clientes; condiciones solo propietario; abonos por cliente, sucursal y caja. Contratos en `contracts/src/credit.ts`. |
| `/operations/expenses` | Lectura y captura de gastos operativos; gastos en efectivo requieren turno abierto de su sucursal. Contrato en `contracts/src/expense.ts`. |
| `GET /operations/serialized-items` | Unidades serializadas disponibles/registradas por sucursal, producto, lote, traslado, estado y búsqueda. Requiere permiso de lectura de inventario y respeta RLS de sucursal. |
| `POST /operations/catalog/products/:id/variants` y `POST /operations/catalog/products/:id/variants/:variantId` | Alta y edición/desactivación de variantes, con SKU, código de barras, atributos, precio y costo. Requiere edición de catálogo a nivel empresa. |
| `/operations/reports` | Ventas, devoluciones, costos conocidos, compras, abonos, gastos y stock por sucursal y fechas. Margen se omite como cifra completa si faltan costos. |

Las respuestas exitosas conservan su forma por recurso. Las altas devuelven `201` donde la ruta lo establece. Los errores esperados incluyen `message` y `requestId` a nivel de la API de negocio. Usa `400` para entrada inválida, `401` para sesión ausente, `403` para permisos o capacidades y `404` cuando el recurso queda fuera del alcance. `409` representa conflicto operativo o reutilización incompatible de una clave. Algunas listas usan `page`, `pageSize` y `total`, con orden estable. Los instantes se serializan en ISO 8601 y las fechas de negocio usan `YYYY-MM-DD` en Guatemala. Los importes públicos se expresan en centavos de GTQ y los volúmenes de combustible en milésimas de galón.

## Transacciones y finanzas

Conservar el registro de venta, cobro, deuda, devolución, costo y movimiento de caja por separado. El abono reduce deuda y se contabiliza como ingreso de pago. El monto de una venta se deriva de sus líneas y mantiene su precio histórico. El margen bruto requiere costo registrado. Los reportes deben identificar las unidades sin costo para evitar interpretaciones incorrectas. Los ajustes físicos y de caja tienen sus propios movimientos y referencias.

`CreditObligation` enlaza una venta minorista o despacho Fuel con el cliente y sucursal canónicos. `CreditPayment` y `CreditApplication` conservan cada abono y su aplicación; un cobro no vuelve a sumar el total de venta. Una devolución compensa primero la obligación aún pendiente. `operia_credit_used` retorna únicamente el uso agregado global del crédito para validar límites aun en un POS restringido a una sucursal; su permiso exige membresía de empresa y no sustituye la lectura del ledger, que conserva RLS por sucursal.

`SerializedItem` conserva identidad, variante, lote, sucursal, estado y costo individual. El registro de venta, la asignación del costo, el decremento del lote y el cambio `AVAILABLE` → `SOLD` ocurren en una transacción. La recepción exige un identificador por unidad configurada; los traslados mantienen `IN_TRANSIT` hasta aceptar las unidades recibidas. Las IMEI se comparan entre ambas columnas con exclusión transaccional y restricciones únicas. Las garantías y el historial de reparaciones aún no tienen entidad operativa.

`OperationalExpense` separa gastos de compras de inventario, pagos de obligaciones y retiros. Un gasto CASH genera un `CashMovement.OUT` con importe negativo y exige turno abierto; tarjeta, transferencia y otro medio no alteran efectivo. La captura actual de gastos es de propietario.

Las escrituras comerciales adquieren primero el bloqueo transaccional `inventory:<empresa>`. Las escrituras de combustible adquieren `fuel:<empresa>` y, si tocan caja, luego `inventory:<empresa>`. Mantener este orden en nuevas rutas. La clave de operación y su resultado se guardan con el cambio de negocio. Un reintento idéntico devuelve ese resultado. La misma clave con datos diferentes falla con conflicto. Los proveedores externos no forman parte de la transacción de PostgreSQL.

## Eventos y auditoría

`WorkspaceEvent` conserva actividad empresarial. `CAPABILITY_CHANGED` y `PERMISSION_CHANGED` se insertan dentro de la transacción de cambio. La base registra el actor de los eventos nuevos y limita la lectura del feed empresarial a miembros sin restricciones de sucursal. `ReceiptEmail` conserva estado e intentos de entrega. El procesador reclama trabajo persistente y actualiza el resultado. El flujo de recibos sirve como base para un outbox más amplio.

El catálogo de destino cubre altas de empresa, invitaciones, permisos, cambios de catálogo y precio, entradas y ajustes, ventas y reversos, créditos y abonos, turnos de caja, despachos y conciliaciones, suscripciones e integraciones. Aún falta cubrir todos esos eventos con un sobre común y alcance de sucursal verificable, y publicación confiable. Mantener credenciales, tokens y datos sensibles fuera de la actividad y del outbox.

`CREDIT_PAYMENT_RECORDED`, `CREDIT_TERMS_CHANGED` y `EXPENSE_RECORDED` registran las acciones principales en el feed empresarial. La cobertura no reemplaza una cola transaccional general ni auditoría contable inmutable.

Al registrar un abono el cajero escribe `CREDIT_PAYMENT_RECORDED` y el resultado idempotente en la misma transacción. PostgreSQL exige que ambos registros referencien el pago de ese actor en una sucursal permitida y que la transacción tenga contexto de checkout. La lectura del feed empresarial conserva sus requisitos de alcance.

## Operación local y respaldo

Consultar [despliegue](../despliegue.md) y la [auditoría](../auditoria/tanda-01-resultados.md). La política de producción debe incluir respaldos cifrados fuera del servidor, claves administradas por separado, retención verificable y restauraciones periódicas a un entorno aislado. La comprobación local ya corre contra una base temporal. La provisión y verificación de los respaldos externos queda pendiente de un entorno de producción.

## Analytics y control de plataforma

Analytics reutiliza las operaciones transaccionales y resuelve sucursales y filtros mediante contratos compartidos. `AnalyticsDashboard`, `AnalyticsAiConfig`, `AnalyticsAiRun`, `AnalyticsSchedule` y `AnalyticsExecution` tienen RLS forzado. Las programaciones se reclaman desde PostgreSQL y vuelven a validar la membresía y las capacidades del propietario al ejecutar. Ver [rutas y contratos](../analytics/architecture.md).

El alta crea el perfil y avance de onboarding en la misma transacción que la membresía y la sucursal. Console usa un rol global separado, MFA y funciones de metadatos con auditoría. Un bloqueo aplicable de publicación o una suspensión reduce acceso. Los contratos conservan los valores de su versión. Ver [módulo SaaS](../egm/operia-saas.md) y [consola](../egm/operia-console.md).

## FEL, cotizaciones y comunicaciones

FEL usa la venta como origen y conserva su fotografía fiscal separada. Recurrente escribe pagos desde el evento de la plataforma y el checkout asociado. Las cotizaciones heredan cliente, precios y variantes de los servicios existentes y POS hace la conversión bajo el mismo bloqueo de escritura. La bandeja verifica su número mediante Meta y los webhooks resuelven empresa por WABA y número asignado.

`QUOTATIONS` requiere CRM y POS. `WHATSAPP` requiere CRM. Ambas capacidades requieren Connect o Intelligence en producción. Las rutas privadas validan sesión y permisos antes de acceder a PostgreSQL. Los endpoints sin sesión exponen una proyección de cotización por hash vigente o aceptan eventos autenticados de proveedor con una asociación comprobada.

## ARM y Mobile

ARM vuelve a verificar actor, capability, empresa y versión antes de leer el catálogo y guardar el resultado. `ARM` requiere CRM e Inventario y el plan Intelligence en producción. Las aprobaciones delegan a CRM. Mobile reusa Better Auth, el alcance de empresas y sucursales y las operaciones de REST. La selección en la interfaz no sustituye la autorización en backend.

## Perfil de piloto web

`OPERIA_WEB_PILOT=true` añade una condición de ambiente a la autorización. Better Auth comprueba el correo en el alta, la API de negocio exige correo verificado y autorizado en cada sesión, y las invitaciones comprueban la misma lista. La API desactiva los accesos públicos comerciales y las rutas de integraciones. `WorkspaceAccess.webPilot` expone el perfil a la web y el cálculo de capacidades apaga FEL, WhatsApp, ARM e Intelligence. El cálculo conserva la membresía y el alcance habitual de RLS. [Reglas del perfil](../egm/piloto-web.md)
