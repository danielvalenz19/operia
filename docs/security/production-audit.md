# Auditoría de seguridad productiva

La suite local verifica sesión, MFA web, autorización por empresa y sucursal, origen en mutaciones, permisos de consola, firmas simuladas y restricciones de la cola ARM. El restore comprueba RLS forzado bajo el rol de aplicación. El perímetro productivo, revisión de dependencias desplegadas, secretos, retención y límites de tráfico se verifican antes del piloto externo. [Trazabilidad](../auditoria/requirements-traceability.md)

La auditoría de dependencias detectó avisos altos en Zod de Expo CLI y en el decodificador usado por Expo Router. Los reemplazos en el lockfile y un parche de compatibilidad de importación dejaron cero altos o críticos en `pnpm audit --prod`. Quedan cuatro avisos moderados en herramientas transitivas del ecosistema Expo. [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) · [decode-uri-component](https://github.com/advisories/GHSA-qr28-fpjm-wq7f)
