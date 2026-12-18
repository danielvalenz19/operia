# Tanda 08 · ARM

Entrega local de un agente supervisado con versiones restaurables, cola PostgreSQL, búsqueda de catálogo, propuestas, aprobación idempotente en CRM y toma de control. Playground admite ejecución determinista. El adaptador de OpenAI es opcional y está limitado a consultas ficticias de Playground.

La prueba automatizada comprueba aislamiento de sucursal, backend de precios, aprobación concurrente, inventario sin cambios y vencimiento de una propuesta al tomar control o pausar. El flujo no habilita respuestas autónomas por WhatsApp. Pendientes de lanzamiento incluyen la integración pública de webchat, base de conocimiento, seguimientos, evaluación generativa con credenciales autorizadas y controles granulares por equipo. [Diseño del módulo](../egm/operia-arm.md)

La evaluación del planificador usa una respuesta simulada con herramienta válida y otra con una herramienta fuera del catálogo. Se verificó que el backend calcula los importes y deriva la respuesta inválida a atención humana.

[Captura de Playground con cotización ficticia](tanda-08-evidencia/arm-playground.png)
