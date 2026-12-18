"use client";

import { useState, type FormEvent } from "react";
import { planOptions as plans, reportRows, type IntegrationOverview, type Invitation, type Profile, type Report, type SupportRequest, type Workspace } from "@operia/contracts";
import { capabilityCatalog, industries, industryLabels, supportStatusLabels, type Branch, type TeamMember, type WorkspaceAccess } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { Summary } from "./summary";
import { Wallet } from "lucide-react";
import { BillingPayments } from "./fiscal";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, localDateTime, money, operationsBase, useBranches, useRequest } from "./shared";

const sectors = industries.map((id) => ({ id, title: industryLabels[id] }));
const priorityLabel = { NORMAL: "Normal", HIGH: "Alta", CRITICAL: "Crítica" };

function Verification({ viewer, callback }: { viewer: { email: string; emailVerified: boolean }; callback: string }) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return viewer.emailVerified ? <span className="op-badge op-badge-success">Correo verificado</span> : <>
    <Button variant="secondary" disabled={busy} onClick={async () => {
      setBusy(true); setError(""); setNotice("");
      try {
        await request("/api/auth/send-verification-email", { email: viewer.email, callbackURL: callback });
        setNotice("Revisá el correo para verificar tu cuenta.");
      } catch (failure) { setError(message(failure)); } finally { setBusy(false); }
    }}>Enviar enlace de verificación</Button>
    {notice && <p className="notice" role="status">{notice}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </>;
}

export function InviteNotice({ token, viewer, accepted }: {
  token: string; viewer: { email: string; emailVerified: boolean }; accepted: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section className="surface ops-panel ops-section" aria-labelledby="invite-heading">
    <h2 id="invite-heading">Invitación a Cuadrevo</h2>
    <p className="muted">Aceptá con el correo que recibió la invitación.</p>
    {viewer.emailVerified ? <Button disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      try { await accepted((await request<{ id: string }>("/api/v1/invitations/accept", { token })).id); }
      catch (failure) { setError(message(failure)); } finally { setBusy(false); }
    }}>Aceptar invitación</Button> : <Verification viewer={viewer} callback={`/?invite=${encodeURIComponent(token)}`} />}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}

export function SettingsScreen({ space, viewer, access, refreshAccess }: { space: Workspace; viewer: { email: string; emailVerified: boolean }; access: WorkspaceAccess; refreshAccess: () => void }) {
  const base = operationsBase(space);
  const result = useRequest<{ profile: Profile; invitations: Invitation[]; branchCount: number }>(`${base}/settings`);
  const [feedback, setFeedback] = useState("");
  const profile = result.data?.profile;
  const team = useRequest<{ members: TeamMember[]; branches: Branch[] }>(`${base}/team/access`);
  const saved = (value: string) => { setFeedback(value); result.refresh(); team.refresh(); refreshAccess(); };
  return <>
    <Header title="Configuración" text="Gestioná la empresa, el equipo y los datos para preparar la facturación." />
    <p className="notice" role="status">{feedback}</p>
    <div className="ops-grid">
      <section className="surface ops-panel"><h2>Cuenta</h2><p className="muted ops-section">{viewer.email}</p><Verification viewer={viewer} callback="/" /></section>
      <section className="surface ops-panel"><h2>Empresa y sucursales</h2><p className="muted ops-section">{space.name} · {result.data?.branchCount ?? "—"} sucursales · Guatemala · GTQ</p>
        <ActionForm label="Agregar sucursal" secondary onSaved={() => saved("Sucursal agregada.")}
          onSave={(form) => request(`${base}/branches`, { name: form.get("name") })}
          form={<label>Nombre de la sucursal<input name="name" className="op-input" minLength={2} maxLength={100} required /></label>} />
      </section>
    </div>
    <LoadState active={!!profile} error={result.error} retry={result.refresh}>
      {profile && <>
        <section className="surface ops-panel ops-section" aria-labelledby="company-profile"><h2 id="company-profile">Perfil de la empresa</h2>
          <div className="ops-grid ops-section">
            <div><strong>Razón social</strong><p className="muted">{profile.legalName ?? "Pendiente"}</p></div>
            <div><strong>Sector</strong><p className="muted">{sectors.find((item) => item.id === (profile.sector === "RETAIL" ? "GENERAL_RETAIL" : profile.sector))?.title}</p></div>
          </div>
          <ProfileEditor key={JSON.stringify(profile)} base={base} profile={profile} onSaved={() => saved("Perfil actualizado.")} />
        </section>
        <div className="ops-grid ops-section">
          <section className="surface ops-panel"><h2>Facturación FEL</h2>
            <p className="muted ops-section">{profile.taxId ? `NIT registrado: ${profile.taxId}` : "Falta completar el NIT de la empresa."}</p>
            <p className="muted">Certificador indicado: {profile.certifier ?? "Por seleccionar"}.</p>
            <p className="muted">Estado: pendiente de conexión y pruebas con el certificador.</p>
          </section>
          <section className="surface ops-panel"><h2>Plan solicitado</h2>
            <p className="ops-section"><strong>{plans.find((item) => item.id === profile.requestedPlan)?.title}</strong></p>
            <p className="muted">{money(plans.find((item) => item.id === profile.requestedPlan)?.cents ?? 0)} / mes propuesto</p>
            <p className="muted">Prueba local. Cobro y renovación pendientes de conexión a la pasarela.</p>
          </section>
        </div>
        <section className="surface ops-panel ops-section" aria-labelledby="capabilities-heading">
          <h2 id="capabilities-heading">Capacidades de la empresa</h2>
          <ul className="ops-records">{access.capabilities.filter((item) => item.available && item.configurable).map((item) => {
            const definition = capabilityCatalog[item.key];
            return <li className="ops-record" key={item.key}>
              <div className="ops-record-main"><strong>{definition.title}</strong><small>{definition.description}</small>
                <small>{!item.included ? "Requiere otro plan" : !item.enabled ? "Desactivada" : item.configured ? "Operativa" : "Activa, configuración pendiente"}</small>
              </div>
              {item.included && <ActionForm label={`${item.enabled ? "Desactivar" : "Habilitar"} ${definition.title}`} secondary
                onSaved={() => saved("Capacidad actualizada.")}
                onSave={(_form, id) => request(`${base}/capabilities`, { id, capability: item.key, enabled: !item.enabled })}
                form={<p>{item.enabled ? "El equipo perderá el acceso a esta sección. Los registros se conservan." : definition.description}</p>} />}
            </li>;
          })}</ul>
        </section>
        <section className="surface ops-panel ops-section" aria-labelledby="team-heading">
          <div className="fuel-panel-heading"><div><h2 id="team-heading">Equipo</h2><p className="muted">Invitá a otra persona para gestionar inventario y compras u operar caja.</p></div>
            <div className="ops-actions"><ActionForm label="Invitar a inventario" secondary onSaved={() => saved("Invitación creada. Revisá la entrega en el buzón local.")}
              onSave={(form) => request(`${base}/invitations`, { email: form.get("email") })}
              form={<label>Correo de la persona invitada<input name="email" className="op-input" type="email" required spellCheck={false} /></label>} />
              <ActionForm label="Invitar a caja" secondary onSaved={() => saved("Invitación creada. Revisá la entrega en el buzón local.")}
                onSave={(form) => request(`${base}/invitations`, { email: form.get("email"), role: "CASHIER" })}
                form={<label>Correo de la persona invitada<input name="email" className="op-input" type="email" required spellCheck={false} /></label>} />
            </div>
          </div>
          {team.error && <p role="alert" className="form-error">{team.error}</p>}
          {!!team.data?.members.some((member) => member.role !== "OWNER") && <ul className="ops-records">
            {team.data.members.filter((member) => member.role !== "OWNER").map((member) => <li className="ops-record" key={member.userId}>
              <div className="ops-record-main"><strong>{member.name}</strong><small>{member.branchRestricted ? team.data?.branches.filter((item) => member.branches.includes(item.id)).map((item) => item.name).join(", ") : "Todas las sucursales"}</small></div>
              <ActionForm label={`Sucursales de ${member.name}`} secondary onSaved={() => saved("Acceso a sucursales actualizado.")}
                onSave={(form, id) => request(`${base}/team/access`, { id, userId: member.userId, branchIds: form.get("scope") === "all" ? null : form.getAll("branchId") })}
                form={<>
                  <label>Alcance<select className="op-input" name="scope" defaultValue={member.branchRestricted ? "selected" : "all"}>
                    <option value="all">Todas las sucursales</option><option value="selected">Solo las marcadas</option>
                  </select></label>
                  {team.data?.branches.map((branch) => <label className="fuel-check" key={branch.id}>
                    <input type="checkbox" name="branchId" value={branch.id} defaultChecked={member.branches.includes(branch.id)} />{branch.name}
                  </label>)}
                </>} />
            </li>)}
          </ul>}
          {result.data?.invitations.length ? <ul className="ops-records">{result.data.invitations.map((item) =>
            <li className="ops-record" key={item.id}><div className="ops-record-main"><strong>{item.email}</strong><small>{item.role === "CASHIER" ? "Caja" : "Inventario"} · Vence {localDateTime(item.expiresAt)}</small></div>
              <span>{item.acceptedAt ? "Aceptada" : new Date(item.expiresAt) < new Date() ? "Vencida" : "Pendiente"}</span></li>)}</ul> :
            <p className="ops-state muted">Todavía no hay invitaciones.</p>}
        </section>
      </>}
    </LoadState>
  </>;
}

function ProfileEditor({ base, profile, onSaved }: { base: string; profile: Profile; onSaved: () => void }) {
  return <ActionForm label="Editar perfil y plan" secondary onSaved={onSaved}
    onSave={(form) => request(`${base}/settings`, { ...Object.fromEntries(form), certifier: form.get("certifier") || null })}
    form={<>
      <label>Razón social<input className="op-input" name="legalName" maxLength={140} defaultValue={profile.legalName ?? ""} /></label>
      <label>NIT<input className="op-input" name="taxId" maxLength={24} defaultValue={profile.taxId ?? ""} /></label>
      <label>Sector<select className="op-input" name="sector" defaultValue={profile.sector === "RETAIL" ? "GENERAL_RETAIL" : profile.sector}>{sectors.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Certificador de interés<select className="op-input" name="certifier" defaultValue={profile.certifier ?? ""}><option value="">Por seleccionar</option>
        <option value="INFILE">INFILE</option><option value="DIGIFACT">Digifact</option></select></label>
      <label>Plan solicitado<select className="op-input" name="requestedPlan" defaultValue={profile.requestedPlan}>
        {plans.map((item) => <option key={item.id} value={item.id}>{item.title} · {money(item.cents)} / mes propuesto</option>)}
      </select></label>
    </>} />;
}

export function ReportsScreen({ space, dashboard, openStock, openCash, openSettings }: {
  space: Workspace; dashboard?: boolean; openStock?: (branch: string) => void; openCash?: (branch: string) => void; openSettings: () => void;
}) {
  const base = operationsBase(space);
  const branches = useBranches(space);
  const [period, setPeriod] = useState<{ from: string; to: string }>();
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const params = new URLSearchParams({ branch: branches.branchId, ...(period ?? {}) });
  const result = useRequest<Report>(branches.branchId ? `${base}/reports?${params}` : null);

  function applyDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPeriod({ from: String(form.get("from")), to: String(form.get("to")) });
  }

  async function exportExcel() {
    if (!result.data) return;
    setExporting(true);
    setExportError("");
    try {
      const { default: writeSpreadsheet } = await import("write-excel-file/browser");
      const rows = reportRows(result.data).map(([label, value]) => [
        { value: label, fontWeight: "bold" as const },
        { value },
      ]);
      await writeSpreadsheet(rows, { columns: [{ width: 40 }, { width: 30 }] }).toFile("reporte-cuadrevo.xlsx");
    } catch (failure) { setExportError(message(failure)); } finally { setExporting(false); }
  }

  return <div className={dashboard ? undefined : "ops-report-page"}>
    <Header title={dashboard ? "Inicio" : "Reportes"} text={dashboard ? "Ventas del día en punto de venta y existencias de la sucursal." : "Ventas, abonos, gastos, costos registrados e inventario por sucursal."}
      actions={<>
        <BranchSelect branches={branches.branches} branchId={branches.branchId} onChange={branches.setBranchId} />
        {dashboard && openCash && <Button disabled={!branches.branchId} onClick={() => openCash(branches.branchId)}><Wallet size={17} aria-hidden />Ir a Caja</Button>}
      </>} />
    {!dashboard && <form className="surface ops-panel ops-filters" onSubmit={applyDates}>
      <label className="ops-field">Desde<input className="op-input" name="from" type="date" defaultValue={result.data?.from} required /></label>
      <label className="ops-field">Hasta<input className="op-input" name="to" type="date" defaultValue={result.data?.to} required /></label>
      <Button>Aplicar fechas</Button>
      {result.data && <>
        <a className="op-btn op-btn-secondary" href={`${base}/reports?${params}&download=csv`}>Exportar CSV</a>
        <Button type="button" variant="secondary" disabled={exporting} onClick={exportExcel}>Exportar Excel</Button>
        <Button type="button" variant="secondary" onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </>}
    </form>}
    {exportError && <p role="alert" className="form-error">{exportError}</p>}
    <LoadState skeleton="overview" active={!!result.data} error={branches.error ?? result.error} retry={result.refresh}>
      {result.data && <>
        {!dashboard && <p className="ops-print-meta">Cuadrevo · Sucursal {result.data.branchName} · {result.data.from} a {result.data.to}</p>}
        <Summary data={result.data} openStock={openStock && (() => openStock(branches.branchId))} />
        {dashboard && <div className="summary-settings"><button type="button" className="table-link" onClick={openSettings}>Revisar configuración</button></div>}
      </>}
    </LoadState>
  </div>;
}

export function SupportScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const result = useRequest<{ requests: SupportRequest[] }>(`${base}/support`);
  const [notice, setNotice] = useState("");
  return <>
    <Header title="Soporte" text="Registrá incidentes y consultas de tu empresa." actions={
      <ActionForm label="Nueva solicitud" onSaved={() => { setNotice("Solicitud registrada."); result.refresh(); }}
        onSave={(form, id) => request(`${base}/support`, { id, ...Object.fromEntries(form) })}
        form={<><label>Asunto<input className="op-input" name="subject" minLength={5} maxLength={120} required /></label>
          <label>Prioridad<select name="priority" className="op-input"><option value="NORMAL">Normal</option><option value="HIGH">Alta</option><option value="CRITICAL">Crítica</option></select></label>
          <label>Descripción<textarea className="op-input" name="description" minLength={10} maxLength={1200} rows={5} required /></label></>} />
    } />
    <p role="status" className="notice">{notice}</p>
    <section className="surface ops-panel"><h2>Solicitudes de la empresa</h2>
      <LoadState active={!!result.data} error={result.error} retry={result.refresh}>
        {result.data?.requests.length ? <ul className="ops-records">{result.data.requests.map((item) => <li key={item.id} className="ops-record">
          <div className="ops-record-main"><strong>{item.subject}</strong><small>{localDateTime(item.createdAt)} · {priorityLabel[item.priority]}</small><p>{item.description}</p></div>
          <span className="op-badge op-badge-warning">{supportStatusLabels[item.status]}</span>
        </li>)}</ul> : <p className="ops-state muted">Todavía no hay solicitudes.</p>}
      </LoadState>
    </section>
  </>;
}

type LiveBillingOverview = {
  enabled: boolean;
  subscription: { state: string; plan: string; amountCents: number; checkoutUrl: string | null; currentEndsAt: string | null } | null;
};

function LiveBillingPanel({ base }: { base: string }) {
  const live = useRequest<LiveBillingOverview>(`${base}/integrations/billing/live`);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const current = live.data?.subscription;
  if (!live.data?.enabled && !current) return null;
  const labels: Record<string, string> = {
    REQUESTED: "Preparando checkout", OPEN: "Pendiente de pago", REVIEW: "Requiere revisión",
    active: "Activa", paused: "Pausada", past_due: "Pago pendiente", cancelled: "Cancelada",
  };
  async function start() {
    setBusy(true); setProblem("");
    try { await request(`${base}/integrations/billing/live/start`, {}); }
    catch (failure) { setProblem(message(failure)); }
    finally { setBusy(false); live.refresh(); }
  }
  return <section className="surface ops-panel ops-section">
    <h2>Suscripción en producción</h2>
    {current ? <p className="ops-section">{current.plan} · {money(current.amountCents)} al mes · {labels[current.state]}</p>
      : <p className="muted ops-section">Prepará el checkout del plan solicitado en Configuración.</p>}
    {current?.currentEndsAt && <p className="muted">Fin del período {localDateTime(current.currentEndsAt)}</p>}
    {problem && <p role="alert" className="form-error">{problem}</p>}
    <div className="ops-actions ops-section">
      {!current && live.data?.enabled && <Button onClick={start} disabled={busy}>Preparar checkout real</Button>}
      {live.data?.enabled && current?.checkoutUrl && <a className="op-btn op-btn-primary" href={current.checkoutUrl} target="_blank" rel="noreferrer">Continuar en Recurrente</a>}
      {current && <Button variant="secondary" onClick={live.refresh}>Consultar estado en Cuadrevo</Button>}
    </div>
  </section>;
}

export function IntegrationsScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const result = useRequest<IntegrationOverview>(`${base}/integrations`);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const status = result.data;
  const billingTexts: Record<string, string> = {
    REQUESTED: "Solicitud de prueba en proceso.",
    OPEN: "Checkout de prueba abierto.",
    VERIFIED: "Pago de prueba verificado con Recurrente.",
    REVIEW: "El intento requiere conciliación antes de repetir el checkout.",
  };
  async function call(path: string, success: string) {
    setBusy(path); setNotice(""); setError("");
    try { await request(`${base}/integrations/${path}`, {}); setNotice(success); }
    catch (failure) { setError(message(failure)); }
    finally { setBusy(""); result.refresh(); }
  }

  return <>
    <Header title="Integraciones" text="Prepará la facturación y verificá las conexiones de prueba." />
    <p role="status" className="notice">{notice}</p>
    {error && <p role="alert" className="form-error">{error}</p>}
    <LoadState active={!!status} error={result.error} retry={result.refresh}>
    {status && <>
      <div className="ops-grid">
        <section className="surface ops-panel"><h2>Facturación FEL</h2>
          <p className="muted ops-section">{status.fiscal?.status === "TEST_AUTHENTICATED" ? "Credenciales de Digifact verificadas en ambiente de prueba."
            : status.fiscal?.status === "ERROR" ? "La última conexión de prueba falló." : "Conexión de prueba pendiente."}</p>
          {!status.fiscalReady && <p className="muted">Completá el perfil y configurá las credenciales de pruebas de la empresa.</p>}
          <div className="ops-actions ops-section"><Button variant="secondary" disabled={!status.fiscalReady || !!busy} onClick={() => call("fel/check", "Conexión de prueba verificada.")}>
            {busy === "fel/check" ? "Verificando…" : "Verificar conexión de prueba"}
          </Button></div>
        </section>
        <section className="surface ops-panel"><h2>Suscripción · Recurrente</h2>
          <p className="muted ops-section">{status.billing ? billingTexts[status.billing.state] : "La prueba de suscripción queda disponible al configurar la llave sandbox."}</p>
          {status.billing?.subscriptionId && <div className="ops-section">
            <p>Suscripción sandbox · {status.billing.subscriptionStatus
              ? ({ active: "Activa", paused: "Pausada", past_due: "Pago pendiente", cancelled: "Cancelada" } as Record<string, string>)[status.billing.subscriptionStatus]
              : "Vinculada, pendiente de consultar"}</p>
            {status.billing.currentPeriodEnd && <small>Fin del período {localDateTime(status.billing.currentPeriodEnd)}</small>}
            {status.billing.nextPaymentAttemptAt && <p>Próximo intento {localDateTime(status.billing.nextPaymentAttemptAt)}</p>}
            {status.billing.scheduledEnd && <p>Cancelación programada {localDateTime(status.billing.scheduledEnd)}</p>}
          </div>}
          <div className="ops-actions ops-section">
            {status.billing?.subscriptionId && <Button variant="secondary" disabled={!status.billingReady || !!busy}
              onClick={() => call("billing/subscription", "Estado de suscripción consultado.")}>Actualizar suscripción de prueba</Button>}
            {!status.billing && <Button variant="secondary" disabled={!status.billingReady || !!busy} onClick={() => call("billing/start", "Checkout de prueba preparado.")}>Preparar checkout de prueba</Button>}
            {status.billing?.checkoutUrl && <a className="op-btn op-btn-secondary" href={status.billing.checkoutUrl} target="_blank" rel="noreferrer">Abrir checkout de prueba</a>}
            {status.billing?.state === "OPEN" && <Button variant="secondary" disabled={!!busy} onClick={() => call("billing/check", "Estado consultado con Recurrente.")}>Consultar estado</Button>}
          </div>
        </section>
      </div>
      <LiveBillingPanel base={base} />
      <section className="surface ops-panel ops-section"><h2>Preparaciones FEL</h2>
        <p className="muted">Revisá los datos preparados desde un ticket. La certificación se habilita tras validar el flujo fiscal.</p>
        {status.preparations.length ? <ul className="ops-records">{status.preparations.map((item) => <li key={item.saleId} className="ops-record">
          <div className="ops-record-main"><strong>Venta {item.sale.number} · {item.recipient}</strong><small>{item.provider} · {localDateTime(item.createdAt)}</small></div>
          <strong>{money(item.sale.totalCents)}</strong><span className="op-badge op-badge-warning">Preparada para revisión</span>
        </li>)}</ul> : <p className="ops-state muted">Podés preparar los datos desde el ticket de una venta.</p>}
      </section>
    </>}
    </LoadState>
    <BillingPayments base={operationsBase(space)} />
  </>;
}
