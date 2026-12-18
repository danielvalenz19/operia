# Operia · Documentación de entrega

**Corte del proyecto · 13 de diciembre de 2026, Guatemala.** Operia es una aplicación web responsiva de gestión comercial. El repositorio incluye la operación local para farmacias, comercios y estaciones de servicio. El primer piloto web tiene un perfil cerrado con comprobantes internos y un recorrido reproducible con datos ficticios. Las apps móviles tienen bundles verificados. [Lista de salida del piloto web](pilots/release-checklist.md)

## Arranque local

Requisitos de la versión actual del repositorio. Node.js 24, pnpm 11.25.0 y Docker con Compose.

```sh
pnpm install --frozen-lockfile
pnpm run local:init
pnpm db:up
pnpm db:migrate
pnpm db:generate
pnpm dev
```

- **Operia local**. [localhost:3000](http://localhost:3000). Creá una cuenta y luego una empresa. El alta crea la sucursal principal y su caja minorista.
- **Estado del API**. [API local](http://localhost:3000/api/v1/health). Un resultado `{"status":"ok"}` comprueba la conexión con PostgreSQL.
- **Correo de pruebas**. [Mailpit](http://localhost:8025). Recibe verificación, recuperación, invitaciones y comprobantes internos. Usá cuentas y datos ficticios.
- **Soporte de plataforma**. [Consola local](http://localhost:3000/soporte-operia). Requiere una cuenta autorizada en el servidor, correo verificado y autenticador TOTP.

`local:init` prepara el archivo `.env` para desarrollo. Conservá ese archivo fuera de Git. Al actualizar un entorno existente, aplica las migraciones antes de iniciar el API con el cliente de Prisma regenerado.

## Qué puede hacer cada módulo

| Módulo | Alcance operativo |
|---|---|
| Identidad y empresas | Registro, verificación de correo, inicio de sesión, recuperación, selección de empresa, sucursales e invitaciones. Roles de propietario, inventario y caja. La autenticación admite TOTP y códigos de recuperación. |
| Catálogo | Productos editables y archivables, presentaciones con códigos de barras, precio, mínimo de stock e importación CSV o Excel con vista previa, mapeo y stock inicial. |
| Inventario y Kardex | Consulta de lotes, existencias y vencimientos por sucursal. Registro de entradas, ajustes, cuarentena y traslados con despacho, recepción, diferencias y cancelación. FEFO usa primero el lote elegible que vence antes. |
| Compras | Proveedores, órdenes, aprobación, envío registrado, recepciones directas o parciales, costos por lote y devoluciones al proveedor. |
| POS y caja | Carrito, búsqueda o lector en modo teclado, descuentos autorizados, efectivo, referencias de tarjeta o transferencia, pagos mixtos y venta a crédito con cliente autorizado. Devoluciones en efectivo totales o parciales. Cada caja tiene su turno, fondo inicial, movimientos, saldo esperado y arqueo. Una sucursal admite varias cajas abiertas a la vez. |
| Créditos y cuentas por cobrar | Libro compartido para POS y Gasolineras; límites, fechas de vencimiento, antigüedad, estados de cuenta y abonos parciales. Un abono se contabiliza una sola vez y no vuelve a sumar la venta. Los abonos se aplican automáticamente a las obligaciones pendientes más antiguas; no hay editor manual de aplicaciones ni anticipos. |
| Gastos operativos | Captura del propietario con categoría, descripción, importe, sucursal, fecha y medio de pago. Efectivo requiere una caja abierta y afecta el saldo esperado. No reemplaza compras de inventario, retiros ni contabilidad fiscal. |
| Reportes | Ventas netas, devoluciones, medios de pago, crédito vendido, abonos, gastos, compras, costos registrados, existencias y vencimientos. La utilidad bruta se muestra solo cuando los costos están completos. Exportación CSV y Excel, impresión o PDF desde el navegador. |
| Gasolineras | Activación por empresa, estaciones, precios por galón y fecha, entradas de combustible, despachos al contado o crédito, descuentos, abonos y estados de cuenta. Incluye cierre físico por combustible y arqueo de efectivo por turno. |
| CRM | Contactos, perfil comercial, actividades, oportunidades y tablero. El correo y el teléfono se normalizan al registrar el contacto. |
| Cotizaciones | Emisión, evidencia de la decisión, enlace temporal e impresión. Conversión en efectivo desde una caja abierta. |
| Facturación FEL | Establecimiento y certificación de sandbox, documentos de venta y descarga privada. |
| WhatsApp | Vinculación manual, bandeja, consentimiento, ventana de servicio, notas y asignación de atención. |
| Correo transaccional | Comprobante interno desde una venta confirmada. Se encola en PostgreSQL. La misma venta y destinatario reutilizan el registro. La aceptación SMTP y los casos que requieren revisión se muestran en el ticket. |
| Actividad y soporte | Notificaciones persistentes, lectura individual y solicitudes por empresa. La consola global muestra metadatos de incidencias y permite atenderlas o resolverlas. Las consultas y cambios de estado requieren TOTP y quedan auditados. |
| Asistente interno | Consulta de precios y stock por sucursal para un espacio configurado. La respuesta del modelo depende de la clave y el modelo autorizados. El asistente actual es de lectura. |

## Flujos para una prueba funcional

### Farmacia o comercio

1. Creá una empresa y registrá un producto con existencia mediante una entrada o una importación.
2. En **Caja**, elegí la sucursal y la caja. Abrí un turno con un fondo inicial. Podés agregar otra caja como propietario.
3. En **Punto de venta**, elegí la caja correspondiente, registrá una venta y abrí el ticket. Desde ahí podés imprimirlo o enviar un comprobante interno a una dirección de prueba.
4. Cerrá la caja con el importe contado. Si hay diferencia, el propietario debe registrarla con una nota. Revisá ventas y existencias en **Reportes**.

### Gasolineras

1. Activá el módulo, seleccioná la estación y definí el precio por galón y fecha de cada combustible. Cada despacho conserva el precio aplicado, aunque después cambie el precio vigente.
2. Registrá recepciones y despachos. El crédito es opcional y sus abonos se aplican a un despacho. Cuando una estación empieza a usar turnos de caja, sus nuevos cobros y abonos en efectivo requieren un turno abierto de esa estación. Tarjeta y transferencia quedan registradas por separado.
3. En **Conciliación física**, elegí la fecha y el combustible. Capturá las lecturas iniciales y finales o importalas desde un CSV con los campos `tipo,equipo,inicial,final`. Los tipos son `tanque` y `surtidor`, y las lecturas se expresan en galones. Revisá las diferencias antes de guardar.
4. Cerrá la **Caja de estación** al contar el efectivo. Como ejemplo de prueba, Q100 de apertura, Q32 de despacho en efectivo y Q200 de abono en efectivo dan un saldo esperado de Q332. La integración directa con equipos depende de sus modelos y protocolos.

### CRM y ARM

El CRM reúne perfil, compras, actividades y oportunidades del contacto. Cotizaciones permite emitir, compartir y convertir una cotización aceptada en una venta en efectivo. WhatsApp ofrece atención manual desde un número autorizado. ARM permite ensayar propuestas en Playground y someterlas a revisión. [CRM y ARM](egm/crm-arm.md) · [Auditoría de ARM](auditoria/tanda-08-resultados.md)

## Integraciones y cuentas de producción

| Integración | Estado y dependencia |
|---|---|
| **FEL / Digifact** | Configuración por establecimiento, preparación de FACT desde POS, certificación de sandbox por adaptador y descarga privada. El piloto externo, producción, anulación, notas de crédito y conciliación siguen pendientes. |
| **Suscripciones / Recurrente** | Sandbox y producción tienen checkouts y secretos separados. El flujo de producción crea el checkout, valida el pago inicial y consulta el estado vigente de la suscripción cuando llegan eventos del proveedor. La exigencia de planes activos para CRM y asistente es una configuración explícita. El flujo de producción se probó con el proveedor simulado. Faltan la cuenta real habilitada, la comprobación con un webhook público y el piloto comercial. Los cambios de plan y método de pago se atienden con el proveedor. |
| **Correo SMTP** | Mailpit cubre las pruebas locales. Para producción, configurá remitente y credenciales SMTP del dominio. Los comprobantes de POS son internos. La factura se podrá enviar desde FEL después de certificarla. |
| **WhatsApp / Meta** | Vinculación manual de Meta, webhook firmado y bandeja con asignación, notas, ventana de servicio y consentimiento. El piloto externo requiere un número autorizado y un webhook público. |
| **OpenAI** | El asistente interno tiene un punto de conexión para un espacio autorizado. ARM requiere el servicio de cotizaciones, la bandeja, políticas de herramientas y un sandbox supervisado antes de atender clientes. |

Para el primer despliegue, `compose.production.yaml` separa el usuario de migración del usuario del API. La web escucha en loopback y se publica mediante un proxy HTTPS. PostgreSQL y el API quedan en la red privada de Compose. El entorno objetivo requiere dominio, SMTP autorizado, alertas, ejecución remota del monitor y copias cifradas fuera del VPS. [Guía de variables y despliegue](despliegue.md) · [Respaldos](operations/backups.md)

## Arquitectura y API

| Ruta del repositorio | Responsabilidad |
|---|---|
| `apps/web` | Next.js y React, pantallas web responsivas y componentes compartidos. [Sistema visual Sello](../DESIGN.md). |
| `apps/api` | Express, autenticación Better Auth, operaciones por empresa, webhooks, consola de soporte y cola de comprobantes. |
| `packages/contracts` | Esquemas Zod y tipos usados por frontend y API. |
| `packages/database` | Prisma, PostgreSQL y migraciones. La seguridad a nivel de fila delimita operaciones por empresa. La aplicación usa el rol `operia_app`. |

Familias de rutas para localizar los contratos. Los parámetros se validan en el API y las pantallas aplican los permisos de la empresa.

| Área | Punto de entrada |
|---|---|
| Identidad y empresas | `/api/auth/*` y `/api/v1/organizations` |
| Operación por empresa | `/api/v1/organizations/:slug/operations`, con `/catalog`, `/cash`, `/sales`, `/reports`, `/crm` e `/integrations` |
| Cartera y cobranza | `/api/v1/organizations/:slug/operations/credit` |
| Gastos | `/api/v1/organizations/:slug/operations/expenses` |
| Gasolineras | `/api/v1/organizations/:slug/fuel`, con `/prices`, `/receipts`, `/dispatches`, `/payments` y `/closings` |
| Soporte autorizado | `/api/v1/platform/support` |
| Recurrente | `/api/v1/integrations/recurrente/webhook` para Sandbox y `/api/v1/integrations/recurrente/live` para producción |

## Verificación y entrega

Con PostgreSQL y Mailpit activos, ejecutá las comprobaciones desde la raíz del repositorio.

```sh
pnpm check
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
pnpm --filter @operia/database exec prisma migrate status
bash scripts/check-local-restore.sh
```

La suite de API cubre aislamiento entre empresas y sucursales, FEFO, compras y POS, crédito y límites concurrentes, gastos y su impacto en caja/reportes, múltiples cajas, cobros y arqueo de Gasolineras, CRM, cotizaciones, FEL simulado, WhatsApp simulado, correo recibido en Mailpit y el recorrido de soporte con MFA. La ejecución de Playwright para Tanda 02 y sus capturas se registra en [la auditoría](auditoria/tanda-02-resultados.md). Las pruebas de Recurrente usan eventos firmados y respuestas simuladas. La restauración se comprueba en una base temporal. El flujo de GitHub Actions arranca servicios y aplica migraciones antes de ejecutar las pruebas.

## Lo que sigue

1. **Piloto web cerrado**. Aprobar el alcance con el negocio, habilitar el entorno objetivo, probar correo, alertas y copias externas, y registrar la aceptación de los operadores. [Lista de salida](pilots/release-checklist.md)
2. **FEL y cobros**. Validar certificación y conciliación fiscal con Digifact autorizado y cobros reales con Recurrente antes de habilitarlos.
3. **CRM y ARM**. Validar la bandeja con Meta autorizado y completar el ensayo supervisado del agente con datos aprobados.
4. **Gasolineras**. Validar conectores con los equipos específicos, además de los requerimientos fiscales y de medición del piloto.
5. **Ampliaciones**. Acceso temporal de soporte, reservas, hardware de farmacia, validación móvil en dispositivos y tiendas, y operación offline.

[Alcance de producto](../PRODUCT.md) · [Registro técnico](fundacion.md) · [Gasolineras](egm/gasolineras.md) · [Skills de diseño](skills.md)

## Tanda 01 Core y seguridad

Configuración incorpora capacidades por empresa y asignaciones de sucursales. Las operaciones existentes conservan sus registros y Gasolineras sigue funcionando en paralelo con POS e inventario. Ya existe la estructura relacional inicial del catálogo multisectorial. El [informe de verificación](auditoria/tanda-01-resultados.md) registra cobertura y pendientes.

## Tanda 02 · núcleo comercial y sectores

Se incorporó el ledger canónico de crédito POS/Fuel, cobranza, gastos operativos, métricas financieras y controles de empresa/sucursal. Las migraciones `202612080001_shared_credit_ledger`–`202612080007_variant_stock_keys` conservan la cartera existente de Fuel y habilitan stock serializado/variantes. Electrónica ya recibe, consulta, traslada y vende por serie/IMEI; moda ya administra existencias y ventas por variante. Las garantías posventa, conversiones fraccionarias y listas de precio mayorista siguen pendientes. No se declara ningún sector listo para piloto productivo hasta validar sus reglas, integración fiscal, respaldo y operación con el negocio correspondiente. Ver [resultados y límites de Tanda 02](auditoria/tanda-02-resultados.md).

## Tanda 03 · Analytics e Intelligence

Consulta operativa de POS/Fuel, costos históricos POS, stock actual y cartera al corte. Paneles versionados, reportes programados, exportaciones y un asistente con cuota y datos agregados. [Auditoría, evidencia y pendientes](auditoria/tanda-03-resultados.md).

## Tanda 04 · SaaS y consola

Sitio comercial y alta con preparación persistente, plan solicitado separado del contrato, historial, solicitudes y consumo. Consola con MFA para directorio, suspensiones, publicación de versiones de planes, revisión, control de capacidades y cuota IA. [Auditoría, evidencia y pendientes](auditoria/tanda-04-resultados.md).

## Tandas 05 a 07 · Operación local

Las auditorías describen los recorridos implementados, pruebas y pendientes de [FEL y Billing](auditoria/tanda-05-resultados.md), [CRM](auditoria/tanda-06-resultados.md) y [WhatsApp](auditoria/tanda-07-resultados.md).

La verificación local de las Tandas 05 a 07 incluyó 44 migraciones aplicadas, compilación de producción, 9 pruebas de API y 6 recorridos de Playwright. Las cuentas y credenciales de los proveedores externos no estaban habilitadas en este entorno.

## Tandas 08 a 10

ARM supervisado funciona en Playground y permite revisar propuestas asociadas a conversaciones autorizadas. Producción cuenta con preparación técnica local. Mobile se verificó mediante exportación de sus bundles. La publicación, las pruebas en tiendas y la validación con proveedores externos requieren sus entornos y cuentas. [ARM](auditoria/tanda-08-resultados.md) · [QA](auditoria/tanda-09-resultados.md) · [Mobile](auditoria/tanda-10-resultados.md) · [Auditoría integral](auditoria/operia-roadmap.md)

La verificación final local cubrió 10 pruebas de API, 7 recorridos Playwright, compilación de Next.js, exportación de ambos bundles y el arranque de Compose con 45 migraciones en una base efímera. Los resultados de pruebas con equipos y proveedores reales todavía están pendientes.

El ensayo posterior del piloto web aplicó 47 migraciones y verificó operación comercial por HTTPS con correo local, restauración cifrada en una segunda instancia y monitoreo durante una caída de PostgreSQL. [Evidencia y pendientes del piloto](auditoria/tanda-09-resultados.md#ensayo-del-primer-piloto-web-del-13-de-diciembre-de-2026)
