"use client";

import { useEffect, useState } from "react";
import type { ArmResult, ArmSettings, Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { Header, LoadState, localDateTime, money, operationsBase, useBranches, useRequest } from "./shared";

type Version = { number: number; settings: ArmSettings };
type Run = { id: string; version: number; mode: string; state: string; result: ArmResult | null; quoteId: string | null;
  createdAt: string; latencyMs: number | null; inputTokens: number | null; outputTokens: number | null };
type Overview = { agent: { state: string; published: number | null; revision: number } | null;
  versions: Version[]; runs: Run[]; daily: { state: string; _count: number }[]; providerReady: boolean };
const labels: Record<string, string> = { QUEUED: "En cola", RUNNING: "En curso", COMPLETED: "Disponible", HANDOFF: "Requiere atención humana",
  SUPERSEDED: "Control humano o configuración actualizada", FAILED: "Falló", APPROVED: "Borrador creado en CRM", REJECTED: "Rechazada" };

export function ArmScreen({ space, whatsapp, openQuotes }: { space: Workspace; whatsapp: boolean; openQuotes: () => void }) {
  const ops = operationsBase(space);
  const base = ops + "/arm";
  const query = useRequest<Overview>(base);
  const { branches } = useBranches(space);
  const threads = useRequest<{ conversations: { id: string; state: string; customer: { name: string } }[] }>(whatsapp ? ops + "/communications/whatsapp" : null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const { refresh } = query;
  const pending = !!query.data?.runs.some((run) => run.state === "QUEUED" || run.state === "RUNNING");
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(refresh, 1300);
    return () => window.clearInterval(timer);
  }, [pending, refresh]);

  const current = query.data?.runs.find((run) => run.id === selected) ?? query.data?.runs[0];
  const published = query.data?.versions.find((version) => version.number === query.data?.agent?.published);
  const latest = query.data?.versions[0];
  const todayCount = query.data?.daily.reduce((sum, row) => sum + row._count, 0) ?? 0;

  async function action(path: string, body: object, summary: string) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await request(base + path, body); setNotice(summary); refresh(); threads.refresh(); }
    catch (failure) { setError(message(failure)); refresh(); }
    finally { setBusy(false); }
  }

  return <>
    <Header title="ARM" text="Probá el agente comercial y revisá propuestas antes de llevarlas a CRM." />
    {notice && <p role="status" className="notice">{notice}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <LoadState skeleton="overview" active={!!query.data} error={query.error} retry={refresh}>
      {query.data && <>
        <section className="surface ops-panel">
          <div className="fuel-panel-heading"><div><h2>{published?.settings.name ?? "Agente comercial"}</h2>
            <p className="muted">{query.data.agent?.state === "ACTIVE" ? `Versión ${published?.number} activa · Supervisado` :
              query.data.agent?.state === "PAUSED" ? "Pausado" : "Pendiente de publicación"}</p></div>
            <ActionForm label="Guardar nueva versión" disabled={!branches.length} onSaved={() => { setNotice("Versión guardada para pruebas."); refresh(); }}
              onSave={(form) => request(base + "/versions", { name: form.get("name"), branchIds: form.getAll("branchId"),
                dailyLimit: Number(form.get("dailyLimit")), quoteLimitCents: Math.round(Number(form.get("quoteLimit")) * 100),
                introduction: form.get("introduction"), allowPlanning: form.has("planning") })}
              form={<>
                <label>Nombre<input name="name" className="op-input" maxLength={80} defaultValue={latest?.settings.name} required /></label>
                <label>Presentación<input name="introduction" className="op-input" defaultValue={latest?.settings.introduction ?? "Asistente comercial"} maxLength={160} required /></label>
                <fieldset><legend>Sucursales autorizadas</legend>{branches.map((branch) => <label className="fuel-check" key={branch.id}>
                  <input name="branchId" type="checkbox" value={branch.id} defaultChecked={latest ? latest.settings.branchIds.includes(branch.id) : branches.length === 1} />
                  {branch.name}</label>)}</fieldset>
                <label>Consultas por día<input name="dailyLimit" className="op-input" type="number" min="1" max="100" defaultValue={latest?.settings.dailyLimit ?? 20} required /></label>
                <label>Límite por cotización en quetzales<input name="quoteLimit" className="op-input" type="number" min="1" max="1000000" step="0.01" defaultValue={(latest?.settings.quoteLimitCents ?? 250_000) / 100} required /></label>
                <label className="fuel-check"><input name="planning" type="checkbox" defaultChecked={latest?.settings.allowPlanning} /> Habilitar OpenAI en Playground</label>
              </>} />
          </div>
          {latest && <div className="ops-actions">
            <ActionForm label="Publicar o restaurar versión" secondary disabled={busy}
              onSave={(form) => request(base + "/state", { action: "PUBLISH", revision: query.data!.agent!.revision, version: Number(form.get("version")) })}
              onSaved={() => { setNotice("Versión publicada."); refresh(); }} onConflict={refresh}
              form={<label>Versión<select name="version" className="op-input">{query.data.versions.map((version) =>
                <option key={version.number} value={version.number}>Versión {version.number} · {version.settings.name}</option>)}</select></label>} />
            {query.data.agent?.state === "ACTIVE" && <Button variant="secondary" disabled={busy}
              onClick={() => void action("/state", { action: "PAUSE", revision: query.data!.agent!.revision }, "Agente pausado.")}>Pausar agente</Button>}
          </div>}
        </section>
        <div className="ops-grid arm-panels">
          <section className="surface ops-panel">
            <h2>Ejecuciones</h2>
            <p className="muted">{todayCount} {todayCount === 1 ? "consulta" : "consultas"} hoy.</p>
            <div className="ops-actions">
              {latest && <ArmRunForm versions={query.data.versions} branches={branches} providerReady={query.data.providerReady}
                save={(body) => request(base + "/runs", body)} done={(id) => { setSelected(id); refresh(); }} />}
              {published && query.data.agent?.state === "ACTIVE" && !!threads.data?.conversations.some((thread) => thread.state === "OPEN") &&
                <ArmRunForm key={published.number} versions={[published]} branches={branches} providerReady={false}
                  threads={threads.data.conversations.filter((thread) => thread.state === "OPEN")}
                  save={(body) => request(base + "/runs", body)} done={(id) => { setSelected(id); refresh(); }} />}
            </div>
            {query.data.runs.length ? <ul className="ops-records">{query.data.runs.map((run) => <li className="ops-record" key={run.id}>
              <div className="ops-record-main"><strong>{labels[run.state] ?? run.state}</strong><small>
                {run.mode === "PLAYGROUND" ? "Playground" : "Atención"} · Versión {run.version} · {localDateTime(run.createdAt)}</small></div>
              <Button variant="secondary" aria-pressed={current?.id === run.id} onClick={() => setSelected(run.id)}>Ver detalle</Button>
            </li>)}</ul> : <p className="ops-state">Todavía no hay ejecuciones del agente.</p>}
          </section>
          <section className="surface ops-panel">
            <h2>Resultado</h2>
            {current ? <>
              <p role="status" className="muted">{labels[current.state] ?? current.state}</p>
              {current.result && <>
                <p>{current.result.preview}</p>
                <p className="muted">{current.result.branch} · Consulta {localDateTime(current.result.observedAt)}</p>
                <ul className="ops-records">{current.result.products.map((item) => <li key={item.productId + item.variantId} className="ops-record">
                  <div className="ops-record-main"><strong>{item.name}</strong><small>{item.sku} · {item.available} disponibles</small></div>
                  <strong>{item.priceCents ? money(item.priceCents) : "Sin precio"}</strong></li>)}</ul>
                {current.result.totalCents !== undefined && <p><strong>{current.result.quantity} unidades · {money(current.result.totalCents)}</strong></p>}
              </>}
              {current.latencyMs !== null && <p className="muted">{current.latencyMs} ms
                {current.inputTokens != null || current.outputTokens != null ? ` · ${current.inputTokens ?? 0} tokens de entrada y ${current.outputTokens ?? 0} de salida` : ""}</p>}
              {current.mode === "CONVERSATION" && <div className="ops-actions">
                {current.state === "COMPLETED" && current.result?.action === "QUOTE" && <>
                  <Button disabled={busy} onClick={() => void action(`/runs/${current.id}/decision`, { action: "APPROVE" }, "Borrador creado en CRM.")}>Aprobar borrador</Button>
                  <Button variant="secondary" disabled={busy} onClick={() => void action(`/runs/${current.id}/decision`, { action: "REJECT" }, "Propuesta rechazada.")}>Rechazar</Button></>}
                {["QUEUED","RUNNING","COMPLETED","HANDOFF"].includes(current.state) && <Button variant="secondary" disabled={busy}
                  onClick={() => void action(`/runs/${current.id}/decision`, { action: "TAKE_OVER" }, "Conversación asignada a tu cuenta.")}>Tomar control</Button>}
                {current.quoteId && <Button variant="secondary" onClick={openQuotes}>Ver cotizaciones</Button>}
              </div>}
            </> : <p className="ops-state">Ejecutá una consulta para revisar sus resultados.</p>}
          </section>
        </div>
      </>}
    </LoadState>
  </>;
}

function ArmRunForm({ versions, branches, threads, providerReady, save, done }: {
  versions: Version[]; branches: { id: string; name: string }[]; threads?: { id: string; customer: { name: string } }[];
  providerReady: boolean; save: (body: object) => Promise<unknown>; done: (id: string) => void;
}) {
  const [number, setNumber] = useState(versions[0]!.number);
  const version = versions.find((entry) => entry.number === number) ?? versions[0]!;
  const allowed = branches.filter((branch) => version.settings.branchIds.includes(branch.id));
  return <ActionForm label={threads ? "Consultar en conversación" : "Probar en Playground"} secondary={!!threads} disabled={!allowed.length}
    onSave={async (form, id) => {
      await save({ id, mode: threads ? "CONVERSATION" : "PLAYGROUND", branchId: form.get("branchId"),
        query: form.get("query"), intent: form.get("intent"), quantity: Number(form.get("quantity")),
        provider: form.get("provider") || "RULES", ...(threads ? { conversationId: form.get("conversation") } : { version: version.number }) });
      done(id);
    }} onSaved={() => {}}
    form={<>
      {threads ? <label>Conversación<select name="conversation" className="op-input" required>
        {threads.map((thread) => <option key={thread.id} value={thread.id}>{thread.customer.name}</option>)}</select></label> :
        <label>Versión<select className="op-input" value={version.number} onChange={(event) => setNumber(Number(event.target.value))}>{versions.map((item) =>
          <option key={item.number} value={item.number}>Versión {item.number}</option>)}</select></label>}
      <label>Sucursal<select name="branchId" className="op-input" key={version.number}>{allowed.map((branch) =>
        <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <label>Acción<select name="intent" className="op-input"><option value="LOOKUP">Consultar existencia y precio</option>
        <option value="QUOTE">Preparar propuesta</option><option value="HANDOFF">Solicitar atención humana</option></select></label>
      <label>Producto, SKU o consulta<input name="query" className="op-input" minLength={2} maxLength={240} required /></label>
      <label>Cantidad<input name="quantity" className="op-input" type="number" min="1" max="99" defaultValue="1" required /></label>
      {providerReady && version.settings.allowPlanning && <label>Motor<select name="provider" className="op-input">
        <option value="RULES">Búsqueda de catálogo</option><option value="OPENAI">Interpretar consulta ficticia con OpenAI</option></select></label>}
    </>} />;
}
