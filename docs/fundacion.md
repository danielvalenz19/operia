# Fundación local

El flujo cubre registro e inicio de sesión local, empresa, sucursal principal, alta de lotes y consulta. La verificación de correo, la recuperación de cuenta y las invitaciones se prueban en Mailpit. El despliegue exige correo verificado. En inventario, las cantidades representan unidades enteras y la entrada corresponde a un lote nuevo. El flujo de compras y el Kardex completo amplían este modelo en una etapa posterior.

PostgreSQL está publicado solo en loopback. Better Auth usa las tablas de identidad. El API Express usa Prisma para las operaciones de empresa e inventario. Next.js reenvía `/api/*` a Express para mantener el mismo origen en la sesión web. Los archivos `.env` se generan en local y quedan fuera de Git.

El [documento EGM de fundación](egm/fundacion-local.md) registra el alcance y los criterios verificables.
