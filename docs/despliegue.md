# Despliegue e integraciones de Operia

## Entorno publicado

El archivo `compose.production.yaml` separa las credenciales de migraciones del rol que usa el API. El servidor web escucha únicamente en loopback del VPS. El proxy HTTPS se configura con el dominio real y reenvía al puerto 3000. PostgreSQL y el API permanecen en la red privada de Compose.

Configura valores nuevos para `POSTGRES_PASSWORD`, `OPERIA_APP_PASSWORD` y `BETTER_AUTH_SECRET`. Usa la URL HTTPS pública en `BETTER_AUTH_URL`. La conexión `MIGRATION_DATABASE_URL` usa el rol `operia_owner`; `RUNTIME_DATABASE_URL` usa `operia_app`. Ambas apuntan a `db:5432/operia` dentro de Compose. El SMTP de producción necesita `OPERIA_SMTP_HOST`, puerto, credenciales y remitente. La aplicación exige correo verificado en este entorno.

El repositorio incluye CI y una prueba de recuperación local. Antes de una migración de producción, programa copias cifradas con almacenamiento externo y verifica una restauración en un entorno aislado. La primera salida pública necesita una estación o farmacia piloto, NIT, régimen fiscal, dominio, SMTP y responsables operativos.

## Pruebas con servicios externos

Los valores siguientes se leen del entorno del servidor. Las credenciales quedan fuera del repositorio.

- **Digifact**. `OPERIA_FEL_TEST_ORG`, `OPERIA_FEL_TEST_USERNAME` y `OPERIA_FEL_TEST_PASSWORD`. El perfil debe tener el mismo NIT y seleccionar Digifact. La comprobación autentica contra el ambiente TEST. [Documentación de Digifact](https://documentacion.digifact.com/gt/api)
- **Recurrente**. `OPERIA_BILLING_TEST_ORG` y `OPERIA_RECURRENTE_TEST_KEY` abren el checkout solo tras verificar que la llave pertenece a Sandbox. La ruta de webhook es `/api/v1/integrations/recurrente/webhook`. Requiere `OPERIA_RECURRENTE_WEBHOOK_SECRET` y `OPERIA_RECURRENTE_SANDBOX_ID`. La entrega se deduplica en PostgreSQL y debe coincidir con el checkout, importe y moneda esperados. Si el pago incluye una suscripción, Integraciones permite actualizar su estado, fin de período y próximo intento desde Sandbox. Los registros de Sandbox permanecen separados de producción. [Documentación de Recurrente](https://docs.recurrente.com/guides-english/getting-started/webhooks)
- **Asistente interno**. `OPERIA_ASSISTANT_ORG`, `OPERIA_OPENAI_API_KEY` y `OPERIA_OPENAI_MODEL`. El espacio de prueba debe seleccionar Intelligence. El asistente consulta catálogo y existencias vendibles, limita las consultas y carece de acciones de escritura. [API de respuestas de OpenAI](https://developers.openai.com/api/reference/resources/responses/methods/create)

Los secretos de sandbox deben pertenecer al espacio de prueba señalado. Las pruebas automáticas usan datos ficticios y verifican el procesamiento interno sin emitir documentos fiscales ni hacer cargos reales.


## Comprobantes por correo

Desde una venta confirmada se puede ingresar el correo solicitado por el cliente. La aplicación registra el envío y lo procesa en una cola PostgreSQL. El mismo destinatario y venta reutilizan el registro. Si SMTP devuelve un rechazo temporal explícito se reintenta hasta cuatro veces en total. Un resultado incierto pasa a revisión y no se reenvía automáticamente. «Aceptado por correo» indica aceptación por SMTP, no lectura por el cliente. El mensaje incluye el resumen de venta y evita datos de productos.

## Suscripciones en producción

La integración real se habilita con `OPERIA_LIVE_BILLING=true`, `OPERIA_RECURRENTE_LIVE_KEY` y `OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET`. La ruta pública es `/api/v1/integrations/recurrente/live`. Operia verifica con `GET /test` que la cuenta sea real antes de crear el enlace. El pago inicial requiere un evento firmado de producción con GTQ, importe y checkout correctos, y una suscripción relacionada. Las notificaciones posteriores consultan el estado actual del proveedor y conservan el período informado. Con `OPERIA_ENFORCE_LIVE_PLANS=true`, CRM requiere Connect o Intelligence activo y el asistente requiere Intelligence activo. Activar esta exigencia después de probar una cuenta y preparar el acceso de clientes existentes.

Los tests simulan la API del proveedor. La validación comercial requiere cuenta real habilitada, webhook público con HTTPS y un piloto autorizado. La gestión de cancelaciones, métodos de pago y cambios de plan todavía se realiza con el proveedor. Un checkout en estado de revisión requiere confirmar qué creó el proveedor antes de intentar otra vez.

## Consola de soporte con MFA

El operador se registra, verifica su correo y su identificador de cuenta se agrega a `OPERIA_SUPPORT_USER_IDS` en el servidor. En `/soporte-operia` enrola su autenticador y guarda los códigos de recuperación. Cada consulta y cambio de estado exige código TOTP. La consola registra auditoría y muestra empresa, referencia, prioridad y estado de las solicitudes. El detalle privado sigue accesible desde la empresa. La web también permite iniciar sesión con autenticador o código de recuperación.
