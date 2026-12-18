# Entornos

Desarrollo usa Docker para PostgreSQL y Mailpit. QA automatizado crea datos ficticios en un entorno limpio. El Compose de despliegue puede ejecutarse en staging con un nombre de proyecto, puerto, base, secretos y dominio propios. Usá una URL canónica independiente para Better Auth. Los proveedores de staging requieren cuentas de prueba separadas.

Producción exige HTTPS, correo transaccional autorizado, un plan de backups, monitor fuera de la máquina y aprobación de los módulos que se habiliten.

## Perfil del primer piloto web

Prepará un entorno separado con `compose.production.yaml`, un nombre de proyecto propio y `BETTER_AUTH_URL` con el origen HTTPS canónico. Configurá Nginx con [la plantilla](../../infra/nginx/operia.conf.example) y el certificado del dominio. PostgreSQL y el API quedan en la red privada. Cargá las variables mediante el mecanismo de secretos del ambiente y limitá los permisos del archivo de configuración.

```dotenv
OPERIA_WEB_PILOT=true
OPERIA_WEB_PILOT_EMAILS=operador@example.test,propietario@example.test
OPERIA_LIVE_BILLING=false
OPERIA_ENFORCE_LIVE_PLANS=false
OPERIA_DISABLE_ARM_WORKER=true
```

Compose exige verificar el correo. El SMTP requiere un remitente autorizado y TLS. Al cambiar la lista recreá el servicio `api` con Compose y comprobá altas, sesiones e invitaciones. Hacé la prueba con una empresa ficticia antes de cargar cualquier dato del negocio. [Despliegue](../despliegue.md) · [Lista de salida](../pilots/release-checklist.md)
