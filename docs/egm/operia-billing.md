# Facturación de Operia

El propietario necesita distinguir el derecho de uso del plan y los pagos confirmados. `LiveSubscription` conserva el estado y período de la suscripción. `LiveBillingEvent` registra la entrega firmada y `BillingPayment` guarda el identificador del intento exitoso, importe y moneda. PostgreSQL consolida el evento y, cuando corresponde, el pago en la misma transacción.

`POST /api/v1/integrations/recurrente/live` recibe el cuerpo firmado. `GET /integrations/billing/live/payments` dentro de la empresa devuelve hasta 50 pagos confirmados. Integraciones muestra fecha, importe e identificador. El criterio local exige que el pago correcto habilite la primera suscripción, la renovación agregue su recibo una vez y la mezcla de ambientes quede bloqueada. [Conciliación](../billing/reconciliation.md)
