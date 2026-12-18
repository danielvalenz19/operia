# Respaldos

`scripts/check-local-restore.sh` crea un dump custom con permisos privados y restaura a una base temporal. Verifica migraciones, RLS forzado, falta de acceso sin contexto y existencia de la cola. El script elimina su archivo y base temporal al terminar. [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html)

## Copia cifrada del piloto

Ejecutá con la configuración del proyecto Compose cargada y con Docker y OpenSSL 3 disponibles. La máquina de origen usa el certificado público del destinatario. Custodiá la clave privada por separado y conservá las claves que correspondan al período de retención.

```sh
bash scripts/pilot-backup.sh operia-piloto /ruta/backup.crt /ruta/copias-locales
```

El comando transmite el dump en formato custom directamente a OpenSSL CMS con AES-256-GCM y publica un archivo `operia-AAAAMMDDTHHMMSSZ.dump.cms` después de completarlo. Los respaldos llevan fecha UTC. El nombre aparece en stdout para que el proceso de transferencia pueda identificarlo. El SQL incluye los binarios FEL almacenados en la base. Los secretos de aplicación requieren su propia custodia y recuperación.

Programá generación y transferencia con margen para el objetivo de una hora. Publicá la copia definitiva en el almacén externo después de completar la transferencia. Restringí las escrituras, conservá versiones y verificá una restauración periódica desde una copia ya transferida. El cifrado verifica la integridad del archivo durante la restauración. Su procedencia depende de los controles del almacén. [Recuperación](disaster-recovery.md)
