import { expoClient } from "@better-auth/expo/client";
import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

const authority = process.env.EXPO_PUBLIC_OPERIA_URL || (__DEV__ ? "http://localhost:3000" : "");
const url = (() => {
  try { return new URL(authority); } catch { return null; }
})();
export const apiOrigin = url && !url.username && !url.password && !url.search && !url.hash &&
  (url.protocol === "https:" || (__DEV__ && url.protocol === "http:")) ? url.origin : null;

export const authClient = createAuthClient({
  baseURL: apiOrigin ?? "https://operia.invalid",
  plugins: [expoClient({ scheme: "operia", storagePrefix: "operia", storage: SecureStore }), twoFactorClient()],
});

export async function operiaRequest(path: string, options?: { body?: object; signal?: AbortSignal }) {
  if (!apiOrigin || !path.startsWith("/api/v1/") || path.includes("\\")) throw new Error("Configurá la URL HTTPS de Cuadrevo.");
  const cookie = await authClient.getCookie();
  const response = await fetch(apiOrigin + path, {
    method: options?.body ? "POST" : "GET", signal: options?.signal,
    credentials: "omit",
    headers: { Accept: "application/json", ...(cookie ? { Cookie: cookie } : {}),
      ...(options?.body ? { "Content-Type": "application/json", Origin: apiOrigin } : {}) },
    body: options?.body && JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new MobileError(response.status, data?.message || "El servidor no pudo completar la consulta.");
  return data;
}

export class MobileError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
