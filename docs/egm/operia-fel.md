# FEL de Operia

## Problema y reglas

Un ticket operativo necesita una identidad fiscal y una certificación verificable. La emisión de pruebas usa FACT, GTQ, bienes con IVA general incluido y receptor con NIT. El propietario confirma el tratamiento al preparar la venta. El ticket conserva su identidad y contabilidad original.

## Datos y contrato

`FiscalSetup` vincula un establecimiento a la sucursal y guarda credenciales cifradas y verificación por versión. `FiscalDocument` conserva el NUC, actor, receptor, total, referencia e identidad del certificador. PostgreSQL protege la fotografía fiscal y limita las transiciones. La API por empresa ofrece `GET /integrations/fel/documents`, `POST /integrations/fel/setup`, `POST /integrations/fel/setup/:branch/verify`, `POST /integrations/fel/documents`, `POST /integrations/fel/documents/:sale/certify` y `GET /integrations/fel/documents/:sale/artifacts/:format`.

## Estados y aceptación

El ticket permite crear el documento y Facturación FEL muestra Listo, En proceso, Certificado en sandbox, Rechazado o Pendiente de conciliación. Aceptación local: un documento por venta, suma exacta, un intento al proveedor ante solicitudes concurrentes y acceso a archivos limitado al propietario autorizado de la empresa. [Evidencia](../auditoria/tanda-05-resultados.md)
