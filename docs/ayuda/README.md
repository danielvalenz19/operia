# Mantenimiento del Centro de Ayuda

El Centro de Ayuda vive en `/ayuda`. El acceso se ofrece desde el ingreso, la barra de cuenta y el sitio comercial. Los manuales en línea permiten seguir vínculos de capítulos. Las descargas A4 se publican como archivos estáticos con la aplicación web. El código y los documentos internos de operación viven en el repositorio.

## Actualizá un procedimiento

1. Verificá rol, capacidad, sucursal, rutas y reglas en la pantalla y en el servicio. Probá con datos ficticios en un entorno local.
2. Editá el tema correspondiente en `apps/web/lib/ayuda/articulos`. Conservá el identificador de los artículos existentes para que funcionen los enlaces guardados. Agregá los pasos en orden y explicá el efecto de la operación en el resultado.
3. Revisá campos, ejemplos, estados, impactos y errores en `apps/web/lib/ayuda/detalles.ts`. Actualizá fecha, versión, definición de los manuales y capturas secundarias en `apps/web/lib/ayuda/contenido.ts` al preparar una edición.
4. Registrá evidencia específica en `docs/ayuda/validacion.json` solo cuando se haya ejecutado la comprobación asociada. Diferenciá la evidencia API, recorrido web o verificación en proveedor. La matriz registra una vista asociada aun si la captura solo muestra el módulo general.
5. Regenerá inventario de código, matriz y búsqueda. Capturá las vistas necesarias en una base de demostración. Si cambiás el nombre de un recurso, cambiá también sus referencias.
6. Renderizá los PDF desde una instancia con los cambios y revisá páginas, enlaces internos y descargas antes de publicar. El título y el logotipo provienen del manual en línea. Definí `CUADREVO_HELP_SUPPORT_EMAIL` si se usa un canal empresarial distinto del módulo Soporte. Reiniciá o reconstruí web con ese valor antes de renderizar la edición.

```sh
node scripts/audit-help.mjs
node scripts/check-help.mjs --write
node scripts/capture-help.mjs
node scripts/render-help-pdfs.mjs
node scripts/check-help.mjs --pdf
python3 scripts/check-help-pdfs.py --contact-sheets /tmp/cuadrevo-revision-pdf
pnpm test:e2e tests/e2e/help.spec.ts
pnpm check
pnpm build
```

Capturas, PDF y Playwright apuntan al servidor local en el puerto 3000 por defecto. Si se usa otra instancia, definí `HELP_ORIGIN` para cada comando. Para capturas debe coincidir con el origen autorizado por el API de esa instancia. El script de capturas escribe en `apps/web/public/ayuda/capturas` y crea una empresa ficticia. El generador de PDF admite identificadores de manual como argumentos para editar solo una selección. El comprobador Python usa `pypdf`. Las hojas de contacto también requieren `pypdfium2` y `Pillow`.

## Registros de entrega

- [Auditoría y límites](auditoria.md)
- [Inventario de implementación](inventario.json)
- [Matriz por tarea](matriz.csv)
- [Documentación técnica interna](tecnica.md)
- [Evidencia por procedimiento](validacion.json)
- [Seguimiento e informe](entrega.md)
