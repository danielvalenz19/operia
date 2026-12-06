# EGM · Fundación local de Operia

## Decisión inicial

Crear una base local verificable y probar el flujo registro → empresa → sucursal → entrada → consulta. La primera pantalla debe funcionar para el encargado de inventario con datos persistidos.

## Contratos y controles

- PostgreSQL tiene un rol local para migraciones y un rol de aplicación sujeto a RLS. Cada transacción operativa lleva el usuario autenticado y la empresa seleccionada, tras comprobar la membresía.
- La empresa, la membresía Owner y la sucursal inicial se crean en una transacción. Una repetición con el mismo nombre e identificador devuelve la empresa existente al creador.
- Una entrada crea el lote y registra su movimiento en la misma transacción. La clave de negocio de lote incluye empresa, sucursal, producto y código. Los duplicados se señalan al operador.
- Sello define el lenguaje visual. Los estados principales son vigente, por vencer y vencido. Las fechas se calculan en Guatemala.

## Criterios de aceptación

Crear dos cuentas y empresas. Demostrar que cada una puede ver sus propios lotes, que las consultas cruzadas fallan y que PostgreSQL aplica aislamiento con el rol de aplicación. Confirmar que un doble registro concurrente de empresa genera una sola sucursal y que repetir la entrada no duplica su movimiento. En navegador, completar el recorrido, filtrar los datos y comprobar teclado y ancho móvil.

## Pendientes de la siguiente entrega

Ampliar identidad con verificación de correo y recuperación. Completar catálogo, unidades, importación, administración de sucursales, compras, FEFO y ajustes de stock. Conservar un registro de decisiones y resultados por módulo. Este documento aplica el marco EGM como contexto de implementación. La revisión formal independiente queda registrada cuando se ejecute.

## Evidencia local

El 6 de diciembre de 2026 se aplicaron las dos migraciones en PostgreSQL 17. Las pruebas de integración cubrieron concurrencia en altas, colisión entre empresas, entrada duplicada, lectura de movimientos, acceso cruzado y fecha de Guatemala. Playwright recorrió el registro, creación y cambio de empresa, alta y detalle de lote, búsqueda, filtros, teclado y persistencia de la sesión en 320, 390, 768 y 1440 px. Los datos de la prueba son ficticios.
