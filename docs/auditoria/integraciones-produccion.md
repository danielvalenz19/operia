# Integraciones de producción

## Resultado general

No se validó un proveedor externo real durante Tanda 11. El código y la prueba deben interpretarse por separado:

| Integración | Estado en código | Estado de prueba observado | Lo que falta antes de producción |
|---|---|---|---|
| OpenAI para ARM | Responses API, una función de planificación y llaves globales | Mock en apps/api/test/arm.test.ts | Cuenta, proyecto, política de datos, prueba real de sandbox autorizada, presupuesto y respuesta conversacional ARM 2.0 |
| OpenAI para Intelligence | Responses API para síntesis de agregados autorizados | Mock en apps/api/test/saas.test.ts | Validar cuenta/modelo, costos por organización, alertas y aceptación de tratamiento de datos |
| Meta WhatsApp | Verificación de webhook, recepción de texto, envío de texto, estados y cifrado de token | Mock de fetch en apps/api/test/commercial.test.ts | App revisada, permisos, número real, callback HTTPS, suscripción WABA y pruebas entrantes/salientes autorizadas |
| Recurrente SaaS sandbox | Flujos de prueba y webhook de sandbox en operations e integrations | Mock y fixtures | Cuenta de sandbox probada en proveedor, eventos y reconciliación reproducibles |
| Recurrente SaaS live | Checkout y webhook live con validaciones | Mock, sin cobro ni cuenta real | Cuenta live, endpoint público, prueba de webhook, ciclo de vida, conciliación y aceptación |
| Digifact FEL | Host fijo de pruebas, verificación, emisión de prueba y artefactos TEST_CERTIFIED | Mock de la respuesta Digifact | Ejecución real en sandbox, credenciales autorizadas, contrato productivo, certificación, cancelación y conciliación fiscal |
| NeoNet / VisaLink | Sin adaptador encontrado | Sin prueba | Seleccionar producto, contrato y API a partir de documentación y propuesta comercial actual |
| Cubo | Sin adaptador encontrado | Sin prueba | Abrir cuenta de comercio, confirmar condiciones, integrar sandbox y luego producción |
| SMTP | Mailpit local y configuración por entorno | Local | Proveedor SMTP autorizado, dominio remitente, entrega y recuperación real en staging |
| Backups | Scripts de copia/restauración y prueba local | Restauración local aprobada | Destino externo, custodia de clave, retención, restore cronometrado y monitoreo desde otro host |

“Mock” significa que las pruebas interceptan solicitudes de red. Una URL productiva en el código, un token configurado o una bandera de habilitación no acreditan integración validada.

## OpenAI

Puntos de entrada:

- **ARM.** [arm-runtime.ts](../../apps/api/src/operations/arm-runtime.ts#L24) llama Responses API. [arm.ts](../../apps/api/src/operations/arm.ts#L89) solo permite provider OPENAI en modo PLAYGROUND, allowPlanning activado y configuración disponible.
- **Intelligence.** [analytics.ts](../../apps/api/src/operations/analytics.ts#L87) define /analytics/intelligence, con datos agregados preautorizados, almacenamiento desactivado, registro de tokens y cuota compartida.
- **Asistente clásico.** [assistant.ts](../../apps/api/src/operations/assistant.ts) está limitado por configuración global a un slug y lectura de catálogo. No es agente de conversaciones.
- **Configuración.** OPERIA_OPENAI_API_KEY y OPERIA_OPENAI_MODEL son globales. No hay llaves por organización. armRun y analyticsAiRun registran tokens, pero no tarifa ni costo liquidado.

La API puede responder con error si OpenAI falla. ARM conserva HANDOFF como resultado seguro ante fallo de planificación. Intelligence muestra error y deja disponible el tablero. No se encontró backoff, cola de reintento ni presupuesto en moneda.

Plan antes de habilitar:

1. Definir quién es controlador de las conversaciones, qué datos salen del sistema, retención y eliminación.
2. Aislar el proveedor detrás de una capa con tiempo límite, validación de respuesta, límites y registro de proveedor/modelo.
3. Añadir control de presupuesto por organización en solicitudes y costos, con parada y alerta al superar el umbral.
4. Ejecutar pruebas de integración con cuenta autorizada, datos ficticios, almacenamiento desactivado y medición de gastos.
5. No transmitir nombres, teléfonos, datos de pagos, credenciales ni contenido innecesario. Probar redacción y eliminación.
6. Mantener el modo conversación bloqueado hasta que ARM 2.0 cumpla sus criterios en [arquitectura ARM](../architecture/arm-2.0.md).

## Meta WhatsApp Business Cloud API

### Hallazgos de implementación

- **Configuración global.** OPERIA_META_APP_SECRET, OPERIA_META_VERIFY_TOKEN y OPERIA_META_GRAPH_VERSION. La versión exige formato vNN.0 en [whatsapp.ts](../../apps/api/src/operations/whatsapp.ts#L18).
- **Callback.** GET valida challenge y token. POST conserva cuerpo original, valida HMAC SHA-256 con comparación segura y limita el cuerpo a 128 KB. Mapea número/WABA y estados.
- **Entrada.** Acepta texto de hasta 4096 caracteres. El resto se guarda como tipo UNSUPPORTED. SQL operia_receive_whatsapp asocia empresa, canal, teléfono, cliente y mensaje con claves de idempotencia.
- **Canal.** POST /communications/whatsapp/channels verifica el phone-number ID contra el WABA en Graph API, cifra el token y permite más de un canal en la empresa. Owner es requerido.
- **Salida.** POST /communications/whatsapp/conversations/:id/messages admite texto manual y nota interna. Valida consentimiento GRANTED, conversación abierta, canal activo, persona asignada y ventana de 24 horas.
- **Incertidumbre.** Si Meta recibe el mensaje y el cliente pierde la respuesta, el intento queda UNKNOWN y no se reenvía automáticamente. La revisión humana evita duplicar envío.
- **Datos.** MessageChannel tiene phoneNumberId global único, secreto de canal cifrado y estado. MessageConversation es única por empresa, canal y teléfono. ConversationMessage es única por empresa y externalId. La migración 202612120013 agrega estado y opt-out. Las migraciones 202612120012 y 202612120014 crean funciones SQL de recepción y auditoría.
- **Bloqueo de piloto.** [app.ts](../../apps/api/src/app.ts#L34) rechaza las rutas públicas /api/v1/integrations/meta y públicas de cotización cuando webPilotEnabled se encuentra activo.

### Lo que necesita completar un propietario

1. Obtener acceso administrador al negocio Meta y a su cuenta WhatsApp Business.
2. Registrar y validar el número, escoger una Meta App y agregar WhatsApp como producto.
3. Solicitar o generar un token de sistema con los permisos de administración y mensajería que Meta apruebe para la cuenta. Acordar su vencimiento y rotación.
4. Pedir al operador de Cuadrevo la configuración global de la app, secreto, verify token, versión Graph y callback HTTPS del entorno objetivo. El propietario no configura estos secretos de plataforma en su empresa.
5. Configurar el callback y verify token en Meta, suscribir el WABA y el campo messages. Confirmar suscripción en la cuenta.
6. En el módulo de Comunicaciones / WhatsApp, añadir WABA ID, phone-number ID y token. Actualmente es un alta manual hecha por un propietario autorizado.
7. Registrar consentimiento y asignar una persona antes de responder. Validar texto entrante, respuesta manual, confirmaciones de estado, ventana de atención y BAJA/opt-out con números internos controlados.
8. Renovar/revocar el token de sistema conforme al proceso operativo. La UI ofrece revocar un canal, pero no renovar automáticamente ni completar Embedded Signup.

Requiere entorno accesible desde Meta y queda bloqueado mientras el piloto web deshabilite integraciones. No se debe probar con clientes reales como parte de esta auditoría.

Fuentes oficiales consultadas el 18 de diciembre de 2026:

- [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)
- [Webhooks de Meta](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/)
- [Registro de número en WhatsApp Business](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/register/)
- [Política de WhatsApp Business](https://business.whatsapp.com/policy/preview?lang=es_LA)
- [Plantillas de WhatsApp Business](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-hsm/)

La política aplicable a mensajes, plantillas, ventana y escalamiento debe revisarse otra vez antes del lanzamiento porque Meta puede cambiarla.

## Cobros de suscripción SaaS

live-billing.ts tiene dos zonas diferenciadas. La API usa OPERIA_RECURRENTE_LIVE_KEY si OPERIA_LIVE_BILLING está habilitado, exige prefijo de llave live y secreto webhook y se desactiva en web pilot. El webhook verifica firma Svix, rechaza sandbox, comprueba evento, moneda, importe inicial, checkout y estado consultado al proveedor, y delega idempotencia a operia_reconcile_billing_event.

Modelos LiveSubscription, LiveBillingEvent y BillingPayment representan la suscripción de una organización a Cuadrevo. El checkout usa GTQ y cargo mensual. La activación de enforcement de planes depende de OPERIA_ENFORCE_LIVE_PLANS y configuración de ambiente. La prueba operations.test.ts fabrica respuestas de checkout y suscripción. No se puede afirmar que una suscripción real esté habilitada.

Antes de activar:

1. Completar cuenta y verificación comercial de Cuadrevo con Recurrente.
2. Probar importes y eventos con sandbox autorizado, incluyendo eventos duplicados y fuera de orden.
3. Publicar webhook HTTPS, confirmar secreto y firmas, retries, replay idempotente y respuesta del proveedor.
4. Ejecutar primera transacción permitida en ambiente live solo con aprobación separada y bajo el runbook de operación. No se realizó en Tanda 11.
5. Comparar checkout, pago, renovación, mora, cancelación, reembolso y período activo con estados de la base de datos y reportes de proveedor.
6. Definir proceso de devolución y soporte al titular.

Documentación del proveedor disponible en [Recurrente API](https://docs.recurrente.com/) y [webhooks](https://docs.recurrente.com/guias-espanol/comenzar/webhooks).

## Cobros de consumidores a comercios

No confundir esta línea con el SaaS de Cuadrevo. La implementación actual no puede confirmar el pago de un pedido de consumidor ni reconciliarlo contra una venta. SalePayment solo almacena CASH/CARD/TRANSFER informado en POS y una referencia textual. No hay proveedor real conectado.

Opciones revisadas como candidatas de investigación:

- [NeoPay de NeoNet](https://www.visanet.com.gt/e_commerce/neopay)
- [CyberSource de NeoNet](https://www.visanet.com.gt/e_commerce/cybersource)
- [Mall Virtual de NeoNet](https://visanet.com.gt/e_commerce/mallvirtual)
- [Cubo API](https://developers.cubopago.com/), [enlaces de pago](https://developers.cubopago.com/endpoints/post-create-link) y [webhooks](https://developers.cubopago.com/endpoints/links-config/webhook)

No se encontró un adaptador de VisaLink en el repositorio, y las páginas consultadas no bastan para afirmar que VisaLink sea una API de pagos contratables para esta cuenta. Se debe pedir oferta y contrato directamente a los proveedores, verificar compatibilidad Guatemala/GTQ, credenciales, disponibilidad de sandbox, formas de webhook, conciliación, liquidación, reembolso, chargeback, comisión, tokenización y responsabilidad PCI antes de elegir.

## FEL y Digifact

fiscal.ts fija el host testnucgt, cifra credenciales de pruebas con contexto de organización y sucursal, pide token, crea snapshot y llama transformación de prueba. Estados TEST_CERTIFIED, REJECTED y UNKNOWN_RESULT existen. Un timeout puede haber ocurrido después de procesar el documento. El sistema retiene estado incierto en vez de asumir rechazo.

El test en commercial.test.ts simula login, certificación, rechazo y timeout. No se conectó a Digifact durante Tanda 11, ni se usó certificado/credencial de una empresa real. La capacidad no debe venderse como FEL disponible. Definir contratos de producción, comunicación de resultado incierto, consulta posterior, anulaciones, notas de crédito y conciliación fiscal.

## SMTP, respaldos y despliegue

El QA usa PostgreSQL, API, web y Mailpit locales. El checklist de piloto marca pendientes de staging, DNS/TLS público, remitente real, repositorio externo de backup, custodia de clave, política de retención, restore desde destino, RPO/RTO, monitor externo y aceptación.

El build de producción carga el workspace completo en Docker y hace COPY del contexto. El .dockerignore actual excluye Git, node_modules, .next y bundles móviles, pero no presentacion/ ni motion/. En la auditoría el primer build transfirió 6.73 GB. Eliminar de contexto artefactos y fuentes que no se copian al runtime después de verificar imports/build. Evitar excluir apps/web/public/demo u otros activos usados por la UI.
