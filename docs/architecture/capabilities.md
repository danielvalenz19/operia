# Capacidades por empresa

`GET /access` informa disponibilidad de plataforma, inclusión en el plan, habilitación por la empresa y configuración operativa. Los permisos del miembro viajan por separado. La API verifica esas condiciones según el recurso. Las pantallas de configuración pueden abrir capacidades habilitadas cuya puesta en marcha todavía está pendiente.

| Capacidad | Estado y condición |
| --- | --- |
| POS e inventario | Base comercial obligatoria. Los permisos y las sucursales siguen vigentes. |
| Compras y reportes | Disponibles y activos inicialmente. El propietario puede desactivarlos. |
| Crédito comercial | Comparte clientes y obligaciones entre POS y Gasolineras. Requiere condiciones activas por cliente; límites y saldos se validan en el servidor. |
| Gastos operativos | Disponible para el propietario. Los gastos en efectivo requieren turno abierto de la sucursal y reducen el saldo esperado. No constituye contabilidad fiscal. |
| Gasolineras | Se ofrece automáticamente a las empresas con perfil de combustible o configuración anterior. Otras empresas pueden habilitarlo y luego configurarlo. La caja de combustible también exige el módulo activo. |
| CRM existente | En producción requiere Connect o Intelligence vigente. El alcance adicional del CRM depende de su documento propio. |
| Asistente | En producción requiere Intelligence vigente. Su disponibilidad operativa depende de la configuración del proveedor y de la empresa. |
| Preparación FEL | Depende de POS. La ficha fiscal y la conexión del proveedor se comprueban en el flujo fiscal. |
| Series/IMEI y variantes comerciales | Operativos en el alcance documentado: recepción, stock, selección/venta y traslado serializado; alta/edición, recepción y venta de variantes. La garantía posventa y una parte del inventario universal siguen pendientes. |
| Garantías, bodegas, cotizaciones, WhatsApp, paneles personalizados y ARM | Capacidades reservadas. La existencia de tablas o contratos parciales no habilita estos flujos. |

El plan efectivo de producción nace de una suscripción activada y vigente. El plan solicitado en Configuración es una preferencia. El modo local `LOCAL_DEMO` permite probar funciones con datos ficticios. `OPERIA_ENFORCE_LIVE_PLANS=true` reproduce la validación de plan en local.

El cambio se registra en `OrganizationCapability` con actor y fecha. Desactivar un módulo conserva sus registros y limita la operación desde la API. React usa el mismo contrato para agrupar navegación por área y ocultar opciones sin acceso. Crédito y gastos son capacidades del núcleo comercial, con permisos propios y alcance de sucursal, no una capacidad de plan adicional.

## Tandas 03 y 04

Analytics incluye paneles estándar. Los paneles personalizados y reportes programados requieren Connect o Intelligence en producción. Intelligence requiere proveedor, activación por empresa, permiso y cuota. Controles de plataforma pueden pausar una capacidad por alcance. Restablecer un control conserva las condiciones de licencia, activación y permisos. Ver [derechos de uso](../saas/entitlements.md).
