# Recurrente

Sandbox y producción usan rutas, secretos y registros diferentes. Producción comprueba el ambiente de la llave antes de crear checkout. El webhook verifica Svix sobre el cuerpo original, busca el checkout o la suscripción registrada y obtiene el estado de la suscripción desde Recurrente. La primera activación exige confirmación firmada del intento exitoso, GTQ, importe acordado y checkout de producción. [Webhooks de Recurrente](https://docs.recurrente.com/guias-espanol/comenzar/webhooks)

Integraciones presenta los pagos exitosos reconocidos. El repositorio verifica este flujo con respuestas y eventos ficticios. La cuenta comerciante, publicación del webhook y prueba financiera autorizada son necesarios para la comprobación externa.
