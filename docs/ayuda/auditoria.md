# Auditoría funcional y decisiones editoriales

Fecha de corte 13 de diciembre de 2026. La unidad de trabajo es la tarea visible. Un endpoint puede respaldar varios pasos de una misma tarea. Un recurso de infraestructura no representa una tarea de usuario.

| Superficie | Implementación que gobierna la documentación | Alcance |
| --- | --- | --- |
| Identidad y empresa | `app/page.tsx`, `cuenta`, `recuperar`, `auth.ts`, `workspace.ts` | Registro, verificación, sesión, recuperación, TOTP, empresas e invitaciones |
| Comercio | `catalog.tsx`, `purchases.tsx`, `checkout.tsx`, `kardex.tsx`, `inventory.ts` y routers homónimos | Catálogo, importación, variantes, series, lotes, recepción, órdenes, movimientos, traslados, ventas y devoluciones |
| Finanzas | `credit.tsx`, `expenses.tsx`, `checkout.tsx`, `credit.ts`, `cash.ts`, `expenses.ts` | Sesión por caja, efectivo, arqueo, cartera compartida y gastos |
| Sectores | `core-policy.ts`, `contracts/src/core.ts`, `fuel.ts`, componentes `fuel` | Perfiles comerciales, FEFO, cuarentena, series, variantes y combustible con lecturas manuales |
| Analytics | `summary.tsx`, `analytics.tsx`, `analytics-data.ts`, `analytics-schedules.ts`, `assistant.ts` | Ventas, devoluciones, margen conocido, cartera, stock, exportación, programación e IA configurable |
| Comercial y proveedores externos | `comercial`, `crm-profile.tsx`, `quotes.tsx`, `whatsapp.tsx`, `arm.tsx`, `fiscal.tsx`, `admin.tsx` | Alta pública, CRM, documento público temporal, atención manual, supervisión ARM, FEL de prueba y cobros SaaS |
| Plataforma | `consola`, `soporte-operia`, `platform-console.ts`, `platform-support.ts` | Administración interna con MFA. Runbook técnico fuera de la ayuda pública |
| Mobile | `apps/mobile/app`, `apps/mobile/src` | Acceso nativo con conexión, consultas y venta en efectivo |
| Persistencia | `schema.prisma`, migraciones, `database/src/index.ts` | Modelos, estados, alcance de organización y sucursal, historial y políticas SQL |

La navegación operativa usa el selector **Módulo** en móvil y el menú lateral en escritorio. Los módulos cambian sin cambiar la ruta web raíz. La matriz consigna la ruta visible de cada tarea. Los controles efectivos dependen del acceso que regresa el API, del estado de la organización y de la sucursal. Los endpoints, modelos, migraciones y pantallas se inventarían independientemente con `scripts/audit-help.mjs`.

## Límites comprobados en la implementación

- El flujo de caja utiliza GTQ y las fechas operativas se presentan para Guatemala.
- Conteo se registra como ajuste. El catálogo ofrece categorías y marcas como atributos. La recepción, los traslados y la venta admiten variantes y series según el producto. Garantías, inventario fraccionario de comercio, listas mayoristas e impuestos configurables carecen de procedimientos en la interfaz revisada.
- La conciliación de combustibles recibe lecturas manuales de tanques y surtidores. El alcance carece de adquisición automática de hardware.
- El ticket de venta interna, el documento FEL de prueba y la suscripción de Cuadrevo son procesos distintos. El piloto desactiva capacidades de proveedor.
- La cartera de clientes registra obligaciones y abonos. El flujo revisado de compras no expone un libro equivalente de cuentas por pagar.
- Los resultados de proveedores y las políticas de seguridad conservan su alcance de prueba local. Los recorridos de la aplicación móvil nativa requieren un dispositivo o simulador.

## Diseño del centro

La búsqueda ocupa el primer bloque del inicio, acompañada de rutas de trabajo frecuentes. Una columna lista temas y tareas, el texto mantiene un ancho de lectura y un tercer carril muestra el índice de la tarea. En móvil el menú jerárquico se abre por demanda y las tablas conservan su desplazamiento. Poppins, el logotipo Registro y el fondo papel proceden del kit de Cuadrevo. El grafito se reserva para la navegación superior, como en el producto. La ayuda sigue el tema claro actual.

Referencias de estructura y navegación. [Stripe Docs](https://docs.stripe.com/) · [Shopify Help Center](https://help.shopify.com/) · [Notion Help Center](https://www.notion.com/help) · [GitBook](https://gitbook.com/docs/guides/docs-best-practices/documentation-structure-tips) · [Linear Docs](https://linear.app/docs/start-guide) · [Microsoft Learn](https://learn.microsoft.com/training/)

## Contrato del Centro de Ayuda

El problema operativo es encontrar un procedimiento verificable durante un turno o una capacitación. Una búsqueda devuelve tareas del repositorio de ayuda usando título, objetivo, etiquetas temáticas, pasos, validaciones y diccionarios. Las coincidencias se ordenan dando mayor peso al título. El buscador acepta tildes opcionales y permite navegar por teclado.

| Entrada visible | Contrato |
| --- | --- |
| `/ayuda` | Índice por tema, búsqueda y accesos de inicio |
| `/ayuda/:articulo` | Artículo versionado. Un identificador desconocido devuelve 404 |
| `/ayuda/indice.json` | Índice público generado. Cadena vacía, carga, error, cero coincidencias y coincidencias son estados distintos |
| `/ayuda/manuales` | Catálogo de ediciones y enlaces de descarga |
| `/ayuda/manuales/:manual` | Edición navegable que reutiliza el cuerpo del artículo |
| `/ayuda/manuales/:manual.pdf` | PDF A4 publicado como recurso estático |
| `/ayuda/capturas/:imagen.jpg` | Recursos demostrativos sin datos de usuarios reales |

La ayuda se almacena como contenido versionado en código. Usa navegación pública y únicamente lee su índice estático. Los permisos del módulo que se explica se indican como parte del artículo. El código de ayuda carece de datos operativos y sus rutas carecen de acceso a servicios privados. Los cambios no necesitan migración.

Criterios del módulo. La búsqueda sin tildes devuelve procedimientos reales, la jerarquía y el índice llevan al artículo y sección elegidos, la galería abre y devuelve el foco al cerrar, los PDF descargan el formato anunciado y el contenido se puede leer a 320 px sin desplazar toda la página. El inventario, la matriz y la validación registran el alcance pendiente por tarea.
