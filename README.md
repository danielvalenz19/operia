# Cuadrevo

Aplicación web responsiva de gestión comercial para farmacias, comercios y gasolineras. La [documentación de entrega](docs/estado-entrega.md) reúne las funciones, los flujos de prueba, la arquitectura y el alcance pendiente.

La Tanda 02 añade cuentas por cobrar compartidas entre POS y Fuel, registro de gastos y métricas operativas. El estado de cada especialización, sus pruebas y limitaciones está en la [auditoría de Tanda 02](docs/auditoria/tanda-02-resultados.md).

## Centro de Ayuda

La aplicación incluye una biblioteca de procedimientos y manuales descargables en `/ayuda`. Los documentos técnicos y la cobertura de validación se mantienen en el repositorio. [Mantenimiento de la ayuda](docs/ayuda/README.md) · [Matriz de cobertura](docs/ayuda/matriz.csv) · [Informe de entrega](docs/ayuda/entrega.md)

## Desarrollo local

Requiere Node.js 24, pnpm 11 y Docker con Compose.

```sh
pnpm install --frozen-lockfile
pnpm run local:init
pnpm db:up
pnpm db:migrate
pnpm db:generate
pnpm dev
```

Abrí [Cuadrevo](http://localhost:3000), creá una cuenta y registrá la primera entrada. El [estado del API](http://127.0.0.1:4000/api/v1/health) comprueba la conexión con la base de datos.

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Las pruebas de integración y navegador crean cuentas y empresas de prueba con identificadores únicos en PostgreSQL local. Playwright reutiliza los servidores locales cuando están ejecutándose.

- [Producto y secuencia de módulos](PRODUCT.md)
- [Sistema visual Registro](DESIGN.md)
- [Fundación local](docs/fundacion.md)
- [Skills de diseño](docs/skills.md)

## Gasolineras

Seleccioná **Gasolineras** en el menú de la empresa y activá el módulo. Cargá al menos un precio vigente para registrar despachos. El crédito se habilita desde la activación o la configuración. Los clientes con crédito tienen un estado de cuenta con despachos y abonos.

[Alcance y criterios del módulo](docs/egm/gasolineras.md)

## Comercio y crédito

El menú **Finanzas** incluye cuentas por cobrar y gastos operativos. Una venta puede dividir el total entre pagos y crédito autorizado. Los abonos en efectivo requieren una caja abierta y no alteran el importe histórico de la venta.

[Crédito compartido](docs/egm/credit.md) · [Gastos y métricas](docs/analytics/operational-metrics.md) · [Módulos y estado por sector](docs/egm/commerce.md)

## Verificación y despliegue

El correo local de verificación, recuperación e invitaciones se ve en [Mailpit](http://127.0.0.1:8025). Los accesos y datos de prueba se crean en la instancia local.

```sh
scripts/check-local-restore.sh
```

La prueba de restauración usa una base temporal y elimina el archivo de trabajo al finalizar. La base principal sigue sirviendo la aplicación durante la prueba.

- [Documentación y estado de entrega](docs/estado-entrega.md)
- [Configuración de despliegue e integraciones](docs/despliegue.md)

## Fundación empresarial

- [Arquitectura Core y convenciones de API](docs/architecture/core.md)
- [Capacidades por empresa](docs/architecture/capabilities.md)
- [Aislamiento y sucursales](docs/security/tenancy.md)
- [Resultados de la Tanda 01](docs/auditoria/tanda-01-resultados.md)

## Analytics, alta y consola

- Abrí **Analytics** para comparar ventas, cartera y stock. **Reportes** conserva el detalle operativo anterior.
- Visitá `/comercial` para el sitio público. **Preparar empresa** guarda el avance. **Suscripción** reúne plan, uso y solicitudes.
- `/consola` requiere un rol de plataforma y MFA. Consultá el [registro de seguridad](docs/saas/platform-security.md) para provisionar una cuenta autorizada.
- [Tanda 03](docs/auditoria/tanda-03-resultados.md) y [Tanda 04](docs/auditoria/tanda-04-resultados.md) describen evidencia, dependencias y alcance.

## Facturación, CRM y WhatsApp

En local podés recorrer Cotizaciones desde CRM y registrar la venta con una caja abierta. Facturación FEL prepara documentos de prueba a partir del ticket. WhatsApp admite vincular un número existente de Meta y gestionar su bandeja. Las pruebas automáticas usan proveedores simulados y datos ficticios. La configuración del piloto se describe en la [guía de despliegue](docs/despliegue.md).

## ARM, QA y Mobile

Con la base local actualizada, abrí ARM desde el espacio de la empresa y guardá una versión para probarla en Playground. `sh scripts/check-local-restore.sh` verifica la recuperación local y `node scripts/qa-smoke.mjs` mide lecturas sobre la API local. Para Mobile, definí `EXPO_PUBLIC_OPERIA_URL` y ejecutá `pnpm --filter @operia/mobile start`. [Arquitectura móvil](docs/mobile/architecture.md) · [Estado de entrega](docs/estado-entrega.md)
