# Webhooks

GET valida token y desafío. POST valida `X-Hub-Signature-256` sobre el cuerpo original. Un mensaje entrante usa la clave de Meta y se escribe con su conversación antes del acuse. Los eventos de estado con llegada anticipada quedan guardados para aplicarlos cuando Graph devuelve el ID. Reintentos aceptados reutilizan los registros existentes. Faltan métricas de entrega, cola de revisión de payloads no procesables y pruebas de rendimiento de alta carga.
