# Operia CRM

## Problema y reglas

El equipo comercial necesita conocer el historial del contacto, registrar decisiones y llevar una cotización aceptada a caja. Una cotización captura datos y condiciones inmutables del catálogo. El descuento requiere aprobación explícita y la aceptación o rechazo requiere evidencia. POS vuelve a verificar precios, sucursal, artículos, contacto y stock.

## Datos y contrato

Los contactos, oportunidades, ventas y cartera existentes alimentan el perfil. `CrmActivity` registra notas, llamadas, reuniones y tareas. `CrmQuote`, `CrmQuoteEvent` y `CrmQuoteAccess` registran la cotización, acciones y consultas públicas agregadas por día. Las rutas se agrupan bajo `/crm/contacts/:id`, `/crm/activities` y `/crm/quotes`. La conversión agrega `quoteId` al contrato existente de `POST /sales`.

## Estados y aceptación

El usuario puede ver oportunidades en lista o tablero, registrar actividades, emitir, compartir y revocar enlaces, registrar la decisión del cliente y llevar una cotización vigente a una caja abierta. El flujo debe guardar una sola venta ante reintentos, invalidar el enlace al convertir y entregar un documento imprimible. [Evidencia](../auditoria/tanda-06-resultados.md)
