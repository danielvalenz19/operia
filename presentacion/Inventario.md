# Cuadrevo · Inventario de producto previo al guion

Corte local del 14 de diciembre de 2026. Se contrastaron el mapa de navegación en apps/web/app/page.tsx, sus componentes, el enrutador Express en apps/api/src/operations/index.ts, las políticas de core-policy.ts, los esquemas de packages/contracts/src, los modelos y migraciones de packages/database/prisma, las pruebas de API y navegador y las diez auditorías en docs/auditoria. Se considera implementada una operación cuando hay interfaz y operación de servidor con persistencia o consulta. Una prueba documentada del proyecto no equivale a una nueva prueba de producción.

La web Next.js reenvía /api al servidor. Better Auth mantiene la sesión. Prisma accede a PostgreSQL con contexto de persona y organización. Cada módulo valida permisos, capacidad y alcance aplicables. En las referencias siguientes, las rutas relativas parten de /api/v1/organizations/:slug/operations salvo indicación expresa. Los nombres de archivo de operaciones corresponden a apps/api/src/operations. El recorrido filmado se detalla por separado en el storyboard.

| Pantalla | Problema, operación y resultado verificable | Evidencia y condición |
|---|---|---|
| Inicio | El propietario distingue ventas netas, medios, devoluciones, abonos, gastos, recepciones, margen y stock. Caja e inventario conservan la sucursal elegida. | report.ts, summary.tsx, /reports. Stock actual. |
| Actividad | Notificaciones y lectura individual para dar seguimiento a movimientos. | events.ts, WorkspaceEvent y WorkspaceEventRead. No es auditoría exhaustiva de toda lectura. |
| Inventario | Entradas enteras y filtros de lote, sucursal, fecha, producto y SKU. Por vencer incluye hoy y 30 días. El historial del lote permite ajustar, aislar y trasladar. | apps/api/src/inventory.ts, stock.ts, /lots bajo la organización. Fecha local de Guatemala. |
| Catálogo | Crear, editar, archivar, definir precio, mínimo, categoría, presentación y código. Importación con vista previa. Variantes y series tienen controles específicos. | catalog.ts, /catalog, ProductVariant y SerializedItem. Costo de recepción separado del precio. |
| Compras | Proveedor, orden, aprobación, registro de envío, recepción parcial o directa, devolución. El ingreso cambia existencias. | orders.ts y purchase.ts, /orders, /purchases y /suppliers. Sin libro general de cuentas por pagar. |
| Kardex | Buscar movimientos y revisar traslados, recepciones con diferencias y cancelaciones. | stock.ts, /stock, StockMovement y StockTransfer. |
| Punto de venta | Búsqueda, carrito, descuento de propietario, efectivo, tarjeta o transferencia con referencia, pago mixto y crédito. Ticket interno, historial, correo en cola y devolución autorizada en efectivo. | checkout.ts, /sales, /receipt-emails. Asigna lotes elegibles por vencimiento. No procesa tarjetas. |
| Caja | Turnos por caja, fondo, movimientos, esperado, conteo y diferencias. | cash.ts, /cash. Una diferencia requiere propietario y nota. |
| Cuentas por cobrar | Límite, antigüedad, vencimiento, estado y aplicación de abonos a obligaciones. Libro común de comercio y combustible. | credit.ts, /credit. El efectivo requiere turno. El abono no repite el ingreso de la venta. |
| Gastos | El propietario registra fecha, categoría, descripción, medio y monto por sucursal. Efectivo reduce el esperado. | expenses.ts, /expenses, OperationalExpense. |
| Facturación FEL | Establecimiento, preparación de documento de venta y descarga privada de pruebas. | fiscal.ts, fiscal-document.ts y commercial.test.ts. Digifact en entorno de pruebas, validación externa pendiente. |
| Cotizaciones | Emitir, imprimir, compartir por enlace temporal, registrar decisión con evidencia y convertir una aceptada en venta en efectivo. | crm-extensions.ts, CrmQuote, /cotizacion, commercial.spec.ts. Caja abierta para convertir. |
| WhatsApp | Vincular número, gestionar conversación, consentimiento, ventana, asignación y notas. | whatsapp.ts y MessageConversation. Meta y webhook necesarios. Sin canal externo ensayado aquí. |
| ARM | Versiones, pausa, ensayo determinista en Playground, búsqueda, propuesta supervisada y toma de control. | arm.ts, arm-runtime.ts y arm.spec.ts. La prueba no crea cotización ni reserva stock. |
| CRM | Contacto, perfil, actividad, oportunidad, cambio de etapa y tablero. | crm.ts, crm-extensions.ts y CrmActivity. El perfil comercial y los términos de crédito son tareas distintas. |
| Gasolineras | Precio por estación, combustible y fecha. Recepción, despacho, crédito, caja de estación y conciliación física manual o por archivo. | apps/api/src/fuel.ts, /fuel bajo la organización. Conserva precio aplicado. Sin control de equipos. |
| Reportes | Período y sucursal, operación minorista, costos conocidos, exportación CSV y Excel, impresión. | report.ts. Margen bruto incompleto si faltan costos. |
| Analytics | Tendencia, comparación, sucursales, canal, ranking bruto minorista, deudores al corte, alertas y stock actual. Paneles y programación con historial según permisos y plan. | analytics.ts, analytics-data.ts, analytics-schedules.ts. Sin margen histórico de combustible. |
| Intelligence | Consulta de ventas, cartera, inventario o caja con datos agregados autorizados y cuota. | analytics.ts y AnalyticsAiRun. Requiere modelo, habilitación y cuota. |
| Asistente | Preguntar precios y disponibilidad de una sucursal. | assistant.ts. Lectura con proveedor y plan configurados. |
| Integraciones | Conexiones de facturación y cobros de la suscripción. | integrations.ts y live-billing.ts. Recurrente probado en el proyecto con eventos simulados. |
| Preparar empresa | Guardar progreso y abrir las tareas de puesta en marcha. | saas.ts y WorkspaceOnboarding. |
| Suscripción | Preferencia, contrato, uso, historial y solicitudes. | saas.ts, SaasSubscriptionHistory. Solicitar un plan no activa el contrato. |
| Configuración | Sucursales, invitaciones, alcance de miembros y capacidades de la empresa. | administration.ts, /branches, /invitations, /team/access, /capabilities. Propietario. |
| Soporte | Enviar una incidencia y seguir su estado. | administration.ts y apps/api/src/platform-support.ts. Consola separada. |

## Fuera del menú empresarial

- Registro, acceso, recuperación y cuenta con segundo factor. La creación de empresa genera sucursal y caja iniciales. Ver apps/api/src/auth.ts y workspace.ts. Los tres roles operativos son propietario, inventario y caja. Las tablas con seguridad por fila y el control de rutas se prueban en core.test.ts.
- Sitio /comercial, solicitudes de demostración, ayuda web, enlace temporal de cotización y consola de plataforma con autenticación multifactor y controles por rol. Ver apps/web/app y apps/api/src/platform-console.ts. La consola técnica gestiona directorio, planes, controles e incidencias. No forma parte del acceso empresarial.
- Cliente móvil Expo en apps/mobile con selección de empresa, búsquedas y escaneo, consultas comerciales, venta en efectivo exacto con turno y conexión. La auditoría 10 acredita exportación de paquetes, no tiendas o pruebas de campo.
- El perfil de piloto web en apps/api/src/pilot.ts excluye FEL, WhatsApp, ARM e inteligencia artificial. La filmación usa una instancia de desarrollo aislada para mostrar también las áreas condicionadas. Ningún módulo del producto se ha modificado.
