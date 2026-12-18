# Matriz funcional del MVP comercial

Estado observado al cerrar Tanda 11. La clasificación corresponde a la evidencia indicada, no a una declaración comercial.

Ninguna integración fue clasificada como verificada mediante sandbox en esta tanda. Las pruebas de proveedor de este checkout sustituyen las llamadas por mocks. El host Digifact de sandbox está escrito en el código, pero el test no llamó a ese host.

| Área o capacidad | Clasificación | Evidencia y límite |
|---|---|---|
| API, contratos, generación Prisma y TypeScript | Verificada localmente | pnpm check aprobó en segundo intento. El primer intento detectó tipos duplicados del caché local de Next. |
| Build web de producción | Verificada localmente | pnpm build completó y generó 171 páginas estáticas. |
| API y PostgreSQL local | Verificada localmente | pnpm test aprobó 10 de 10 pruebas con PostgreSQL local y Mailpit. La suite incluye [core.test.ts](../../apps/api/test/core.test.ts#L8), [operations.test.ts](../../apps/api/test/operations.test.ts#L21) y [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30). |
| Playwright web | Verificada localmente | pnpm test:e2e aprobó 13 de 13 pruebas con Chromium. |
| Restore de PostgreSQL local | Verificada localmente | [check-local-restore.sh](../../scripts/check-local-restore.sh) restauró respaldo local en DB aislada y verificó consultas. No prueba destino externo ni RPO/RTO. |
| QA smoke de endpoints locales | Verificada localmente | [qa-smoke.mjs](../../scripts/qa-smoke.mjs) pasó con fixtures inventados, seis conexiones y 64 productos. No es prueba de carga de producción. |
| Acceso por empresa, sucursal y RLS | Verificada localmente | [core.test.ts](../../apps/api/test/core.test.ts#L8), [foundation.test.ts](../../apps/api/test/foundation.test.ts#L18) y [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) verifican aislamiento y permisos en PostgreSQL local. No hay auditoría del host productivo. |
| Concurrencia e idempotencia de caja y CRM | Verificada localmente | [operations.test.ts](../../apps/api/test/operations.test.ts#L21), [fuel.test.ts](../../apps/api/test/fuel.test.ts#L14), [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) y [foundation.test.ts](../../apps/api/test/foundation.test.ts#L18) ejercitan conflictos y reintentos con DB local. |
| ARM de reglas y supervisión | Verificada localmente | [arm.test.ts](../../apps/api/test/arm.test.ts#L9) y [arm.spec.ts](../../tests/e2e/arm.spec.ts#L4) prueban publicación, aprobación única, handoff, permisos y propuesta sin mutar stock. |
| ARM con respuesta OpenAI | Parcialmente implementada | OpenAI solo planifica SEARCH, CLARIFY o HANDOFF en PLAYGROUND. No redacta respuestas ni puede usarse en conversación. Mock en arm.test.ts. |
| ARM automático desde mensaje entrante | No implementada | El webhook persiste el mensaje, pero no encola un run de ARM. La ejecución es invocada por una persona. |
| Memoria conversacional ARM | Parcialmente implementada | Se guardan mensajes en ConversationMessage. No hay resumen, memoria semántica ni retrieval por cliente. |
| Catálogo y existencia para cotización ARM | Verificada localmente | [lookup](../../apps/api/src/operations/arm-runtime.ts#L89) consulta catálogo, variantes, precio y disponibilidad. Excluye serializados/restringidos. Revalida precio y existencia al aprobar. |
| Aprobación y transferencia humana ARM | Verificada localmente | [POST /arm/runs/:id/decision](../../apps/api/src/operations/arm.ts#L105) aprueba, rechaza o aplica TAKE_OVER, con caducidad y revisión de versión. |
| Medición de gasto por empresa para IA | Parcialmente implementada | Se registra conteo de solicitudes, tokens y latencia. No se liquida costo monetario por modelo ni hay alerta de gasto en USD. |
| Meta WhatsApp, webhook firmado y estados | Verificada mediante mock | [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) sustituye Graph API. [whatsappWebhook](../../apps/api/src/operations/whatsapp.ts#L53) y [migración 202612120014](../../packages/database/prisma/migrations/202612120014_commercial_audit/migration.sql#L122) verifican HMAC, WABA, deduplicación y estados con fixtures. No hay número real probado. |
| Token de canal WhatsApp cifrado | Verificada mediante mock | El test valida cifrado y rechazo de contexto cruzado. No verifica administración ni rotación del token real. |
| WhatsApp entrante de texto | Parcialmente implementada | Firma e idempotencia están implementadas. Mensajes no-texto se convierten en UNSUPPORTED. Prueba mock. |
| WhatsApp saliente de texto | Verificada mediante mock | Consentimiento, 24 horas, asignación y estado UNKNOWN se prueban con provider mock. Sin entrega real. |
| WhatsApp multimedia, recibos y plantillas | No implementada | [whatsapp.ts](../../apps/api/src/operations/whatsapp.ts#L71) limita entrada a texto y [envío saliente](../../apps/api/src/operations/whatsapp.ts#L179) construye tipo text. No se encontró manejo de media, upload, descarga, plantilla o adjuntos. |
| Alta real de número Meta por propietario | Bloqueada | Hay endpoint manual con validación Graph, pero el modo piloto web bloquea integración pública y no se ha configurado app/callback productivos. |
| Multi-número por empresa | Parcialmente implementada | MessageChannel permite varios phoneNumberId globales únicos por organización. Falta onboarding OAuth/Embedded Signup, rotación y pruebas con varios números reales. |
| CRM contactos, oportunidades, actividades | Verificada localmente | [crm-extensions.ts](../../apps/api/src/operations/crm-extensions.ts#L23) implementa cotizaciones bajo tenant y [core-policy.ts](../../apps/api/src/core-policy.ts#L69) asigna permiso y capacidad. |
| Cotizaciones, aceptación y enlace público | Verificada localmente | [crm-extensions.ts](../../apps/api/src/operations/crm-extensions.ts#L92), [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) y [commercial.spec.ts](../../tests/e2e/commercial.spec.ts#L4) prueban acciones, token hash, evidencia y conversión a venta. |
| Reservar stock al emitir cotización | No implementada | Cotización consulta disponibilidad, pero no guarda reserva. Revalida al convertir/aprobar. |
| Orden de cliente pendiente de pago | No implementada | [PurchaseOrder](../../packages/database/prisma/schema.prisma#L735) es una orden a proveedor. No hay modelo ni estado de pedido de consumidor. |
| Compra a proveedor y recepción | Verificada localmente | [orders.ts](../../apps/api/src/operations/orders.ts#L8) y [operations.test.ts](../../apps/api/test/operations.test.ts#L21) prueban flujo de órdenes de abastecimiento y movimientos de stock. |
| Venta POS en efectivo, tarjeta o transferencia registrada | Verificada localmente | [RetailSale](../../packages/database/prisma/schema.prisma#L429) y [SalePayment](../../packages/database/prisma/schema.prisma#L502) guardan el método y referencia. Es registro de POS, no confirmación de proveedor. |
| Pago de consumidor por transferencia con comprobante | No implementada | No existen adjuntos, revisión de comprobante ni estados de aprobación/rechazo para pedido de cliente. |
| Enlace de pago para venta de comercio | No implementada | No hay proveedor ni API de links de pagos de consumidores. |
| Webhook y conciliación de pagos del comercio | No implementada | operia_reconcile_billing_event procesa suscripciones SaaS, no comercio consumidor. |
| Reserva temporal y vencimiento de inventario | No implementada | No existe modelo o job de reserva comercial. |
| Conversión idempotente de pedido pagado a venta | No implementada | POS acepta venta directa y cotización aceptada, pero no existe pedido online conciliado. |
| Recurrente para suscripciones SaaS | Verificada mediante mock | [operations.test.ts](../../apps/api/test/operations.test.ts#L340) y [saas.test.ts](../../apps/api/test/saas.test.ts#L10) simulan endpoints y webhook, con validaciones de importe, moneda y estado. No se validó cuenta real. |
| Cobro SaaS Recurrente real | Implementada sin pruebas suficientes | [live-billing.ts](../../apps/api/src/operations/live-billing.ts#L11) tiene ruta de checkout live y webhook firmado. Falta prueba autorizada en proveedor, callback público y aceptación de conciliación/cancelación. |
| FEL Digifact | Verificada mediante mock | [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) mockea host de prueba. [fiscal.ts](../../apps/api/src/operations/fiscal.ts#L10) usa testnucgt y estado TEST_CERTIFIED. No se ejecutó sandbox del certificador en esta tanda. |
| FEL productiva | Bloqueada | No hay host productivo, credenciales verificadas, certificación real ni conciliación fiscal completa. |
| Aislamiento multiempresa en pruebas | Verificada localmente | foundation.test.ts, core.test.ts y commercial.test.ts. Se ejercitan RLS, rol app sin BYPASSRLS, relaciones compuestas y lecturas cruzadas. |
| Despliegue Compose del piloto web | Verificada localmente | [tanda-09-resultados.md](tanda-09-resultados.md#L11) registra ensayo anterior con imágenes, TLS local, restauración, alerta de backup y recuperación. La repetición de Tanda 11 quedó bloqueada por timeout de descarga. No es staging real. |
| Entorno de staging, DNS y TLS público | Bloqueada | Pendiente en docs/pilots/release-checklist.md. |
| Copia externa y monitoreo con alertas externas | Bloqueada | El ensayo local no configuró almacenamiento externo final, custodia de clave ni destinatario real de alerta. |
| App móvil Expo | Verificada localmente | [Tanda 10](tanda-10-resultados.md) y [builds móviles](../mobile/builds.md) documentan bundle JavaScript Android/iOS. No se generó binario instalable. |
| Builds y distribución móvil nativa | Bloqueada | Falta build firmado, emulador/dispositivo, TestFlight, Play Console y tiendas. |
| Intelligence OpenAI | Verificada mediante mock | [saas.test.ts](../../apps/api/test/saas.test.ts#L10) comprueba ruta y límites con respuesta simulada. No se ejecutó API OpenAI real. |
| Analytics de consultas autorizadas | Verificada localmente | [analytics.ts](../../apps/api/src/operations/analytics.ts#L24) y pruebas API evalúan agregados con permisos, límite de consulta y datos de fixture. |
| Carga productiva sostenida | No implementada | Solo hay smoke local y rehearsal pequeño. No hay carga representativa en infraestructura objetivo. |

## Condiciones para cambiar la clasificación

- Un mock pasa a verificación sandbox únicamente después de una ejecución reproducible contra el sandbox real del proveedor con fixtures y evidencia no sensible.
- Una prueba sandbox no habilita producción. Se requiere credencial productiva aprobada, contrato, webhook público, monitoreo y procedimiento de reversión.
- Ninguna funcionalidad listada como inexistente se considera parte del MVP solo porque exista una interfaz futura o un campo de referencia.
- El pago SaaS de Cuadrevo, la venta POS con método TRANSFER y el pago remoto del cliente son capacidades diferentes.
