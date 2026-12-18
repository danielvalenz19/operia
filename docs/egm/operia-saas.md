# Operia SaaS · Tanda 04

## Problema operativo

Un comercio debe crear y preparar su empresa, conocer su contratación y pedir ayuda sin depender de un alta técnica manual.

## Datos, reglas y contrato

`WorkspaceOnboarding` guarda progreso, versión y marca de comprobante en la empresa. `SaasPlanVersion` define el catálogo público versionado. `SaasSubscriptionHistory` conserva transiciones observadas. `SaasRequest` separa las solicitudes de contratación y de integración del estado efectivo. `SaasDemoLead` captura solicitudes públicas consentidas.

- `GET /api/v1/plans` y `POST /api/v1/demo-requests` sirven la landing y seis páginas sectoriales.
- `GET/POST /operations/saas/onboarding` consulta y guarda los pasos.
- `GET /operations/saas/subscription` consulta contrato, consumo e historial.
- `POST /operations/saas/requests` registra una solicitud con identificador de reintento.

## Estados visibles y aceptación

La landing muestra envío, recepción y error. El onboarding recupera el último paso guardado. Suscripción distingue preferencia, contrato y estado del proveedor. La prueba verifica alta repetible, avance guardado, solicitud duplicada y acceso a consola denegado al titular. La prueba de navegador recorre la demo, registro y solicitud de FEL. Ver [documentación de onboarding](../saas/onboarding.md).
