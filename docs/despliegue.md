# Despliegue e integraciones de Operia

## Entorno publicado

El archivo `compose.production.yaml` separa las credenciales de migraciones del rol que usa el API. El servidor web escucha únicamente en loopback del VPS. El proxy HTTPS se configura con el dominio real y reenvía al puerto 3000. PostgreSQL y el API permanecen en la red privada de Compose.

Configura valores nuevos para `POSTGRES_PASSWORD`, `OPERIA_APP_PASSWORD` y `BETTER_AUTH_SECRET`. Usa la URL HTTPS pública en `BETTER_AUTH_URL`. La conexión `MIGRATION_DATABASE_URL` usa el rol `operia_owner`; `RUNTIME_DATABASE_URL` usa `operia_app`. Ambas apuntan a `db:5432/operia` dentro de Compose. El SMTP de producción necesita `OPERIA_SMTP_HOST`, puerto, credenciales y remitente. La aplicación exige correo verificado en este entorno.

El repositorio incluye CI y una prueba de recuperación local. Antes de una migración de producción, programa copias cifradas con almacenamiento externo y verifica una restauración en un entorno aislado. La primera salida pública necesita una estación o farmacia piloto, NIT, régimen fiscal, dominio, SMTP y responsables operativos.

## Pruebas con servicios externos

Los valores siguientes se leen del entorno del servidor. Las credenciales quedan fuera del repositorio.

- **Digifact**. `OPERIA_FEL_TEST_ORG`, `OPERIA_FEL_TEST_USERNAME` y `OPERIA_FEL_TEST_PASSWORD`. El perfil debe tener el mismo NIT y seleccionar Digifact. La comprobación autentica contra el ambiente TEST. [Documentación de Digifact](https://documentacion.digifact.com/gt/api)
- **Recurrente**. `OPERIA_BILLING_TEST_ORG` y `OPERIA_RECURRENTE_TEST_KEY` abren el checkout solo tras verificar que la llave pertenece a Sandbox. La ruta de webhook es `/api/v1/integrations/recurrente/webhook`. Requiere `OPERIA_RECURRENTE_WEBHOOK_SECRET` y `OPERIA_RECURRENTE_SANDBOX_ID`. La entrega se deduplica en PostgreSQL y debe coincidir con el checkout, importe y moneda esperados. [Documentación de Recurrente](https://docs.recurrente.com/guides-english/getting-started/webhooks)
- **Asistente interno**. `OPERIA_ASSISTANT_ORG`, `OPERIA_OPENAI_API_KEY` y `OPERIA_OPENAI_MODEL`. El espacio de prueba debe seleccionar Intelligence. El asistente consulta catálogo y existencias vendibles, limita las consultas y carece de acciones de escritura. [API de respuestas de OpenAI](https://developers.openai.com/api/reference/resources/responses/methods/create)

Los secretos de sandbox deben pertenecer al espacio de prueba señalado. Las pruebas automáticas usan datos ficticios y verifican el procesamiento interno sin emitir documentos fiscales ni hacer cargos reales.
