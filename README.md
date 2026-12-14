# Operia

Aplicación web responsiva de gestión comercial para farmacias, comercios y gasolineras. La [documentación de entrega](docs/estado-entrega.md) reúne las funciones, los flujos de prueba, la arquitectura y el alcance pendiente.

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

Abrí [Operia](http://localhost:3000), creá una cuenta y registrá la primera entrada. El [estado del API](http://127.0.0.1:4000/api/v1/health) comprueba la conexión con la base de datos.

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Las pruebas de integración y navegador crean cuentas y empresas de prueba con identificadores únicos en PostgreSQL local. Playwright reutiliza los servidores locales cuando están ejecutándose.

- [Producto y secuencia de módulos](PRODUCT.md)
- [Sistema visual Sello](DESIGN.md)
- [Fundación local](docs/fundacion.md)
- [Skills de diseño](docs/skills.md)

## Gasolineras

Seleccioná **Gasolineras** en el menú de la empresa y activá el módulo. Cargá al menos un precio vigente para registrar despachos. El crédito se habilita desde la activación o la configuración. Los clientes con crédito tienen un estado de cuenta con despachos y abonos.

[Alcance y criterios del módulo](docs/egm/gasolineras.md)

## Verificación y despliegue

El correo local de verificación, recuperación e invitaciones se ve en [Mailpit](http://127.0.0.1:8025). Los accesos y datos de prueba se crean en la instancia local.

```sh
scripts/check-local-restore.sh
```

La prueba de restauración usa una base temporal y elimina el archivo de trabajo al finalizar. La base principal sigue sirviendo la aplicación durante la prueba.

- [Documentación y estado de entrega](docs/estado-entrega.md)
- [Configuración de despliegue e integraciones](docs/despliegue.md)
