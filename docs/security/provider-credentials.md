# Credenciales de proveedores

FEL y WhatsApp cifran credenciales con AES-256-GCM, nonce independiente y datos asociados que vinculan empresa, proveedor y sucursal o número. `OPERIA_PROVIDER_MASTER_KEY` contiene 32 bytes aleatorios codificados en Base64 y se inyecta en el entorno del API. Los DTO muestran el estado de verificación. La clave vive en el gestor de secretos externo y los respaldos de base se cifran aparte.

Rotá la credencial de Digifact guardando el establecimiento y verificándolo de nuevo. En WhatsApp, el propietario puede revocar el canal y volver a vincularlo con un token vigente. Recurrente conserva sus llaves y secretos por ambiente en el proceso del API. La rotación automatizada de la clave maestra con versionado de claves queda pendiente.
