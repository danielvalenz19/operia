# Arquitectura multisectorial

La empresa es la unidad de datos, configuración y autorización. La sucursal es el alcance operativo dentro de la empresa. Una empresa puede habilitar Gasolineras y operar simultáneamente un POS con su catálogo comercial, clientes y libro de crédito.

| Dominio | Responsabilidad |
| --- | --- |
| Core | Organizaciones, sucursales, membresías, catálogo de capacidades y configuración. |
| Commerce | Productos, inventario, compras, POS, caja, gastos y preparación fiscal. |
| Industries | Combustible comparte clientes, caja, crédito y reportes; farmacia reutiliza lotes, cuarentena, vencimiento y FEFO. |
| Customer Experience | Identidad común y puntos de integración con CRM y canales. |
| Analytics | Reportes y el asistente limitado a catálogo y stock. |
| Platform | Sesiones, suscripciones, soporte, correo, eventos e infraestructura. |

El perfil empresarial persiste en `WorkspaceProfile`. La plantilla `FUEL` sugiere combustible y mantiene POS e inventario. Los registros previos con `RETAIL` se interpretan como comercio general. Se conserva el valor por defecto de farmacia para preservar el comportamiento de las empresas anteriores. Electrónica, boutique, distribuidora, ferretería y supermercado se pueden seleccionar como perfiles. Electrónica ya puede recibir, vender y transferir unidades serializadas; Boutique tiene precio, stock, recepción y venta por variante. Garantías posventa, conversiones mayoristas y listas de precio siguen pendientes.

País, moneda y zona horaria persistentes tienen valores iniciales `GT`, `GTQ` y `America/Guatemala`. Cambiar esos valores y recalcular fechas, preferencias y reportes requiere validar la configuración de punta a punta. La imagen corporativa, los colores por empresa y las preferencias generales de descuentos y notificaciones quedan pendientes. `CreditObligation` es el registro canónico de obligaciones POS/Fuel; la operación Fuel aún conserva asientos de compatibilidad para su estado anterior.
