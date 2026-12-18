# EGM · Gasolineras

## Alcance del piloto

La persona administradora activa Gasolineras por empresa. Puede agregar estaciones y habilitar el crédito cuando la operación lo necesite. El piloto usa captura manual de despachos y abonos. El primer objetivo es aplicar el precio vigente y poder reconstruir cuánto pagó o debe cada cliente.

## Decisiones

- El precio se guarda en centavos de quetzal por galón, por estación y tipo de combustible. Se puede programar para hoy o una fecha futura. Se aplica el último precio de la fecha efectiva más reciente hasta el día actual de Guatemala. Una corrección para el mismo día agrega una revisión. El despacho sigue vinculado a la revisión que usó.
- El API confirma que la pantalla todavía muestra el precio vigente antes de registrar un despacho. El descuento del piloto se ingresa en quetzales por galón. La cantidad admite hasta tres decimales. El servidor redondea importe bruto y descuento a centavos antes de calcular el total.
- Los despachos al contado quedan sin saldo. Un despacho a crédito conserva el cliente, el vencimiento y su saldo. Los abonos se asignan a un despacho y se muestran en el estado de cuenta. Desactivar el crédito impide nuevos despachos a crédito y conserva la cobranza del saldo pendiente.
- Tanda 02 enlaza el perfil legado `FuelCustomer` con `Customer` y migra despachos y pagos históricos a `CreditObligation`, `CreditPayment` y `CreditApplication`. Los nuevos despachos Fuel crean la obligación compartida; se conserva el pago Fuel de compatibilidad para los estados de cuenta existentes. La pantalla común de crédito puede consultar y cobrar el saldo de ambos sectores sin contar dos veces el efectivo.
- Las entradas guardan los galones recibidos, la fecha, el proveedor y, si están disponibles, la referencia y el costo de compra. Por estación, fecha y combustible se muestran los galones recibidos y despachados registrados. El cierre físico diario captura las lecturas manuales de tanques y surtidores por combustible y estación.
- PostgreSQL aísla las tablas por empresa y permite acceso a sus administradores. Las escrituras de combustible se serializan por empresa para que dos despachos o abonos simultáneos respeten los límites y saldos. Cada intento de despacho o abono conserva un identificador para evitar duplicados.

## Conciliación física

El cierre calcula la diferencia de tanques como lectura final menos (lectura inicial + recepciones − volumen medido en surtidores). La diferencia del surtidor compara el volumen medido con los despachos registrados. Las lecturas se ingresan en galones con hasta tres decimales. Se guarda una revisión por estación, combustible y día de Guatemala, con actor y motivo obligatorio para diferencias o correcciones. Si cambian las recepciones o los despachos, la pantalla señala que el cierre requiere revisión. El cierre guarda los valores vigentes y no ajusta movimientos ni saldos por sí solo.

## Aceptación

Registrar dos despachos de diez galones con precios de Q30 y Q32 por galón. Verificar que tras un abono de Q200 el saldo combinado sea Q420 y que el primer despacho conserve Q30 por galón. Comprobar una fecha programada, una estación distinta y un acceso cruzado entre empresas. Verificar que Inventario siga funcionando. Cerrar con 100 gal iniciales, 500.125 recibidos y 20 despachados y medidos. Los tanques deben cerrar en 580.125 gal y ambas diferencias deben ser cero. Repetir el mismo intento y comprobar que no crea otra revisión.

## Caja de estación

Cada estación tiene una caja de efectivo inicial y el administrador puede agregar más. Cada caja tiene un turno abierto como máximo. Después de operar el primer turno de la estación, los nuevos despachos al contado y abonos en efectivo requieren una caja de esa misma estación con turno abierto. Tarjeta y transferencia se registran por separado. Los despachos a crédito solo suman al efectivo cuando se recibe un abono en efectivo. Los movimientos y el cierre se guardan en el mismo libro de caja del POS, en cajas distintas de las de venta minorista.

Como aceptación, abrir con Q100 y registrar Q32 de contado más un abono de Q200. El esperado es Q332. La caja debe cerrar sin diferencia al contar Q332.

## Importación de lecturas

El formulario de conciliación acepta un CSV por estación, día y combustible, con encabezados `tipo,equipo,inicial,final`. El tipo es `tanque` o `surtidor`. Las lecturas usan galones y hasta tres decimales. La aplicación carga una vista editable antes de guardar la revisión. Las lecturas directas de instrumentos requieren conocer fabricante, modelo y conexión disponibles.

## Siguiente alcance

Quedan para el piloto la captura directa de instrumentos, la facturación FEL, los reportes tributarios y la validación de medición y tolerancias con cada establecimiento. El registro es manual; no hay conexión automática a surtidores. El panel común de cuentas por cobrar no reemplaza el cierre físico ni el reporte especializado Fuel. Antes de usar FEL se debe validar el régimen, el documento, el tratamiento de descuentos y reglas vigentes con el contador y certificador.
