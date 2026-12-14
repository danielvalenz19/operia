# Cuadrevo · Guía técnica interna

## Arquitectura y entorno

| Ruta | Responsabilidad |
| --- | --- |
| `apps/web` | Next.js 16 con App Router, React 19, TypeScript, componentes operativos y rewrites de API al mismo origen |
| `apps/api` | Express 5, Better Auth, acceso a datos vía Prisma, reglas de recursos y procesos de correo, Analytics y ARM |
| `apps/mobile` | Expo 55 y React Native, cliente nativo conectado al mismo API |
| `packages/contracts` | Tipos, catálogos de capacidades y validaciones compartidas entre clientes y servidor |
| `packages/database` | Prisma 7 con adaptador PostgreSQL, migraciones SQL y transacciones con contexto de empresa |
| `infra`, `compose*.yaml` | PostgreSQL 17, buzón local Mailpit y definición del entorno de despliegue |
| `app/ayuda` dentro de web | Documentación pública de sólo lectura, con tipos, artículos y recursos locales |

Con Node 24, pnpm 11.25, Docker con Compose y Chromium Playwright instalados, ejecutá desde el directorio raíz:

```sh
pnpm install --frozen-lockfile
pnpm local:init
pnpm db:up
pnpm db:migrate
pnpm db:generate
pnpm dev
```

Abrí el puerto web 3000 y comprobá `/api/v1/health`. El API local escucha en el puerto 4000 y Compose publica PostgreSQL y Mailpit solo en loopback. El registro de demostración debe hacerse con una dirección ficticia bajo un dominio de prueba. Los correos locales pueden comprobarse en Mailpit en el puerto 8025. El cliente móvil se inicia con `pnpm --filter @operia/mobile start`. Revisá su configuración de origen y la conexión desde el dispositivo antes de usar una sesión.

## Variables y gestión de secretos

- Base de datos. `DATABASE_URL` corresponde a la conexión de migración y mantenimiento. `APP_DATABASE_URL` usa el rol operacional limitado. `POSTGRES_PORT`, `POSTGRES_PASSWORD` y `OPERIA_APP_PASSWORD` aprovisionan el entorno local.
- Sesión y red. `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `API_HOST`, `API_PORT`, `OPERIA_API_URL` y la política `OPERIA_REQUIRE_VERIFIED_EMAIL` deben ser coherentes con el dominio y TLS del entorno.
- Correo. `OPERIA_SMTP_HOST`, `OPERIA_SMTP_PORT`, `OPERIA_SMTP_SECURE`, `OPERIA_SMTP_USER`, `OPERIA_SMTP_PASSWORD` y `OPERIA_MAIL_FROM` pertenecen al proveedor del entorno.
- Proveedores. Los nombres vigentes se comprueban en `compose.production.yaml`, `apps/api/src/pilot.ts` y los adaptadores de cada integración. `OPERIA_PROVIDER_MASTER_KEY` protege credenciales de proveedor que se guardan asociadas a una empresa. La IA requiere su organización, modelo y clave según configuración. Evitá copiar credenciales o configuración efectiva a informes y capturas.
- Ayuda. `HELP_ORIGIN` selecciona una instancia para capturas, pruebas y PDF. `CUADREVO_HELP_SUPPORT_EMAIL` es opcional y se incorpora al manual al renderizarlo. Si falta, se muestra la ruta del módulo Soporte.

## Modelo y relaciones

```mermaid
erDiagram
    User ||--o{ Membership : integra
    Organization ||--o{ Membership : agrupa
    Membership ||--o{ MembershipBranch : restringe
    Organization ||--o{ Branch : opera
    Branch ||--o{ Lot : mantiene
    Product ||--o{ Lot : identifica
    Product ||--o{ ProductVariant : distingue
    Lot ||--o{ StockMovement : registra
    PurchaseReceipt ||--o{ PurchaseItem : contiene
    CashRegister ||--o{ CashShift : abre
    RetailSale ||--o{ SaleLine : contiene
    Customer ||--o{ CreditObligation : adeuda
    CreditObligation ||--o{ CreditApplication : recibe
    CreditPayment ||--o{ CreditApplication : aplica
```

`schema.prisma` y las migraciones son las fuentes del modelo. El inventario hace seguimiento de lotes y movimientos, con registros de disponibilidad por variante o unidad serializada cuando corresponde. Las operaciones de combustible conservan volumen, estación y precio aplicado. El libro de crédito comparte obligaciones y abonos de POS y Gasolineras. Console se apoya en un operador de plataforma, separado de la membresía operativa.

## Contratos, identidad y aislamiento

Next reenvía `/api/*` al API. Better Auth controla `/api/auth/*`. La raíz empresarial `/api/v1/organizations/:slug` monta inventario, `/operations` y `/fuel`. Console y Soporte de plataforma tienen sus propios grupos de rutas. Los planes y solicitudes de demo tienen proyecciones públicas específicas. Las cotizaciones públicas se resuelven por un token con expiración o revocación. El [inventario de código](inventario.json) conserva archivos y rutas declaradas, incluyendo rutas relativas a routers.

Las solicitudes privadas validan sesión, perfil piloto y pertenencia a la empresa. Las mutaciones aplican controles de origen. `core-policy.ts` evalúa permiso, capacidad, plan y alcance de empresa cuando corresponde. Las transacciones de negocio asignan contexto para que las políticas SQL delimiten las filas por empresa y sucursal. Las transacciones operaciones aplican bloqueos y claves de operación en acciones que necesitan proteger la repetición. Console y soporte de plataforma verifican el rol correspondiente y MFA. Referencias operativas. [Core](../architecture/core.md) · [Permisos](../security/permissions.md) · [Aislamiento](../security/tenancy.md).

## Integraciones y automatización

Las colas de reportes programados y ARM dependen de sus workers y capacidades. Mailpit apoya el ensayo local de verificación, invitaciones y comprobantes. Digifact requiere establecimiento sandbox verificado para certificar pruebas. Recurrente registra eventos verificados y el estado de suscripción. Los webhooks de Meta verifican firma y asociación de número, y la bandeja aplica ventana, consentimiento y asignación. Intel y ARM tienen cuotas, configuraciones y fuentes autorizadas. El perfil de piloto web reduce las capacidades disponibles. [Matriz del piloto](../egm/piloto-web.md) · [Integraciones](../saas/integrations.md) · [Credenciales](../security/provider-credentials.md).

## Pruebas y actualización

- `pnpm check` verifica tipos. `pnpm test` usa la base de datos de prueba para API, aislamiento, inventario, crédito, Fuel y proveedores simulados. `pnpm test:e2e` ejecuta recorridos con Chromium.
- `pnpm build` compila la aplicación web. `pnpm --filter @operia/mobile export:native` genera paquetes Expo de validación. Confirmá compatibilidad y permisos en dispositivos físicos antes de la publicación móvil.
- Prepará y comprobá las migraciones primero en un entorno restaurado. Revisá que el rol de aplicación siga restringido, que el catálogo de capacidades sea compatible y que la sonda de disponibilidad responda. Ejecutá los flujos de negocio con datos de prueba y registra incidencias.
- Los procedimientos de entrega, reversión y entornos se mantienen en el repositorio. [Despliegue](../despliegue.md) · [Arquitectura de despliegue](../deployment/architecture.md) · [CI/CD](../deployment/ci-cd.md) · [Reversión](../deployment/rollback.md).

## Respaldo, observabilidad y recuperación

Verificá el proceso en `/api/v1/health/live` y la disponibilidad de base en `/api/v1/health`. Conservá el ID de solicitud en incidencias, y registrá las operaciones de correo, reportes y proveedores según el entorno. La sonda de piloto comprueba HTTPS, disponibilidad y antigüedad de copias. Para recuperar, suspendé escrituras de acuerdo con el incidente, seleccioná la última copia verificada y ensayá en un proyecto aislado. Comprobá migraciones, alcance de acceso, inventario, ventas, cartera y colas antes de cambiar tráfico. Los scripts de restauración de prueba crean una base temporal y no hacen el cambio a producción. [Respaldos](../operations/backups.md) · [Recuperación](../operations/disaster-recovery.md) · [Monitoreo](../operations/monitoring.md) · [Incidentes](../operations/incidents.md).

## Administración de plataforma

Ingresá a `/consola` con una cuenta de operador autorizada, correo verificado y MFA. El directorio se usa para identificar el entorno y el estado de la empresa. Su proyección se limita a metadatos. Confirmá la organización antes de ejecutar una acción y conservá su referencia para el registro administrativo.

| Tarea | Ruta operativa y control |
| --- | --- |
| Revisar empresas | Console → Organizaciones. El directorio está disponible para perfiles de plataforma ADMIN, SUPPORT o BILLING. |
| Suspender o reactivar | Console → Organizaciones → Suspender o Reactivar la empresa. Solo ADMIN. Confirmá identidad, empresa y motivo antes de guardar. |
| Ajustar cuota de IA | Console → Organizaciones → Cuota IA. Solo ADMIN. Verificá el ámbito de empresa y el límite resultante. |
| Publicar versión de plan | Console → Versiones comerciales vigentes → Publicar versión del plan. ADMIN o BILLING. Revisá la vigencia antes de confirmar. |
| Revisar solicitudes | Console → Solicitudes comerciales y de integración. BILLING da seguimiento a solicitudes comerciales y SUPPORT revisa las de su alcance. |
| Ajustar controles | Console → Publicación de capacidades → Actualizar control. Solo ADMIN. Confirmá el ámbito de empresa, industria o plan antes de guardar. |
| Consultar actividad | Console → Actividad administrativa reciente. Solo ADMIN. Contrastá el motivo y el resultado con la solicitud de trabajo. |
| Atender soporte interno | Abrí Bandeja de soporte desde Console con identidad autorizada y MFA. Revisá prioridad y referencia antes de clasificar el caso. |

La API registra cambios e intentos de soporte. La documentación de aprovisionamiento, alcance y aislamiento se mantiene en el repositorio interno. [Seguridad de plataforma](../saas/platform-security.md) · [Soporte empresarial](../saas/support.md)
