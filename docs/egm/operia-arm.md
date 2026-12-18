# Operia ARM

## Problema y reglas

Una persona necesita contestar consultas comerciales con precios y existencias verificables. El agente interpreta una solicitud y el servidor consulta el catálogo dentro de una sucursal autorizada. Las aprobaciones producen un borrador de CRM con la misma lógica comercial. La conversación conserva el control humano.

## Datos, API y estados

`ArmAgent` mantiene el estado y una revisión de control. `ArmVersion` guarda configuraciones inmutables. `ArmRun` registra entrada autorizada, versión, resultado, consumo y decisión. `MessageConversation.controlVersion` invalida resultados previos cuando cambia el control. El propietario usa `GET /operations/arm`, `POST /operations/arm/versions`, `POST /operations/arm/state`, `POST /operations/arm/runs` y `POST /operations/arm/runs/:id/decision`.

El agente pasa por Borrador, Activo y Pausado. Las ejecuciones muestran cola, progreso, resultado, derivación, obsolescencia o fallo. Una propuesta comercial queda pendiente de revisión hasta que la persona decide.

## Aceptación

Comprobar aislamiento por empresa y sucursal, valores obtenidos del catálogo, vigencia de la versión, aprobación de un solo uso, invalidación por pausa o toma de control y ejecución sin escritura comercial en Playground. [Resultados](../auditoria/tanda-08-resultados.md)
