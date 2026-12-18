# Configuración inicial

El alta de empresa crea organización, membresía OWNER, sucursal principal, perfil y estado de onboarding junto al evento de alta. El mismo identificador con los mismos datos de alta devuelve la empresa original al fundador. Un identificador ocupado por otra empresa devuelve 409.

`GET /operations/saas/onboarding` consulta el progreso y la lista de preparación real. `POST` guarda un paso con su versión, una vez a la vez. La pantalla permite volver a pasos guardados y retomarlos en otra sesión. Los pasos son empresa y sector; nombre, logotipo y capacidades; preferencia de plan; y preparación de sucursal, catálogo, caja e invitaciones. Finalizar registra un evento de actividad y abre el tablero o inventario. Los pasos no exigen completar todas las tareas antes de entrar a la operación.

El país, moneda y zona horaria actuales son Guatemala, GTQ y America/Guatemala. El logo acepta PNG, JPEG o WebP de hasta 18 KB. El nombre y logo se presentan en el comprobante interno. Falta un adaptador de almacenamiento de medios general y preferencias regionales editables.
