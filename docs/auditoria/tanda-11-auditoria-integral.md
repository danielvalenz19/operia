# Tanda 11 · Auditoría integral y preparación del MVP comercial

## Dictamen

El repositorio está en condiciones de continuar hacia un piloto web acotado. La auditoría confirma flujos locales de inventario, caja, CRM, cotizaciones, roles, separación multiempresa, ARM supervisado, consultas de WhatsApp simuladas, respaldos y restauración local. La verificación no demuestra que el producto esté listo para una publicación comercial general.

No se comprobó ninguna integración con proveedor real durante esta tanda. El código de Recurrente y Meta contiene llamadas productivas, pero las pruebas reemplazan la red por fixtures. Digifact apunta a un host de pruebas y tampoco se llamó al proveedor. OpenAI está limitado al Playground de ARM y sus pruebas simulan la API. No se envió ningún mensaje ni se realizó ningún cobro real, ni se accedió a una base de datos de producción.

La limitación comercial principal es que el sistema tiene cotizaciones de CRM y ventas POS registradas por operadores, pero no un ciclo de pedido de consumidor con pago remoto, comprobante adjunto, reserva temporal, confirmación de proveedor y conciliación. El modelo PurchaseOrder representa compras a proveedores. La infraestructura de pagos existente se refiere a la suscripción SaaS de Cuadrevo, no al pago de consumidores a comercios.

## Alcance y método

Se inspeccionaron las tandas 01 a 10, las decisiones de PRODUCT.md, DESIGN.md y docs/fundacion.md, la arquitectura, permisos, contratos, migraciones, UI, pruebas, documentación móvil, despliegue y checklist de piloto. Se ejecutaron los comandos indicados en [resultados de QA](resultados-qa-mvp.md), sobre PostgreSQL local efímero y fixtures inventados. La clasificación por capacidad y proveedor queda en la [matriz funcional](matriz-funcional-mvp.md).

Estados usados en esta auditoría:

- **Verificada con proveedor real** significa una operación de prueba completada con credenciales y ambiente reales del proveedor. Ninguna integración alcanzó este estado.
- **Verificada localmente** significa que el comportamiento indicado se ejecutó contra servicios locales y datos de prueba.
- **Verificada mediante sandbox** significa que se ejecutó contra el ambiente sandbox del proveedor.
- **Verificada mediante mock** significa que la respuesta externa fue reemplazada por una implementación de prueba.
- **Implementada sin pruebas suficientes** significa que hay código de la capacidad, pero su prueba no cubre el comportamiento real o los fallos relevantes.
- **Parcialmente implementada** significa que existe una parte útil y faltan flujos necesarios para el resultado comercial esperado.
- **No implementada** significa que no se encontró la capacidad solicitada.
- **Bloqueada** significa que falta una condición externa o un control esencial que impide verificar o habilitar el flujo.

Los estados distinguen lo comprobado en esta tanda de declaraciones históricas guardadas en las auditorías anteriores. No se estiman porcentajes de avance.

## Hallazgos ejecutivos por prioridad

### P0 · salida comercial controlada

- **P0-01 · entorno objetivo y aceptación del piloto.** No hay staging, DNS ni certificado asignados en el repositorio. Faltan remitente real autorizado, restauración desde el destino de respaldo final, monitor externo con alerta recibida, negocio participante y aceptación del ensayo. La lista vigente lo deja sin completar en [release-checklist.md](../pilots/release-checklist.md). El rehearsal local documentado sí pasó, pero no prueba esos requisitos externos.
- **P0-02 · alcance fiscal por negocio.** La integración FEL de [fiscal.ts](../../apps/api/src/operations/fiscal.ts#L10) tiene host de pruebas fijo y solo produce estado TEST_CERTIFIED. Antes de emitir ventas a clientes reales, el negocio debe definir y validar su flujo fiscal, el certificador y el alcance de certificación. La auditoría no determina obligaciones fiscales aplicables.
- **P0-03 · pagos de consumidores, si se ofrecen en el MVP.** No existe modelo, API ni webhook para que un cliente pague un pedido de comercio en línea. No anunciar transferencias verificadas, enlaces de pago ni cobro con tarjeta integrado. Si el alcance inicial acepta solo pagos presenciales registrados en POS, este punto queda como bloqueo de ese alcance futuro y no reemplaza el cierre de salida P0-01.
- **P0-04 · aislamiento productivo.** Hay controles locales sólidos de membresía, empresa, sucursal y RLS. No existe evidencia de despliegue real, prueba de intrusión independiente o carga representativa en el host objetivo. Mantener acceso cerrado hasta revisar configuración, secretos, base de datos, proxy, correo, logs y recuperación del entorno final.

### P1 · integraciones y operación comercial

- **P1-01 · WhatsApp.** Falta validar una app Meta, webhook HTTPS público, permisos, token del sistema, suscripción a eventos y conversación de extremo a extremo con número autorizado. La bandeja solo ingiere texto y solo envía texto. No hay plantillas, adjuntos, medios ni comprobantes.
- **P1-02 · ARM 2.0.** El flujo está deliberadamente restringido a propuestas supervisadas. OpenAI solo clasifica una consulta del Playground para búsqueda, aclaración o transferencia humana. No responde naturalmente al cliente. La recepción de WhatsApp no encola ARM. Se requiere nueva arquitectura, política de datos, pruebas, control de costos y operación antes de habilitar respuestas automáticas.
- **P1-03 · pedidos y pagos de consumidor.** Para incorporar pagos remotos se requiere un modelo separado de pedido, intentos de pago, evidencia, webhooks autenticados, reconciliación, reserva con vencimiento y conversión idempotente de pedido pagado a venta. Mantener separados los pagos SaaS de los pagos del comercio.
- **P1-04 · Recurrente SaaS.** El inicio de checkout y el webhook en vivo tienen validaciones de código, pero no se verificaron con cuenta real, webhook público ni conciliación de una suscripción autorizada. No habilitar cobro real de planes antes de validar contrato, montos, eventos y cancelación.
- **P1-05 · FEL productiva.** Migrar de host de prueba a contrato productivo del certificador, verificar credenciales reales, secuencias, XML/PDF, rechazos, timeout y recuperación de resultado incierto. Definir cancelaciones y notas de crédito con especialistas.
- **P1-06 · colas y disponibilidad.** ARM usa una consulta de claim con SKIP LOCKED y un sondeo dentro del proceso API. No hay backoff, cola de fallos recuperable, política de reintento ni dead-letter queue. El webhook entrante tampoco dispara ARM.

### P2 · robustez, móvil y analítica

- **P2-01 · móvil nativo.** Hay app Expo y exportaciones JavaScript Android/iOS. No hay APK, AAB o IPA probado, instalación en dispositivo, TestFlight, Play Console, cámara física, notificaciones push ni prueba nativa de accesibilidad. La evidencia está en [auditoría de Tanda 10](tanda-10-resultados.md) y docs/mobile.
- **P2-02 · analytics con proveedor.** Intelligence calcula datos autorizados y prepara una síntesis OpenAI, pero la llamada solo se probó con mock. No hay medición monetaria por organización ni tablero de gasto real en USD.
- **P2-03 · imágenes Docker.** .dockerignore no excluye presentacion/ ni motion/. El contexto de construcción observado alcanzó 6.73 GB. Reducir el contexto y validar CI de imágenes antes de depender de builds repetibles.
- **P2-04 · conciliación y cobertura de comercio.** Faltan pagos de consumidor, reembolsos, comprobantes, conciliación financiera automática y ciclo de pedido del cliente. Compras de proveedor, recepción de existencias y ventas POS sí existen.
- **P2-05 · escala.** Smoke local ejecutado con 6 conexiones y 64 productos. No sustituye carga concurrente sostenida del host productivo, límites de tasa externos, observabilidad central ni alerta fuera del mismo host.
- **P2-06 · avisos de dependencias transitivas.** pnpm audit --prod --audit-level high pasó con exit code 0, pero pnpm audit --prod identificó cinco advisories moderate en minimatch, glob y semver que llegan por dependencias Expo. Revisar compatibilidad y remediación antes de subir Expo. Los resultados y referencias están en [QA](resultados-qa-mvp.md).

### P3 · acabado y deuda menor

- **P3-01 · advertencias y cachés locales.** La primera ejecución de pnpm check encontró tipos Next.js duplicados dentro de un artefacto local antiguo. pnpm build regeneró los tipos y el segundo check aprobó. El origen fue el caché generado, sin cambio de código.
- **P3-02 · advertencia del driver.** La suite API aprobó con avisos de pg por llamar client.query mientras ese cliente tiene una consulta activa. Revisar uso concurrente del cliente aunque no falló la prueba.
- **P3-03 · cierre de experiencia.** Completar documentación operativa del propietario, mensajes de estados de proveedor, accesibilidad móvil y administración de conversaciones conforme se cierre el alcance comercial.

## ARM

### Estado comprobado

La API en [arm.ts](../../apps/api/src/operations/arm.ts#L17) expone lectura de configuración, creación de versiones, publicación/pausa, ejecución y decisión. La configuración se liga a sucursales y revisiones. La versión puede limitar 100 ejecuciones diarias, quoteLimit y allowPlanning false por defecto según [contracts/arm.ts](../../packages/contracts/src/arm.ts#L3).

En conversación, la versión publicada debe estar activa, la conversación y el canal deben estar abiertos, el contacto activo y la persona asignada debe coincidir. Las ejecuciones guardan digest de la solicitud para detectar reutilización de ID con otro contenido. Hay máximo de dos ejecuciones pendientes. OPENAI se rechaza en CONVERSATION y solo puede usarse en PLAYGROUND con allowPlanning, llave y modelo configurados ([arm.ts](../../apps/api/src/operations/arm.ts#L59)).

El runtime ([arm-runtime.ts](../../apps/api/src/operations/arm-runtime.ts#L18)) permite a OpenAI llamar únicamente la función estricta plan_catalog_request. El modelo devuelve una acción SEARCH, CLARIFY o HANDOFF, nunca la respuesta final. La búsqueda consulta catálogo autorizado, precio y unidades disponibles. No cotiza productos serializados o restringidos, confirma stock y precio, respeta límite de cotización y arma un borrador de cotización. Una persona debe aprobarlo para guardarlo en CRM. La aprobación caduca a los 30 minutos y vuelve a comprobar estado de agente, revisión de conversación, capacidad, stock y precio. TAKE_OVER supersede ejecuciones competidoras y asigna el control humano ([arm.ts](../../apps/api/src/operations/arm.ts#L105)).

El worker reclama una ejecución en PostgreSQL a través de operia_claim_arm_run(), vuelve a comprobar capacidad y versión y deriva a HANDOFF si el plan del modelo falla ([migration.sql](../../packages/database/prisma/migrations/202612130001_arm_runtime/migration.sql#L87), [arm-runtime.ts](../../apps/api/src/operations/arm-runtime.ts#L126)). El loop de 750 ms vive dentro del proceso y se omite en web pilot. No hay reintentos graduados, dead-letter queue ni control operativo de recuperación.

El historial de mensajes de WhatsApp es la memoria que existe en el producto. ARM no tiene resumen conversacional, memoria semántica ni recuperación de conocimiento. Los datos de entradas, resultados, estado, duración, modelo y tokens viven en ArmRun, ArmAgent y ArmVersion ([schema.prisma](../../packages/database/prisma/schema.prisma#L1564)). El límite de tokens no equivale a medición de costo. La cuota mensual OpenAI combina conteos de ARM e Intelligence, con límite de solicitudes, pero no consolida precio por modelo, costo USD ni anomalías.

La prueba [arm.test.ts](../../apps/api/test/arm.test.ts#L9) cubre roles, versionado, digest/idempotencia, revisión, aprobación única, competencia, transferencia humana y OpenAI simulado. [arm.spec.ts](../../tests/e2e/arm.spec.ts#L4) verifica el Playground y cotización sin mutar stock. No valida OpenAI real, respuesta generativa, automatización en WhatsApp ni memoria.

### Lo necesario para ARM 2.0

La arquitectura propuesta, con controles preservados, está en [arm-2.0.md](../architecture/arm-2.0.md). Sus condiciones mínimas son webhook idempotente más outbox durable, política de conversación por empresa, contexto limitado y borrable, herramientas de lectura con autorización en cada invocación, cotización como borrador, aprobación humana para compromisos, toma de control que cancele acciones pendientes, límites y costos por empresa, telemetría sin PII y recuperación controlada de fallos.

## WhatsApp Business Cloud API

El módulo [whatsapp.ts](../../apps/api/src/operations/whatsapp.ts#L18) valida secreto de app, verify token y versión Graph desde configuración global. El webhook valida firma HMAC del cuerpo original, procesa hasta 128 KB, verifica WABA y número y delega recepción y estados a SQL. El endpoint de canal verifica que el número pertenece al WABA y sella el token de acceso con contexto por organización y phoneNumberId ([provider-secrets.ts](../../apps/api/src/operations/provider-secrets.ts), [whatsapp.ts](../../apps/api/src/operations/whatsapp.ts#L114)).

MessageChannel admite varios números por organización y phoneNumberId es globalmente único. La bandeja permite asignar contactos autorizados, registrar consentimiento, abrir/cerrar conversación y notas. La recepción asocia teléfono, conversación y contacto mediante operia_receive_whatsapp. Las claves únicas de MessageConversation y ConversationMessage dan idempotencia por canal/teléfono y por externalId. El envío requiere canal activo, conversación abierta, consentimiento GRANTED, contacto activo, persona asignada compatible y ventana de 24 horas. Un resultado de red incierto queda UNKNOWN sin reintento automático para evitar duplicados.

Solo se soporta texto. Cualquier mensaje entrante no-texto se registra como UNSUPPORTED. No se encontraron recepción ni envío de imágenes, audio, documentos, comprobantes adjuntos, gestión de plantillas, tokens renovables, Meta Embedded Signup ni suscripción automática del WABA a webhooks. La API del webhook y las integraciones Meta quedan bloqueadas por webPilotEnabled en el modo piloto web ([app.ts](../../apps/api/src/app.ts#L34)).

Pasos para el propietario cuando se habilite un entorno real:

1. Tener acceso de administrador al Meta Business Portfolio, WABA y número telefónico que se quiere conectar. Completar la revisión empresarial y el registro del número según el flujo vigente de Meta.
2. Crear o seleccionar una Meta App con producto WhatsApp. Obtener un token de acceso de usuario de sistema con los permisos aprobados para administrar WhatsApp y enviar/recibir mensajes.
3. Solicitar a Operia que configure un callback HTTPS accesible, OPERIA_META_APP_SECRET, OPERIA_META_VERIFY_TOKEN aleatorio y largo, y OPERIA_META_GRAPH_VERSION compatible. La ruta en el repositorio es /api/v1/integrations/meta/whatsapp/webhook.
4. Configurar el callback y verify token en Meta, suscribir la app al WABA y al evento messages. Confirmar que los webhooks de mensajes y estados llegan a la URL del entorno.
5. En la pantalla Comunicaciones / WhatsApp de Cuadrevo, cargar WABA ID, phone-number ID y token. La API consulta Meta y activa el canal. El token de canal se guarda cifrado. Al revocar, el registro queda REVOKED y se borra el secreto cifrado.
6. Probar con un número interno autorizado, revisar consentimiento, opt-out, ventana de atención, asignación y estados. Confirmar límites y costos directamente con el administrador Meta.

Este flujo de configuración manual depende de la UI y el endpoint actuales. La integración está bloqueada en el modo web piloto y no se debe presentar como conexión autoguiada disponible. La guía oficial confirma los conceptos de API, webhooks, registro y políticas, que pueden cambiar:
[WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview), [webhooks de Meta](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/), [registro de número](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/register/) y [política de WhatsApp Business](https://business.whatsapp.com/policy/preview?lang=es_LA).

## Pagos, SaaS y FEL

La implementación de Recurrente en [live-billing.ts](../../apps/api/src/operations/live-billing.ts#L11) es cobro de planes de Cuadrevo. Usa una llave de plataforma, checkout recurrente GTQ y webhook Svix que vuelve a consultar la suscripción y reconcilia eventos idempotentes. BillingPayment y LiveSubscription son modelos SaaS ([schema.prisma](../../packages/database/prisma/schema.prisma#L1066), [schema.prisma](../../packages/database/prisma/schema.prisma#L1415)). El código requiere bandera, llave live y secreto, pero no se ejecutó con una cuenta real.

La venta POS registra CASH, CARD o TRANSFER y referencia en SalePayment ([schema.prisma](../../packages/database/prisma/schema.prisma#L502)). Esto documenta un medio informado en caja. No equivale a cobro remoto verificado. No existe pedido de consumidor pendiente de pago, adaptador de enlaces de pago, manejo de webhooks de pagos de comercio, comprobante adjunto, aprobación/rechazo de transferencias ni reserva temporal de inventario. La propuesta de arquitectura comercial está en [commercial-payments.md](../architecture/commercial-payments.md).

No se encontró adaptador de VisaLink. Las referencias públicas revisadas de NeoNet describen NeoPay, CyberSource y Mall Virtual, y Cubo publica documentación de links y webhooks. Son opciones para evaluación, no integración habilitada. Requieren validación de contrato, comercio, moneda, disponibilidad, liquidación, disputa, protección de datos y pruebas antes de elegir:
[NeoPay](https://www.visanet.com.gt/e_commerce/neopay), [CyberSource](https://www.visanet.com.gt/e_commerce/cybersource), [Cubo API](https://developers.cubopago.com/), [crear enlace en Cubo](https://developers.cubopago.com/endpoints/post-create-link) y [webhook de Cubo](https://developers.cubopago.com/endpoints/links-config/webhook).

Digifact tiene configuración y certificación de prueba con endpoint fijo testnucgt, estado TEST_CERTIFIED y recuperación conservadora UNKNOWN_RESULT. La prueba de [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) usa respuestas simuladas, no valida contra sandbox en vivo. Cancelación, notas de crédito y conciliación fiscal completa siguen pendientes según [tanda-05-resultados.md](tanda-05-resultados.md).

## Multiempresa, seguridad e infraestructura

La API requiere sesión, valida origen en mutaciones, puede cerrar el piloto a correos autorizados y bloquea rutas Meta, Recurrente y cotizaciones públicas cuando webPilotEnabled está activo ([app.ts](../../apps/api/src/app.ts#L27)). core-policy asocia CRM, WhatsApp, ARM, Intelligence y FEL a permisos y capacidades ([core-policy.ts](../../apps/api/src/core-policy.ts#L65)). Las operaciones se ejecutan en contexto de usuario y organización. Las migraciones de comercial, WhatsApp y ARM activan RLS forzado y funciones SQL con permisos concedidos al rol de aplicación, sin BYPASSRLS.

Las pruebas [core.test.ts](../../apps/api/test/core.test.ts#L8), [foundation.test.ts](../../apps/api/test/foundation.test.ts#L18), [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30) y [arm.test.ts](../../apps/api/test/arm.test.ts#L9) comprueban aislamiento, permisos, claves foráneas de empresa, rechazo de firma y estados. La prueba no constituye revisión independiente del entorno desplegado ni prueba de intrusión.

Compose separa el rol de migración y el de ejecución, deja PostgreSQL en red privada y sirve web detrás de proxy. El checklist local registra como hechos pendientes el staging real, DNS/certificado, SMTP autorizado, copias externas con retención, restauración real, alertas externas y aceptación del piloto. También se detectó que el contexto Docker normal puede incluir 5.9 GB de presentacion/ y 1.0 GB de motion/. El [.dockerignore](../../.dockerignore#L1) actual no los excluye. La construcción observada empezó con 6.73 GB de contexto y la repetición con contexto temporal reducido terminó en timeout al descargar paquetes. El detalle está en [QA](resultados-qa-mvp.md).

## CRM, inventario y móvil

CRM tiene contactos, oportunidades, actividades y cotizaciones con historial, evidencia de aceptación/rechazo, token compartible almacenado como hash y proyección pública restringida. [crm-extensions.ts](../../apps/api/src/operations/crm-extensions.ts#L23) contiene GET/POST /crm/quotes y /crm/quotes/:id/action desde la línea 92. [checkout.ts](../../apps/api/src/operations/checkout.ts#L102) procesa las ventas, incluyendo la validación de cotización aceptada. Las cotizaciones consultan existencia, pero no reservan inventario mientras esperan decisión.

El modelo [PurchaseOrder](../../packages/database/prisma/schema.prisma#L735) y las rutas GET/POST /orders y POST /orders/:id/state en [orders.ts](../../apps/api/src/operations/orders.ts#L8) son órdenes a proveedor que incrementan abastecimiento al recibir. No representan pedidos de cliente. Ventas POS se guardan como [RetailSale](../../packages/database/prisma/schema.prisma#L429) y consumen inventario de forma transaccional. El stock se verifica al aprobar cotizaciones o vender, sin reserva temporal para checkout remoto.

La app Expo cubre inicio, empresa/sucursal, inventario, caja parcial, consultas comerciales y estados de algunos módulos. TypeScript y export Android/iOS pasan en la evidencia histórica de Tanda 10. Este equipo no generó APK/AAB/IPA ni ejecutó emulador, dispositivo, cámara real o distribución de tienda. No hay push ni escritura offline duradera.

## Analytics e Intelligence

Los reportes SQL tienen filtro de permisos y timeout. Intelligence prepara hechos agregados autorizados, usa Responses API con store false y registra tokens, latencia y fallo. La configuración y cuota combinan requests de ARM e Intelligence. La suite de SaaS simula la respuesta OpenAI. La ruta antigua assistant.ts está separada, limitada a lectura de catálogo y una empresa configurada globalmente. No equivale a CRM ni a agente de WhatsApp.

## Orden recomendado

1. Cerrar alcance de lanzamiento y los cuatro P0, con decisión explícita sobre si pagos remotos, WhatsApp y FEL son requisito de la primera versión.
2. Desplegar staging aislado y repetir restore, correo, smoke, seguridad, observabilidad y aceptación con datos ficticios antes de conectar negocios reales.
3. Si se vende una suscripción desde Cuadrevo, validar Recurrente real en cuenta autorizada, webhooks, cancelación y conciliación.
4. Integrar el ciclo de pedido y pago de consumidor si forma parte del producto prometido, sin reaprovechar BillingPayment.
5. Habilitar Meta y FEL solo después de revisión del proveedor, operación de soporte, pruebas completas y control de habilitación.
6. Diseñar ARM 2.0 tras definir consentimiento, datos, roles, cuotas y comportamiento de toma de control.
7. Publicar móvil cuando se completen builds firmados, dispositivos, cámara, recuperación, seguridad y política de tiendas.

El detalle secuencial y los criterios de aceptación están en [release-1.0.md](../roadmap/release-1.0.md). Esta tanda entrega diagnóstico y diseño. No cambia código de producto ni ejecuta las tandas 12 a 16.
