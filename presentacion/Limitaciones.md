# Cuadrevo · Qué se demostró y qué queda por validar

## Entorno y alcance

Esta demostración corresponde al código local del 14 de diciembre de 2026. Se ejecutó una copia web de desarrollo con API, PostgreSQL y buzón local independientes, migraciones del repositorio y una cuenta ficticia de propietario. Se cerraron los dos contenedores de prueba. No se cambió la lógica, el esquema, los permisos ni el despliegue de la aplicación.

La propietaria y el equipo son personajes narrativos. Las operaciones filmadas se hicieron con una cuenta de prueba de propietario. Los límites de los colaboradores se documentan a partir de las políticas del servidor y las pruebas del repositorio. No se repitieron todas las pruebas automatizadas de seguridad del producto durante esta producción.

## Datos que sí se registraron

| Etapa | Evidencia de la demostración |
|---|---|
| Empresa | Alta de Botica Laurel, sucursal principal y alta de Jardines. Operación en la principal. |
| Catálogo | Una venda de Q40 con mínimo de cuatro unidades y ocho botiquines importados a Q35 de costo y Q60 de precio. |
| Recepción | Doce vendas a Q24 en el lote LV-120. Compra de Q288. |
| Efectivo | Fondo Q100, venta Q40, abono Q20 y gasto Q10. Esperado y contado Q150, diferencia cero. |
| Cartera | Crédito Q60 a Clínica Roble, abono Q20 y saldo Q40. Crédito disponible Q260 sobre límite Q300. |
| Existencias | Once vendas y siete botiquines. Valor conocido Q509. Un lote por vencer. |
| Resultados | Dos ventas por Q100, costo Q59 y margen bruto Q41 antes de gastos. No equivale a utilidad neta. |
| CRM | Tarea, oportunidad y cotización aceptada de Q120 en la clínica. Se conserva fuera del total de ventas. |
| Agente supervisado | Playground devolvió dos botiquines por Q120 mediante reglas locales y siete unidades disponibles. Sin emisión, reserva ni mensaje externo. |
| Estación | Capacidad activada y precio de Q32 registrado. El formulario calculó Q320 antes de guardar el despacho. Se descartó el formulario. |

El pedido, la invitación, el ajuste, la cuarentena, el traslado, el pago mixto, las lecturas y la edición del panel se ilustran con formularios o vistas sin confirmar el cambio final. La devolución, el envío de correo, la programación, la conversión de cotización y algunos controles administrativos se explican desde las funciones implementadas. La filmación no reproduce de principio a fin cada operación posible.

## Decisiones para una evaluación comercial

- En el piloto web cerrado se opera con comprobantes internos. El perfil deshabilita FEL, WhatsApp, ARM e IA. Los módulos del video se muestran en el entorno de desarrollo. El acceso comercial depende de configuración, plan, rol y sucursal. Los importes de planes que aparecen en capturas son locales y deben confirmarse antes de ofertar.
- Digifact se contempla en entorno de pruebas. La certificación real, anulaciones y notas de crédito requieren trabajo y validación adicional. El registro de un pago electrónico no procesa una tarjeta. Recurrente trata la suscripción a la plataforma. No se realizaron cobros externos.
- La bandeja necesita autorización de Meta y un canal configurado. Los correos requieren un remitente y servicio de entrega. El asistente de catálogo se oculta sin configuración. Intelligence requiere proveedor y cuota. La explicación analítica usa cifras de la aplicación interpretadas en el guion. No se generó una respuesta externa ni se atribuyó al modelo el cálculo de los importes.
- El inventario de farmacia no se ofrece como sistema para recetas o medicamentos controlados. El despacho de combustible y la conciliación no controlan equipos físicos. No se ofrece gestión de garantías, listas de precios mayoristas, conversiones fraccionarias, cuentas por pagar ni contabilidad fiscal completa.
- La imagen en formato móvil es la web adaptable. El proyecto nativo tiene paquetes exportados, sin validación aquí de tienda, dispositivos físicos o ventas sin conexión. No se presentan certificaciones de seguridad ni garantías de cumplimiento.

## Producción

La voz es sintética, generada localmente con fonética de español latinoamericano. La música y los sonidos se sintetizaron para la pieza. Los subtítulos son seleccionables. Cada fragmento de locución se sincroniza con su audio y las subdivisiones largas se ajustan por pausas de la señal. No se realizó alineación fonema por fonema.

El montaje anima la navegación entre estados reales capturados con Playwright. El puntero y los acercamientos están compuestos en edición. Las maquetas de negocios provienen del proyecto audiovisual existente del producto y los ejemplos sectoriales son ilustrativos. La versión UHD compone texto y gráficos a 3840 × 2160. Las capturas de escritorio son de 2640 × 1800, las móviles de 780 × 1688 y las maquetas de 1260 × 1080, de modo que la ampliación de estos recursos conserva el límite de detalle de origen.
