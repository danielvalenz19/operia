# Planes y precios

| Plan | Precio inicial mensual | Funciones habilitadas según contrato |
| --- | --- | --- |
| Comercial | Q300 | Núcleo operativo y paneles estándar. |
| Connect | Q450 | Comercial, CRM inicial, paneles y reportes programados. |
| Intelligence | Q600 | Connect e interpretación de Analytics con cuota por empresa. |

La implementación asistida prevista cuesta Q4,500 una sola vez y se solicita por separado. El autoservicio no inicia ese cobro. Las integraciones pendientes conservan esa identificación. El proveedor se valida en Tanda 05 antes de comercializar cobros reales.

`GET /api/v1/plans` publica las últimas versiones. Administración y Contratos pueden publicar una nueva versión con MFA, motivo y versión esperada. El checkout real existente conserva versión, precio y límite de sucursales de su contratación. Los precios de una suscripción anterior se mantienen. No se cambiaron precios iniciales en esta entrega.
