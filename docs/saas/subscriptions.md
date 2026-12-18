# Suscripciones

El [portal](../egm/operia-saas.md) muestra plan solicitado, registro vigente, precio, fecha de renovación, uso y solicitudes. Usa la pasarela existente si el entorno tiene una conexión real configurada. La verificación de webhook firmado y la conciliación preservan el modelo anterior. El historial de cambios confirmados se captura después de cada transición efectiva observada en la base. El primer registro de los contratos anteriores indica el estado al migrar.

Los estados internos REQUESTED, OPEN y REVIEW preceden a la confirmación. Los estados observados del proveedor incluyen active, paused, past_due y cancelled. La agenda de cancelaciones, gracia, pruebas comerciales y prorrateo requieren la integración de Tanda 05. Solicitar cambio, cancelación, reactivación o complemento crea un pedido de revisión. Aprobar ese pedido no ejecuta cobros.
