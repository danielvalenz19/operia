import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

const api = new URL(process.env.OPERIA_QA_URL ?? "http://127.0.0.1:4000");
const origin = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
const parallel = 6;
const perRoute = 24;
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(api.hostname), "La medición genera datos ficticios en loopback.");

let cookie = "";
async function send(path, body) {
  const response = await fetch(new URL(path, api), {
    method: body ? "POST" : "GET",
    headers: { ...(cookie && { Cookie: cookie }), ...(body && { Origin: origin, "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(8_000), redirect: "error",
  });
  return response;
}

async function read(path, body, expected = 200) {
  const response = await send(path, body);
  assert.equal(response.status, expected, path);
  return response.json();
}

await read("/api/v1/health/live");
await read("/api/v1/health");
assert.equal((await send("/api/v1/organizations")).status, 401);
const id = randomUUID().slice(0, 12);
const slug = "qa-" + id;
const signup = await send("/api/auth/sign-up/email", { name: "QA local", email: `${slug}@example.test`, password: "clave-ficticia-de-qa" });
assert.ok(signup.ok, "No se pudo iniciar la sesión de medición.");
cookie = signup.headers.getSetCookie().map((part) => part.split(";")[0]).join("; ");
await signup.json();
await read("/api/v1/organizations", { name: "Demostración QA", slug }, 201);
const workspace = `/api/v1/organizations/${slug}`;
const { branches: [branch] } = await read(workspace + "/lots");
const ops = workspace + "/operations";
await read(ops + "/catalog/import", { id: randomUUID(), branchId: branch.id, rows: Array.from({ length: 64 }, (_, n) => ({
  sku: `QA-${n}`, name: `Artículo ficticio ${n}`, trackLots: false, priceCents: 1250 + n,
  opening: { quantity: 24, costCents: 700 },
})) });
await read(ops + "/cash/open", { id: randomUUID(), branchId: branch.id, openingCents: 5000 });
const endpoints = [
  ["Inventario", workspace + "/lots?page=1"],
  ["Catálogo", ops + `/catalog?branch=${branch.id}&q=QA`],
  ["Caja", ops + `/cash?branch=${branch.id}`],
  ["Reportes", ops + `/reports?branch=${branch.id}`],
  ["CRM", ops + "/crm/customers"],
  ["ARM", ops + "/arm"],
];
const metrics = [];
for (const [name, path] of endpoints) {
  await read(path);
  const samples = [];
  const windowStarted = performance.now();
  for (let offset = 0; offset < perRoute; offset += parallel) {
    await Promise.all(Array.from({ length: parallel }, async () => {
      const started = performance.now();
      try {
        const response = await send(path);
        await response.arrayBuffer();
        samples.push({ ms: performance.now() - started, status: response.status });
      } catch { samples.push({ ms: performance.now() - started, status: 0 }); }
    }));
  }
  const sorted = samples.map((sample) => sample.ms).sort((a, b) => a - b);
  const percentile = (fraction) => Math.round(sorted[Math.ceil(sorted.length * fraction) - 1]);
  metrics.push({ route: name, samples: samples.length, errors: samples.filter((sample) => sample.status !== 200).length,
    p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), requestsPerSecond: Math.round(samples.length * 1000 / (performance.now() - windowStarted)) });
}
console.log(JSON.stringify({ parallel, products: 64, metrics }, null, 2));
if (metrics.some((entry) => entry.errors)) process.exitCode = 1;
