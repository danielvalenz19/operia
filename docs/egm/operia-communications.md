# Comunicaciones de Operia

## Problema y reglas

La empresa necesita atender desde su número sin mezclar conversaciones de otros negocios. Meta debe confirmar WABA y número. Solo webhooks con HMAC válido pueden ingresar eventos. La atención saliente requiere canal activo, conversación abierta, contacto activo, consentimiento operativo, ventana de servicio y asignación compatible.

## Datos y contrato

`MessageChannel` vincula credenciales cifradas y número a una empresa. `MessageConversation` conserva contacto, asignación, consentimiento y último mensaje entrante. `ConversationMessage` guarda texto, notas y estado, y `WhatsAppDelivery` deduplica confirmaciones. El webhook expone `GET|POST /api/v1/integrations/meta/whatsapp/webhook`. La API de trabajo está bajo `/operations/communications/whatsapp`.

## Estados y aceptación

La bandeja muestra canal Activo o Revocado, conversación Abierta o Cerrada y su ventana de atención. Un mensaje puede estar recibido, en proceso, aceptado, enviado, entregado, leído, fallido o pendiente de verificación. La prueba local debe rechazar firmas erróneas, ignorar números sin asociación, reutilizar el contacto, bloquear respuestas sin permiso y conservar un solo mensaje tras reintentos. [Evidencia](../auditoria/tanda-07-resultados.md)
