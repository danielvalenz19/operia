# Lista de salida del primer piloto web

- [x] Imágenes de producción, migraciones y proxy HTTPS probados en Compose con datos ficticios.
- [x] Alta por lista de correos, verificación, invitaciones, permisos de sucursal y separación entre empresas.
- [x] Catálogo, caja, venta, crédito, abonos y arqueo. El escenario comprueba reintentos y comprobantes internos por correo local.
- [x] Copia cifrada restaurada en otro PostgreSQL. RLS, conciliación de cifras y rechazo de una copia alterada verificados.
- [x] Monitor HTTPS probado con respaldo vencido y caída de PostgreSQL. El servicio se recuperó sin reiniciar el API.
- [ ] Asignar el entorno de staging y configurar el DNS y el certificado del dominio.
- [ ] Autorizar el remitente y comprobar correo real de alta, invitación, recuperación y comprobantes.
- [ ] Programar copias cifradas fuera del host, custodiar las claves y acordar retención. Recuperar una copia del destino real y medir pérdida de datos y tiempo de restablecimiento.
- [ ] Operar el monitor desde otro host, registrar historial y confirmar que una alerta de servicio o respaldo llega al responsable.
- [ ] Acordar empresa, sucursal, volumen y periféricos. Ensayar con operadores, conciliar cifras y registrar la aceptación.
- [ ] Aprobar el alcance, autorizaciones de datos y documentación aplicable. Acordar con el negocio el sistema de facturación durante el ensayo.

Las integraciones de Digifact, Recurrente, Meta y OpenAI requieren validaciones con sus cuentas antes de activar cada módulo. Firma, dispositivos y tiendas tienen su propia salida para Mobile. [Auditoría de QA](../auditoria/tanda-09-resultados.md) · [Acta del piloto](acta-de-piloto.md)
