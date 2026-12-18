# Tratamiento tributario de la prueba FEL

El flujo implementado genera FACT en GTQ para bienes con IVA general incluido. La factura parte de número de unidades, precio histórico en centavos, descuento registrado y total del ticket. Distribuye el descuento por proporción acumulada, calcula IVA como 12/112 del importe neto de cada línea con enteros y emite seis decimales en NUC. Verifica el total contra caja antes de guardar el documento. [Referencia NUC para Guatemala](https://documentacion.digifact.com/gt/nuc/json)

El propietario confirma la clasificación de todos los artículos. Quedan por integrar reglas por producto y régimen, exenciones, crédito fiscal especial, despacho de combustibles, servicios, CF, CUI y la revisión tributaria del piloto antes de cualquier emisión real.
