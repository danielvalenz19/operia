# Release 1.0 · plan técnico

## Definición de salida

La versión 1.0 debe fijar primero un mercado, negocio piloto, sucursal, flujo fiscal y modalidades de pago. El alcance mínimo demostrado por el repositorio es un piloto web cerrado con operación local de catálogo, inventario, caja, ventas manuales, CRM y cotizaciones. Las pruebas no prueban distribución pública, proveedor real, FEL de producción, pagos de comercio por internet, WhatsApp real ni app móvil instalable.

La autorización comercial debe corresponder a lo que el equipo realmente pueda soportar. Si se promete cobro online, factura FEL automática, atención WhatsApp automática o aplicación en tiendas, estos módulos se vuelven gates de lanzamiento y sus bloqueos deben cerrarse antes de venderlos.

## Bloqueos por prioridad

| ID | Prioridad | Bloqueo | Gate de cierre |
|---|---|---|---|
| REL-01 | P0 | Entorno staging, DNS, TLS y remitente real no están asignados | Deploy repetible en staging y correo de alta, invitación, recuperación y comprobante probado |
| REL-02 | P0 | Backup externo, custodia, retención, restore, RPO/RTO y monitor externo pendientes | Restaurar desde destino real en entorno aislado, medir RPO/RTO y recibir alerta externa |
| REL-03 | P0 | Falta empresa piloto, operadores, volumen, dispositivos y aceptación | Acta firmada de aceptación, cifras conciliadas, responsables de incidentes y plan de suspensión |
| REL-04 | P0 condicional | FEL productiva no existe. Requerida si el alcance vende con emisión electrónica integrada | Certificador y proceso fiscal revisados, pruebas autorizadas completas y conciliación aprobada |
| REL-05 | P0 condicional | Pago online a consumidores no implementado. Requerido si se anuncia checkout remoto | Proveedor elegido, pedido/pago/reserva conciliables y pruebas de sandbox aprobadas |
| REL-06 | P0 | Seguridad productiva no verificada en infraestructura objetivo | Revisar secretos, proxy, acceso DB, alertas, permisos, backups, dependencias y respuesta de incidente |
| REL-07 | P1 | Recurrente SaaS live no validado | Checkout, webhooks, renovaciones, mora, cancelación y conciliación probados con cuenta autorizada |
| REL-08 | P1 condicional | WhatsApp real y flujo multimedia/plantillas no verificados | Cuenta Meta autorizada, webhook público, ida/vuelta probada y operación de soporte definida |
| REL-09 | P1 condicional | ARM no responde naturalmente a clientes y no conecta el webhook | Arquitectura 2.0, controles, pruebas adversariales y modo supervisado aceptado |
| REL-10 | P1 | Build Docker tiene contexto de más de 6 GB | .dockerignore revisado, build repetible con contexto reducido y prueba Compose aprobada |
| REL-11 | P2 | Mobile solo tiene export JS | APK/AAB/IPA firmados instalados y validados en dispositivos, revisión de tiendas y recuperación |
| REL-12 | P2 | No hay medición real de costo OpenAI por tenant | Registro de consumo/costo, límites concurrentes y alertas con datos de prueba y proveedor validado |
| REL-13 | P2 | No existe benchmark de carga en el host objetivo | Perfil real acordado, carga sostenida, latencia, error, saturación y plan de escala aprobados |
| REL-14 | P3 | Advertencias del driver pg y limpieza de artefactos Next | Resolver warning o documentar caso y mantener CI desde checkout limpio |

## Fases

### Fase 0 · fijar alcance y responsable

Entregables:

- seleccionar vertical y empresa piloto autorizada.
- decidir venta exclusivamente presencial o pedido remoto.
- acordar modalidades de pago y quién confirma transferencias.
- acordar requisito FEL, certificador y responsables fiscales.
- decidir si WhatsApp es bandeja manual o canal automatizado.
- decidir si ARM se entrega como Playground, asistente con borradores o atención automática.
- fijar tratamiento de datos, horarios, incidentes, soporte y criterios de suspensión.

**Criterio de salida**. Alcance aprobado sin llamar capacidades simuladas integradas.

### Fase 1 · cierre de entorno y seguridad

- Crear staging aislado, dominio y HTTPS.
- Configurar SMTP y validar flujos de acceso.
- Separar roles de despliegue, migración y runtime. Mantener DB privada.
- Configurar secretos desde almacén del entorno. Evitar copiar .env al build.
- Reducir el contexto Docker. Revisar dependencias y ejecutar audit en CI.
- Programar backup fuera del host, custodiar claves, definir retención y probar restauración en instancia independiente.
- Configurar monitor y alertas desde servicio externo. Simular API y DB caídas.
- Ejecutar suite de seguridad, permisos, tenant isolation, restauración y smoke.

**Criterio de salida**. Checklist P0-01/02/06 completado en staging, con reporte de restore y alerta.

### Fase 2 · aceptación del piloto web

- Crear empresa y sucursal con datos ficticios primero.
- Ejecutar catalogación, recepción, caja, venta, devolución y arqueo conforme al alcance seleccionado.
- Validar CRM, cotización, aprobación y stock en concurrencia.
- Ensayar usuario propietario, operador y accesos restringidos.
- Conciliar cifras, comprobar restore y reportar incidencias.
- Completar acta del piloto antes de invitar clientes o activar proveedores.

**Criterio de salida**. Aceptación escrita, volumen probado y responsable de suspensión identificado.

### Fase 3 · activaciones de proveedor separadas

No habilitar todas las integraciones en una sola ventana. Cada integración tiene su propia bandera, runbook y decisión.

- Recurrente SaaS para cobrar planes de Cuadrevo.
- Meta WhatsApp para números y conversaciones de empresas.
- Digifact FEL por empresa y sucursal.
- OpenAI para Intelligence y ARM.
- Pagos de consumidores solo después de implementar el nuevo modelo pedido/pago/reserva.

Para cada una se exige revisión de cuenta, sandbox, firma, redelivery, timeout, conciliación, métricas, soporte y reversión. Cualquier prueba con dinero o mensajes reales requiere autorización separada y explícita fuera de esta auditoría.

### Fase 4 · ampliar el producto

- Ejecutar integración de pedidos y pagos en una tanda posterior aprobada. Reutilizar funciones de inventario bajo el modelo de reserva, no los cobros SaaS.
- Diseñar ARM 2.0 con outbox, memoria borrable, presupuesto y aprobación humana.
- Completar móvil con distribución, cámara, recuperación, accesibilidad, push y políticas de tienda.
- Medir carga real y límites por organización.
- Ampliar analítica y reportes luego de telemetría confiable.

## Orden sugerido de las tandas siguientes

Los siguientes temas son dependencias de planificación, no trabajo autorizado en Tanda 11:

1. Reducir contexto Docker y endurecer pipeline del entorno.
2. Staging, backups externos, alertas, runbook y aceptación de piloto.
3. Selección y prueba de Recurrente para suscripción SaaS, si se cobrará Cuadrevo desde el lanzamiento.
4. Modelo de pedido, pagos de consumidor, reservas y conciliación, solo si el checkout remoto es requisito.
5. Onboarding Meta y operación real de bandeja.
6. ARM 2.0 después de definir políticas, conversación, memoria y gasto.
7. FEL productiva por proveedor y reglas del negocio.
8. Publicación móvil después de dispositivos y revisión de tienda.

La prioridad relativa de pasos 3 a 7 depende del alcance comercial aprobado. La recomendación es no iniciar integración de proveedor hasta completar el paso 2.

## Criterios comunes de go/no-go

- Migraciones aplicadas y estado respaldado en versión de release.
- Check, test, build, Playwright, restore, smoke, permisos, aislamiento e idempotencia aprobados.
- Mocks rotulados y excluidos de afirmaciones de integración real.
- Integraciones deshabilitadas por defecto y separadas por tenant.
- Backup de entorno, restore demostrado y alerta entregada a responsable.
- Dashboard de errores y procedimiento de soporte disponibles.
- Condiciones fiscales, comerciales y de proveedor revisadas con responsables autorizados.
- Aceptación del piloto y plan de rollback aprobados.
- Sin transacciones, mensajes ni clientes reales de prueba sin aprobación separada.

## Estado al cierre de Tanda 11

El código pasa checks, tests, build, Playwright, restore local y smoke local descritos en [resultados de QA](../auditoria/resultados-qa-mvp.md). El despliegue externo y aceptación siguen pendientes. Se recomienda tratar Release 1.0 como **bloqueada para publicación comercial general** hasta cerrar los P0 aplicables al alcance aprobado.
