# Operia Mobile

## Problema y reglas

El personal necesita ubicar mercancía, consultar ventas y cobrar desde un teléfono o tablet. La app autentica con la misma cuenta de Operia y resuelve empresa, sucursal y capacidades mediante el API existente. POS usa el motor de venta y su identificador idempotente.

## Contrato, estado y aceptación

Expo Router navega pantallas nativas. SecureStore conserva material de sesión con Better Auth. RTK Query guarda lecturas temporalmente. El cliente usa empresas, acceso, lotes, catálogo, ventas, caja, CRM, cartera y bandeja bajo `/api/v1`. Los estados muestran carga, error, falta de red y venta pendiente de confirmación. Los criterios comprobables son exportación Android e iOS, sesión autorizada y ventas confirmadas por el servidor. [Resultados](../auditoria/tanda-10-resultados.md)
