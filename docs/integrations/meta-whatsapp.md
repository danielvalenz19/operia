# Meta WhatsApp Cloud API

Configurá el app secret, token de verificación y una versión de Graph vigente. Registrá el webhook `/api/v1/integrations/meta/whatsapp/webhook`, suscribí el campo `messages` y vinculá desde WhatsApp el ID de la WABA, ID del número y token autorizado. Operia comprueba el número mediante `/{wabaId}/phone_numbers`. Una vez activo, el número puede recibir eventos y enviar texto conforme a la política de atención. [WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/)

Las pruebas simulan Graph. La verificación externa requiere un número de pruebas autorizado, acceso a Meta y webhook público HTTPS.
