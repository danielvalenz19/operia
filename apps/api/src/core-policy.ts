import { capabilityCatalog, configurableCapabilities, industries, type CapabilityKey, type CapabilityState, type MembershipRole, type WorkspaceAccess } from "@operia/contracts";
import { pilotBlocksCapability, webPilotEnabled } from "./pilot";
import type { Transaction } from "@operia/database";

type Method = "GET" | "POST";
type Rule = { permission: string; capability?: CapabilityKey; companyOnly?: boolean };
type Capabilities = Record<string, Rule>;

const permissions: Record<MembershipRole, readonly string[]> = {
  OWNER: ["*"],
  STOCK_MANAGER: ["products.read", "products.create", "products.update", "products.manage_prices",
    "inventory.read", "inventory.receive", "inventory.adjust", "inventory.transfer", "purchases.read", "purchases.manage",
    "customers.read", "customers.create", "credit.read", "activity.read"],
  CASHIER: ["products.read", "inventory.read", "sales.read", "sales.create", "sales.email", "cash.read", "cash.open", "cash.close", "cash.move",
    "customers.read", "credit.read", "credit.receive", "activity.read"],
};

export const accessRules: Capabilities = {
  "GET /operations/settings": { permission: "organization.manage", companyOnly: true },
  "POST /operations/settings": { permission: "organization.manage", companyOnly: true },
  "POST /operations/branches": { permission: "organization.manage", companyOnly: true },
  "POST /operations/capabilities": { permission: "organization.manage", companyOnly: true },
  "POST /operations/invitations": { permission: "members.invite", companyOnly: true },
  "GET /operations/team/access": { permission: "members.manage", companyOnly: true },
  "POST /operations/team/access": { permission: "members.manage", companyOnly: true },
  "GET /lots": { permission: "inventory.read", capability: "INVENTORY" },
  "POST /lots": { permission: "inventory.receive", capability: "INVENTORY" },
  "GET /operations/catalog": { permission: "products.read", capability: "INVENTORY" },
  "GET /operations/serialized-items": { permission: "inventory.read", capability: "INVENTORY" },
  "POST /operations/catalog/products": { permission: "products.create", capability: "INVENTORY", companyOnly: true },
  "POST /operations/catalog/presentations": { permission: "products.manage_prices", capability: "INVENTORY", companyOnly: true },
  "POST /operations/catalog/import": { permission: "products.create", capability: "INVENTORY", companyOnly: true },
  "GET /operations/catalog/export": { permission: "products.update", capability: "INVENTORY", companyOnly: true },
  "GET /operations/stock": { permission: "inventory.read", capability: "INVENTORY" },
  "POST /operations/stock/adjustments": { permission: "inventory.adjust", capability: "INVENTORY" },
  "POST /operations/stock/transfers": { permission: "inventory.transfer", capability: "INVENTORY" },
  "GET /operations/purchases": { permission: "purchases.read", capability: "PURCHASES" },
  "GET /operations/orders": { permission: "purchases.read", capability: "PURCHASES" },
  "GET /operations/suppliers": { permission: "purchases.read", capability: "PURCHASES" },
  "POST /operations/suppliers": { permission: "purchases.manage", capability: "PURCHASES", companyOnly: true },
  "POST /operations/purchases": { permission: "purchases.manage", capability: "PURCHASES" },
  "POST /operations/orders": { permission: "purchases.manage", capability: "PURCHASES" },
  "GET /operations/sales": { permission: "sales.read", capability: "POS" },
  "GET /operations/receipt-emails": { permission: "sales.email", capability: "POS" },
  "POST /operations/receipt-emails": { permission: "sales.email", capability: "POS" },
  "POST /operations/sales/returns": { permission: "sales.refund", capability: "POS" },
  "POST /operations/sales": { permission: "sales.create", capability: "POS" },
  "GET /operations/credit": { permission: "credit.read", capability: "CREDIT_MANAGEMENT" },
  "GET /operations/credit/customers": { permission: "customers.read", capability: "CREDIT_MANAGEMENT" },
  "POST /operations/credit/customers": { permission: "customers.create", capability: "CREDIT_MANAGEMENT" },
  "POST /operations/credit/payments": { permission: "credit.receive", capability: "CREDIT_MANAGEMENT" },
  "POST /operations/credit/terms": { permission: "organization.manage", capability: "CREDIT_MANAGEMENT", companyOnly: true },
  "GET /operations/credit/statement": { permission: "credit.read", capability: "CREDIT_MANAGEMENT" },
  "GET /operations/expenses": { permission: "expenses.read", companyOnly: true },
  "POST /operations/expenses": { permission: "expenses.create", companyOnly: true },
  "GET /operations/cash": { permission: "cash.read", capability: "POS" },
  "POST /operations/cash/open": { permission: "cash.open", capability: "POS" },
  "POST /operations/cash/close": { permission: "cash.close", capability: "POS" },
  "POST /operations/cash/movements": { permission: "cash.move", capability: "POS" },
  "POST /operations/cash/registers": { permission: "cash.approve", capability: "POS" },
  "GET /operations/activity": { permission: "activity.read", companyOnly: true },
  "POST /operations/activity": { permission: "activity.read", companyOnly: true },
};

export function getAccessRule(method: string, path: string): Rule | undefined {
  const verb: Method = method === "GET" || method === "HEAD" ? "GET" : "POST";
  const route = path.toLowerCase().replace(/\/+$/, "");
  if (route === "/fuel" || route.startsWith("/fuel/")) return { permission: "fuel.manage", capability: "FUEL_MANAGEMENT" };
  if (/^\/operations\/crm\/quotes(?:\/|$)/.test(route)) return { permission: "customers.manage", capability: "QUOTATIONS", companyOnly: true };
  if (route.startsWith("/operations/communications/")) return { permission: "communications.manage", capability: "WHATSAPP", companyOnly: true };
  if (/^\/operations\/arm(?:\/|$)/.test(route)) return { permission: "arm.manage", capability: "ARM", companyOnly: true };
  if (route.startsWith("/operations/crm/")) return { permission: "customers.manage", capability: "CRM" };
  if (route === "/operations/assistant") return { permission: "intelligence.query", capability: "AI_INTELLIGENCE" };
  if (route.startsWith("/operations/saas/")) return { permission: "organization.manage", companyOnly: true };
  if (route.startsWith("/operations/analytics/intelligence")) return { permission: "intelligence.query", capability: "AI_INTELLIGENCE", companyOnly: true };
  if (/^\/operations\/analytics\/(dashboards|schedules|executions)(?:\/|$)/.test(route)) return { permission: "analytics.dashboards", capability: "CUSTOM_DASHBOARDS", companyOnly: true };
  if (route.startsWith("/operations/analytics/")) return { permission: "reports.read", capability: "ANALYTICS" };
  if (route === "/operations/reports") return { permission: "reports.read", capability: "ANALYTICS" };
  if (route.startsWith("/operations/integrations/fel/")) return { permission: "integrations.manage", capability: "FEL", companyOnly: true };
  if (/^\/operations\/sales\/[^/]+\/receipt-emails$/.test(route)) return accessRules[`${verb} /operations/receipt-emails`];
  if (verb === "GET" && /^\/operations\/sales\/[^/]+$/.test(route)) return accessRules["GET /operations/sales"];
  if (verb === "POST" && route.startsWith("/operations/catalog/products/")) return { permission: "products.update", capability: "INVENTORY", companyOnly: true };
  if (verb === "POST" && route.startsWith("/operations/catalog/import/")) return accessRules["POST /operations/catalog/import"];
  if (verb === "POST" && route.startsWith("/operations/orders/")) return accessRules["POST /operations/orders"];
  if (verb === "POST" && route.startsWith("/operations/purchases/")) return accessRules["POST /operations/purchases"];
  if (verb === "POST" && route.startsWith("/operations/activity/")) return accessRules["POST /operations/activity"];
  if (route.startsWith("/operations/credit/statement/")) return accessRules["GET /operations/credit/statement"];
  if (route.startsWith("/operations/stock/")) {
    if (verb === "GET") return accessRules["GET /operations/stock"];
    if (route.startsWith("/operations/stock/transfers")) return accessRules["POST /operations/stock/transfers"];
  }
  if (verb === "GET" && route.startsWith("/lots/")) return accessRules["GET /lots"];
  return accessRules[`${verb} ${route}`];
}

export function enforceCommercialPlans() {
  return process.env.NODE_ENV === "production" || process.env.OPERIA_ENFORCE_LIVE_PLANS === "true";
}

export function hasPermission(role: MembershipRole, key: string) {
  return role === "OWNER" || permissions[role].includes(key);
}

const available = new Set<CapabilityKey>(["POS", "INVENTORY", "PURCHASES", "CREDIT_MANAGEMENT", "FUEL_MANAGEMENT", "CRM", "ANALYTICS", "AI_INTELLIGENCE", "CUSTOM_DASHBOARDS", "FEL", "QUOTATIONS", "WHATSAPP", "ARM"]);
const requiredPlan: Partial<Record<CapabilityKey, string[]>> = { ARM: ["INTELLIGENCE"], CRM: ["CONNECT", "INTELLIGENCE"], QUOTATIONS: ["CONNECT", "INTELLIGENCE"], WHATSAPP: ["CONNECT", "INTELLIGENCE"], CUSTOM_DASHBOARDS: ["CONNECT", "INTELLIGENCE"], AI_INTELLIGENCE: ["INTELLIGENCE"] };
const dependencies: Partial<Record<CapabilityKey, CapabilityKey[]>> = { ARM: ["CRM", "INVENTORY"], POS: ["INVENTORY"], PURCHASES: ["INVENTORY"], CREDIT_MANAGEMENT: ["POS"], FEL: ["POS"], QUOTATIONS: ["CRM", "POS"], WHATSAPP: ["CRM"], CUSTOM_DASHBOARDS: ["ANALYTICS"] };

export async function readWorkspaceAccess(tx: Transaction, organizationId: string, slug: string, membership: { role: MembershipRole; branchRestricted: boolean }): Promise<WorkspaceAccess> {
  const profile = await tx.workspaceProfile.findUnique({ where: { organizationId }, select: { sector: true, taxId: true, certifier: true, requestedPlan: true } });
  const sector = profile?.sector ?? (membership.role !== "OWNER" ? (await tx.$queryRaw<{ sector: string | null }[]>`
    SELECT operia_workspace_industry(${organizationId}::uuid) AS sector
  `)[0]?.sector : undefined);
  const industry = industries.find((key) => key === sector) ?? (sector === "RETAIL" ? "GENERAL_RETAIL" : "PHARMACY");
  const overrides = await tx.organizationCapability.findMany({ where: { organizationId }, select: { capability: true, enabled: true } });
  const fuel = await tx.fuelSettings.findUnique({ where: { organizationId }, select: { organizationId: true } });
  const creditConfigured = await tx.customer.count({ where: { organizationId, creditEnabled: true } });
  const subscription = await tx.liveSubscription.findUnique({ where: { organizationId }, select: { state: true, plan: true, currentEndsAt: true, activatedAt: true } });
  const production = enforceCommercialPlans();
  const purchased = subscription?.state === "active" && subscription.activatedAt && subscription.currentEndsAt && subscription.currentEndsAt > new Date() ? subscription.plan : "COMMERCIAL";
  const plan = production ? purchased : "LOCAL_DEMO";
  const blocked = new Set((await tx.$queryRaw<{ capability: CapabilityKey }[]>`
    SELECT capability FROM operia_blocked_features(${organizationId}::uuid,${industry},${purchased})
  `).map((item) => item.capability));
  const enabled = (key: CapabilityKey) => {
    if (blocked.has(key) || pilotBlocksCapability(key)) return false;
    const override = overrides.find((item) => item.capability === key);
    return override?.enabled ?? (key === "FUEL_MANAGEMENT" ? !!fuel || industry === "FUEL" : available.has(key));
  };
  const capabilities = (Object.keys(capabilityCatalog) as CapabilityKey[]).map((key): CapabilityState => {
    const implemented = available.has(key);
    const included = implemented && (!requiredPlan[key] || !production || requiredPlan[key].includes(purchased));
    const configured = key === "FUEL_MANAGEMENT" ? !!fuel : key === "CREDIT_MANAGEMENT" ? creditConfigured > 0 : key === "FEL" ? !!(profile?.taxId && profile.certifier)
      : key === "AI_INTELLIGENCE" ? !!(process.env.OPERIA_ASSISTANT_ORG === slug && process.env.OPERIA_OPENAI_API_KEY && process.env.OPERIA_OPENAI_MODEL) : implemented;
    return { key, available: implemented, included, configured, enabled: enabled(key) && (dependencies[key]?.every(enabled) ?? true),
      configurable: (configurableCapabilities as readonly string[]).includes(key) };
  });
  const [tenant] = await tx.$queryRaw<{ suspended: boolean }[]>`SELECT operia_tenant_suspended(${organizationId}::uuid) AS suspended`;
  return { ...membership, industry, plan, capabilities, webPilot: webPilotEnabled(), suspended: tenant?.suspended ?? false, permissions: [...permissions[membership.role]] };
}
