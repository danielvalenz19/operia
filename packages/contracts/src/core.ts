import { z } from "zod";

export const industries = ["GENERAL_RETAIL", "PHARMACY", "FUEL", "ELECTRONICS", "FASHION", "WHOLESALE", "HARDWARE", "SUPERMARKET"] as const;
export const industryLabels = {
  GENERAL_RETAIL: "Comercio general", PHARMACY: "Farmacia", FUEL: "Gasolinera", ELECTRONICS: "Electrónica",
  FASHION: "Boutique", WHOLESALE: "Distribuidora", HARDWARE: "Ferretería", SUPERMARKET: "Supermercado",
} as const;

export const capabilityCatalog = {
  POS: { title: "Punto de venta", description: "Venta, cobros y caja." },
  CREDIT_MANAGEMENT: { title: "Créditos y cobranzas", description: "Cartera, condiciones y abonos de clientes." },
  INVENTORY: { title: "Inventario", description: "Existencias y movimientos por sucursal." },
  PURCHASES: { title: "Compras", description: "Proveedores, órdenes y recepciones." },
  FUEL_MANAGEMENT: { title: "Gasolineras", description: "Combustible, precios, despachos y cierres." },
  CRM: { title: "CRM", description: "Clientes y oportunidades." },
  ANALYTICS: { title: "Reportes", description: "Indicadores y exportaciones." },
  AI_INTELLIGENCE: { title: "Asistente", description: "Consultas internas de catálogo y stock." },
  FEL: { title: "Preparación FEL", description: "Datos de venta para revisión fiscal." },
  MULTI_WAREHOUSE: { title: "Varias bodegas", description: "Existencias por bodega." },
  SERIAL_TRACKING: { title: "Números de serie", description: "Unidades serializadas." },
  IMEI_TRACKING: { title: "IMEI", description: "Identificación de dispositivos." },
  PRODUCT_VARIANTS: { title: "Variantes", description: "Opciones comerciales de un producto." },
  WARRANTIES: { title: "Garantías", description: "Seguimiento de garantías." },
  QUOTATIONS: { title: "Cotizaciones", description: "Cotizaciones y paso a venta." },
  WHATSAPP: { title: "WhatsApp", description: "Conversaciones y bandeja." },
  CUSTOM_DASHBOARDS: { title: "Paneles personalizados", description: "Selección de métricas y vistas." },
  ARM: { title: "ARM", description: "Agente comercial supervisado." },
} as const;

export type CapabilityKey = keyof typeof capabilityCatalog;
export const configurableCapabilities = ["PURCHASES", "CREDIT_MANAGEMENT", "FUEL_MANAGEMENT", "CRM", "ANALYTICS", "AI_INTELLIGENCE", "FEL", "ARM"] as const;
export const capabilityChangeInput = z.object({ id: z.uuid(), capability: z.enum(configurableCapabilities), enabled: z.boolean() });
export const branchAccessInput = z.object({ id: z.uuid(), userId: z.string().min(1).max(128),
  branchIds: z.array(z.uuid()).min(1).max(100).nullable() });

export type MembershipRole = "OWNER" | "STOCK_MANAGER" | "CASHIER";
export type TeamMember = { userId: string; name: string; role: MembershipRole; branchRestricted: boolean; branches: string[] };
export type CapabilityState = { key: CapabilityKey; available: boolean; included: boolean; enabled: boolean; configured: boolean; configurable: boolean };
export type WorkspaceAccess = {
  webPilot?: boolean;
  role: MembershipRole; branchRestricted: boolean; permissions: string[]; industry: (typeof industries)[number];
  plan: string; suspended: boolean; capabilities: CapabilityState[];
};
