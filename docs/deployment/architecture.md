# Arquitectura de despliegue

El proxy HTTPS sirve Next.js y sus rutas hacia Express. Compose publica web solo en loopback. PostgreSQL y Express permanecen en la red interna. API y web corren como usuario no privilegiado. Un proceso puntual de migración usa el rol de propietario y el API usa el rol limitado de aplicación. PostgreSQL también aloja las colas existentes, incluida ARM.

Los secretos y la infraestructura externa pertenecen al entorno de despliegue. [Guía vigente](../despliegue.md)

La [plantilla de Nginx](../../infra/nginx/operia.conf.example) describe el proxy de loopback con un dominio ficticio. La instalación requiere el dominio y el certificado aprobados para el piloto.

Compose configura límites iniciales de CPU y memoria por servicio y rotación de logs de Docker. Los límites se pueden ajustar con las variables `OPERIA_DB_*`, `OPERIA_API_*` y `OPERIA_WEB_*` del archivo Compose después de medir el piloto.
