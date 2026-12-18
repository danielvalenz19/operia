# Seguridad de Operia Console

`PlatformOperator` determina el acceso global. Sus roles son ADMIN, SUPPORT y BILLING. Requiere correo verificado, MFA inscrito y verificación de TOTP para operaciones. Un propietario empresarial sin asignación global recibe 403. El rol de ejecución carece de permisos directos para editar asignaciones globales, estados de empresa, catálogo publicado o auditoría. Funciones definidoras con parámetros fijos devuelven vistas de metadatos y limitan cada acción al rol correspondiente.

El alta de operador requiere una operación administrativa del entorno con cuenta aprobada y MFA ya habilitado. En una base de desarrollo se verifica de manera reversible con:

```sh
docker compose exec -T db sh -ec 'psql -U "$POSTGRES_USER" -d operia' < scripts/check-console-local.sql
```

El script usa identidades y organizaciones ficticias y revierte la transacción. En producción se debe asignar una cuenta verificada mediante el proceso de administración autorizado y revocar el acceso con `PlatformOperator.active=false`. La configuración existente de soporte continúa separada. No existe suplantación de usuarios.
