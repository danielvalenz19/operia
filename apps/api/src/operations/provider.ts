import { ApiError } from "../workspace";

export async function providerJson(url: string, request: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, { ...request, signal: AbortSignal.timeout(7500), redirect: "error" });
  } catch {
    throw new ApiError(502, "El proveedor no respondió. Revisá el estado de la prueba antes de repetir.");
  }
  if (!response.ok) throw new ApiError(502, "El proveedor rechazó la solicitud de prueba.");
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object") throw new ApiError(502, "El proveedor devolvió una respuesta inválida.");
  return data as Record<string, unknown>;
}

export function recurrenteGateway(path: string, key: string, body?: object) {
  return providerJson(`https://app.recurrente.com/api/${path}`, {
    method: body ? "POST" : "GET", headers: { "X-SECRET-KEY": key, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
}
