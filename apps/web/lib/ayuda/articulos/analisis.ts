export default [
  {
    "id": "resumen-operativo",
    "tema": "analisis",
    "submodulo": "Inicio",
    "titulo": "Interpretá el resumen de una sucursal",
    "roles": "Propietario · reports.read",
    "requisitos": "Analytics activo y sucursal disponible",
    "ruta": "General → Inicio → Aplicar fechas",
    "objetivo": "Revisá ventas, caja y existencias al iniciar o cerrar la jornada.",
    "pasos": [
      "Elegí sucursal, Desde y Hasta, y aplicá las fechas.",
      "Leé el neto después de devoluciones y el reparto de ventas brutas entre efectivo, medios electrónicos y crédito.",
      "Revisá abonos, gastos, recepciones y margen con costo conocido.",
      "Abrí Ir a Caja o Ver existencias cuando necesités el detalle de la sucursal."
    ],
    "resultado": "Las ventas del período y el efectivo cobrado representan hechos distintos. Las existencias son actuales aunque cambies el rango.",
    "relacionados": [
      "indicadores",
      "consultar-gastos"
    ],
    "captura": "inicio"
  },
  {
    "id": "reportes",
    "tema": "analisis",
    "submodulo": "Reportes",
    "titulo": "Exportá un reporte operativo",
    "roles": "Propietario · reports.read",
    "requisitos": "Analytics activo y período válido",
    "ruta": "Analytics → Reportes → Exportar Excel o Imprimir o guardar PDF",
    "objetivo": "Conservá evidencia de un período para una revisión interna.",
    "pasos": [
      "Elegí sucursal y rango de fechas.",
      "Pulsá Aplicar fechas y revisá los datos en pantalla.",
      "Pulsá Exportar Excel para descargar la tabla o Imprimir o guardar PDF para usar el navegador.",
      "Comprueba fechas y sucursal antes de compartir el resultado."
    ],
    "resultado": "La salida corresponde a los filtros aplicados. Las existencias se consultan al momento si la vista las incluye.",
    "relacionados": [
      "resumen-operativo",
      "indicadores"
    ],
    "captura": "reportes"
  },
  {
    "id": "indicadores",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Compará indicadores y períodos",
    "roles": "Propietario · reports.read",
    "requisitos": "Analytics activo; datos en sucursales permitidas",
    "ruta": "Analytics → Analytics → Ventas netas",
    "objetivo": "Medí el cambio entre períodos y localizá los factores operativos que lo explican.",
    "pasos": [
      "Seleccioná Desde, Hasta, Comparar con y sucursales. Si Gasolineras está disponible, elegí Canal.",
      "Aplicá filtros y recorré Ventas netas, Rentabilidad POS y Arqueos.",
      "En Ranking POS elegí la dimensión que querés comparar.",
      "Revisá Cartera al corte e Inventario al consultar. Inspeccioná el detalle antes de decidir."
    ],
    "resultado": "Las series comparan rangos y canales aplicados. Un margen incompleto requiere revisar costos de recepción antes de interpretar la rentabilidad.",
    "relacionados": [
      "resumen-operativo",
      "personalizar-panel"
    ],
    "captura": "analytics"
  },
  {
    "id": "personalizar-panel",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Guardá un panel de Analytics",
    "roles": "Propietario · analytics.dashboards",
    "requisitos": "Derecho de paneles personalizados",
    "ruta": "Analytics → Analytics → Panel",
    "objetivo": "Prepará una vista de seguimiento que se pueda reutilizar.",
    "pasos": [
      "Abrí el editor de panel nuevo o existente.",
      "Completá Nombre y Descripción y decidí si será predeterminado.",
      "Elegí métrica, dimensión, vista y ancho de cada widget, y cambialos de orden si hace falta.",
      "Guardá y volvé a seleccionarlo en Panel para comprobar el resultado."
    ],
    "resultado": "Un diseño guardado organiza indicadores autorizados. No cambia ventas, inventario ni cartera.",
    "relacionados": [
      "indicadores",
      "programar-reporte"
    ],
    "captura": "analytics"
  },
  {
    "id": "programar-reporte",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Programá un reporte",
    "roles": "Propietario · analytics.dashboards",
    "requisitos": "Paneles personalizados activos y filtros revisados",
    "ruta": "Analytics → Analytics → Reportes programados → Programar reporte",
    "objetivo": "Dejá disponible una exportación periódica para revisión interna.",
    "pasos": [
      "Aplicá los filtros que deberá usar el reporte.",
      "Abrí Programar reporte. Indicá Nombre, Frecuencia y Primera ejecución.",
      "Guardá y revisá la lista de programaciones.",
      "Después de la fecha prevista, consultá Historial de ejecuciones y el resultado disponible."
    ],
    "resultado": "El reporte se genera a la hora indicada en pantalla. Para detener ejecuciones futuras usá Cancelar junto a la programación.",
    "relacionados": [
      "indicadores",
      "reportes"
    ],
    "captura": "analytics"
  },
  {
    "id": "intelligence",
    "tema": "analisis",
    "submodulo": "Intelligence",
    "titulo": "Consultá Intelligence sobre datos empresariales",
    "roles": "Propietario · intelligence.query",
    "requisitos": "Derecho, proveedor habilitado y cuota disponible",
    "ruta": "Analytics → Intelligence",
    "objetivo": "Pedí una lectura de agregados autorizados cuando un indicador requiere contexto.",
    "pasos": [
      "Abrí Intelligence y elegí Datos que querés analizar.",
      "Escribí una pregunta concreta con período y ámbito operativo, y ejecutala.",
      "Leé análisis, fuente y supuestos antes de usar el resultado.",
      "Contrastá las cifras con Analytics o Cartera antes de tomar una decisión."
    ],
    "resultado": "La respuesta depende de datos, alcance y cuota. Es una interpretación y no una garantía de resultado financiero.",
    "relacionados": [
      "indicadores",
      "asistente"
    ],
    "captura": "analytics"
  },
  {
    "id": "asistente",
    "tema": "analisis",
    "submodulo": "Asistente",
    "titulo": "Usá el Asistente cuando esté configurado",
    "roles": "Propietario · intelligence.query",
    "requisitos": "IA incluida y proveedor configurado para la empresa",
    "ruta": "Analytics → Asistente",
    "objetivo": "Formulá una pregunta acotada sobre los datos disponibles del negocio.",
    "pasos": [
      "Abrí Asistente desde el menú si está visible.",
      "Escribí la pregunta con una referencia y un período claros.",
      "Enviá la consulta y revisá el texto y el contexto de la respuesta.",
      "Contrastá un hallazgo con el módulo operativo antes de actuar."
    ],
    "resultado": "La disponibilidad y el alcance dependen de la configuración. El módulo no ejecuta por sí solo ajustes, compras ni cobros.",
    "relacionados": [
      "intelligence",
      "indicadores"
    ],
    "captura": ""
  },
  {
    "id": "exportar-analytics",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Descargá indicadores de Analytics",
    "roles": "Propietario · reports.read",
    "requisitos": "Datos cargados con filtros accesibles",
    "ruta": "Analytics → Analytics → CSV, Excel o Imprimir / PDF",
    "objetivo": "Archivá el corte de trabajo o compartilo en un formato que pueda revisarse fuera del sistema.",
    "pasos": [
      "Elegí el panel y aplicá fechas, sucursales y canal que querés repetir.",
      "Revisá el resumen de fechas y sucursales bajo los filtros.",
      "Elegí CSV, Excel o Imprimir / PDF según el destino.",
      "Abrí el resultado y comprobá fechas, sucursales e indicadores."
    ],
    "resultado": "El archivo contiene datos del análisis seleccionado. Conservá el alcance junto con la exportación para poder reproducirlo.",
    "relacionados": [
      "indicadores",
      "reportes"
    ],
    "captura": "analytics"
  },
  {
    "id": "mantener-panel",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Duplicá, archivá o eliminá un panel",
    "roles": "Propietario · analytics.dashboards",
    "requisitos": "Panel guardado y permiso de personalización",
    "ruta": "Analytics → Analytics → Panel → Duplicar, Editar o Eliminar",
    "objetivo": "Actualizá paneles del equipo cuando cambia el seguimiento.",
    "pasos": [
      "Elegí un panel propio desde Panel.",
      "Para conservar una copia de trabajo, pulsá Duplicar, ajustá su nombre y guardá.",
      "Para retirar el panel cotidiano, abrí Editar y marcá Archivado cuando corresponda.",
      "Para borrar el diseño, pulsá Eliminar y comprobá el nombre en la confirmación."
    ],
    "resultado": "Archivar conserva el diseño en el selector con esa marca. Eliminar quita ese panel guardado. Las operaciones de origen siguen en sus módulos.",
    "relacionados": [
      "personalizar-panel",
      "exportar-analytics"
    ],
    "captura": "analytics"
  },
  {
    "id": "descargar-programado",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Descargá una ejecución programada",
    "roles": "Propietario · analytics.dashboards",
    "requisitos": "Ejecución finalizada correctamente",
    "ruta": "Analytics → Analytics → Historial de ejecuciones → Descargar CSV",
    "objetivo": "Recuperá el resultado generado en el corte programado.",
    "pasos": [
      "Abrí Reportes programados y localizá Historial de ejecuciones.",
      "Buscá el reporte por nombre y fecha de generación.",
      "Si la ejecución se completó, pulsá Descargar CSV.",
      "Comprobá que corresponde al período esperado antes de compartirlo."
    ],
    "resultado": "Si la ejecución todavía no está disponible, revisá hora prevista, filtros y estado de la programación.",
    "relacionados": [
      "programar-reporte",
      "cancelar-programado"
    ],
    "captura": "analytics"
  },
  {
    "id": "cancelar-programado",
    "tema": "analisis",
    "submodulo": "Analytics",
    "titulo": "Cancelá un reporte programado",
    "roles": "Propietario · analytics.dashboards",
    "requisitos": "Programación activa",
    "ruta": "Analytics → Analytics → Reportes programados → Cancelar seguido del nombre",
    "objetivo": "Detené la generación futura de un informe que ya no necesita el equipo.",
    "pasos": [
      "Ubicá la programación por nombre y frecuencia.",
      "Pulsá Cancelar junto a su nombre y confirmá.",
      "Revisá el estado y el historial de ejecuciones anteriores."
    ],
    "resultado": "Cancelar una programación detiene nuevas ejecuciones y permite conservar el historial ya generado.",
    "relacionados": [
      "programar-reporte",
      "descargar-programado"
    ],
    "captura": "analytics"
  },
  {
    "id": "habilitar-intelligence",
    "tema": "analisis",
    "submodulo": "Intelligence",
    "titulo": "Administrá el acceso a Intelligence y su cuota",
    "roles": "Propietario · intelligence.query",
    "requisitos": "Capacidad efectiva y proveedor disponible cuando se consulte",
    "ruta": "Analytics → Intelligence → Habilitar análisis o Deshabilitar análisis",
    "objetivo": "Controlá si el espacio puede enviar consultas y revisá el consumo mensual.",
    "pasos": [
      "Abrí Intelligence y leé las consultas iniciadas y la cuota del mes.",
      "Pulsá Habilitar análisis para habilitar consultas de la empresa o Deshabilitar análisis para pausarlas.",
      "Si indica que el proveedor está pendiente, revisá su configuración con la persona responsable de la plataforma.",
      "Si llegaste a la cuota, registrá el uso y la cantidad disponible al solicitar revisión."
    ],
    "resultado": "El aviso de consumo aparece desde el 80 % de la cuota. Habilitar análisis no configura por sí solo el proveedor.",
    "relacionados": [
      "intelligence",
      "soporte"
    ],
    "captura": "analytics"
  }
];
