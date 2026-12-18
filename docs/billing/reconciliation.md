# Conciliación de pagos

`BillingPayment` tiene un índice único por intento de Recurrente y otro por entrega. Solo registra eventos firmados de éxito con importe positivo, GTQ y checkout de producción vinculado a una suscripción conocida. El propietario consulta los últimos 50 registros en Integraciones. El importe corresponde al intento confirmado de Recurrente. Caja, DTE de las empresas y MRR por suscripción tienen orígenes distintos.

La automatización verifica pagos iniciales incorrectos, reenvíos y una renovación ficticia. La conciliación diaria contra liquidaciones, diferencias, contracargos y devoluciones monetarias queda pendiente.
