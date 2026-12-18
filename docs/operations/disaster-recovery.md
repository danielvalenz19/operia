# Recuperación

Ante pérdida de base, suspendé escrituras e identificá la última copia confirmada del almacén autorizado. Levantá un proyecto Compose separado con PostgreSQL 17 y roles compatibles. Cargá la configuración del proyecto de recuperación y usá un directorio temporal en almacenamiento protegido.

```sh
docker compose -f compose.production.yaml -p operia-recuperacion up -d --wait db
TMPDIR=/ruta/temporal-protegida bash scripts/pilot-restore.sh \
  operia-recuperacion /ruta/copia.dump.cms /ruta/backup.crt /ruta/backup.key
```

El comando comprueba la integridad criptográfica y el formato antes de escribir. Restaura en una base temporal dentro del proyecto indicado, comprueba migraciones y RLS, y elimina la base y el dump temporal al terminar. Este es un ensayo de recuperación. Para volver al servicio, conservá la instancia original para investigación y recuperá a una instancia de destino bajo coordinación del incidente. Validá usuarios, stock, ventas, crédito y colas antes de cambiar tráfico. Si el entorno tenía proveedores activos, conciliá las operaciones aceptadas durante la caída.

Registrá la hora del último dato recuperado y el tiempo total hasta volver a operar. Los objetivos del brief son una hora de pérdida máxima de datos y cuatro horas hasta recuperar el servicio. Su verificación requiere el almacén y el entorno objetivo. [Respuesta a incidentes](incidents.md)
