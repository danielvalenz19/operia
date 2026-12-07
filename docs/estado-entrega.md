# Operia · Documentación de entrega

**Corte del proyecto · 7 de diciembre de 2026, Guatemala.** Operia es una aplicación web responsiva de gestión comercial. El repositorio incluye la operación local para farmacias, comercios y estaciones de servicio. La primera salida comercial depende de validar facturación electrónica, cobros e infraestructura con un negocio piloto. La app nativa y el modo offline quedan para una fase posterior.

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
| POS y caja | Carrito, búsqueda o lector en modo teclado, descuentos autorizados, efectivo, referencias de tarjeta o transferencia, pagos mixtos, ticket y devoluciones en efectivo totales o parciales. Cada caja tiene su turno, fondo inicial, movimientos, saldo esperado y arqueo. Una sucursal admite varias cajas abiertas a la vez. |
| Reportes | Ventas, devoluciones, medios de pago, compras, costos registrados, existencias y vencimientos. Exportación CSV y Excel, impresión o PDF desde el navegador. |
| Gasolineras | Activación por empresa, estaciones, precios por galón y fecha, entradas de combustible, despachos al contado o crédito, descuentos, abonos y estados de cuenta. Incluye cierre físico por combustible y arqueo de efectivo por turno. |
| CRM | Contactos, búsqueda, oportunidades y etapas. La primera versión opera con el rol propietario. El correo y el teléfono se normalizan cuando se registran. |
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

El CRM registra el contacto y su oportunidad. ARM se desarrollará dentro de Operia y usará los mismos servicios de catálogo, inventario y cotizaciones. Un proceso de trabajo en segundo plano puede ejecutar el agente dentro del mismo repositorio. El flujo objetivo va de consulta a cotización, revisión humana y confirmación de venta en POS. La venta confirmada alimenta el proceso fiscal. [Decisiones de CRM y ARM](egm/crm-arm.md).

## Integraciones y cuentas de producción

| Integración | Estado y dependencia |
|---|---|
| **FEL / Digifact** | La aplicación guarda el perfil fiscal, prepara los datos de una venta y dispone de una comprobación de credenciales de prueba. La emisión y certificación, las notas de crédito, las anulaciones y la conciliación siguen pendientes. Su validación requiere el establecimiento, régimen y cuenta de certificador del piloto. |
| **Suscripciones / Recurrente** | Sandbox y producción tienen checkouts y secretos separados. El flujo de producción crea el checkout, valida el pago inicial y consulta el estado vigente de la suscripción cuando llegan eventos del proveedor. La exigencia de planes activos para CRM y asistente es una configuración explícita. El flujo de producción se probó con el proveedor simulado. Faltan la cuenta real habilitada, la comprobación con un webhook público y el piloto comercial. Los cambios de plan y método de pago se atienden con el proveedor. |
| **Correo SMTP** | Mailpit cubre las pruebas locales. Para producción, configurá remitente y credenciales SMTP del dominio. Los comprobantes de POS son internos. La factura se podrá enviar desde FEL después de certificarla. |
| **WhatsApp / Meta** | Pendientes la bandeja, conexión oficial, asignación y transferencia a una persona. La integración real requiere un canal autorizado. |
| **OpenAI** | El asistente interno tiene un punto de conexión para un espacio autorizado. ARM requiere el servicio de cotizaciones, la bandeja, políticas de herramientas y un sandbox supervisado antes de atender clientes. |

Para el primer despliegue, `compose.production.yaml` separa el usuario de migración del usuario del API. La web escucha en loopback y se publica mediante un proxy HTTPS. PostgreSQL y el API quedan en la red privada de Compose. Quedan por configurar dominio, SMTP real, alertas, monitoreo y copias cifradas fuera del VPS. [Guía de variables y despliegue](despliegue.md).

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

La suite local cubre aislamiento entre empresas, FEFO, compras y POS, múltiples cajas, cobros y arqueo de Gasolineras, CRM inicial, correo recibido en Mailpit y el recorrido de soporte con MFA. Las pruebas de Recurrente usan eventos firmados y respuestas simuladas. La restauración se comprueba en una base temporal. El flujo de GitHub Actions arranca servicios y aplica migraciones antes de ejecutar las pruebas.

## Lo que sigue

1. **FEL y piloto**. Completar certificación y conciliación fiscal. Probar el reporte de caja, la impresión y la revisión de stock con datos autorizados.
2. **Operación comercial**. Validar Recurrente y correo reales, preparar monitoreo y respaldos externos y probar una restauración en el entorno objetivo.
3. **CRM y ARM**. Cotización versionada con PDF, conversión manual en POS, bandeja oficial de WhatsApp y primer agente supervisado con límites y auditoría.
4. **Gasolineras**. Validar conectores con los equipos específicos, además de los requerimientos fiscales y de medición del piloto.
5. **Ampliaciones**. Política para acceso temporal de soporte a datos del cliente, reservas y hardware de farmacia según el piloto. La app nativa y la operación offline siguen diferidas.

[Alcance de producto](../PRODUCT.md) · [Registro técnico](fundacion.md) · [Gasolineras](egm/gasolineras.md) · [Skills de diseño](skills.md)
