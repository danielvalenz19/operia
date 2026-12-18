# Empresas y sucursales

Una sesión puede asociarse a varias empresas. El selector reutiliza organizaciones accesibles por membresía. Se mantiene una sola base y la API establece `operia.user_id` y `operia.organization_id` en la transacción. El RLS de sucursal y las reglas de rol siguen aplicando al cambiar de empresa.

El límite contratado de sucursales se guarda al preparar el checkout y se comprueba durante el alta de sucursal o estación cuando la suscripción está activa. Una empresa por encima de ese límite mantiene sus sucursales y no puede crear más. El perfil de suspensión es independiente del estado de cobro. El propietario puede consultar su contrato, solicitudes y soporte durante suspensión. Los procesos de lectura autorizada conservan los permisos existentes. La plataforma preserva los registros al suspender o reactivar.
