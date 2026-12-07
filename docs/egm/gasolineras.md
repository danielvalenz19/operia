# EGM · Gasolineras

## Alcance del piloto

La persona administradora activa Gasolineras por empresa. Puede agregar estaciones y habilitar el crédito cuando la operación lo necesite. El piloto usa captura manual de despachos y abonos. El primer objetivo es aplicar el precio vigente y poder reconstruir cuánto pagó o debe cada cliente.

## Decisiones

- El precio se guarda en centavos de quetzal por galón, por estación y tipo de combustible. Se puede programar para hoy o una fecha futura. Se aplica el último precio de la fecha efectiva más reciente hasta el día actual de Guatemala. Una corrección para el mismo día agrega una revisión. El despacho sigue vinculado a la revisión que usó.
- El API confirma que la pantalla todavía muestra el precio vigente antes de registrar un despacho. El descuento del piloto se ingresa en quetzales por galón. La cantidad admite hasta tres decimales. El servidor redondea importe bruto y descuento a centavos antes de calcular el total.
- Los despachos al contado quedan sin saldo. Un despacho a crédito conserva el cliente, el vencimiento y su saldo. Los abonos se asignan a un despacho y se muestran en el estado de cuenta. Desactivar el crédito impide nuevos despachos a crédito y conserva la cobranza del saldo pendiente.
- Las entradas guardan los galones recibidos, la fecha, el proveedor y, si están disponibles, la referencia y el costo de compra. Por estación, fecha y combustible se muestran los galones recibidos y despachados registrados. La conciliación de existencias físicas requiere lecturas de tanques.
- PostgreSQL aísla las tablas por empresa y permite acceso a sus administradores. Las escrituras de combustible se serializan por empresa para que dos despachos o abonos simultáneos respeten los límites y saldos. Cada intento de despacho o abono conserva un identificador para evitar duplicados.

## Aceptación

Registrar dos despachos de diez galones con precios de Q30 y Q32 por galón. Verificar que tras un abono de Q200 el saldo combinado sea Q420 y que el primer despacho conserve Q30 por galón. Comprobar una fecha programada, una estación distinta y un acceso cruzado entre empresas. Verificar que Inventario siga funcionando.

## Siguiente alcance

Conciliación física de tanques y lecturas de surtidor, cierre de caja por turno, importación desde otros sistemas, conectores de surtidores, facturación FEL y reportes tributarios dependen de la operación y del piloto. Antes de usar FEL se debe validar el régimen, el documento, el tratamiento de descuentos y reglas vigentes con el contador y certificador.
