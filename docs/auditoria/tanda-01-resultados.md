# Tanda 01 V2 · Resultados

Este informe conserva la fotografía de cierre de la Tanda 01. Sus resultados y pendientes no representan el estado actual de la Tanda 02; el avance de crédito compartido, gastos y reportes se documenta en [Tanda 02](tanda-02-resultados.md).

## Cambios y evidencia

| Área | Implementación |
| --- | --- |
| Datos | `202612070016_core_foundation` agrega capacidades, sucursales por miembro y enlaces de clientes y proveedores. `202612070017_catalog_foundation` agrega unidades, equivalencias, variantes, series e IMEI con claves y RLS. `202612070018_activity_scope` protege el feed empresarial y registra el actor de los eventos nuevos. `202612070019_event_actor_trigger` mantiene el registro del actor en un disparador y elimina la diferencia de esquema detectada por Prisma. |
| API | Se agregaron `/access`, el cambio de capacidades y la asignación de sucursales. Los controles de Gasolineras también cubren las rutas de su caja. Los nuevos enlaces de clientes y proveedores se validan por empresa. |
| Interfaz | Configuración muestra capacidades, estados y asignaciones. La navegación Sello se agrupa por uso y responde a la empresa, al plan y a los permisos. Los selectores operativos reciben las sucursales permitidas desde la API. |
| Dependencias | Se fijaron versiones corregidas para dependencias transitivas de Prisma y de la exportación Excel. La auditoría posterior no encontró avisos conocidos. [Aviso adicional de minimatch](https://github.com/advisories/GHSA-3924-r96c-gp9w). |

## Criterios de aceptación

| Criterio del brief | Evidencia |
| --- | --- |
| 1–2. Lectura y escritura entre empresas | Las suites de fundación, combustible y Core comprueban rechazo de acceso cruzado con datos ficticios. |
| 3–5. Sucursal, escalamiento y precios | Core comprueba un cajero restringido bajo `operia_app`, sin `BYPASSRLS`. Verifica operaciones legítimas en su sucursal, denegaciones HTTP y SQL, y protección del feed empresarial. |
| 6. Capacidad desactivada | Core verifica rechazo en la API de combustible y en su caja. |
| 7. Plan premium | Operaciones comprueba que solicitar un plan no habilita CRM. Simula activación, mora y cancelación del proveedor. |
| 8. Combinación multisectorial | Core comprueba combustible, POS e inventario bajo la misma empresa. |
| 9. Reintentos | Las suites ejercitan reintentos de recepciones, ventas, cobros, cambios de capacidades y enlaces. |
| 10. Migraciones conservan datos | Las migraciones se aplicaron sobre la base local existente y se reprodujeron desde cero. Una base temporal con datos previos conservó productos, lotes, precios, crédito y despachos al comparar antes y después. |
| 11. Historial de precios | Gasolineras comprueba vigencia diaria, revisión y conservación de precios al abonar. |
| 12. Relaciones históricas de clientes | Gasolineras comprueba la vinculación explícita e idempotente de una cuenta anterior y las referencias a clientes al cobrar. La prueba de migración también conservó el vínculo previo entre la cuenta de combustible y su despacho. Falta cubrir un historial combinado de los tres módulos. |
| 13–15. Farmacia, combustible, ventas y existencias | API y navegador ejercitan lotes, FEFO, precios, crédito, arqueo y ventas. |
| 16. Restauración | El script local restaura PostgreSQL en una base temporal. |
| 17–18. Compilación y contratos | Comprobación TypeScript y compilación Next.js. Las suites de API ejercitan contratos Zod con peticiones REST. |

## Verificación final

- API: 6 pruebas aprobadas. El adaptador de PostgreSQL conserva un aviso de uso concurrente de conexión.
- Navegador: 4 pruebas aprobadas con Chrome local. Las ejecuciones anteriores detectaron conexiones interrumpidas en el proxy local. El servidor de desarrollo ahora usa una solicitud por conexión y la suite volvió a ejecutarse completa.
- Persistencia: 22 migraciones aplicadas sobre la base local y sobre una base vacía. Prisma no detectó diferencias de esquema. La restauración y la actualización con datos ficticios se verificaron en bases separadas.
- Compilación: TypeScript y build de producción de Next.js aprobados. La configuración de Compose de producción pasó validación con valores ficticios.
- Dependencias: instalación reproducible con el archivo lock y auditoría sin avisos conocidos.

## Pendientes de cierre

- Completar los diez roles adicionales, incluyendo delegación de combustible y revisión de privilegios por ruta y en PostgreSQL.
- Terminar las reglas de las plantillas sectoriales y las preferencias de empresa. Las operaciones con series, IMEI, variantes y conversiones pertenecen a las tandas siguientes. La estructura inicial ya existe.
- Completar resolución de duplicados de clientes, datos de contacto, flujos de proveedores y un historial financiero compartido entre módulos.
- Completar la cobertura de eventos, los procesos asíncronos y las pruebas de seguridad del perímetro productivo. Los respaldos externos cifrados quedan pendientes de un entorno productivo.
- Revisar el PRD independiente del CRM cuando esté disponible. ARM se mantiene como alcance futuro según su documento.

El alcance web conserva la interfaz responsiva solicitada. App nativa y modo sin conexión están fuera de esta entrega.

## Referencias

- [Línea base](tanda-01-baseline.md)
- [Core](../architecture/core.md) y [arquitectura multisectorial](../architecture/multisector.md)
- [Capacidades](../architecture/capabilities.md), [clientes](../architecture/customers.md) y [catálogo](../architecture/catalog.md)
- [Aislamiento](../security/tenancy.md) y [permisos](../security/permissions.md)

## Cambios de seguridad registrados durante Tanda 02

El código y los documentos de seguridad actuales incorporan además el libro compartido de crédito y los gastos operativos. `CreditObligation`, `CreditPayment`, `CreditApplication` y `OperationalExpense` usan RLS por empresa y sucursal. La función `operia_credit_used` expone únicamente el agregado necesario para validar el límite global desde un POS con sucursal restringida. Tanda 02 agregó también lectura serializada con RLS de sucursal y una política de caja que solo permite a un cajero marcar una unidad disponible como vendida dentro del checkout; las variantes requieren edición de catálogo a nivel de empresa. Core prueba el aislamiento de series entre sucursales. La evidencia y los límites de esa verificación están en [Tanda 02](tanda-02-resultados.md) y [permisos](../security/permissions.md).

## Cambios de seguridad registrados durante Tandas 03 y 04

Analytics agrega tablas con RLS forzado, exige rol de propietario y valida capacidades/sucursales antes de consultar o ejecutar una programación. SaaS y Console agregan un rol de plataforma independiente con MFA, publicación por alcance, suspensión con motivo y auditoría. La verificación actual está en [Tanda 03](tanda-03-resultados.md) y [Tanda 04](tanda-04-resultados.md).

## Cambios de seguridad registrados durante Tandas 05 a 07

RLS separa los registros nuevos por empresa. Las escrituras de proveedor usan funciones SQL de alcance fijo. El acceso público a cotización usa un hash, vigencia y revocación con proyección limitada. El emisor y el número conservan credenciales cifradas vinculadas a su empresa. [Facturación](tanda-05-resultados.md) · [CRM](tanda-06-resultados.md) · [WhatsApp](tanda-07-resultados.md)

## ARM, QA y Mobile

ARM comprueba permisos al encolar y resolver, y mantiene su cola y datos bajo RLS. El cliente Expo conserva la sesión en SecureStore y usa las reglas de autorización REST. La restauración temporal verifica políticas de las tablas operativas y acceso cerrado sin contexto empresarial. [ARM](tanda-08-resultados.md) · [QA](tanda-09-resultados.md) · [Mobile](tanda-10-resultados.md)

## Perfil de acceso del piloto web

La API exige correo autorizado y verificado, bloquea integraciones y enlaces comerciales públicos y conserva el alcance por empresa y sucursal. El perfil se activa por ambiente. [Criterios](../egm/piloto-web.md) · [Auditoría del piloto](tanda-09-resultados.md)

Las migraciones `202612130002_cashier_credit_event` y `202612130003_cashier_credit_request` permiten insertar el evento de cobranza y el resultado idempotente desde caja con relación al abono, actor y sucursal autorizada. La lectura del feed sigue restringida por su política de alcance empresarial. [Matriz de permisos](../security/permissions.md)
