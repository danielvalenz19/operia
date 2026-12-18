# Tanda 04 · SaaS y Console

La entrega incorpora sitio comercial público, seis páginas sectoriales, solicitud de demo consentida, onboarding persistente, personalización del comprobante interno, portal de suscripción y consumo, y consola global separada de la membresía. Los precios del catálogo base conservan el brief.

| Flujo | Evidencia de implementación |
| --- | --- |
| Registro y alta | Better Auth y Mailpit reutilizados, creación idempotente de empresa, dueño, sucursal, perfil y avance. |
| Onboarding | Cuatro pasos con versión, elección de sector, capacidades, plan solicitado, marca y lista de preparación. |
| Contratación | Catálogo versionado en GTQ, precio y límite capturados por contratación, historial de estado y solicitudes para plan, integración o servicio. |
| Aislamiento | Suscripción, onboarding y solicitudes por empresa y propietario. Consola con rol global, correo verificado y TOTP. SQL de consola devuelve metadatos y comprueba autorización. |
| Operación | Directorio paginado, salud de base en el momento de consulta, resumen de MRR esperado y solicitudes. Suspensión, controles y versiones auditados. |
| Consumo | Miembros, sucursales, cajas, paneles, solicitudes de IA y tokens. Permite cambiar la cuota desde consola. |

## Límites

La confirmación comercial de cobros, facturación y conciliación real pertenece a Tanda 05. Los ingresos efectivamente cobrados quedan sin total confirmado en consola. Solicitudes de integración o plan pasan por revisión; su aprobación no activa proveedores ni cambia una suscripción. No se habilitaron cobros ni credenciales nuevas.

Faltan contabilización de ingresos de implementación, ventanas de gracia y prorrateo, límites de otros recursos, gestión completa de empleados y bodegas, credenciales empresariales cifradas, envío automático de avisos de cuota, notificaciones configurables, acceso excepcional de soporte, portabilidad masiva y monitoreo de colas y respaldos. El despliegue de producción no se validó.

[Configuración inicial](../saas/onboarding.md) · [Suscripciones](../saas/subscriptions.md) · [Seguridad](../saas/platform-security.md) · [Consola](../egm/operia-console.md)


## Verificación

La suite completa pasó 7 pruebas de API y 5 de navegador. La prueba de consola bajo el rol `operia_app` verificó metadatos, rechazo al dueño común, suspensión con auditoría, revisión de solicitud, plan versionado sin cambiar precios previos, control de publicación y cambio de cuota sin conceder acceso a IA. El script revirtió sus registros ficticios. La compilación de producción pasó y Prisma informó 40 migraciones al día.

El formulario público, el onboarding reanudable, la consulta de sesiones y el rechazo de consola se recorrieron en Chromium. La pasarela real no recibió solicitudes de cobro durante las pruebas.

[Landing escritorio](tanda-04-evidencia/commercial-desktop.png) · [Landing móvil](tanda-04-evidencia/commercial-mobile.png) · [Configuración inicial](tanda-04-evidencia/onboarding-desktop.png)
