# Monitoreo

`/api/v1/health/live` mide el proceso. `/api/v1/health` verifica la conexión a PostgreSQL. Compose usa la sonda de disponibilidad en API y web. Las respuestas de API incluyen Request ID.

```sh
OPERIA_MONITOR_URL=https://piloto.example.test \
OPERIA_MONITOR_BACKUPS=/ruta/copias-confirmadas \
node scripts/pilot-monitor.mjs
```

Ejecutá la sonda desde otro host con acceso de lectura al directorio que confirma las copias transferidas. Valida el certificado HTTPS y la antigüedad del respaldo final por su fecha UTC. Emite JSON en stdout y devuelve código `1` cuando falla una comprobación. `OPERIA_MONITOR_BACKUP_MINUTES` vale `60` y `OPERIA_MONITOR_TIMEOUT_MS` vale `5000` por defecto. Guardá la salida en el historial del monitor y probá la entrega de alertas con los responsables del piloto. La cola SMTP y los recursos del host requieren sus propios indicadores en ese entorno.
