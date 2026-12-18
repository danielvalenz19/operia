# Dashboards

El propietario puede abrir Resumen ejecutivo, Ventas y margen, Inventario, Cartera y Combustible según capacidades. Cartera consulta obligaciones a corte; Inventario consulta stock actual. Hay indicadores de series y vencimientos. Bodega, garantías y rentabilidad Fuel dependen de fuentes aún incompletas.

Los paneles personalizados se guardan por empresa en AnalyticsDashboard y requieren Connect o Intelligence en producción. Un panel conserva orden, tamaño relativo, nombre, descripción, estado, versión y selección predeterminada. La versión anterior se debe enviar al guardar o borrar. Si cambió, la API devuelve 409 para conservar los cambios del otro editor. Al archivar queda disponible como historial de configuración y pierde el estado predeterminado. Se actualizan todos los widgets a partir de una consulta autorizada.
