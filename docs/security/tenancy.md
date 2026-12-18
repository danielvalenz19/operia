# Aislamiento empresarial y por sucursal

Cada operación se ejecuta en una transacción Prisma. `asUser` establece el actor de sesión. La API exige membresía antes de `selectWorkspace`. PostgreSQL aplica RLS obligatorio con identificadores por empresa. El usuario de migración está separado de `operia_app`, que no tiene `BYPASSRLS`. La aplicación utiliza claves compuestas por empresa para evitar referencias cruzadas.

`MembershipBranch` vincula la membresía y la sucursal de la misma empresa. Las filas físicas con sucursal deben satisfacer RLS empresarial y el alcance de esa sucursal. Los hijos, como abonos, líneas y movimientos, heredan el alcance por sus registros padre. Una transferencia requiere acceso a origen y destino. La asignación de lotes a una venta también verifica el acceso al lote. Una búsqueda agregada respeta las filas disponibles para ese actor.

Las membresías existentes conservan su alcance original hasta que el propietario asigna sucursales. Las transacciones sin selección de empresa sirven para buscar membresías y carecen de acceso a filas de negocio. Los usuarios sin membresía reciben el mismo estado que una empresa no encontrada.

Mantener los archivos futuros en un espacio por empresa y validar acceso antes de emitir URLs. El catálogo exporta dentro del alcance permitido por la API y deniega la exportación global a miembros restringidos. El correo transaccional conserva su referencia por empresa. Una auditoría completa de procesos asíncronos y almacenamiento de archivos requiere incorporar sus rutas y pruebas cuando existan.
