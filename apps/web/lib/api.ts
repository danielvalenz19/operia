export class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function request<T>(url: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, body === undefined ? { cache: "no-store", signal } : {
    method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal,
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null);
    throw new RequestError(response.status, details?.message || "Ocurrió un error. Volvé a intentarlo.");
  }
  return response.json();
}

export const message = (error: unknown) => error instanceof RequestError ? error.message : "No se pudo conectar con Cuadrevo. Volvé a intentarlo.";
