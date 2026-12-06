# Operia

Aplicación web de gestión comercial. La primera entrega local cubre identidad, empresa e inventario por lote.

## Desarrollo local

Requiere Node.js 24, pnpm 11 y Docker con Compose.

```sh
pnpm install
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
