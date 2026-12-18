# Tanda 09 · Production y QA

La preparación local amplía las sondas de disponibilidad de Compose, verifica restauración en una base separada, añade medición reproducible de lectura y prepara la exportación móvil en CI. La suite conserva verificaciones multisectoriales, autenticación y proveedores simulados. [Trazabilidad](requirements-traceability.md)

Staging externo, publicación general, monitoreo con alertas, backups fuera del host, ensayos de recuperación con SLA, medición de carga alta y pilotos autorizados quedan pendientes. [Lista de salida](../pilots/release-checklist.md)

La medición de loopback enviaba hasta 6 solicitudes simultáneas por ruta con 64 productos ficticios. Pasaron 144 lecturas, con p95 entre 12 y 26 ms y ningún error en un Mac con 10 CPU lógicas y 16 GiB. El restore local reconstruyó una copia de 1.969.753 bytes en alrededor de un segundo. Estos escenarios cubren verificación funcional local. [Medición de lecturas](tanda-09-evidencia/lecturas-locales.json)

Las imágenes Linux de API y web arrancaron con el Compose de despliegue y una base efímera nueva. Pasaron las dos sondas, el rechazo HTTP 401 sin sesión y la verificación de usuario sin privilegios. La base efímera aplicó las 45 migraciones. La revisión final de dependencias registró cero avisos altos y críticos y cuatro moderados. [Auditoría de seguridad](../security/production-audit.md)

## Ensayo del primer piloto web del 13 de diciembre de 2026

El laboratorio arrancó las imágenes de producción con 47 migraciones, Nginx, un certificado de prueba confiable y Mailpit con STARTTLS. Pasaron alta por lista de correos, verificación, invitación, cookie protegida, restricción de origen, bloqueo de proveedores y separación de empresas y sucursales. Un cajero restringido abrió caja, registró una venta al contado y otra a crédito, cobró un abono, envió un comprobante y concilió el cierre. El escenario repitió la venta y el abono sin duplicarlos.

Con 64 artículos ficticios, 48 lecturas en tandas de 12 solicitudes terminaron con p95 de 69 ms. El archivo cifrado de 500.237 bytes se restauró en otro PostgreSQL y conservó ventas, crédito, saldo de inventario, arqueo y entrega del comprobante. Una copia alterada falló durante el descifrado. El monitor detectó un respaldo vencido, devolvió disponibilidad `503` al detener PostgreSQL y volvió a disponibilidad normal al restaurar el servicio. El proceso del API permaneció activo. [Evidencia del ensayo](tanda-09-evidencia/piloto-web-local.json)

La prueba de cobranza llevó a acotar las políticas SQL del evento y la idempotencia del abono. El ensayo de caída llevó a manejar la pérdida de conexiones inactivas del pool de autenticación. La plantilla de Nginx omite los parámetros de consulta de verificación e invitación en su registro de acceso. [Permisos](../security/permissions.md) · [Monitoreo](../operations/monitoring.md)

Pasaron el chequeo de tipos, la compilación, 10 pruebas de API y 7 recorridos de Playwright contra el build de Next.js. Una ejecución con el servidor de desarrollo devolvió un `500` intermitente del proxy al crear una empresa. El recorrido pasó con la compilación de producción.

El ensayo se reproduce con `bash scripts/qa-web-pilot.sh` después de construir las imágenes `operia-api:qa-web-pilot` y `operia-web:qa-web-pilot`. El workflow manual de GitHub Actions usa el mismo comando. Quedan la ejecución en el entorno objetivo, el volumen de trabajo del negocio y la aceptación operativa. [Lista de salida](../pilots/release-checklist.md)
