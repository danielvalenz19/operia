# Runtime y cola

Los trabajos se reclaman con `FOR UPDATE SKIP LOCKED`. La llamada a IA se ejecuta fuera de la transacción. El worker revisa la revisión del agente y de la conversación antes de usar el resultado. PostgreSQL marca fallidos los trabajos en ejecución con más de dos minutos o en cola con más de 15 minutos. Es posible repetir la consulta con otro ID luego de revisar su estado.

La cola corre junto a Express y se puede desactivar con `OPERIA_DISABLE_ARM_WORKER=true`. La primera versión usa la infraestructura PostgreSQL. Reintentos con backoff, DLQ y múltiples procesos dedicados quedan pendientes.
