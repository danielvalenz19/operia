# Operia · Alcance de operaciones

El documento maestro v1.0 guía la implementación. Contactos y oportunidades ya están en el CRM inicial. Conversaciones, bandeja, conexión WhatsApp, cotizaciones y transferencia humana siguen el alcance de [CRM y ARM](crm-arm.md).

## Criterios verificables

- Un SKU importado dos veces no se duplica. La vista previa identifica la fila y el motivo.
- Una recepción registra cantidades y costos por lote. Las devoluciones a proveedor y las correcciones conservan el documento original y generan movimientos inversos.
- El despacho de un traslado produce la salida y lo deja en tránsito. La confirmación en destino genera la entrada, con nota obligatoria ante una diferencia. El Kardex conserva actor, origen y motivo.
- El POS usa la presentación elegida, y consume unidades base empezando por los lotes vigentes que vencen antes. Un intento repetido no duplica ventas y dos cajas no pueden vender la misma unidad.
- El arqueo se apoya en los movimientos de caja. Un cobro por tarjeta o transferencia queda separado del efectivo.
- Un ticket interno identifica su estado fiscal. Los DTE certificados dependen de un certificador autorizado, las credenciales de cada empresa y la validación del piloto.

## Decisiones de la primera entrega

Las cantidades de farmacia se contabilizan en unidades base enteras y los importes en centavos de GTQ. La recepción directa es el primer flujo de compras. Los lotes con vencimiento aplican FEFO; los productos sin seguimiento conservan una existencia por sucursal. Los movimientos confirmados son de solo lectura y los ajustes llevan motivo.
