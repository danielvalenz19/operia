const catalogo = `
Nombre del producto|Nombre visible|Texto|Sí|2 a 160 caracteres|Gasa de práctica|Permite buscar en catálogo y en POS.
SKU|Código de catálogo|Texto|Sí|Hasta 64 caracteres, distingue referencias|GASA-DEMO|Vincula el registro con importaciones y búsquedas.
Unidad base|Unidad de existencias|Texto|Sí|Hasta 40 caracteres|Unidad|Es la unidad en la que se consume el inventario.
Categoría|Grupo comercial|Texto|No|Hasta 80 caracteres|Insumos|Permite agrupar o filtrar productos.
Marca|Marca comercial|Texto|No|Hasta 80 caracteres|Brisa Demo|Identifica la referencia.
Principio activo, si aplica|Descripción del principio activo|Texto|No|Hasta 100 caracteres|Componente de práctica|Facilita la identificación de referencias farmacéuticas.
Precio por unidad (Q)|Precio base de venta|Importe|Sí|Importe en GTQ con hasta dos decimales|12.00|Se aplica a ventas nuevas cuando corresponde.
Stock mínimo|Umbral de reabastecimiento|Entero|Sí|0 a 1 000 000|5|Permite señalar existencias debajo del mínimo.
Controlar por lote y vencimiento|Activa trazabilidad por lote|Casilla|No|Marcada o desmarcada|Marcada|La recepción pide lote y vencimiento si está activa.
Controlar cada unidad por serie o IMEI|Identifica unidades individuales|Casilla|No|Marcada o desmarcada|Desmarcada para gasas|Recepción y venta identifican las unidades cuando se activa.
Producto activo|Disponibilidad comercial del registro|Casilla|No|Marcada o desmarcada|Marcada|Permite archivar sin borrar el historial.
Restringir venta|Limita elegibilidad en POS|Casilla|No|Marcada o desmarcada|Desmarcada|Afecta la venta del artículo.
`;
const pago = `
Forma de pago|Modalidad del cobro|Selección|Sí|Efectivo, tarjeta/transferencia/pago mixto, crédito comercial o parcial con crédito cuando está incluido|Efectivo|Determina los campos del cobro y la cartera.
Efectivo recibido (Q)|Dinero entregado por el cliente|Importe|Si aplica|GTQ, hasta dos decimales|30.00|Permite calcular el cambio, con Q24 de venta el cambio es Q6.
Descuento de la venta (Q)|Reducción sobre la venta|Importe|No|Solo se muestra al propietario. Total final mayor que Q0|2.00|Reduce el importe cobrado.
Motivo del descuento|Justificación comercial|Texto|Si hay descuento|Hasta 180 caracteres|Promoción de práctica|Conserva el motivo asociado a la venta.
`;
export const diccionarios: Record<string, string> = {


  "ingresar": `
Correo electrónico|Cuenta de Cuadrevo|Correo|Sí|Dirección registrada|andrea@example.test|Identifica la sesión.
Contraseña|Clave de la cuenta|Contraseña|Sí|Clave de la cuenta registrada|Clave personal de demostración|Permite autenticar la cuenta.
Código|Segundo factor cuando se solicita|Texto|Según la cuenta|Seis cifras TOTP o código de recuperación válido|Código vigente del autenticador|Completa la verificación de identidad.
`,
  "recuperar": `
Correo electrónico|Cuándo se solicita el enlace|Correo|Sí|Correo registrado para recibir el mensaje|andrea@example.test|Determina el destinatario de la recuperación.
Nueva contraseña|Nueva clave|Contraseña|Sí si el enlace abre el cambio|Al menos 10 caracteres|Una clave personal larga|Sustituye la clave de acceso.
Confirmar contraseña|Repetición de la clave|Contraseña|Sí si se cambia la clave|Debe coincidir con Nueva contraseña|La misma clave recién elegida|Previene errores de digitación.
`,
  "editar-perfil": `
Razón social|Nombre legal de referencia|Texto|No|Hasta 140 caracteres|Brisa Demo, S. A.|Identifica legalmente a la empresa cuando se registra.
NIT|Identificación tributaria|Texto|No|Hasta 24 caracteres|Usá el del entorno de prueba cuando corresponda|Completa el perfil empresarial.
Sector|Tipo de negocio|Selección|Sí|Sectores visibles en el formulario|Farmacia|Ajusta las preferencias y capacidades sugeridas.
Certificador de interés|Selección de interés declarada|Selección|No|Por seleccionar, INFILE o Digifact|Digifact|Aporta la preferencia del perfil.
Plan solicitado|Preferencia de plan|Selección|Sí|Planes visibles|Plan de demostración según entorno|Registra el interés sin cambiar el contrato efectivo por sí solo.
`,
  "crear-cliente": `
Nombre|Nombre visible del cliente|Texto|Sí|2 a 120 caracteres|Taller Horizonte|Identifica el registro comercial.
Tipo de cliente|Clase de la ficha|Selección|Sí|Persona o Empresa|Empresa|Distingue el tipo de contacto.
Razón social (opcional)|Nombre legal|Texto|No|Hasta 140 caracteres|Taller Horizonte Demo|Complementa la identificación.
NIT (opcional)|Identificación de referencia|Texto|No|Hasta 22 caracteres|Dejá vacío si falta|Complementa la ficha comercial.
Correo (opcional)|Dirección de contacto|Correo|No|Formato de correo. Hasta 254 caracteres|cliente@example.test|Aporta contacto de referencia.
Teléfono (opcional)|Teléfono de contacto|Texto|No|Hasta 25 caracteres|Teléfono ficticio de práctica|Aporta contacto de referencia.
Límite de crédito (Q)|Límite sugerido al registrar|Importe|No|Importe en GTQ. Valor inicial cero|500.00|Alimenta las condiciones si el rol puede configurarlas.
Plazo (días)|Días de crédito sugeridos|Entero|No|0 a 365|30|Define el vencimiento por defecto cuando el crédito esté habilitado.
Observaciones de crédito|Contexto comercial|Texto|No|Hasta 180 caracteres|Cliente de práctica|Documenta las condiciones internas.
`,
  "crear-cotizacion": `
Buscar contacto|Reduce el selector de clientes|Texto|No|Nombre de un contacto visible|Taller Horizonte|Facilita elegir el destinatario.
Cliente|Contacto destinatario|Selección|Sí|Contacto disponible|Taller Horizonte|Vincula la cotización al cliente.
Oportunidad asociada|Negocio vinculado|Selección|No|Oportunidad elegible del contacto|Reposición de enero|Conecta la propuesta con el seguimiento comercial.
Válida hasta|Último día de validez|Fecha|Sí|Fecha válida según la política del flujo|20/12/2026|Delimita emisión y aceptación.
Buscar artículo por SKU o nombre|Reduce el listado de artículos|Texto|No|SKU o nombre existente|GASA-DEMO|Facilita elegir el artículo correcto.
Artículo y cantidad|Renglón y unidades ofrecidas|Selección y entero|Sí por línea|Artículo visible y cantidad positiva|2 gasas|Forma el detalle e importe de la propuesta.
Descuento en quetzales|Reducción comercial|Importe|No|Importe no negativo. La propuesta debe conservar un total válido.|2.00|Reduce el importe presentado.
Motivo del descuento|Justificación|Texto|Si se descuenta|Hasta 160 caracteres|Promoción de práctica|Acompaña la aprobación del descuento.
`,
  "aceptar-cotizacion": `
Evidencia de la decisión|Referencia de la aceptación recibida|Texto|Sí|Hasta 1000 caracteres|Confirmación del pedido DEMO-01|Conserva la evidencia comercial de la decisión.
`,
  "rechazar-cotizacion": `
Evidencia de la decisión|Referencia de la respuesta del contacto|Texto|Sí|Hasta 1000 caracteres|El contacto pospuso la compra|Registra el rechazo de la propuesta.
`,
  "convertir-cotizacion": `
Caja abierta|Turno que recibe el efectivo|Selección|Sí|Una caja abierta de la sucursal de la cotización|Mostrador Demo|Asocia la venta y su cobro al turno.
`,
  "vincular-whatsapp": `
ID de cuenta de WhatsApp Business|Cuenta que administra el número|Texto de dígitos|Sí|5 a 30 dígitos|Usá el ID del ambiente de prueba|Permite verificar que la cuenta posee ese número.
ID del número en Meta|Identificador del número vinculado|Texto de dígitos|Sí|5 a 30 dígitos|Usá el ID de un número de prueba|Determina el canal de recepción y entrega.
Token de acceso de Meta|Credencial del proveedor|Secreto|Sí|Token válido para la cuenta y el número indicados|Usá la credencial protegida de tu entorno|Autoriza la verificación y la integración del canal.
`,
  "atender-whatsapp": `
Respuesta|Mensaje para el contacto|Texto|Sí al enviar|Hasta 3500 caracteres y ventana autorizada|Confirmamos disponibilidad para mañana.|Se añade al historial y solicita entrega al proveedor.
`,
  "nota-whatsapp": `
Nota|Comentario interno sobre el caso|Texto|Sí|Hasta 3500 caracteres|Verificar el SKU de la solicitud de práctica.|Aporta contexto al equipo sin enviar un mensaje al destinatario.
`,
  "asignar-whatsapp": `
Persona responsable|Membresía a cargo de la atención|Selección|Sí para asignar|Persona elegible o Sin asignar|Andrea Demostración|Cambia la asignación de la conversación.
`,
  "consentimiento-whatsapp": `
Decisión|Preferencia que comunicó el contacto|Selección|Sí|Autorizó atención por WhatsApp o Revocó la autorización|Autorizó atención por WhatsApp|Actualiza la autorización operativa de la conversación.
Fuente y evidencia|Cómo se recibió la preferencia|Texto|Sí|Hasta 1000 caracteres|Autorización confirmada en un mensaje de práctica|Deja constancia del contexto.
`,
  "intelligence": `
Datos que querés analizar|Agregado pertinente para la consulta|Selección|Sí|Agregados disponibles según capacidades de la empresa|Ventas|Delimita los datos enviados al análisis.
Pregunta|Consulta de negocio|Texto|Sí|3 a 400 caracteres|¿Cómo variaron las ventas netas del período?|Solicita una interpretación que consume cuota.
`,
  "agregar-sucursal": `
Nombre de la sucursal|Nombre del local|Texto|Sí|2 a 100 caracteres|Jardines Demo|Identifica el destino de operaciones y permisos.
`,
  "invitar": `
Correo de la persona invitada|Cuenta que recibirá el enlace|Correo|Sí|Dirección válida, habilitada en el entorno si aplica|inventario@example.test|Vincula la invitación al correo que aceptará la membresía.
`,
  "acceso-sucursal": `
Alcance|Define qué locales podrá usar el miembro|Selección|Sí|Todas las sucursales o Solo las marcadas|Solo las marcadas|Restringe lecturas y escrituras.
Sucursales|Selección de locales|Casillas|Cuando se limita el acceso|Locales de la misma empresa|Jardines Demo|Habilita los módulos de sucursal en el ámbito elegido.
`,
  "soporte": `
Asunto|Resumen del incidente|Texto|Sí|5 a 120 caracteres|No aparece un lote de práctica|Permite identificar el caso.
Prioridad|Urgencia operativa|Selección|Sí|Normal, Alta o Crítica|Alta|Clasifica la solicitud.
Descripción|Cómo reproducir el problema y su impacto|Texto|Sí|10 a 1200 caracteres|Inventario en Jardines, lote F-DEMO-01 y hora de la consulta|Permite revisar la incidencia.
`,
  "agregar-proveedor": `
Nombre del proveedor|Identidad comercial|Texto|Sí|2 a 120 caracteres|Suministros Horizonte|Aparece en recepciones y órdenes.
NIT (opcional)|Identificación tributaria de referencia|Texto|No|Hasta 22 caracteres|Dejá vacío si no está disponible|Distingue proveedores cuando se conoce.
Contacto|Dato para contactar al proveedor|Texto|No|Hasta 120 caracteres|compras@example.test|Facilita el seguimiento del pedido.
Condiciones comerciales|Acuerdo de referencia|Texto|No|Hasta 200 caracteres|Entregas los martes|Conserva contexto comercial del proveedor.
`,
  "ajustar-conteo": `
Unidades contadas|Saldo real del lote|Entero|Sí|0 a 1 000 000|9|Ajusta el saldo registrado.
Mantener en cuarentena|Separa mercadería bajo revisión|Casilla|No|Marcada o desmarcada|Marcada si el lote está retenido|Afecta la disponibilidad comercial del lote.
Motivo del ajuste|Causa y referencia del conteo|Texto|Sí|3 a 180 caracteres|Conteo de cierre, tres unidades dañadas|Explica el cambio en el historial.
`,
  "despachar-traslado": `
Sucursal de destino|Local que recibirá|Selección|Sí|Sucursal distinta del origen, permitida|Jardines Demo|Define dónde se debe confirmar la recepción.
Unidades a trasladar|Cantidad o series que viajan|Entero o casillas|Sí|Hasta el saldo disponible, series elegibles si corresponde|4|Descuenta el origen y abre unidades en tránsito.
Motivo del traslado|Justificación operativa|Texto|Sí|3 a 180 caracteres|Reposición de mostrador|Acompaña el movimiento en el historial.
`,
  "recibir-traslado": `
Unidades recibidas|Cantidad comprobada en destino|Entero|Sí|0 a cantidad despachada|4|Aumenta el saldo en destino por la cantidad que llegó.
Unidades que llegaron|Series efectivamente recibidas|Casillas|Si controla series|Unidades en tránsito de ese traslado|AUR-001|Identifica qué unidad se acredita.
Motivo de la diferencia|Explica faltantes en la recepción|Texto|Si hay diferencia|Hasta 180 caracteres|Una unidad no llegó en el despacho|Permite revisar la recepción con diferencia.
`,
  "cancelar-traslado": `
Motivo|Explica la cancelación|Texto|Sí|3 a 180 caracteres|El despacho se canceló antes de salir|Deja evidencia del retorno de existencias al origen.
`,
  "agregar-caja": `
Nombre de la caja|Nombre operativo del mostrador|Texto|Sí|2 a 60 caracteres|Mostrador 2 Demo|Distingue el turno y su arqueo dentro de la sucursal.
`,
  "movimiento-efectivo": `
Movimiento|Dirección del flujo de efectivo|Selección|Sí|Ingreso o Egreso|Egreso|Suma o resta del efectivo esperado.
Importe (Q)|Efectivo que entra o sale|Importe|Sí|Monto positivo en GTQ|20.00|Modifica el arqueo esperado en la caja.
Motivo|Justificación de la entrega o retiro|Texto|Sí|3 a 180 caracteres|Retiro parcial de efectivo|Identifica el movimiento en el historial.
`,
  "cerrar-caja": `
Efectivo contado (Q)|Importe físico del turno|Importe|Sí|Monto en GTQ según el recuento|124.00|Se compara contra el efectivo esperado.
Nota de diferencia|Justificación del descuadre|Texto|Cuando corresponda|Hasta 180 caracteres|Se comprobó un faltante de Q2|Acompaña el arqueo y su revisión.
`,
  "registrar-gasto": `
Categoría|Grupo del gasto|Texto|Sí|2 a 60 caracteres|Transporte|Agrupa gastos para su revisión.
Descripción|Concepto del gasto|Texto|Sí|2 a 180 caracteres|Entrega local de práctica|Permite rastrear el pago.
Importe (Q)|Monto pagado|Importe|Sí|Importe positivo en GTQ|25.00|Se registra como gasto de la sucursal.
Fecha|Día de la operación|Fecha|Sí|Fecha válida|13/12/2026|Determina la aparición en reportes del período.
Medio de pago|Origen del pago|Selección|Sí|Efectivo, Tarjeta, Transferencia u Otro|Efectivo|Afecta el esperado de caja solo en efectivo.
Documento de referencia (opcional)|Identificador del respaldo|Texto|No|Hasta 180 caracteres|GAS-DEMO-01|Facilita la conciliación.
Observaciones (opcional)|Contexto adicional|Texto|No|Hasta 180 caracteres|Entrega para sucursal Jardines|Deja notas para revisar el registro.
`,
  "editar-credito": `
Límite (Q)|Máximo autorizado para el cliente|Importe|Sí|No negativo y en GTQ|500.00|Condiciona el crédito disponible.
Plazo (días)|Días acordados para cobrar|Entero|Sí|0 a 365|30|Determina el vencimiento por defecto.
Crédito|Autoriza operaciones nuevas al crédito|Selección|Sí|Habilitado o Deshabilitado|Habilitado|Afecta la elegibilidad del cliente.
Bloqueo|Suspende el uso del crédito|Selección|Sí|Sin bloqueo o Bloqueado|Sin bloqueo|Impide nuevas ventas financiadas cuando se activa.
Observaciones|Contexto de las condiciones|Texto|No|Hasta 180 caracteres|Condiciones de práctica|Permite revisión interna.
`,
  "registrar-abono": `
Abono (Q)|Importe pagado|Importe|Sí|Positivo y dentro del saldo pendiente|50.00|Reduce el saldo que se debe cobrar.
Medio de pago|Cómo llegó el dinero|Selección|Sí|Efectivo, Tarjeta o Transferencia|Transferencia|El efectivo requiere una caja abierta de la sucursal.
Referencia|Identificador del abono electrónico|Texto|Si se paga con tarjeta o transferencia|Hasta 80 caracteres|AB-DEMO-02|Facilita la conciliación del cobro.
`,
  "actividad-crm": `
Tipo|Clase de seguimiento|Selección|Sí|Tipos disponibles en el formulario|Tarea|Determina si la actividad permite completarse.
Asunto|Detalle del seguimiento|Texto|Sí|Hasta 1000 caracteres|Confirmar fecha de entrega|Queda visible en el perfil del contacto.
Vencimiento en Guatemala|Fecha objetivo|Fecha|No|Fecha local válida|16/12/2026|Ayuda a decidir qué atención priorizar.
`,
  "programar-reporte": `
Nombre|Nombre de la programación|Texto|Sí|2 a 80 caracteres|Ventas de Jardines|Identifica el reporte en la lista.
Frecuencia|Intervalo de generación|Selección|Sí|Opciones del formulario|Semanal|Determina cuándo se vuelve a generar.
Primera ejecución|Primer día de generación|Fecha|Sí|Fecha válida|14/12/2026|Programa el primer reporte.
`,
  "crear-cuenta": `
Nombre|Nombre de usuario visible|Texto|Sí|Hasta 100 caracteres|Andrea Demostración|Identifica a la persona en la cuenta.
Correo electrónico|Dirección de inicio de sesión|Correo|Sí|Formato de correo y elegibilidad del entorno|andrea@example.test|Recibe verificación e invitaciones dirigidas a la cuenta.
Contraseña|Clave de acceso|Contraseña|Sí|Mínimo 10 caracteres|Una clave personal larga|Protege la sesión.
`,
  "crear-empresa": `
Nombre comercial|Nombre mostrado en el selector de empresa|Texto|Sí|Ingresá un nombre reconocible|Farmacia Brisa|Identifica el espacio en la aplicación.
Identificador del espacio|Identificador de empresa|Texto|Sí|Único y con formato admitido por el formulario|farmacia-brisa-demo|Distingue el espacio en el sistema.
`,
  "crear-producto": catalogo, "editar-producto": catalogo,
  "registrar-entrada": `
Producto|Referencia que llega|Texto|Sí|2 a 160 caracteres|Gasa de práctica|Identifica el artículo del lote.
SKU|Identificador del artículo|Texto|Sí|Hasta 64 caracteres|GASA-DEMO|Vincula la entrada al producto.
Código de lote|Referencia del lote recibido|Texto|Sí|Hasta 64 caracteres|F-DEMO-01|Permite localizar el lote y su historial.
Sucursal|Local que recibe las unidades|Selección|Sí|Sucursal autorizada|Sucursal principal|Determina dónde quedan las existencias.
Vencimiento|Fecha del lote|Fecha|Sí|Fecha válida|01/01/2090|Determina el estado de vencimiento.
Unidades|Cantidad recibida|Entero|Sí|1 a 1 000 000|12|Aumenta el saldo disponible si el lote es apto.
`,
  "recibir-compra": `
Proveedor|Empresa que entrega la mercadería|Selección|Sí|Proveedor existente|Suministros Horizonte|Vincula la recepción al directorio.
No. de documento|Referencia de la entrega|Texto|Sí|Documento del proveedor|BRISA-REC-01|Permite localizar y conciliar la recepción.
Buscar por nombre o SKU|Filtra la lista de artículos|Texto|No|Nombre o SKU registrado|GASA-DEMO|Acota el selector sin modificar el artículo.
Producto del catálogo|Artículo que se recibe|Selección|Sí|Producto elegible del catálogo|Gasa de práctica|Determina el SKU y las reglas de trazabilidad.
Variante|Combinación específica|Selección|Si aplica|Variante disponible del producto|Azul M|Distribuye existencias a la combinación correcta.
Unidades recibidas|Cantidad por línea|Entero|Sí|1 a 1 000 000|12|Determina cuánto ingresa al inventario.
Costo por unidad (Q)|Costo unitario de compra|Importe|Sí|GTQ con hasta dos decimales|3.00|Aporta datos de costo de las unidades.
Código de lote|Lote consignado en la entrega|Texto|Si controla lotes|Hasta 64 caracteres|F-DEMO-01|Vincula la recepción con el lote.
Vencimiento|Fecha de expiración|Fecha|Si controla lotes|Fecha válida|01/01/2090|Se usa al ordenar lotes aptos por vencimiento.
Serie o IMEI de cada unidad|Identidad individual|Texto multilínea|Si controla series|Una línea por unidad. Serie, IMEI 1 e IMEI 2 separados por barra vertical cuando apliquen.|AUR-001|Permite seguir la unidad en traslados y venta.
`,
  "abrir-caja": `
Fondo inicial (Q)|Efectivo contado al comienzo|Importe|Sí|Importe no negativo en GTQ|100.00|Es la base del efectivo esperado del turno.
`,
  "vender-contado": pago,
  "cobrar-combinado": pago + `
Efectivo, tarjeta o transferencia aplicado (Q)|Monto por medio|Importe|Según el reparto|Suma igual al total de la venta cuando no hay crédito|Efectivo 10.00 y tarjeta 14.00|Separa el cobro de caja del electrónico.
Referencia de tarjeta o transferencia|Identificador del pago electrónico|Texto|Según medio|Hasta 80 caracteres|REF-DEMO-01|Facilita conciliar el cobro electrónico.
`,
  "vender-credito": pago + `
Cliente|Cuenta que asume la deuda|Selección|Sí para crédito|Cliente elegible con crédito disponible|Taller Horizonte|Vincula la obligación con la cartera.
Saldo al crédito (Q)|Parte de la venta financiada|Importe|Si se paga una parte|Mayor que cero y dentro del total y límite|120.00|Agrega la obligación pendiente al cliente.
Vence el|Fecha de vencimiento|Fecha|No|Fecha válida conforme a la operación|15/01/2027|Determina cuándo el saldo pasa a vencido.
`,
  "precio-fuel": `
Combustible|Tipo de combustible|Selección|Sí|Tipo ofrecido por la estación|Regular|Selecciona la tarifa.
Precio por galón (Q)|Tarifa de la estación|Importe|Sí|GTQ por galón|32.00|Se aplica a los despachos a partir de su vigencia.
Vigente desde|Inicio de vigencia|Fecha|Sí|Día local actual o posterior|14/12/2026|Define cuándo cambia el precio mostrado.
`,
  "conciliar-fuel": `
Identificador de tanque o surtidor|Nombre del equipo medido|Texto|Sí por fila|Hasta 50 caracteres|TQ-REG-01|Distingue las lecturas y revisiones.
Lectura inicial (gal)|Registro de apertura|Decimal|Sí por fila|Galones|500.000|Base del volumen físico o despachado.
Lectura final (gal)|Registro de cierre|Decimal|Sí por fila|Galones|490.000|Permite contrastar con los movimientos del sistema.
Archivo de lecturas|Carga de datos de la estación|CSV|No|Formato aceptado en el diálogo|lecturas-demo.csv|Rellena las lecturas para revisar antes de guardar.
Motivo de diferencia o corrección|Justifica la conciliación|Texto|Según cierre o revisión|Hasta 300 caracteres|Corrección de lectura de cierre|Conserva contexto junto al historial.
`,
};
export const ampliaciones: Record<string, { ejemplo?: string; estados?: string; error?: string; impacto?: string }> = {
  "recibir-compra": { ejemplo: "Recibí 12 gasas a Q3 del proveedor Suministros Horizonte. La ficha muestra 12 unidades ingresadas y Q36 de costo de compra.", impacto: "La recepción alimenta Inventario, Kardex y los costos conocidos. Una línea recepcionada puede devolverse dentro del saldo elegible." },
  "crear-producto": { ejemplo: "Creá Gasa de práctica (GASA-DEMO), unidad Unidad, precio Q12 y mínimo 5. Después recibí el lote F-DEMO-01.", error: "«Revisá los datos del producto.» Compará los campos contra el formulario y simplificá el SKU antes de guardar otra vez." },
  "registrar-entrada": { ejemplo: "Agregá 12 unidades del lote F-DEMO-01 de Gasa de práctica en Sucursal principal. Buscá el código después de guardar.", impacto: "Aumenta el saldo del lote y registra un movimiento de entrada." },
  "vender-contado": { ejemplo: "Vendé dos gasas a Q12 y recibí Q30. Verificá cambio de Q6, ticket de Q24 y dos unidades menos.", error: "«El total debe ser mayor que Q0.» Revisá cantidades y descuento. Si el inventario cambió, actualizá la búsqueda antes de confirmar." },
  "cobrar-combinado": { ejemplo: "Cobrá Q24 con Q10 en efectivo y Q14 por tarjeta, y anotá una referencia de práctica.", error: "«Los pagos y el saldo al crédito deben sumar el total de la venta.» Recalculá la suma antes de confirmar." },
  "vender-credito": { error: "«No hay clientes con crédito disponible. Habilitalo en Cuentas por cobrar.» Pedí al propietario revisar el cliente y su límite.", impacto: "Genera una obligación por el saldo financiado. Los abonos posteriores se registran en cartera." },
  "cerrar-caja": { ejemplo: "Fondo de Q100 más Q24 de ventas en efectivo deja Q124 esperados si no hubo otros movimientos.", estados: "Caja cerrada → Caja abierta → Arqueo guardado. La autorización para aprobar una diferencia depende del rol." },
  "recibir-orden": { estados: "Borrador → Aprobada → Enviada. Una entrega menor al pendiente deja Recepción parcial. El pedido pasa a Recibida al completar las cantidades o a Cancelada al cerrar el saldo permitido." },
  "recibir-traslado": { estados: "El despacho deja las unidades en tránsito. La recepción acredita destino. Una cancelación elegible repone el origen." },
  "emitir-cotizacion": { estados: "El borrador se emite, se acepta y puede convertirse en venta. El permiso del enlace expira o puede revocarse." },
  "precio-fuel": { ejemplo: "10 galones de Regular a Q30 cuestan Q300. Con vigencia nueva de Q32, el mismo volumen cuesta Q320. El despacho previo conserva Q300." },
  "registrar-abono": { ejemplo: "Taller Horizonte adeuda Q120 por una sola obligación. Un abono de Q50 deja Q70 pendientes.", impacto: "En efectivo registra el movimiento de caja de la sucursal y reduce el saldo de cartera." },
};
export const metricas = [
  ["Ventas netas", "Ventas menos descuentos y devoluciones del alcance elegido.", "Confirmaciones POS y despachos Fuel según el canal.", "Compará rangos equivalentes. Puede bajar si crecen las devoluciones.", "Revisá el volumen y las devoluciones antes de ajustar precios."],
  ["Ticket promedio", "Importe de ventas tras descuento dividido por el número de transacciones. Sin operaciones queda sin valor.", "Totales y conteo de ventas en Analytics.", "El tamaño y la mezcla de pedidos cambian el promedio.", "Compará tiendas del mismo canal y períodos parecidos."],
  ["Rentabilidad POS", "Venta y costo de unidades con costo registrado. El panel indica la cobertura.", "Líneas de venta y costos conocidos en recepciones.", "Un margen incompleto puede ocultar parte del costo real.", "Corregí costos faltantes antes de decidir sobre rentabilidad."],
  ["Arqueos", "Contraste entre lo esperado y lo contado al cerrar.", "Turnos de caja en el período.", "La diferencia expresa descuadre de efectivo. Revisá medio de cada movimiento.", "Investigá cobros, devoluciones, retiros y gastos del turno."],
  ["Cartera al corte", "Saldo de obligaciones considerando los abonos aplicados hasta el corte.", "Libro de crédito y alcance de sucursales.", "El corte del reporte puede diferir del saldo que ves hoy en Cartera.", "Priorizá los vencidos y contrastá el estado de cuenta antes de contactar."],
  ["Inventario al consultar", "Existencias actuales en el ámbito consultado.", "Saldos de inventario al momento de leer el reporte.", "Cambiar el período de ventas puede dejar el stock igual.", "Usá Kardex para explicar un saldo anterior."],
  ["Ranking POS", "Ordena las categorías de la dimensión seleccionada por el resultado registrado.", "Datos POS agrupados por dimensión.", "Un artículo sin ventas puede quedar fuera del ranking.", "Cruzá stock y varios períodos para evaluar la rotación."],
];
