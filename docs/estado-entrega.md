# Estado de Operia contra el documento maestro v1.0

## Disponible en local

| Bloque | Alcance local |
|---|---|
| Fundación e identidad | Docker, PostgreSQL, Express, Next.js y aislamiento por empresa. Registro, verificación, recuperación de contraseña, selector de empresa e invitaciones con roles de inventario y caja. |
| Empresas | Perfil legal, NIT, sector, configuración de sucursales, plan solicitado, guía operativa en Inicio y registro de incidentes de soporte. |
| Catálogo e inventario | Productos editables y archivables, presentaciones con código de barras, stock mínimo, importación CSV y XLSX con mapeo, vista previa y stock inicial, exportación de catálogo, Kardex, ajustes, cuarentena y traslados con recepción y diferencias. |
| Compras | Proveedores, órdenes, aprobación, envío registrado, recepciones directas o parciales, costos por lote y devolución al proveedor. |
| Punto de venta y caja | Carrito, búsqueda o escaneo por teclado, FEFO, cobro interno en efectivo o conciliado por referencia de tarjeta y transferencia, pagos mixtos, descuentos autorizados, ticket interno, devolución de efectivo total o parcial, movimientos y arqueo por sucursal. |
| Reportes | Ventas, devoluciones, medios de pago, compras, costos registrados, existencias y alertas de vencimiento. Exportación CSV y Excel, impresión o PDF desde el navegador. |
| Gasolineras | Activación por empresa, precios vigentes e históricos por estación, entradas de combustible por proveedor, galones recibidos y despachados por fecha, despachos al contado o a crédito y abonos por cliente. |
| Actividad | Eventos persistentes de la empresa y registro individual de lectura. |
| Verificación técnica | Pruebas de integración y navegador, flujo de CI, copia y restauración local en una base temporal. |

## Integraciones que requieren cuentas y validación externa

- **FEL**. Perfil, preparación de datos desde una venta y comprobación de credenciales de pruebas para Digifact. La emisión, certificación, consulta fiscal, notas de crédito y anulaciones requieren configurar establecimiento y régimen, confirmar reglas con contador y certificador y completar su sandbox.
- **Suscripciones**. Plan solicitado con precio propuesto, checkout sandbox de Recurrente, consulta del pago con el proveedor y recepción de confirmaciones firmadas y deduplicadas. La cuenta real, facturación recurrente, renovaciones, fallos, cambios de plan y entitlements de producción quedan por validar.
- **Asistente**. Consulta interna de precios y stock por sucursal, con catálogo permitido y límite diario. La respuesta de modelo queda disponible al configurar una clave y modelo de OpenAI para el espacio de prueba. La atención automática por WhatsApp depende del alcance posterior de conversaciones.
- **Producción**. Correo SMTP real, dominio, HTTPS, copias cifradas externas, piloto con datos autorizados y monitoreo del entorno dependen de infraestructura y cuentas del usuario.

## Alcance pendiente de definición o ampliación

- CRM, conversaciones, bandeja, WhatsApp y transferencia a una persona quedan pendientes del documento nuevo de CRM.
- La consola global del proveedor, su MFA y los accesos temporales de soporte requieren cuentas y política de plataforma. El registro local de solicitudes es una función por empresa.
- El piloto de farmacia usa una caja por sucursal, unidades base enteras y catálogo sin carga de imágenes. La revisión del piloto determinará múltiples cajas, reservas, tratamiento fiscal de descuentos y validación de hardware y etiquetas.
- La app móvil y el modo offline robusto pertenecen a la fase futura del documento. Gasolineras también conserva pendientes tanques, surtidores y conciliación física.

[Operaciones y criterios del piloto](egm/operaciones.md)
