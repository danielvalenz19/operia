import type { Onboarding } from "@operia/contracts";

export const sectors = [
  { slug: "gasolineras", id: "FUEL", title: "Gasolineras", heading: "Despachos, precios y caja por estación", details: "Registrá despachos, fijá precios diarios por estación y revisá diferencias de conciliación. La captura de lecturas es manual." },
  { slug: "farmacias", id: "PHARMACY", title: "Farmacias", heading: "Lotes y vencimientos a la vista", details: "Consultá lotes por fecha, controlá cuarentena y despachá las existencias elegibles que vencen primero." },
  { slug: "electronica", id: "ELECTRONICS", title: "Telefonía y electrónica", heading: "Cada equipo conserva su serie", details: "Recibí unidades por serie o IMEI, trasladalas y elegí el equipo exacto en caja. La gestión de garantías está pendiente." },
  { slug: "comercio", id: "GENERAL_RETAIL", title: "Comercio general", heading: "Ventas, compras y caja conectadas", details: "Registrá ventas, devoluciones y compras. Contrastá las ventas con los cobros y la caja de cada sucursal." },
  { slug: "ferreterias", id: "HARDWARE", title: "Ferreterías y distribuidoras", heading: "Vendé por unidad y por presentación", details: "Mantené referencias en catálogo, registrá compras y trasladá stock entre sucursales. Las conversiones fraccionarias siguen pendientes." },
  { slug: "boutiques", id: "FASHION", title: "Boutiques", heading: "Encontrá stock por talla y color", details: "Creá variantes con SKU, precio y existencias propias. Seleccioná la variante al recibir y vender." },
] as const satisfies readonly { slug: string; id: Onboarding["profile"]["industry"]; title: string; heading: string; details: string }[];
