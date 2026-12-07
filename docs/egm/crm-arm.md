# CRM y ARM dentro de Operia

## Problema y decisión

El equipo comercial necesita identificar al cliente, conservar su historial y preparar una cotización que coincida con el catálogo y el stock. ARM se implementa como módulo de Operia dentro del CRM. Su ejecución asíncrona puede usar un proceso worker del mismo repositorio y compartir la API, PostgreSQL, identidad, permisos y aislamiento por empresa. El CRM es dueño de contactos, conversaciones, oportunidades y cotizaciones. El POS es dueño de las ventas y FEL de las facturas.

## Primer flujo local

El administrador de una empresa puede registrar contactos, buscar por nombre, correo o teléfono, abrir una oportunidad y actualizar su etapa. Los correos y teléfonos se normalizan y son únicos cuando se informan. El teléfono local de ocho dígitos adopta el prefijo +502. La relación contacto-oportunidad usa la clave de empresa. Las reejecuciones usan el identificador de solicitud y los cambios de etapa usan versión para prevenir sobrescrituras. Una etapa comercial cerrada solo es una clasificación manual.

Las rutas de clientes y oportunidades viven en `/api/v1/organizations/:slug/operations/crm`. El CRM inicial usa el rol propietario. Registrar un contacto no registra consentimiento comercial ni encola correos. La aceptación local cubre alta duplicada, búsqueda, seguimiento, rechazo de cambios obsoletos y aislamiento por empresa.

## Camino al primer ARM supervisado

1. Definir cotizaciones humanas compartidas: totales deterministas con reglas tributarias acordadas, revisiones inmutables, PDF privado y conversión manual al POS. Usar la misma operación para agente y vendedor.
2. Añadir bandeja multiagente, asignación, preferencias de contacto y entrega de mensajes. Validar Meta con canal autorizado y pruebas separadas antes de tocar clientes.
3. Activar un solo agente supervisado por empresa de prueba, con versionado, permisos de herramientas, auditoría, presupuesto, aprobación y transferencia a una persona. Implementar el trabajador con persistencia y reintentos seguros. Mantener la bandeja manual disponible si el proveedor de IA falla.
4. Validar un flujo completo consulta → cotización → revisión humana → venta confirmada. Adjuntar cotización al correo solo cuando se pueda comprobar destinatario y revisión vigente. Enviar factura fiscal por el flujo FEL después de la certificación.

El asistente interno actual consulta inventario y precios. El flujo ARM todavía requiere el servicio de cotizaciones, bandeja, proveedor de mensajería, sandbox de agentes y las pruebas de aceptación del PRD. Se usará la identidad visual de Operia como base. La definición detallada del CRM se contrastará con su PRD especializado cuando esté disponible.
