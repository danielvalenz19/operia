# Trazabilidad de salida

| Área | Evidencia de QA | Estado |
| --- | --- | --- |
| Identidad, aislamiento y caja | `core.test.ts`, `foundation.test.ts`, `operations.test.ts`, Playwright y restauración temporal | Verificado localmente |
| Facturación y proveedores | `commercial.test.ts`, `operations.test.ts` y auditorías 05 a 07 | Contratos simulados. Pilotos externos pendientes |
| ARM supervisado | `arm.test.ts` y `arm.spec.ts` | Alcance local con cola y aprobación |
| Móvil | Verificación TypeScript y exportación Metro Android e iOS | Builds nativos, dispositivos y tiendas pendientes |
| Backups, disponibilidad y carga | Restore, sondas y medición de lectura de loopback | Escenario local. SLA productivo pendiente |
| Privacidad legal, TLS y operación | [Lista de salida](../pilots/release-checklist.md) | Validación sobre el entorno del piloto pendiente |
