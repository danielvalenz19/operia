# Créditos y cobranzas · Tanda 02

**Estado:** libro compartido implementado para POS y Fuel; saldo a favor, ajustes manuales y reversión de abonos pendientes.

## Problema operativo

La empresa requiere una sola cartera por cliente aunque la deuda nazca en POS o Fuel. Los límites deben protegerse bajo concurrencia y un abono debe afectar caja solo una vez.

## Reglas

- Cada cliente tiene límite, plazo, bloqueo y notas; el límite suma las obligaciones abiertas de todos los sectores y sucursales.
- Una obligación identifica sucursal y venta minorista o despacho Fuel, importe, emisión y vencimiento.
- Los abonos se aplican al vencimiento más próximo. El contrato permite aplicaciones explícitas a varias obligaciones, con suma exacta.
- Abono en efectivo requiere turno abierto; se crea un único movimiento de caja. Cobrar deuda Fuel crea también el asiento de compatibilidad en Fuel sin contar dos veces el efectivo.
- Los límites y pagos usan transacción e idempotencia; el agregado de uso global está expuesto mediante función PostgreSQL con permiso de membresía y no expone el detalle de otras sucursales.
- Las devoluciones reducen primero la parte aún pendiente de la obligación; el reembolso sobrante usa el medio original compatible.

## Datos y API

La migración `202612080001_shared_credit_ledger` añade `CreditObligation`, `CreditPayment`, `CreditApplication` y condiciones a `Customer`. `202612080002_credit_utilization` instala `operia_credit_used`; la migración mantiene el historial de deuda y pagos de Fuel.

Rutas: `GET /operations/credit`, `GET /operations/credit/customers`, `POST /operations/credit/customers`, `POST /operations/credit/terms`, `GET /operations/credit/statement/:customerId` y `POST /operations/credit/payments`. Contratos: `packages/contracts/src/credit.ts`.

## Estados visibles

Cartera pendiente, vencida, vigente, antigüedad 1–30, 31–60, 61–90 y más de 90 días; crédito disponible, cliente bloqueado; estado de cuenta, obligaciones y abonos; el panel indica si hace falta abrir caja para efectivo.

## Criterios de aceptación

- Una venta a crédito de Q1,000 conserva Q1,000 como venta.
- Un abono de Q400 produce saldo Q600 y aumenta caja únicamente Q400.
- El mismo identificador de abono no vuelve a aplicarse; un sobrepago responde conflicto.
- Dos ventas concurrentes que compiten por el último saldo de crédito producen como máximo una operación válida.
- Un cajero limitado a una sucursal no ve obligaciones de otra, pero el control agregado impide superar el límite global.

## Límites

El abono se autoaplica por vencimiento en la interfaz; las asignaciones explícitas existen en el API, pero aún no tienen editor visual. No hay anticipos, saldo positivo del cliente, ajustes manuales ni reversión de pago, estados de cuenta PDF o exportación XLSX. CSV de cartera incluye hasta 50,000 filas por petición y protege fórmulas.
