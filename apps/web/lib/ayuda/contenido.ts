import acceso from "./articulos/acceso.ts";
import administracion from "./articulos/administracion.ts";
import inventario from "./articulos/inventario.ts";
import compras from "./articulos/compras.ts";
import caja from "./articulos/caja.ts";
import ventas from "./articulos/ventas.ts";
import clientes from "./articulos/clientes.ts";
import crm from "./articulos/crm.ts";
import integraciones from "./articulos/integraciones.ts";
import combustible from "./articulos/combustible.ts";
import analisis from "./articulos/analisis.ts";
import mobile from "./articulos/mobile.ts";
import guias from "./articulos/guias.ts";
import sectores from "./articulos/sectores.ts";
import equipo from "./articulos/equipo.ts";
import soluciones from "./articulos/soluciones.ts";
import { ampliaciones, diccionarios } from "./detalles.ts";

export const version = "1.0";
export const actualizado = "13 de diciembre de 2026";
export const baseAyuda = "/ayuda";

export const temas = [
  ["acceso", "Primeros pasos", "Acceso, empresas y navegación"],
  ["administracion", "Administración", "Preparación, sucursales, equipo y suscripción"],
  ["inventario", "Productos e inventario", "Catálogo, lotes, movimientos y traslados"],
  ["compras", "Compras y proveedores", "Órdenes, entregas y devoluciones"],
  ["ventas", "Ventas y punto de venta", "Cobros, tickets y devoluciones"],
  ["caja", "Caja y gastos", "Turnos, efectivo, arqueos y gastos"],
  ["clientes", "Clientes y cobranza", "Condiciones de crédito, saldos y abonos"],
  ["crm", "CRM y cotizaciones", "Contactos, seguimiento y conversión a venta"],
  ["analisis", "Reportes e inteligencia", "Indicadores, paneles y análisis del negocio"],
  ["combustible", "Gasolineras", "Precios, despachos y conciliación física"],
  ["integraciones", "Integraciones y ARM", "FEL de prueba, WhatsApp y agentes supervisados"],
  ["mobile", "Cuadrevo Mobile", "Acceso, consultas y venta móvil"],
  ["guias", "Procesos completos", "Guías desde la preparación hasta la conciliación"],
  ["sectores", "Industrias", "Farmacia, estaciones, tecnología, moda y comercio"],
  ["equipo", "Rutas por rol", "Capacitación para propietarios, inventario y caja"],
  ["soluciones", "Solución de problemas", "Diagnóstico, preguntas frecuentes y definiciones"],
] as const;

const contenido = [acceso, administracion, inventario, compras, caja, ventas, clientes, crm, integraciones, combustible, analisis, mobile, guias, sectores, equipo, soluciones].flat();

export const articulos = contenido.map((articulo) => ({
  ...articulo,
  campos: diccionarios[articulo.id]?.trim().split("\n").filter(Boolean).map((linea) => linea.split("|")),
  ...ampliaciones[articulo.id],
}));
export type Articulo = (typeof articulos)[number];
export const porId = new Map(articulos.map((entry) => [entry.id, entry]));
export const temaDe = (key: string) => temas.find(([id]) => id === key);
export const hrefArticulo = (id: string) => `${baseAyuda}/${id}`;
export const hrefManual = (id: string) => `${baseAyuda}/manuales/${id}`;
export const imagen = (id: string) => `${baseAyuda}/capturas/${id}.jpg`;

const en = (...keys: string[]) => articulos.filter(({ tema }) => keys.includes(tema)).map(({ id }) => id);
const sector = (id: string) => [id, ...(porId.get(id)?.relacionados ?? [])];
export const manuales = [
  ["general", "Manual general de usuario", articulos.map(({ id }) => id)],
  ["implementacion", "Configuración e implementación inicial", ["implementar-empresa", ...en("acceso"), "preparar-empresa", "agregar-sucursal", "invitar", "acceso-sucursal"]],
  ["administracion", "Administración empresarial", en("administracion", "crm", "integraciones")],
  ["ventas", "Ventas y punto de venta", [...en("ventas"), "ciclo-venta", "abrir-caja", "cerrar-caja"]],
  ["inventario", "Productos e inventario", [...en("inventario"), "ciclo-traslado", "solucion-inventario"]],
  ["compras", "Compras y proveedores", [...en("compras"), "ciclo-compra"]],
  ["caja", "Caja y finanzas operativas", [...en("caja"), "ciclo-venta", "solucion-caja"]],
  ["cobranza", "Clientes y cobranza", [...en("clientes"), "ciclo-credito", "solucion-pago"]],
  ["analisis", "Dashboards e inteligencia empresarial", [...en("analisis"), "ciclo-revision", "solucion-reportes"]],
  ["seguridad", "Seguridad y permisos", ["ingresar", "recuperar", "verificar-correo", "seguridad-cuenta", "revocar-sesiones", "roles", "invitar", "aceptar-invitacion", "acceso-sucursal", "actividad", "solucion-acceso"]],
  ["farmacias", "Manual para farmacias", sector("manual-farmacia")],
  ["gasolineras", "Manual para gasolineras", ["manual-gasolinera", ...en("combustible")]],
  ["tecnologia", "Manual para tiendas de tecnología", sector("manual-tecnologia")],
  ["distribuidoras", "Manual para distribuidoras", [...new Set([...sector("manual-mayorista"), ...sector("manual-ferreteria")])]],
  ["minoristas", "Manual para comercios minoristas", sector("manual-minorista")],
  ["empleados", "Guía rápida para empleados", [...en("equipo"), "navegar", "ciclo-venta", "ciclo-compra", "mobile-ingreso", "mobile-venta"]],
  ["soluciones", "Manual de solución de problemas", en("soluciones")],
  ["moda", "Manual para tiendas de moda", sector("manual-moda")],
] as const;

export const capturasSecundarias: Record<string, string[]> = {
  "registrar-entrada": ["inventario-vacio", "inventario"],
  "abrir-caja": ["caja-abierta"],
  "activar-fuel": ["gasolineras"],
};
export const capturas: Record<string, string> = {
  "carrito-pos": "Carrito con una unidad de práctica antes de confirmar el cobro.",
  "ticket-pos": "① Ticket interno generado por una venta de práctica en efectivo.",
  "error-pago-pos": "① La suma de los medios de pago debe coincidir con el total antes de confirmar.",
  "despacho-fuel": "① Formulario de despacho con el combustible y el precio vigente de la estación.",
  "conciliacion-fuel": "① Cierre físico por combustible con lecturas de tanques y surtidores.",
  entrada: "① Formulario de alta de lote. La sucursal y las unidades se guardan juntas.",
  producto: "① Formulario Nuevo producto. Los controles inferiores definen trazabilidad y venta.",
  recepcion: "① Recibir compra. Seleccioná el producto antes de completar los campos de trazabilidad.",
  importacion: "① Vista del importador antes de elegir el archivo.",
  "abrir-caja": "① Fondo inicial del turno en quetzales.",
  "cerrar-caja": "① Formulario de arqueo de la caja seleccionada.",
  "precio-fuel": "① Configuración de la tarifa por galón y su fecha efectiva.",
  "activar-fuel": "① Activación de la operación de combustibles y preferencia de crédito.",
  "inventario-vacio": "Inventario de la empresa de demostración antes de registrar su primer lote.",
  "caja-abierta": "Caja de demostración después de registrar un fondo inicial de Q100.",
};
