# Operia Console · Tanda 04

## Problema operativo

El equipo de Operia necesita administrar contratación y soporte sin leer los datos comerciales privados de sus clientes.

## Datos, reglas y contrato

Roles de plataforma separados en PlatformOperator. PlatformTenantState suspende o reactiva conservando datos. PlatformFeatureFlag controla publicación por alcance. Las operaciones se verifican con TOTP y dejan trazas en PlatformSupportAudit. El resumen global cuenta empresas, solicitudes, tickets e ingreso mensual esperado de suscripciones vigentes.

| Ruta de plataforma | Operación |
| --- | --- |
| `GET /api/v1/platform/console/access` | Rol autorizado. |
| `POST /api/v1/platform/console/overview` | Resumen, directorio filtrado, bandejas y auditoría por rol. |
| `POST /api/v1/platform/console/tenants/state` | Suspender o reactivar con motivo. |
| `POST /api/v1/platform/console/requests/review` | Revisar solicitud según rol y estado esperado. |
| `POST /api/v1/platform/console/plans/publish` | Versión comercial nueva. |
| `POST /api/v1/platform/console/flags` | Pausar o restablecer una capacidad dentro de un alcance. |
| `POST /api/v1/platform/console/intelligence/quota` | Ajustar consultas al mes. |

## Estados visibles y aceptación

Consola presenta acceso denegado, solicitud de MFA, consulta, directorio vacío y cambios registrados. SQL verifica que el propietario común no administre plataforma, el directorio oculte ventas y datos sensibles, cambie el estado con auditoría y conserve contratos anteriores. Los cobros efectivos quedan pendientes de conciliación. La salud mostrada solo comprueba conectividad de API con la base.
