import { readdir } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const origin = new URL(process.env.OPERIA_MONITOR_URL ?? "");
if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
  throw new Error("OPERIA_MONITOR_URL debe indicar un origen HTTPS.");
}

const backupDir = process.env.OPERIA_MONITOR_BACKUPS;
const backupLimit = Number(process.env.OPERIA_MONITOR_BACKUP_MINUTES ?? 60);
const timeout = Number(process.env.OPERIA_MONITOR_TIMEOUT_MS ?? 5000);
if (!backupDir || !Number.isSafeInteger(backupLimit) || backupLimit < 1 || !Number.isSafeInteger(timeout) || timeout < 100) {
  throw new Error("Configurá el directorio de copias y los umbrales de monitoreo.");
}

async function probe(name, path) {
  const start = performance.now();
  try {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(timeout), redirect: "error" });
    const body = await response.json();
    return { name, ok: response.status === 200 && body?.status === "ok", status: response.status, ms: Math.round(performance.now() - start) };
  } catch (error) {
    return { name, ok: false, reason: error.name === "TimeoutError" ? "TIMEOUT" : "UNREACHABLE" };
  }
}

async function backupAge() {
  try {
    const entries = await readdir(backupDir, { withFileTypes: true });
    const times = entries.filter((entry) => entry.isFile()).flatMap((entry) => {
      const match = /^operia-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.dump\.cms$/.exec(entry.name);
      if (!match) return [];
      const time = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`);
      return Number.isFinite(time) ? [time] : [];
    });
    const latest = Math.max(...times);
    if (!Number.isFinite(latest)) return { name: "backupFreshness", ok: false, reason: "MISSING" };
    const elapsedMinutes = (Date.now() - latest) / 60_000;
    const ageMinutes = Math.round(elapsedMinutes);
    const ok = elapsedMinutes >= 0 && elapsedMinutes <= backupLimit;
    return { name: "backupFreshness", ok, ageMinutes, ...(ok ? {} : { reason: elapsedMinutes < 0 ? "CLOCK_SKEW" : "STALE" }) };
  } catch {
    return { name: "backupFreshness", ok: false, reason: "UNAVAILABLE" };
  }
}

const checks = await Promise.all([
  probe("liveness", "/api/v1/health/live"),
  probe("readiness", "/api/v1/health"),
  backupAge(),
]);
const ok = checks.every((check) => check.ok);
console.log(JSON.stringify({ at: new Date().toISOString(), ok, checks }));
if (!ok) process.exitCode = 1;
