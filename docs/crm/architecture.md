# Arquitectura CRM

PostgreSQL comparte `Customer` con caja y cartera. El perfil combina consultas por identificador y empresa. El tablero lee `Opportunity` y cada movimiento valida la versión. Las cotizaciones tienen fotografía y acciones persistidas. `RetailSale` es la fuente de verdad de conversión y alimenta Analytics por su vía normal.

Los contratos de entrada están en `packages/contracts/src/crm.ts` y `commercial.ts`. [Permisos CRM](permissions.md)
