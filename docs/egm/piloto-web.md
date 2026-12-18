# Piloto web cerrado

## Problema operativo

Un negocio necesita ensayar catálogo, caja y reportes con operadores identificados antes de autorizar el uso comercial. El entorno debe impedir altas públicas y operaciones que dependan de proveedores sin validar.

## Reglas y datos

- El perfil `OPERIA_WEB_PILOT=true` requiere HTTPS y verificación por correo. La lista de correos autorizados se mantiene en la configuración del ambiente. Quitar un correo corta su acceso a la API de negocio, aunque conserve una sesión de autenticación vigente.
- La lista autoriza el acceso al entorno. La membresía, el rol y la sucursal siguen determinando a qué datos puede acceder cada operador. El ensayo usa empresas y datos inventados en una base separada.
- FEL, WhatsApp, ARM e Intelligence quedan desactivados por política del ambiente. Los webhooks de Meta y Recurrente, la cotización pública, el demo y la administración de integraciones devuelven `403`. Los comprobantes internos por SMTP siguen disponibles. La configuración externa del piloto mantiene desactivados el cobro automático y las exigencias de suscripción.
- Se reutilizan los usuarios, membresías, cajas, ventas, cartera y cola SMTP de PostgreSQL. Las migraciones de permisos permiten registrar el evento y el resultado idempotente del abono en la misma transacción que el pago, con relación al actor y a una sucursal autorizada.

## Contrato y estados visibles

| Punto de entrada | Comportamiento |
| --- | --- |
| `POST /api/auth/sign-up/email` | Rechaza con `403` los correos fuera de la lista. El correo permitido debe verificar su enlace antes de ingresar. |
| Invitaciones de empresa | Rechaza con `403` a un invitado fuera de la lista. El flujo habitual de membresía sigue aplicando para los admitidos. |
| Acceso al espacio | Informa `webPilot` y las capacidades efectivas. El frontend oculta Integraciones y las acciones FEL del ticket. |
| `/api/v1/health/live` y `/api/v1/health` | Distinguen si el proceso atiende y si puede consultar PostgreSQL. |

## Criterios de aceptación

- Verificar correo y cookies por HTTPS. Confirmar el rechazo de un correo ajeno al piloto y la separación entre empresas.
- Abrir caja, vender al contado y a crédito, registrar un abono, entregar un comprobante interno y conciliar el cierre. Repetir una solicitud de venta y un abono sin duplicar sus efectos.
- Restaurar un respaldo cifrado en una instancia separada y conciliar los valores del ensayo. Rechazar el archivo alterado antes de enviarlo a PostgreSQL.
- Comprobar que el monitor detecta la copia vencida, distingue la caída de PostgreSQL y vuelve a estado normal al recuperarse el servicio.

[Lista de salida](../pilots/release-checklist.md) · [Guía del entorno](../deployment/environments.md)
