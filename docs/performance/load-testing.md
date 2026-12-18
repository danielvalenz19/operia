# Medición local de operaciones

`node scripts/qa-smoke.mjs` crea una empresa ficticia con 64 productos y mide seis rutas autenticadas de lectura. Usa solo loopback y genera p50, p95 y errores. Los resultados guardados en la auditoría indican carga, rutas y entorno. Esta medición no simula miles de registros por empresa ni estrés de escritura o proveedores. Esas mediciones corresponden a QA de staging.
