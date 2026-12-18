# Tanda 11 · Resultados de QA del MVP

## Resumen de ejecución

Las pruebas se ejecutaron en ambiente local, con datos ficticios y PostgreSQL de Docker local. No se accedió a producción, no se mandaron mensajes reales ni se procesaron cobros reales.

| Comprobación | Resultado de esta tanda | Detalle |
|---|---|---|
| pnpm check | Aprobada en segundo intento | El primer intento encontró LayoutProps duplicado en apps/web/.next/types/routes.d 2.ts, un artefacto generado antiguo. pnpm build regeneró los tipos. El check posterior aprobó en todos los paquetes. |
| pnpm test | Aprobada, 10/10 | La primera corrida, con PostgreSQL detenido, tuvo 3 aprobadas y 7 fallidas por ECONNREFUSED. Tras pnpm db:up, pnpm db:migrate y pnpm db:generate, se repitió y las 10 pruebas aprobaron, sin skips. |
| pnpm build | Aprobada | Next.js 16.5.0, Turbopack, generó 171 páginas estáticas. |
| pnpm test:e2e | Aprobada, 13/13 | Playwright con Chromium, sin skips. Incluye ARM, comercial, inventario, operaciones, identidad, Fuel, ayuda, producto y SaaS. |
| Migraciones PostgreSQL | Aprobadas | Prisma informó 47 migraciones aplicadas y ninguna pendiente. |
| Restore PostgreSQL local | Aprobada | bash scripts/check-local-restore.sh restauró en una base separada, tamaño de archivo 2,708,166 bytes, duración reportada de un segundo y limpieza final de la base temporal. |
| QA smoke local | Aprobada | node scripts/qa-smoke.mjs usó datos inventados, loopback, seis conexiones, 64 productos y 24 muestras por ruta, cero errores. |
| Aislamiento multiempresa | Aprobado dentro de pnpm test | core.test.ts, foundation.test.ts y commercial.test.ts. Incluye lectura cruzada, roles, RLS y proveedor simulado. |
| Idempotencia y concurrencia | Aprobadas dentro de pnpm test | foundation.test.ts, operations.test.ts, fuel.test.ts, commercial.test.ts y arm.test.ts. Incluye alta concurrente, venta en competencia, intents repetidos, aprobación única y handoff. |
| Seguridad y permisos | Aprobados localmente | core.test.ts prueba rol app, RLS y capacidad. commercial.test.ts rechaza firma incorrecta y contexto secreto de otra empresa. arm.test.ts verifica permisos y revisión. No sustituye pentest. |
| pnpm audit --prod --audit-level high | Aprobada, exit code 0 | El umbral alto no detectó advisories high o critical. La consulta mostró cinco advisories moderate en dependencias transitivas de Expo. |
| pnpm audit --prod | Fallida, exit code 1 | Reportó cinco advisories moderate distribuidos en minimatch, glob y semver. El workflow CI fija umbral high y por eso el paso anterior pasa. |
| pnpm test:integration | No disponible | No existe script con ese nombre. Las pruebas API de pnpm test sí usan PostgreSQL real local. |
| Restauración de producción | Bloqueada | No hay destino de backup productivo ni credenciales autorizadas. No se intentó. |
| Staging público y aceptación de negocio | Bloqueados | DNS, TLS, SMTP autorizado, proveedor, empresa piloto y aprobación operativa están pendientes en docs/pilots/release-checklist.md. |
| Meta, Digifact, Recurrente y OpenAI reales | Omitidas deliberadamente | Las pruebas reemplazan los proveedores por mock o apuntan a sandbox en el código. No se usaron cuentas ni transacciones externas. |
| Android/iOS nativo y tiendas | Bloqueados | La exportación JS está documentada en Tanda 10. No están disponibles builds firmados, emuladores o dispositivos de validación en esta ejecución. |
| QA Compose/piloto con imagen | Bloqueada por timeout de descarga | El build normal transmitió 6.73 GB de contexto y se canceló. La repetición con contexto tar acotado redujo el contexto, pero pnpm install agotó el tiempo de espera al descargar paquetes desde registry.npmjs.org. Los scripts de Compose y piloto no se ejecutaron en esta repetición. La Tanda 09 conserva un ensayo local previo aprobado con imágenes existentes. |

## Smoke local

La ejecución local de node scripts/qa-smoke.mjs reportó estos percentiles p95, medidos por el script:

| Ruta | p95 |
|---|---:|
| Inventario | 40 ms |
| Catálogo | 37 ms |
| Caja | 24 ms |
| Reportes | 52 ms |
| CRM | 17 ms |
| ARM | 23 ms |

El smoke no prueba rendimiento de extremo a extremo del navegador, Meta, OpenAI, Recurrente, correo real o host productivo. El volumen fue limitado a 24 lecturas de muestra por ruta y concurrencia de seis.

## Cobertura identificable

- API y PostgreSQL usan [core.test.ts](../../apps/api/test/core.test.ts#L8), [foundation.test.ts](../../apps/api/test/foundation.test.ts#L18), [operations.test.ts](../../apps/api/test/operations.test.ts#L21), [commercial.test.ts](../../apps/api/test/commercial.test.ts#L30), [arm.test.ts](../../apps/api/test/arm.test.ts#L9), [saas.test.ts](../../apps/api/test/saas.test.ts#L10) y [fuel.test.ts](../../apps/api/test/fuel.test.ts#L14).
- Browser usa [arm.spec.ts](../../tests/e2e/arm.spec.ts#L4), [commercial.spec.ts](../../tests/e2e/commercial.spec.ts#L4), [fuel.spec.ts](../../tests/e2e/fuel.spec.ts#L4), [help.spec.ts](../../tests/e2e/help.spec.ts#L5), [identity.spec.ts](../../tests/e2e/identity.spec.ts#L21), [inventory.spec.ts](../../tests/e2e/inventory.spec.ts#L4), [operations.spec.ts](../../tests/e2e/operations.spec.ts#L5), [product-video.spec.ts](../../tests/e2e/product-video.spec.ts#L4) y [saas.spec.ts](../../tests/e2e/saas.spec.ts#L4).
- Restauración usa [check-local-restore.sh](../../scripts/check-local-restore.sh) y [check-restored-database.sql](../../scripts/check-restored-database.sql).
- QA smoke usa [qa-smoke.mjs](../../scripts/qa-smoke.mjs).
- Los scripts de ensayo de piloto previo son [qa-compose-smoke.sh](../../scripts/qa-compose-smoke.sh), [qa-web-pilot.sh](../../scripts/qa-web-pilot.sh) y [qa-pilot-web.mjs](../../scripts/qa-pilot-web.mjs). La evidencia histórica está en [piloto-web-local.json](tanda-09-evidencia/piloto-web-local.json).
- El workflow [.github/workflows/qa.yml](../../.github/workflows/qa.yml) ejecuta audit, init, DB, check, tests, build, restore, export móvil y Playwright. GitHub Actions no se ejecutó en esta tanda.

## Advertencias y límites

- La primera ejecución de pnpm test falló antes de iniciar PostgreSQL. Tras inicializar el servicio local, la corrida completa aprobó. Se conservan ambos resultados para hacer visible la dependencia de entorno.
- La primera ejecución de pnpm check estaba afectada por apps/web/.next/types/routes.d 2.ts, que contenía LayoutProps duplicado. Build regeneró los tipos y el check siguiente aprobó sin cambios de código.
- PostgreSQL emitió avisos de deprecación sobre client.query mientras el cliente ya ejecutaba una consulta. No causó fallas en la suite.
- La auditoría de dependencias actual encontró cinco avisos moderados transitivos. minimatch tiene reportes de amplificación de globparts y salida de escape ambigua ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)). glob reporta dos fallos en patrones ignore y expansión ([GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g)). semver tiene un ReDoS con rango ([GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)). Los caminos reportados pasan por Expo CLI/config, glob y Expo Router/semver. Corregir de forma compatible con Expo y repetir audit. No se calificó explotabilidad en producción.
- Un build Docker normal incluyó un contexto de 6.73 GB. presentacion/ ocupa aproximadamente 5.9 GB y motion/ 1.0 GB en el checkout. El .dockerignore no excluye esos directorios. La repetición con tar reducido no pasó de pnpm install porque el registro de paquetes agotó el timeout. Reducir contexto y resolver la disponibilidad de descarga antes de usar el pipeline de entrega.
- Las pruebas del proveedor en commercial.test.ts y saas.test.ts simulan llamadas de red. Los estados de aceptación no prueban una autorización financiera ni entrega real.
- La prueba de restore es local y efímera. La de Tanda 09 también fue local con TLS de prueba y servicios Docker. La salida real sigue condicionada por destino externo, custodia de claves, retención, alerta, RPO y RTO.

## Repetición para CI y salida

Antes de desplegar, repetir en CI desde checkout limpio:

1. pnpm install --frozen-lockfile
2. pnpm audit --prod --audit-level high
3. pnpm local:init, pnpm db:up, pnpm db:migrate y pnpm db:generate
4. pnpm check, pnpm test, pnpm build y pnpm test:e2e
5. bash scripts/check-local-restore.sh y node scripts/qa-smoke.mjs
6. Construir imágenes con contexto reducido y ejecutar scripts/qa-compose-smoke.sh y scripts/qa-web-pilot.sh.
7. Ejecutar staging aislado con restore externo y monitor fuera del host, sin credenciales ni datos de clientes.

No se deben cambiar secretos live ni bases de producción como parte de estas repeticiones.
