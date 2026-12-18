# Clientes y proveedores comunes

`Customer` es la identidad comercial por empresa. Conserva tipo de persona, nombre, razón social, NIT, contacto, estado y las referencias que ya usa CRM. `FuelCustomer` añade límites y condiciones de crédito. `RetailSale.customerId` admite una relación opcional. Las claves compuestas validan que todas las referencias pertenezcan a la misma empresa.

Al agregar una cuenta de combustible, la API admite seleccionar un cliente existente o crear la identidad comercial y su extensión en la misma transacción. Las cuentas de combustible anteriores mantienen su propio identificador y sus referencias de despachos, cobros y estados de cuenta. El propietario puede asociar explícitamente una cuenta anterior sin cliente vinculado. El vínculo es único por empresa. Las coincidencias de nombre o NIT requieren revisión humana antes de enlazar. La API aún carece de búsqueda de duplicados y de una operación de fusión reversible.

`Supplier` sirve a las órdenes y recepciones de compras. Admite personas y empresas, identificación y datos de contacto existentes, estado y plazo de pago. Una recepción de combustible puede enlazar al proveedor común y conserva el nombre utilizado en el documento. Las recepciones anteriores se conservan con su texto original. La asociación prefija el historial posterior sin inferir una identidad de un nombre libre.

La selección de identidades enlazadas es contractual en esta entrega. Los formularios de todos los flujos, las direcciones múltiples, los contactos asociados, las referencias de vehículos y el historial unificado requieren trabajo adicional. Se conserva el historial transaccional de cada módulo.
