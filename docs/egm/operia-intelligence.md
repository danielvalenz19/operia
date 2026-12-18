# Operia Intelligence · Tanda 03

## Problema operativo

El propietario necesita interpretar datos de su empresa con fuentes consultables y conocer su cuota.

## Reglas y datos

Un titular con capacidad activa el análisis por organización. El servicio calcula los agregados seleccionados y reserva un intento en AnalyticsAiRun antes de llamar al proveedor. AnalyticsAiConfig guarda activación y cuota. No se conserva el texto de la pregunta ni de la respuesta en la base.

## Contrato y estados

`GET /operations/analytics/intelligence` devuelve activación, configuración, consultas usadas y tokens. `POST /operations/analytics/intelligence` recibe ID, pregunta, filtros y selección de datos. Devuelve texto y cifras de referencia. La interfaz indica proveedor pendiente, consulta en curso, éxito y fallo recuperable.

## Criterios de aceptación

Con suite de proveedor simulado, comprobar cifras del sistema, argumentos estrictos, rechazo cuando está deshabilitado y reserva concurrente que solo permite una consulta al llegar a la cuota. El tablero sigue consultando datos cada vez que el proveedor falla. Ver [herramientas](../analytics/ai-tools.md) y [seguridad](../analytics/security.md).
