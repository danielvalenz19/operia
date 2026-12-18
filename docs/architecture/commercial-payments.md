# Arquitectura objetivo de pagos comerciales

## Alcance

Este diseño cubre pagos que un consumidor hace a un comercio por un pedido. Los cargos de una organización por suscripción a Cuadrevo quedan en el subsistema SaaS Recurrente y no deben mezclarse con el libro comercial del comercio.

No se integra proveedor ni se altera el checkout actual en Tanda 11. VisaLink, NeoNet, NeoPay, CyberSource, Mall Virtual y Cubo son candidatos de evaluación. Ninguno está aprobado como proveedor integrado.

## Línea base del repositorio

- RetailSale, SaleLine, SaleAllocation y SalePayment representan una venta POS y sus medios declarados.
- SaleMethod admite CASH, CARD y TRANSFER. Payment.reference es una referencia de texto. El registro lo efectúa la operación de caja, no una confirmación remota.
- CrmQuote tiene borrador, emisión, aceptación/rechazo y enlace compartible. El enlace es una cotización y no cobra ni reserva stock.
- PurchaseOrder y PurchaseOrderLine representan compras a proveedores.
- LiveSubscription, LiveBillingEvent y BillingPayment representan subscripción SaaS de Cuadrevo a una organización.
- No hay CustomerOrder, CommercialPaymentAttempt, PaymentEvidence ni reserva temporal. No se hallaron callbacks de pago de consumidor, links de pago o conciliación de una transacción comercial.

## Modelo de dominio propuesto

Agregar entidades de pago comerciales separadas de BillingPayment:

- **CustomerOrder** — organizationId, branchId, customerId opcional, estado, moneda, totales con snapshot, expiración y versión.
- **CustomerOrderLine** — producto, variante, cantidad, precio snapshot, impuestos según política comercial validada, nombre y SKU snapshot.
- **InventoryReservation** — pedido, lote o saldo reservado, cantidad, fecha de expiración y estado. Debe tener restricción única de asignación y RLS.
- **CommercialPayment** — pedido, proveedor, método, importe, moneda, referencia idempotente, estado, fecha solicitada, confirmada y liquidada.
- **CommercialPaymentEvent** — deliveryId externo único, firma validada, evento normalizado, resultado de reconciliación y hora de recepción.
- **PaymentEvidence** — referencia a almacenamiento de objeto privado, uploader, hash, mime, tamaño, estado de revisión y auditoría. No guardar archivos grandes como texto en tabla.
- **PaymentProviderAccount** — organización, proveedor y cuenta externa. El secreto se sella con contexto de tenant, se limita a usuarios propietarios y se rota.
- **PaymentAuditEvent** — acción, actor, entidad, cambio de estado y motivo.

La decisión de permitir múltiples proveedores por organización, guardar token de checkout o custodiar datos de tarjeta queda condicionada por el contrato del proveedor y una revisión de seguridad. Cuadrevo no debe almacenar PAN ni CVV.

## Estados del pedido y de pago

Pedido:

1. DRAFT para carrito o solicitud incompleta.
2. AWAITING_PAYMENT tras precio y disponibilidad verificados.
3. PAYMENT_REVIEW si es transferencia con evidencia manual.
4. PAID tras confirmación autenticada e idempotente.
5. CONFIRMED al reservar/consumir existencias según política del negocio.
6. EXPIRED al vencer una reserva pendiente.
7. CANCELLED antes de completar la venta.
8. REFUND_PENDING y REFUNDED si proveedor y proceso permiten devolución.
9. REVIEW_REQUIRED ante contradicción entre evento y estado interno.

Pago:

- CREATED, PENDING, REQUIRES_ACTION, SUCCEEDED, FAILED, EXPIRED, REFUND_PENDING, REFUNDED, DISPUTED, UNKNOWN.
- UNKNOWN es obligatorio ante timeout de salida o entrega ambigua. Consultar proveedor o recibir webhook antes de repetir.
- Los estados del proveedor se mapean a un vocabulario interno. El browser redirect nunca confirma pago.

## Reserva y disponibilidad

La plataforma debe escoger reserva al crear orden o únicamente al iniciar pago. La propuesta por defecto crea un TTL corto al iniciar el pago, en una transacción serializable/lockeada con inventario. Se registra lote, cantidad, expiración y pedido para que las ventas POS y reservas compitan bajo la misma regla.

- Cualquier confirmación consulta la reserva vigente y el pago conciliado antes de convertir a RetailSale.
- Un job libera expiraciones en forma idempotente. Reiniciar worker no duplica liberación.
- El proceso de pago y el de stock comparten clave de idempotencia del pedido y no descuentan inventario dos veces.
- Si el proveedor confirma tarde después de liberar reserva, marcar REVIEW_REQUIRED y no vender sobre stock inexistente.
- Sucursales, lotes, variantes, vencimiento, productos serializados y cuarentena se validan con las reglas de inventario existentes.
- Decidir si espera de pago bloquea precio. La propuesta conserva precio snapshot y rechaza/solicita nueva aceptación si cambió antes del pago.

## Adaptadores de pago

Interfaz interna orientativa:

- createPaymentLink(order, returnUrls, idempotencyKey)
- getPayment(providerReference)
- verifyWebhook(rawBody, headers)
- normalizeEvent(verifiedPayload)
- refundPayment(payment, amount, idempotencyKey)

El proveedor nunca accede directamente a DB. Un handler valida firma, límites de cuerpo, timestamp/replay, cuenta, moneda, amount, referencia e idempotencia. Un reconciliador vuelve a consultar el proveedor antes de registrar estado pagado cuando el API lo permite.

Evaluar cada proveedor con la misma lista:

1. entidad contratante, cobertura Guatemala, monedas y settlement bancario.
2. onboarding y KYC de comercio.
3. sandbox, tarjetas o transferencias soportadas y paridad sandbox/producción.
4. API de checkout, webhooks firmados, replay, consulta de transacción e idempotency key.
5. autenticación, scopes, rotación, manejo de llaves y configuración multi-comercio.
6. conciliación, fees, liquidación, rechazo, fraude, contracargo, reembolso y soporte.
7. PCI, privacidad, retención, SLA, ventanas de mantenimiento y costos.
8. prueba de caída, evento duplicado, evento atrasado, importe incorrecto, moneda incorrecta, firma falsa y timeout.

Las páginas públicas revisadas como inicio de evaluación son [NeoPay](https://www.visanet.com.gt/e_commerce/neopay), [CyberSource](https://www.visanet.com.gt/e_commerce/cybersource), [Mall Virtual](https://visanet.com.gt/e_commerce/mallvirtual) y [documentación de Cubo](https://developers.cubopago.com/). No acreditan contrato, cuenta ni compatibilidad para el entorno de Cuadrevo. No se encontró documentación suficiente en el repositorio para declarar VisaLink integrado.

## Transferencias bancarias con comprobante

El comprobante no confirma fondos. Guardar imagen/PDF en almacenamiento privado con tamaño y tipo permitidos, hash, cifrado y antivirus. Mostrar a usuarios con permiso de aprobación el pedido y referencia necesaria, con historial de quién aprobó o rechazó, fecha, motivo y segundo factor si la política lo exige.

Estados propuestos para evidencia. SUBMITTED, UNDER_REVIEW, ACCEPTED, REJECTED y REPLACED. Aceptar evidencia solo habilita revisión del pago. Confirmar manualmente requiere rol explícito, referencia bancaria y auditoría. La conciliación posterior debe detectar discrepancia. Nunca conceder stock definitivo solo por haber cargado un archivo.

## Conciliación y conversión a venta

La recepción de webhook inserta primero un evento externo único, valida autenticidad y retorna acuse al proveedor. La reconciliación corre transaccionalmente:

1. Bloquear el pedido y pago por organizationId.
2. Verificar que referencia, comercio, amount, GTQ, evento, estado proveedor y cuenta coincidan.
3. Consultar API del proveedor si la firma no establece finalización o el evento es incierto.
4. Comparar el pedido, la reserva, estado, moneda e importe snapshot.
5. Si todo coincide, marcar payment SUCCEEDED y crear RetailSale una sola vez con líneas y asignaciones de inventario. Mantener relación con orderId y paymentId.
6. Rechazar repetidos por idempotency key y deliveryId, guardar auditoría y devolver estado ya aplicado.
7. Si hay contradicción, no vender ni consumir existencias. Abrir REVIEW_REQUIRED y notificar a personal autorizado.

El proceso de refund no debe borrar venta o payment original. Agrega reverso vinculado y reingresa stock solo según política de devolución y revisión.

## Permisos, RLS y controles

- Claves foráneas compuestas por organizationId para pedido, pago, reserva, comprobante y venta.
- RLS forzado en todas las tablas y funciones SQL concedidas solo a rol de aplicación.
- Separar permisos de crear pedido, subir evidencia, aprobar transferencia, resolver conciliación y devolver.
- Aplicar autorización de sucursal y regla de acceso actual en cada operación.
- Claves de proveedor cifradas y context-bound por organización y cuenta. Nunca incluirlas en HTML, logs o error.
- Permitir a webhook únicamente operaciones de sistema estrictamente limitadas, después de validar firma.
- Aplicar límites de tasa, tamaño de adjunto, detección de malware, firma y protección replay.
- Mantener historial append-only de cambios y exportación de conciliación.

## Tests de aceptación requeridos

- Múltiples tenants con IDs coincidentes y lectura/escritura cruzada rechazada.
- Reservas simultáneas por el último artículo. Solo una debe confirmar stock.
- Webhook duplicado, fuera de orden, falso, con importe diferente o moneda equivocada.
- Timeout después de crear link y antes de guardar providerReference.
- Timeout después del pago antes de recibir webhook, y confirmación tardía.
- Replay con deliveryId y referencia distintos para la misma transacción.
- Expiración concurrente con pago exitoso y pago tardío después del vencimiento.
- Conversión pedido a venta de una sola vez aunque corran dos workers.
- Comprobante corrupto, demasiado grande, contenido hostil y usuario sin permiso.
- Reembolso parcial/total y contracargo con conciliación.
- Prueba sandbox documentada por proveedor antes de aprobación real.

## Dependencias de lanzamiento

La primera etapa solo debe comprometer dinero tras seleccionar proveedor y obtener autorización de negocio. La integración debería empezar después de acordar contrato, ambiente sandbox, fees, liquidación y propiedad de los fondos. Hasta entonces, POS presencial y pago manual registrado deben describirse como tales y no como un cobro integrado.
