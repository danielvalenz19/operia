# CI y entrega

El workflow QA instala con lockfile congelado y ejecuta migraciones, typecheck, pruebas API, compilación web, restauración, exportación móvil y Playwright. El pipeline de publicación aún depende de acceso al registro y a infraestructura autorizada. Los tags de imágenes pueden seleccionarse mediante `OPERIA_API_IMAGE` y `OPERIA_WEB_IMAGE`.
