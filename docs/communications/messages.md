# Mensajes y notas

La bandeja muestra texto entrante y saliente, notas internas y estado de entrega. Los mensajes que el adaptador aún no puede representar aparecen con un aviso. El envío toma el ID de operación del cliente y reclama una sola solicitud saliente. Si la respuesta de Graph se pierde, el estado queda pendiente de verificación para evitar duplicar el envío. Las notas se archivan como `NOTE` y nunca llaman al proveedor.
