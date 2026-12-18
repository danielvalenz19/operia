# Arquitectura objetivo de ARM 2.0

## Propósito

Convertir ARM desde un asistente supervisado de consulta y borrador de cotización en un agente de atención comercial con conversación natural y acciones limitadas. Se conservan las restricciones de empresa, sucursal, capacidad, revisión humana, idempotencia y mínimo privilegio que ya protegen el producto.

ARM 2.0 es propuesta técnica. Esta tanda no cambia el código existente ni habilita respuestas automáticas.

## Línea base y restricciones actuales

El contrato admite PLAYGROUND y CONVERSATION, proveedores RULES y OPENAI, intención LOOKUP/QUOTE/HANDOFF y cantidad de 1 a 99. allowPlanning es false por defecto en [contracts/arm.ts](../../packages/contracts/src/arm.ts#L3).

La ruta POST /operations/arm/runs almacena una ejecución idempotente con digest. OPENAI solo está permitido en PLAYGROUND. El servicio actual solicita una única herramienta de planificación para elegir SEARCH, CLARIFY o HANDOFF. El modelo no responde al usuario ni entrega precio o cantidad. La consulta resultante va a código determinista que lee catálogo y disponibilidad.

Una cotización de conversación requiere revisión. Aprobación revalida versión del agente, controlVersion, canal, cliente, permiso QUOTATIONS, precio y existencia antes de crear CRM quote. TAKE_OVER asigna una persona y marca ejecuciones pendientes o listas como SUPERSEDED. Estas barreras son parte del diseño base, no deuda a eliminar.

El worker usa operia_claim_arm_run() con bloqueo de fila y SKIP LOCKED. El loop consulta cada 750 ms dentro del API. Las ejecuciones RUNNING antiguas se consideran fallidas por SQL y las QUEUED antiguas también expiran. No existe política de retry/backoff ni dead-letter queue. WhatsApp guarda mensajes en DB, pero no emite evento al worker ARM.

## Flujo propuesto

1. Recibir webhook de canal con firma validada y normalizar el evento. Rechazar o poner en cuarentena contenido inválido.
2. Insertar mensaje inbound, estado de idempotencia y evento de outbox en una misma transacción PostgreSQL. Retornar rápido a Meta.
3. Un worker independiente reclama el evento con lease, incrementa intento y valida organización, canal, permiso, consentimiento, ventana, opt-out, asignación y versión publicada.
4. Construir contexto mínimo con instrucciones de negocio, últimos mensajes permitidos, resumen vigente, sucursal y herramientas disponibles. No pasar a OpenAI toda la conversación por defecto.
5. Llamar proveedor mediante adapter con timeout, límites de tokens, almacenamiento desactivado, respuesta estructurada y rechazo de funciones no declaradas.
6. Validar cada invocación en servidor contra actor, tenant, sucursal, contacto, canal y capacidad vigentes. El modelo nunca determina autorización.
7. Las herramientas de lectura pueden devolver catálogo vigente, variante, precio y unidades disponibles. La respuesta debe indicar que la disponibilidad puede cambiar.
8. Una intención de cotización crea una propuesta pendiente sin reserva y solicita aprobación humana. Aprobación usa el contrato actual, revalida todo y se registra en CRM.
9. Generar una respuesta conversacional solo a partir de hechos devueltos por herramientas, con plantilla de salida, límites y revisión de seguridad. Enviar por WhatsApp requiere conversación abierta, consentimiento, asignación vigente y política del canal.
10. Registrar resultado, eventos, latencia, modelo, tokens y costo estimado. Al vencer un lease, el siguiente worker puede reintentar solo si el efecto es idempotente.
11. Si el trabajador falla, la versión cambia, hay queja, tema sensible, baja confianza, salida inválida o conflicto de control, detener respuesta automática y transferir a una persona.

## Herramientas versionadas

Cada herramienta debe ser un contrato Zod estricto y auditable:

- search_catalog(query, branchId) solo lectura de productos activos autorizados.
- get_product_availability(productId, variantId, branchId) disponibilidad actual con timestamp.
- get_price(productId, variantId, customerId?) política de precio autorizada, sin acceder a márgenes o costo interno.
- create_quote_proposal(customerId, branchId, lines, validThrough) crear propuesta en estado PENDING_REVIEW sin enviar oferta ni reservar.
- get_conversation_status(conversationId) metadatos mínimos de asignación/estado y sin exponer mensajes de otros tenants.

Herramientas de aceptación de oferta, descuento, precio especial, pedido, pago, devolución, transferencia de dinero, inventario o factura no deben ejecutarse automáticamente en la primera versión de ARM 2.0. Las mutaciones se agregan más adelante mediante permisos específicos y aprobación humana.

## Memoria y datos

ConversationMessage ofrece historial cronológico y controlVersion. No hay memoria persistente de preferencias ni resúmenes hoy.

Propuesta de datos:

- ConversationSummary con organizationId, conversationId, versión del mensaje resumido, contenido minimizado, creador del resumen, fecha, expiración y huella de modelo.
- ConversationMemoryFact opcional por conversación, nunca global entre empresas, con fuente, fecha, consentimiento y operación de borrado.
- Guardar el resumen derivado solo para continuidad operacional. No deducir atributos sensibles ni persistir contraseñas, pagos, datos de salud o identificadores innecesarios.
- Cada resumen se invalida cuando se borra el historial fuente, se revoca consentimiento, se traslada la conversación o cambia la política.
- Política de retención configurable por plataforma y organización, exportación y eliminación verificables.
- Instrucciones del cliente y contenido de mensajes se tratan como datos no confiables. Probar inyección de prompt y exfiltración.

## Cola, reintentos y estados

Separar worker del proceso web para poder escalar y desplegar de forma independiente. El patrón outbox debe garantizar que mensaje confirmado y trabajo ARM no diverjan.

Estados propuestos:

- QUEUED para evento persistido y esperando.
- RUNNING para lease vigente.
- NEEDS_REVIEW para propuesta o respuesta esperando persona.
- SENT para mensaje de salida aceptado por proveedor.
- HANDOFF para intervención requerida.
- RETRY_WAIT para fallo transitorio con próxima fecha y número de intentos.
- FAILED para fallo terminal con código seguro.
- SUPERSEDED para versión, conversación o control obsoletos.
- CANCELLED para toma de control o cierre antes de envío.

Todo evento incluye idempotencyKey única por empresa, sourceMessageId, attemptCount, lease, nextAttemptAt, correlationId, errorCode no sensible y timestamps. Reintentar eventos de proveedor solo con backoff exponencial y jitter. Al alcanzar límite, conservar en dead-letter list y permitir reanudación de persona autorizada. Ningún reintento debe enviar un mensaje duplicado si se desconoce el ID externo. El envío incierto debe mantenerse UNKNOWN y resolverse por webhook/consulta antes de repetir.

## Límites y costos

- Mantener el conteo diario actual, pero sumar cuotas de tokens, costo estimado por modelo, costo acumulado mensual por organización y límite global.
- Registrar precios/modelo con fecha efectiva y versión de tarifa. La factura real del proveedor es la fuente de conciliación.
- Permitir límites de solicitud, tokens, concurrencia, llamadas por conversación y costo.
- Impedir llamadas nuevas al superar presupuesto, manteniendo consulta determinista y transferencia humana.
- Incluir un interruptor global y otro por organización. La función del propietario para pausar ARM debe cancelar trabajos aún no enviados.
- Alertar por salto de gasto, errores de proveedor, edad de cola, trabajos UNKNOWN y conversaciones en handoff sin asignar.

## Seguridad que se preserva

- RLS forzado, alcance de organización y sucursal, rol de aplicación sin BYPASSRLS y claves compuestas.
- Capacidades ARM, WHATSAPP y QUOTATIONS revisadas dentro de la transacción al ejecutar herramienta.
- Validación de versión publicada, revisión del agente y controlVersion antes de leer, mutar o enviar.
- Revisión humana para cotizar y cualquier acción con efecto comercial.
- Consentimiento, opt-out, ventana del canal, políticas de plantilla y asignación humana.
- Secreto de proveedor alojado en servicio seguro. No incluirlo en configuración cliente ni logs.
- No guardar datos de prompts completos en logs técnicos. Limitar acceso al historial operativo.
- Funciones limitadas por allowlist y contratos estructurados, sin ejecución de código ni SQL generados por modelo.

## Entidades y API sugeridas

Estas son entidades nuevas propuestas, sujetas a migración después de aprobación del diseño:

- ArmPolicy para modo manual, asistido o automático por canal y sucursal.
- ArmJob para outbox, lease, estado y reintentos.
- ArmUsageLedger para consumo/costo calculado por organización y proveedor.
- ConversationSummary para memoria resumida con retención.
- ArmToolGrant para capacidades permitidas por empresa, herramienta y sucursal.

Las rutas actuales GET /operations/arm, POST /operations/arm/versions, POST /operations/arm/state, POST /operations/arm/runs y POST /operations/arm/runs/:id/decision deben mantenerse compatibles durante migración. Añadir API para política, trabajos, presupuestos y auditoría después de fijar esquema. No exponer secretos al frontend.

## Criterios de aceptación de ARM 2.0

1. Cada mensaje entrante se procesa una vez lógico ante redelivery del webhook.
2. La consulta de catálogo nunca devuelve precio o stock de otra empresa o sucursal.
3. El modelo solo llama herramientas registradas y el servidor revalida autorización en cada llamada.
4. Cotizaciones permanecen pendientes hasta aprobación autorizada y revalidan precio/stock.
5. TAKE_OVER interrumpe acciones no enviadas. Una acción concurrente nunca sobrepasa el nuevo estado humano.
6. Ventana, consentimiento, opt-out y plantillas se verifican antes del envío.
7. Timeout del proveedor no genera mensaje duplicado.
8. Fallos de proveedor recuperables tienen backoff, límite de intentos, auditoría y dead-letter.
9. Presupuesto por empresa aplica ante concurrencia. Se registra token y costo estimado y se bloquea el exceso.
10. Retención y borrado eliminan mensaje/resumen derivado según la política.
11. Casos de prompt injection, permisos de sucursal, cross-tenant, revisión obsoleta y salida malformada quedan cubiertos por pruebas.
12. No se habilita usuario real hasta completar sandbox, red team, revisión de privacidad y simulacro de interrupción.

## Orden de implementación sugerido

1. Definir requisitos operativos, tratamiento de datos, consentimiento y modo de activación.
2. Diseñar y migrar outbox/jobs bajo RLS con pruebas de concurrencia.
3. Crear worker independiente, lease, retries y cola de fallo.
4. Integrar entrada de WhatsApp a ARM de modo manual y luego asistido.
5. Añadir memoria temporal resumida y controles de borrado.
6. Añadir generación de respuesta basada en resultados de herramientas, inicialmente solo modo borrador.
7. Medir costo y ejecutar proveedor sandbox.
8. Habilitar piloto autorizado por organización con revisión humana obligatoria y detener expansión hasta aceptación.
