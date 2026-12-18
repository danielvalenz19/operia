# Digifact Guatemala

El adaptador usa exclusivamente `testnucgt.digifact.com`. La autenticación forma el usuario con el NIT emisor y la cuenta del establecimiento. La certificación envía JSON NUC en `/api/v2/transform/nuc_json`, solicita PDF y XML y registra UUID, serie y correlativo cuando la respuesta de éxito es válida. El cliente descarga los binarios de pruebas por la API de su empresa. [API de Guatemala](https://documentacion.digifact.com/gt/api)

Los casos automatizados simulan las solicitudes y respuestas. La prueba externa requiere credenciales de sandbox autorizadas, emisor y establecimiento de prueba, y revisión de archivos con Digifact. La habilitación de producción queda pendiente.
