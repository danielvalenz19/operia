# Permisos y autenticación

| Rol operativo | Acceso actual |
| --- | --- |
| `OWNER` | Administra su empresa, miembros, capacidades, crédito y gastos operativos. Puede consultar reportes y crear gastos en la sucursal autorizada. |
| `STOCK_MANAGER` | Accede a catálogo, precios, inventario, compras, clientes y lectura de cartera. No edita condiciones de crédito ni registra cobros. |
| `CASHIER` | Accede a POS, caja, lectura de cartera y abonos. No cambia precios, condiciones de crédito ni registra gastos; carece de permiso para aprobar devoluciones y arqueos con diferencia. |

La matriz de `apps/api/src/core-policy.ts` aplica permisos por recurso y método con los controles existentes de cada módulo. Solo el propietario administra asignaciones. La función SQL de asignación valida la membresía del actor, impide restringir al propietario y rechaza sucursales ajenas. El rol operativo tampoco tiene permisos para modificar directamente el rol de su membresía. Los roles ADMIN, BRANCH_MANAGER, PURCHASE_MANAGER, SALES_AGENT, CREDIT_MANAGER, ACCOUNTANT, AUDITOR, FUEL_OPERATOR, STATION_MANAGER y SUPPORT_AGENT requieren permisos operativos y políticas SQL propias antes de entrar en servicio.

Better Auth gestiona verificación de correo, recuperación, sesiones y TOTP. Las invitaciones requieren el correo verificado, expiran y se consumen una vez. Los cambios REST comprueban el origen permitido. El endpoint interno de soporte exige identidad autorizada y TOTP y registra intentos. Para producción se requiere HTTPS, gestión de secretos y verificación del despliegue con sus dominios efectivos. Queda pendiente validar límites de frecuencia sostenidos sobre el perímetro productivo y completar cobertura sobre revocación de sesiones y políticas reforzadas por rol.

## Crédito y finanzas operativas

Los registros de `CreditObligation`, `CreditPayment`, `CreditApplication` y `OperationalExpense` tienen RLS forzado por empresa y sucursal. Los abonos de caja requieren una caja abierta de la misma sucursal y generan un solo movimiento efectivo. Los gastos operativos solo los registra el propietario; efectivo descuenta caja en la misma transacción.

`operia_credit_used(organization_id, customer_id)` es una función `SECURITY DEFINER` de PostgreSQL que retorna solo el total utilizado del cliente. Comprueba la empresa de la sesión y la membresía; la usan el POS y el dashboard para que un cajero con acceso limitado no eluda el límite global ni lea el detalle de otra sucursal. El resto del estado de cuenta sigue sujeto a las políticas de sucursal. Se verificó en `apps/api/test/core.test.ts` que el límite global se respeta y las obligaciones ajenas no se enumeran.

## Series, IMEI y variantes

La lectura de `/operations/serialized-items` requiere `inventory.read`; su consulta también exige la sucursal autorizada en API y SQL. `SerializedItem` usa RLS por empresa y sucursal. Compras, ajustes y traslados escriben con permiso operativo de inventario; la escritura de variantes requiere `products.update` y acceso de empresa. El checkout añade una política SQL estrecha para cajeros: solo puede cambiar una unidad disponible de una sucursal permitida a `SOLD` y enlazar su línea de venta cuando el contexto de la transacción marca `operia.checkout=yes`. No concede permisos para alterar el IMEI ni las relaciones históricas.

La prueba Core crea unidades ficticias en dos sucursales, comprueba que el cajero solo ve las de la autorizada, vende una unidad desde la caja y vuelve a comprobar el alcance SQL. La suite de operaciones cubre conflicto ante venta simultánea del mismo IMEI, traslado y estado posterior a devolución.

## Analytics, SaaS y plataforma

| Acción | Permiso y alcance |
| --- | --- |
| Analytics y exportaciones | OWNER con Analytics habilitado, sucursales visibles bajo RLS. |
| Paneles y reportes programados | OWNER con derecho de paneles personalizados. En producción requiere Connect o Intelligence. |
| Intelligence | OWNER con Intelligence, activación por empresa y cuota disponible. Solo lectura de los agregados autorizados. |
| Onboarding, suscripción y solicitudes | OWNER de la organización. La suspensión mantiene acceso a recuperación por Suscripción y Soporte. |
| Directorio de consola | ADMIN, SUPPORT o BILLING de plataforma, correo verificado y MFA. Solo metadatos. |
| Planes, revisión, suspensión y controles | MFA y rol de plataforma según acción. ADMIN y BILLING publican versiones; ADMIN suspende, gestiona controles y ajusta cuota. SUPPORT revisa integraciones y BILLING solicitudes comerciales. |

[Seguridad de consola](../saas/platform-security.md) y [seguridad de Analytics](../analytics/security.md) describen las verificaciones y límites.

## FEL, cotizaciones y WhatsApp

| Acción | Permiso y alcance |
| --- | --- |
| Configuración, certificación y archivos FEL | `OWNER` de la empresa con FEL activo. RLS protege los registros por empresa y la configuración pertenece a una sucursal. |
| Perfil y cotizaciones | `OWNER` con CRM habilitado y con Cotizaciones para emitir y convertir. Cotizaciones y CRM requieren Connect o Intelligence en producción. |
| Enlace público de cotización | Token aleatorio vigente. La proyección autorizada incluye artículos e importes. La revocación, suspensión y expiración bloquean el acceso. |
| WhatsApp | `OWNER` con WhatsApp y CRM activos. La asignación restringe quién puede responder. La configuración y el contenido residen en la empresa. |
| Webhooks | Recurrente verifica Svix. Meta verifica el HMAC del cuerpo original y la asociación WABA-número. La base deduplica los eventos aceptados. |

La prueba comercial comprueba el acceso cruzado a PDF fiscal y conversaciones con empresas ficticias. [Credenciales](provider-credentials.md)

## ARM y Mobile

ARM exige `OWNER` sin restricción de sucursal y derecho al módulo. Cada versión del agente limita las sucursales de consulta. La aprobación comercial verifica `QUOTATIONS` y la versión actual de la conversación. El cliente Expo identifica la sesión mediante la cookie de Better Auth, que valida el API de igual forma que en web. Las mutaciones mantienen la comprobación del origen web permitido.

## Piloto web

| Acción | Permiso y alcance |
| --- | --- |
| Alta e invitación | Correo incluido en `OPERIA_WEB_PILOT_EMAILS`. La invitación además requiere el permiso de administración de empresa. |
| Operación empresarial | Sesión con correo verificado e incluido en la lista. Se aplican membresía, rol, sucursal y capacidades efectivas. |
| Abono desde Caja | `credit.receive` con cartera activa. En SQL, el evento y el registro de idempotencia del cajero deben corresponder a su propio abono de una sucursal autorizada en la transacción de checkout. |
| Integraciones y accesos comerciales públicos | El perfil bloquea las rutas correspondientes y desactiva las capacidades FEL, WhatsApp, ARM e Intelligence. |

[Criterios del perfil](../egm/piloto-web.md)
