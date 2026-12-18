"use client";

import { useState, type FormEvent } from "react";
import {
  capabilityCatalog, industries, industryLabels, onboardingInput, planOptions, saasKindLabels, saasKinds, saasStateLabels,
  type Onboarding, type PlanVersion, type SubscriptionPortal, type Workspace,
} from "@operia/contracts";
import { ArrowRight, Check, Circle } from "lucide-react";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { Header, LoadState, localDateTime, money, operationsBase, useRequest } from "./shared";

const stages = ["Empresa", "Preferencias", "Plan", "Preparación"];
const availableCapabilities = ["FUEL_MANAGEMENT", "CREDIT_MANAGEMENT", "ANALYTICS", "PURCHASES"] as const;
const planName = (id: string) => planOptions.find((plan) => plan.id === id)?.title ?? id;
const subscriptionStates: Record<string, string> = {
  REQUESTED: "Preparando pago", OPEN: "Pendiente de pago", REVIEW: "En revisión", active: "Activa",
  paused: "Pausada", past_due: "En mora", cancelled: "Cancelada",
};

export function OnboardingScreen({ space, open, onSaved }: {
  space: Workspace; open: (module: "catalog" | "cash" | "settings" | "home" | "inventory") => void; onSaved: () => void;
}) {
  const base = operationsBase(space);
  const state = useRequest<Onboarding>(`${base}/saas/onboarding`);
  const plans = useRequest<{ plans: PlanVersion[] }>("/api/v1/plans");
  const [override, setOverride] = useState<Onboarding>();
  const [step, setStep] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const data = override ?? state.data;
  const current = step ?? data?.step ?? 1;
  const displayPlan = (id: string) => {
    const amount = plans.data?.plans.find((plan) => plan.plan === id)?.amountCents;
    return planName(id) + (amount === undefined ? "" : " · " + money(amount) + " al mes");
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      let input: unknown;
      if (current === 1) input = { action: "PROFILE", version: data.version, legalName: fields.get("legalName"), taxId: fields.get("taxId"), industry: fields.get("industry") };
      if (current === 2) {
        const file = fields.get("logo");
        let logoData = fields.get("removeLogo") ? null : data.logoData;
        if (file instanceof File && file.size) {
          if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 18_000) {
            setError("Elegí un archivo PNG, JPG o WebP de hasta 18 KB.");
            return;
          }
          logoData = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
        }
        input = { action: "PREFERENCES", version: data.version, displayName: fields.get("displayName"), logoData,
          capabilities: Object.fromEntries(availableCapabilities.map((key) => [key, fields.has(key)])) };
      }
      if (current === 3) input = { action: "PLAN", version: data.version, requestedPlan: fields.get("plan") };
      if (current === 4) input = { action: "FINISH", version: data.version };
      const parsed = onboardingInput.safeParse(input);
      if (!parsed.success) { setError("Revisá los campos de este paso."); return; }
      const next = await request<Onboarding>(`${base}/saas/onboarding`, parsed.data);
      setOverride(next);
      setStep(Math.min(current + 1, 4));
      onSaved();
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  return <>
    <Header title="Preparar empresa" text="Guardá cada paso y retomá la configuración cuando lo necesités." />
    <LoadState skeleton="page" active={!!data} error={state.error} retry={() => { setOverride(undefined); setStep(undefined); state.refresh(); }}>
      {data && <>
        <nav className="setup-steps" aria-label="Pasos de configuración"><ol>{stages.map((label, index) => <li key={label}>
          <button type="button" aria-current={current === index + 1 ? "step" : undefined} disabled={busy || index + 1 > data.step} onClick={() => setStep(index + 1)}>
            <span>{index + 1}</span>{label}
          </button>
        </li>)}</ol></nav>
        <form className="surface ops-panel setup-form stack-form" key={current} onSubmit={save}>
          <h2>{stages[current - 1]}</h2>
          {current === 1 && <>
            <label>Nombre legal<input name="legalName" className="op-input" defaultValue={data.profile.legalName ?? space.name} maxLength={140} /></label>
            <label>NIT<input name="taxId" className="op-input" defaultValue={data.profile.taxId ?? ""} maxLength={24} /></label>
            <label>Tipo de negocio<select name="industry" className="op-input" defaultValue={data.profile.industry}>{industries.map((industry) =>
              <option key={industry} value={industry}>{industryLabels[industry]}</option>)}</select></label>
            <p className="muted">Guatemala · Quetzal (GTQ) · America/Guatemala</p>
          </>}
          {current === 2 && <>
            <label>Nombre para comprobantes<input name="displayName" className="op-input" maxLength={100} defaultValue={data.displayName ?? space.name} /></label>
            {data.logoData && <div className="setup-logo"><img src={data.logoData} alt="Logotipo guardado" /><label><input type="checkbox" name="removeLogo" /> Quitar logotipo</label></div>}
            <label>Logotipo (opcional)<input name="logo" className="op-input" type="file" accept="image/png,image/jpeg,image/webp" /></label>
            <small className="muted">PNG, JPG o WebP · hasta 18 KB.</small>
            <fieldset className="setup-options"><legend>Capacidades iniciales</legend>
              {availableCapabilities.map((key) => <label key={key}><input type="checkbox" name={key} defaultChecked={data.capabilities[key]} />
                <span>{capabilityCatalog[key].title}<small>{capabilityCatalog[key].description}</small></span>
              </label>)}
            </fieldset>
          </>}
          {current === 3 && <>
            <fieldset className="setup-options"><legend>Plan solicitado</legend>
              {planOptions.map((plan) => <label key={plan.id}><input type="radio" name="plan" value={plan.id} defaultChecked={data.profile.requestedPlan === plan.id} />
                <span>{displayPlan(plan.id)}</span>
              </label>)}
            </fieldset>
            <p className="muted">La selección guarda tu preferencia. La suscripción cambia al confirmarse la contratación.</p>
          </>}
          {current === 4 && <>
            <ul className="ops-records setup-checklist">
              {([
                ["Sucursal principal", data.checklist.branches, "settings"],
                ["Productos", data.checklist.products, "catalog"],
                ["Cajas", data.checklist.registers, "cash"],
                ["Invitaciones", data.checklist.invitations, "settings"],
              ] as const).map(([label, count, target]) => <li className="ops-record" key={label}>
                <span>{count ? <Check size={17} aria-hidden /> : <Circle size={17} aria-hidden />} {label} · {count}</span>
                <Button type="button" variant="secondary" onClick={() => open(target)}>Abrir {label.toLowerCase()}</Button>
              </li>)}
            </ul>
            {data.completedAt && <p role="status">Configuración inicial completada.</p>}
          </>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="ops-actions">
            {data.completedAt && current === 4 ? <Button type="button" onClick={() => open(data.capabilities.ANALYTICS ? "home" : "inventory")}>Ir al espacio de trabajo <ArrowRight size={16} /></Button>
              : <Button disabled={busy}>{busy ? "Guardando…" : current === 4 ? "Finalizar configuración" : "Guardar y continuar"}</Button>}
            {error && <Button type="button" variant="secondary" onClick={() => { setOverride(undefined); setStep(undefined); setError(""); state.refresh(); }}>Recargar progreso</Button>}
          </div>
        </form>
      </>}
    </LoadState>
  </>;
}

export function SubscriptionScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const result = useRequest<SubscriptionPortal>(`${base}/saas/subscription`);
  const billing = useRequest<{ enabled: boolean; subscription: { checkoutUrl: string | null } | null }>(
    result.data?.suspended ? null : `${base}/integrations/billing/live`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function begin() {
    setBusy(true); setError("");
    try { await request(`${base}/integrations/billing/live/start`, {}); }
    catch (failure) { setError(message(failure)); }
    finally { setBusy(false); billing.refresh(); result.refresh(); }
  }
  const current = result.data?.subscription;
  return <>
    <Header title="Suscripción y consumo" text="Revisá el plan, el estado de contratación y tus solicitudes de servicio." />
    <LoadState active={!!result.data} error={result.error} retry={result.refresh}>
      {result.data && <>
        <div className="ops-grid">
          <section className="surface ops-panel"><h2>Contrato</h2>
            <dl className="analytics-facts">
              <div><dt>Plan solicitado</dt><dd>{planName(result.data.requestedPlan)}</dd></div>
              <div><dt>Plan registrado</dt><dd>{current ? planName(current.plan) : "Sin contrato registrado"}</dd></div>
              <div><dt>Estado</dt><dd>{result.data.suspended ? "Empresa suspendida" : current ? subscriptionStates[current.state] ?? current.state : "Sin suscripción"}</dd></div>
              {current && <div><dt>Precio registrado</dt><dd>{money(current.amountCents)} al mes</dd></div>}
              {current?.currentEndsAt && <div><dt>Período vigente hasta</dt><dd>{localDateTime(current.currentEndsAt)}</dd></div>}
            </dl>
            {billing.data?.enabled && !current && <Button disabled={busy} onClick={() => void begin()}>Preparar contratación en Recurrente</Button>}
            {billing.data?.subscription?.checkoutUrl && current?.state === "OPEN" &&
              <a className="op-btn op-btn-primary" href={billing.data.subscription.checkoutUrl} rel="noreferrer" target="_blank">Abrir pago en Recurrente</a>}
            {error && <p role="alert" className="form-error">{error}</p>}
          </section>
          <section className="surface ops-panel"><h2>Uso de la empresa</h2>
            <dl className="analytics-facts">
              <div><dt>Sucursales</dt><dd>{result.data.usage.branches}{current?.branchLimit ? ` / ${current.branchLimit}` : ""}</dd></div>
              <div><dt>Miembros</dt><dd>{result.data.usage.members}</dd></div>
              <div><dt>Cajas</dt><dd>{result.data.usage.registers}</dd></div>
              <div><dt>Paneles</dt><dd>{result.data.usage.dashboards}</dd></div>
              <div><dt>Consultas IA del mes</dt><dd>{result.data.usage.aiQueries}</dd></div>
              <div><dt>Tokens del mes</dt><dd>{result.data.usage.aiTokens}</dd></div>
            </dl>
          </section>
        </div>
        <section className="surface ops-panel ops-section">
          <div className="fuel-panel-heading"><h2>Solicitudes</h2>
            <ActionForm label="Nueva solicitud" secondary onSaved={result.refresh} onSave={(form, id) => {
              const kind = String(form.get("kind"));
              return request(`${base}/saas/requests`, { id, kind, reason: form.get("reason"), target: kind === "PLAN_CHANGE" ? form.get("target") : null });
            }} form={<>
              <label>Tipo<select name="kind" className="op-input">{saasKinds.map((kind) => <option key={kind} value={kind}>{saasKindLabels[kind]}</option>)}</select></label>
              <label>Plan de destino, si solicitás un cambio<select name="target" className="op-input">{planOptions.map((item) =>
                <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
              <label>Motivo<textarea className="op-input" name="reason" minLength={8} maxLength={240} required rows={3} /></label>
              <p className="muted">La solicitud queda en revisión del equipo de Cuadrevo.</p>
            </>} />
          </div>
          {result.data.requests.length ? <ul className="ops-records">{result.data.requests.map((item) => <li className="ops-record" key={item.id}>
            <div className="ops-record-main"><strong>{saasKindLabels[item.kind]}{item.target && " · " + planName(item.target)}</strong><small>{localDateTime(item.createdAt)}</small>
              {item.reviewNote && <small>{item.reviewNote}</small>}</div><span>{saasStateLabels[item.state]}</span>
          </li>)}</ul> : <p className="ops-state">Todavía no hay solicitudes.</p>}
        </section>
        <section className="surface ops-panel ops-section"><h2>Planes vigentes</h2>
          <ul className="ops-records">{result.data.plans.map((plan) => <li className="ops-record" key={plan.plan}><strong>{planName(plan.plan)}</strong>
            <span>{money(plan.amountCents)} al mes{plan.branchLimit ? " · " + plan.branchLimit + " sucursales" : ""}</span></li>)}</ul>
        </section>
        <section className="surface ops-panel ops-section"><h2>Historial del contrato</h2>
          {result.data.history.length ? <ul className="ops-records">{result.data.history.map((item) => <li className="ops-record" key={item.id}>
            <div className="ops-record-main"><strong>{planName(item.plan)} · {subscriptionStates[item.state] ?? item.state}</strong><small>{localDateTime(item.recordedAt)}</small></div><span>{money(item.amountCents)} al mes</span>
          </li>)}</ul> : <p className="ops-state">Todavía no hay movimientos de suscripción.</p>}
        </section>
      </>}
    </LoadState>
  </>;
}
