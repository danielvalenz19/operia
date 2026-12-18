"use client";

import { Logo } from "../../components/ui/brand";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  capabilityCatalog, industries, industryLabels, planOptions, saasKindLabels, saasStateLabels, type ConsoleActivity, type ConsoleData, type ConsoleRole, type FeatureFlag,
} from "@operia/contracts";
import { Button } from "../../components/ui/button";
import { ActionForm } from "../../components/ui/action-form";
import { Header, localDateTime, money, useRequest } from "../../components/operations/shared";
import { message, request } from "../../lib/api";

const base = "/api/v1/platform/console";
const planName = (plan: string | null) => planOptions.find((entry) => entry.id === plan)?.title ?? "Sin contrato";
const consoleTime = (value: string) => localDateTime(/(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : value + "Z");
const industryName = (industry: string) => industryLabels[industry as keyof typeof industryLabels] ?? industry;
const tabs = ["Resumen", "Organizaciones", "Planes", "Solicitudes", "Demostraciones", "Controles", "Auditoría"] as const;
type Tab = (typeof tabs)[number];
type ConsoleView = ConsoleData & { activity: ConsoleActivity; flags: FeatureFlag[] };

function VerifyFields() {
  return <>
    <label>Motivo<textarea name="reason" className="op-input" minLength={8} maxLength={240} rows={3} required /></label>
    <label>Código del autenticador<input name="code" className="op-input" pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" required /></label>
  </>;
}

function Summary({ data }: { data: ConsoleView }) {
  const totals = data.summary;
  return <section className="surface ops-panel">
    <h2>Operación de la plataforma</h2>
    <dl className="analytics-facts">
      <div><dt>Empresas registradas</dt><dd>{totals.registered}</dd></div>
      <div><dt>Con suscripción vigente</dt><dd>{totals.paid}</dd></div>
      <div><dt>Empresas suspendidas</dt><dd>{totals.suspended}</dd></div>
      <div><dt>Tickets abiertos</dt><dd>{totals.openTickets}</dd></div>
      <div><dt>Solicitudes por revisar</dt><dd>{totals.pendingRequests}</dd></div>
      <div><dt>Base de datos</dt><dd>Disponible</dd></div>
    </dl>
    <h2>Suscripciones vigentes</h2>
    <dl className="analytics-facts">
      <div><dt>Ingreso mensual recurrente esperado</dt><dd>{money(totals.mrrCents)}</dd></div>
      <div><dt>Ingreso anual proyectado</dt><dd>{money(totals.mrrCents * 12)}</dd></div>
      <div><dt>Cobros confirmados</dt><dd>Conciliación pendiente</dd></div>
    </dl>
  </section>;
}

export default function ConsolePage() {
  const access = useRequest<{ role: ConsoleRole }>(base + "/access");
  const [data, setData] = useState<ConsoleView>();
  const [tab, setTab] = useState<Tab>("Resumen");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [state, setState] = useState<"all" | "active" | "suspended">("all");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const readForm = useRef<HTMLFormElement>(null);
  const role = access.data?.role;

  async function read(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setStatus("");
    try { setData(await request<ConsoleView>(base + "/overview", { code, search, state, page })); }
    catch (failure) { setError(message(failure)); }
    finally { setCode(""); setBusy(false); }
  }

  function restart(next: number) {
    setPage(next); setData(undefined);
    readForm.current?.querySelector<HTMLInputElement>("[name=code]")?.focus();
  }

  const changed = () => {
    setStatus("Cambio registrado. Ingresá un código para volver a consultar.");
    setData(undefined);
    readForm.current?.querySelector<HTMLInputElement>("[name=code]")?.focus();
  };

  return <div className="console-shell">
    <a className="skip" href="#console-main">Ir al contenido</a>
    <aside className="console-sidebar" aria-label="Cuadrevo Console">
      <Logo inverted />
      <nav aria-label="Consola">{tabs.filter((item) => !(["Auditoría", "Controles"] as string[]).includes(item) || role === "ADMIN")
        .filter((item) => item !== "Demostraciones" || role === "ADMIN" || role === "SUPPORT")
        .map((item) => <Button type="button" key={item} variant="secondary" aria-current={tab === item ? "page" : undefined}
          disabled={!role} onClick={() => setTab(item)}>{item}</Button>)}</nav>
      <Link href="/" className="table-link">Volver a Cuadrevo</Link>
    </aside>
    <main className="content console-main" id="console-main" tabIndex={-1}>
      <Header title="Cuadrevo Console" text={role ? `Acceso de plataforma · ${({ ADMIN: "Administración", SUPPORT: "Soporte", BILLING: "Contratos" })[role]}`
        : "Administración de suscripciones, organizaciones y solicitudes."} />
      {access.error && <p role="alert" className="form-error">{access.error}</p>}
      {!access.data && !access.error && <p role="status">Verificando acceso…</p>}
      {role && <>
        <form className="analytics-filters surface ops-panel" ref={readForm} onSubmit={read}>
          <label className="ops-field">Empresa<input name="search" className="op-input" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></label>
          <label className="ops-field">Estado<select className="op-input" value={state} onChange={(e) => { setState(e.target.value as typeof state); setPage(1); }}>
            <option value="all">Todos</option><option value="active">Habilitadas</option><option value="suspended">Suspendidas</option>
          </select></label>
          <label className="ops-field">Código del autenticador<input name="code" className="op-input" pattern="[0-9]{6}" inputMode="numeric"
            autoComplete="one-time-code" value={code} required onChange={(e) => setCode(e.target.value)} /></label>
          <Button disabled={busy}>{busy ? "Consultando…" : "Consultar consola"}</Button>
        </form>
        {status && <p role="status" className="notice">{status}</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!data && <p className="ops-state">Verificá el código de autenticación para consultar la plataforma. {page > 1 && `Página ${page}.`}</p>}
        {data && <>
          {tab === "Resumen" && <Summary data={data} />}
          {tab === "Organizaciones" && <section className="surface ops-panel">
            <h2>Organizaciones</h2>
            {!data.organizations.length ? <p className="ops-state">No hay empresas con esos filtros.</p> :
              <div className="table-frame" role="region" tabIndex={0} aria-label="Empresas de Cuadrevo">
                <table><thead><tr><th scope="col">Empresa</th><th scope="col">Sector</th><th scope="col">Plan</th><th scope="col">Estado</th><th scope="col">Equipo</th><th scope="col">Acciones</th></tr></thead>
                  <tbody>{data.organizations.map((item) => <tr key={item.id}><th scope="row">{item.name}<small>{item.slug} · {item.owner}</small>
                    <small>{consoleTime(item.createdAt)}</small></th>
                    <td>{industryName(item.industry)}</td><td>{planName(item.plan)}</td>
                    <td>{item.suspended ? "Suspendida" : "Habilitada"}<br /><small>{item.onboardingCompletedAt ? "Configurada" : "Configuración pendiente"}</small></td>
                    <td>{item.members} miembros<br />{item.branches} sucursales</td>
                    <td>{role === "ADMIN" && <div className="ops-actions"><ActionForm label={(item.suspended ? "Reactivar " : "Suspender ") + item.name} secondary
                      onSaved={changed} onSave={(form, id) => request(base + "/tenants/state", { id, organizationId: item.id, suspended: !item.suspended,
                        code: form.get("code"), reason: form.get("reason") })} form={<VerifyFields />} />
                      <ActionForm label="Cuota IA" secondary onSaved={changed}
                        onSave={(form, id) => request(base + "/intelligence/quota", { id, organizationId: item.id,
                          quota: Number(form.get("quota")), code: form.get("code"), reason: form.get("reason") })}
                        form={<><p>Ajustar la cuota mensual de {item.name}.</p><label>Consultas por mes
                          <input name="quota" className="op-input" type="number" min="1" max="2000" required /></label><VerifyFields /></>} />
                      </div>}</td></tr>)}</tbody></table>
              </div>}
            <div className="analytics-toolbar"><span>Página {page} · {data.total} empresas</span><div className="ops-actions">
              <Button variant="secondary" disabled={page <= 1} onClick={() => restart(page - 1)}>Anterior</Button>
              <Button variant="secondary" disabled={page * 25 >= data.total} onClick={() => restart(page + 1)}>Siguiente</Button></div></div>
          </section>}
          {tab === "Planes" && <section className="surface ops-panel">
            <h2>Versiones comerciales vigentes</h2>
            <ul className="ops-records">{data.plans.map((plan) => <li className="ops-record" key={plan.plan}>
              <div className="ops-record-main"><strong>{planName(plan.plan)}</strong><small>Versión {plan.version} · {money(plan.amountCents)} al mes</small>
                <small>{plan.branchLimit ? `${plan.branchLimit} sucursales` : "Sin límite de sucursales en el catálogo"}</small></div>
              {role !== "SUPPORT" && <ActionForm label={"Publicar versión de " + planName(plan.plan)} secondary onSaved={changed}
                onSave={(form, id) => request(base + "/plans/publish", { id, plan: plan.plan, version: plan.version,
                  amountCents: Math.round(Number(form.get("amount")) * 100), branchLimit: form.get("branches") ? Number(form.get("branches")) : null,
                  reason: form.get("reason"), code: form.get("code") })} form={<>
                    <label>Precio mensual (Q)<input name="amount" className="op-input" type="number" min=".01" max="100000" step=".01" required defaultValue={(plan.amountCents / 100).toFixed(2)} /></label>
                    <label>Límite de sucursales<input name="branches" className="op-input" type="number" min="1" max="10000" step="1" defaultValue={plan.branchLimit ?? ""} /></label>
                    <p className="muted">La versión se aplica a contrataciones nuevas.</p><VerifyFields />
                  </>} />}
            </li>)}</ul>
          </section>}
          {tab === "Solicitudes" && <section className="surface ops-panel">
            <div className="fuel-panel-heading"><h2>Solicitudes comerciales y de integración</h2><Link href="/soporte-operia">Bandeja de soporte</Link></div>
            {data.requests.length ? <ul className="ops-records">{data.requests.map((item) => {
              const service = ["FEL", "WHATSAPP", "IMPLEMENTATION"].includes(item.kind);
              const canReview = role === "ADMIN" || (role === "SUPPORT" ? service : !service);
              return <li className="ops-record" key={item.id}><div className="ops-record-main">
                <strong>{item.organization} · {saasKindLabels[item.kind]}</strong>
                <small>{saasStateLabels[item.state]} · {consoleTime(item.createdAt)}{item.target && " · " + planName(item.target)}</small></div>
                {canReview && (item.state === "OPEN" || item.state === "IN_REVIEW") && <ActionForm label={"Revisar " + saasKindLabels[item.kind]} secondary onSaved={changed}
                  onSave={(form, id) => request(base + "/requests/review", { id, organizationId: item.organizationId, requestId: item.id,
                    expected: item.state, next: form.get("next"), reason: form.get("reason"), code: form.get("code") })} form={<>
                      <label>Resolución<select name="next" className="op-input">{item.state === "OPEN" && <option value="IN_REVIEW">En revisión</option>}
                        <option value="APPROVED">Aprobada</option><option value="DECLINED">Rechazada</option></select></label><VerifyFields />
                    </>} />}
              </li>;
            })}</ul> : <p className="ops-state">No hay solicitudes registradas.</p>}
          </section>}
          {tab === "Demostraciones" && <section className="surface ops-panel">
            <h2>Solicitudes de demostración</h2>
            {data.activity.leads.length ? <ul className="ops-records">{data.activity.leads.map((lead) => <li className="ops-record" key={lead.id}>
              <div className="ops-record-main"><strong>{lead.name}</strong><small>{lead.email}</small></div>
              <span>{industryName(lead.industry)} · {consoleTime(lead.createdAt)}</span>
            </li>)}</ul> : <p className="ops-state">No hay solicitudes registradas.</p>}
          </section>}
          {tab === "Controles" && <section className="surface ops-panel">
            <div className="fuel-panel-heading"><div><h2>Publicación de capacidades</h2>
              <p className="muted">Pausá una capacidad por incidente o restablecé un alcance pausado.</p></div>
              <ActionForm label="Actualizar control" secondary onSaved={changed}
                onSave={(form, id) => request(base + "/flags", {
                  id, capability: form.get("capability"), scope: form.get("scope"), target: String(form.get("target") ?? "").trim(),
                  enabled: form.get("next") === "on", reason: form.get("reason"), code: form.get("code"),
                })} form={<>
                  <label>Capacidad<select name="capability" className="op-input">
                    {(["PURCHASES","CREDIT_MANAGEMENT","FUEL_MANAGEMENT","CRM","ANALYTICS","AI_INTELLIGENCE","CUSTOM_DASHBOARDS","FEL"] as const)
                      .map((key) => <option key={key} value={key}>{capabilityCatalog[key].title}</option>)}
                  </select></label>
                  <label>Alcance<select name="scope" className="op-input"><option value="GLOBAL">Global</option><option value="ORGANIZATION">Empresa</option>
                    <option value="INDUSTRY">Industria</option><option value="PLAN">Plan</option></select></label>
                  <label>Destino<input name="target" className="op-input" list="console-flag-targets" maxLength={64} /></label>
                  <datalist id="console-flag-targets">
                    {data.organizations.map((item) => <option value={item.id} label={item.name} key={item.id} />)}
                    {industries.map((key) => <option key={key} value={key} label={industryLabels[key]} />)}
                    {planOptions.map((plan) => <option key={plan.id} value={plan.id} label={plan.title} />)}
                  </datalist>
                  <p className="muted">Dejá el destino vacío para un control global.</p>
                  <label>Estado<select name="next" className="op-input"><option value="off">Pausada</option><option value="on">Restablecida</option></select></label>
                  <VerifyFields />
                </>} />
            </div>
            {data.flags.length ? <ul className="ops-records">{data.flags.map((flag) => <li className="ops-record" key={flag.capability + flag.scope + flag.target}>
              <div className="ops-record-main"><strong>{capabilityCatalog[flag.capability].title}</strong><small>{flag.scope} {flag.target}</small></div>
              <span>{flag.enabled ? "Restablecida" : "Pausada"}</span></li>)}</ul> : <p className="ops-state">Sin controles aplicados.</p>}
          </section>}
          {tab === "Auditoría" && <section className="surface ops-panel">
            <h2>Actividad administrativa reciente</h2>
            <ul className="ops-records">{data.activity.audit.map((item) => <li className="ops-record" key={item.id}>
              <div className="ops-record-main"><strong>{item.action}</strong><small>{item.actor} · {item.organization ?? "Plataforma"}</small>
                {item.reason && <small>{item.reason}</small>}</div>
              <time dateTime={item.performedAt}>{consoleTime(item.performedAt)}</time>
            </li>)}</ul>
          </section>}
        </>}
      </>}
    </main>
  </div>;
}
