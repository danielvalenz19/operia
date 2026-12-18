# Datasets operativos

| Dataset expuesto | Fuentes y alcance |
| --- | --- |
| SALES | RetailSale, RetailReturn, FuelDispatch y FuelPrice, con canal explícito. |
| SALE_ITEMS | SaleLine y SaleAllocation para rankings brutos y costos aplicados al vender. |
| INVENTORY / PHARMACY_BATCHES | Lot y Product para valorización conocida, mínimos, vencimientos y cuarentena. Es una lectura actual. |
| SERIALIZED_INVENTORY | SerializedItem para unidades disponibles y costo individual conocido. |
| PRODUCT_VARIANTS | Agrupación de líneas POS con variante histórica. |
| ACCOUNTS_RECEIVABLE | CreditObligation, CreditApplication, CreditPayment y ajustes por RetailReturn al corte. |
| COLLECTIONS | CreditPayment, una vez por abono. |
| CASH | CashShift y CashRegister para cierres y diferencias por canal. |
| EXPENSES | OperationalExpense por fecha de negocio y sucursal. |
| FUEL_DISPATCHES | FuelDispatch y FuelPrice para monto, precio histórico, descuento, galones y tipo. |

El reporte operativo de Tanda 02 cubre recepciones. No hay consultas generales de compras, proveedores, movimientos, garantías, CRM, ARM ni conciliación y existencias Fuel dentro de Analytics. Sus rutas operativas conservan sus fuentes. Los datos de garantías y bodegas requieren que se complete su flujo transaccional.
