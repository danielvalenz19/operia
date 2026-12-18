# Tanda 01 V2 · Línea base

Fecha de revisión en Guatemala · 7 de diciembre de 2026. Referencia inicial `5832636`, rama `codex/fundacion-local`. Este registro describe el punto de partida antes de modificar la aplicación.

## Evidencia de entrada

Revisados AGENTS, PRODUCT, DESIGN, README, entrega, fundación, despliegue, Gasolineras, maestro v1.0 y PRD ARM v1.0. Se inspeccionaron el esquema Prisma, las políticas y migraciones, contratos Zod, middleware de sesión y empresa, rutas operativas, pruebas y Compose. El PRD independiente de CRM que cita ARM no apareció en el repositorio ni en los archivos de Operia encontrados en Descargas. El alcance comprobado de CRM se limita al código, al registro EGM y a las referencias del maestro y ARM.

| Chequeo | Resultado inicial |
|---|---|
| `pnpm check` | Correcto. |
| `pnpm test` | 5 pruebas aprobadas. El adaptador PostgreSQL emite un aviso de uso concurrente de conexión. |
| `pnpm build` | Correcto. |
| `pnpm test:e2e` | 4 pruebas aprobadas con Chrome local. |
| `bash scripts/check-local-restore.sh` | Restauración verificada en base temporal. |
| `prisma migrate status` y configuración Compose de producción | 18 migraciones aplicadas. Compose pasó validación sintáctica. |
| `pnpm audit --json` | 1 alta en `effect` por Prisma y 2 moderadas en `minimatch` por una dependencia de exportación Excel. |

Las referencias de la auditoría inicial son [Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw), [minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249) y [minimatch, segundo aviso](https://github.com/advisories/GHSA-c859-jr93-m5j4).

## Inventario inicial

| Bloque | Estado | Evidencia o deuda |
|---|---|---|
| Identidad, sesiones, correo y MFA | IMPLEMENTED | Better Auth, recuperación y verificación por correo, e invitaciones. La consola de soporte exige TOTP. |
| Aislamiento por empresa | IMPLEMENTED | Contexto de membresía y empresa por transacción, RLS y claves compuestas en entidades principales. Los accesos privilegiados de plataforma usan procedimientos acotados. |
| RBAC y alcance por sucursal | PARTIAL | Tres roles operativos con decisiones repartidas en API y SQL. Una membresía habilitaba todas las sucursales de la empresa. |
| Perfil multisectorial y capacidades | PARTIAL | Tres sectores en configuración, módulos visibles por rol, activación específica de combustible y entitlements premium en rutas separadas. Falta una política común. |
| Catálogo y existencias | PARTIAL | Productos simples y por lotes, presentaciones y stock entero. Variantes, seriales, IMEI, garantías, unidades configurables y bodegas requieren ampliación. |
| Compras y proveedores | PARTIAL | Proveedor relacional y recepción comercial. Recepción de combustible con nombre libre de proveedor. |
| Clientes y crédito | PARTIAL | CRM y crédito de combustible en modelos separados. Venta POS sin enlace canónico. Las referencias históricas requieren conservación y revisión explícita de duplicados. |
| Gasolineras | IMPLEMENTED | Vigencias de precios, despachos, abonos, conciliación física manual o CSV y caja de estación. Automatización de instrumentos pendiente de protocolo y equipos. |
| POS, caja y reportes | IMPLEMENTED | FEFO, movimientos, idempotencia, devoluciones y varias cajas. Los modelos sectoriales contabilizan ventas y cobros por separado. |
| Eventos y auditoría | PARTIAL | Actividad persistente y cola SMTP transaccional. Faltan un catálogo de eventos del negocio y cobertura uniforme de cambios privilegiados. |
| Cotizaciones, WhatsApp y ARM | MISSING | CRM inicial y asistente de consulta existentes. Falta el flujo de atención completo. |
| FEL y verificación comercial de cobros | BLOCKED | Falta cuenta del certificador y cuenta real de Recurrente habilitada para el piloto. La preparación y las pruebas simuladas sí existen. |
| API pública equivalente a OpenAPI | PARTIAL | REST versionada, contratos compartidos y rutas documentadas por familia. Faltan reglas transversales uniformes. |
| Rutas retiradas | DEPRECATED | No se identificaron endpoints formalmente retirados. La entrada histórica de lotes sigue activa. |

## Riesgos y orden de trabajo

1. La aplicación debe resolver permisos y capacidades en el servidor. La navegación seguirá el mismo resultado de autorización.
2. Cualquier alcance por sucursal debe validarse en PostgreSQL, también en registros que se relacionan con una venta o movimiento.
3. Conservar el histórico de precios y referencias. No inferir equivalencia de clientes o proveedores por nombre.
4. Revisar actualizaciones de dependencias dentro de la misma línea compatible. Mantener los bloqueos existentes al trabajar con inventario y combustible.
5. Verificar políticas directamente con `operia_app`. El Compose de producción prepara la separación de credenciales. La existencia de respaldos cifrados externos y los secretos del entorno real siguen sujetos a la puesta en marcha.
