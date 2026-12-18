import type { CapabilityKey } from "@operia/contracts";

export function webPilotEnabled() {
  return process.env.OPERIA_WEB_PILOT === "true";
}

const excludedCapabilities = new Set<CapabilityKey>([
  "FEL", "WHATSAPP", "ARM", "AI_INTELLIGENCE",
]);

export function pilotBlocksCapability(capability: CapabilityKey) {
  return webPilotEnabled() && excludedCapabilities.has(capability);
}

function pilotEmails() {
  return (process.env.OPERIA_WEB_PILOT_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export function pilotAllowsEmail(email: string) {
  return !webPilotEnabled() || pilotEmails().includes(email.trim().toLowerCase());
}

export function validateWebPilot(origin: string) {
  if (!webPilotEnabled()) return;
  if (new URL(origin).protocol !== "https:" || process.env.OPERIA_REQUIRE_VERIFIED_EMAIL !== "true") {
    throw new Error("El piloto web requiere HTTPS y verificación de correo.");
  }
  const emails = pilotEmails();
  if (!emails.length || emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error("Configurá correos autorizados en OPERIA_WEB_PILOT_EMAILS.");
  }
}
