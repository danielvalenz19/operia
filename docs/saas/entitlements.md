# Derechos de uso

La API resuelve implementación disponible, inclusión por plan, activación empresarial, configuración operativa y permisos de usuario. El plan solicitado se guarda como preferencia. En producción el plan efectivo proviene de una suscripción confirmada, activa y vigente. En local se usa el modo de demostración. `OPERIA_ENFORCE_LIVE_PLANS=true` reproduce los derechos de producción en las pruebas.

Los controles de publicación se aplican por empresa, industria, plan o alcance global. Cualquier bloqueo aplicable desactiva la capacidad. Restablecer un control solo elimina ese bloqueo y no concede permisos ni cambia lo contratado. La consola exige MFA y motivo para escribir. Intelligence valida además la activación persistente y la cuota de consultas antes de reservar.
