"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDownToLine, CircleAlert, Coins, FileText, HandCoins, Search, type LucideIcon } from "lucide-react";
import { scaledInput, type CreditCustomer, type CreditOverview, type CreditStatement, type Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { SelectField } from "../ui/select";
import { Header, LoadState, Pager, money, operationsBase, useBranches, useRequest } from "./shared";

const dateLabel = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guatemala" }).format(new Date());

const buckets = [
  { key: "currentCents", label: "Vigente", tone: "current" },
  { key: "days1To30Cents", label: "1–30 días", tone: "one" },
  { key: "days31To60Cents", label: "31–60 días", tone: "two" },
  { key: "days61To90Cents", label: "61–90 días", tone: "three" },
  { key: "daysOver90Cents", label: "Más de 90 días", tone: "four" },
] as const;

function statusFor(customer: CreditCustomer) {
  if (!customer.oldestDueOn || customer.overdueCents <= 0) return { label: "Vigente", tone: "success" };
  const overdueDays = Math.floor((Date.parse(`${today()}T00:00:00Z`) - Date.parse(`${customer.oldestDueOn}T00:00:00Z`)) / 86_400_000);
  if (overdueDays <= 30) return { label: "1–30 días", tone: "warning" };
  if (overdueDays <= 60) return { label: "31–60 días", tone: "warning" };
  if (overdueDays <= 90) return { label: "61–90 días", tone: "danger" };
  return { label: "Más de 90 días", tone: "danger" };
}

function customerForm(form: FormData, id: string) {
  const limitCents = scaledInput(form.get("limit"), 2);
  return {
    id, name: form.get("name"), kind: form.get("kind"), legalName: form.get("legalName") || null,
    taxId: form.get("taxId") || null, email: form.get("email") || "", phone: form.get("phone") || "",
    creditEnabled: limitCents > 0, creditBlocked: false, creditLimitCents: limitCents,
    creditTermsDays: Number(form.get("termsDays") || 0), creditNotes: form.get("notes") || null,
  };
}

export function CreditScreen({ space, canManage }: { space: Workspace; canManage: boolean }) {
  const base = operationsBase(space);
  const { branches, branchId: defaultBranch, error: branchError } = useBranches(space);
  const [branch, setBranch] = useState("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [fromDraft, setFromDraft] = useState("");
  const [toDraft, setToDraft] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CreditCustomer | null>(null);
  const params = new URLSearchParams({ page: String(page) });
  if (branch !== "all") params.set("branch", branch);
  if (query) params.set("q", query);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const overview = useRequest<CreditOverview>(`${base}/credit?${params}`);
  const reload = overview.refresh;
  const paymentBranchId = branch === "all" ? defaultBranch : branch;
  const cash = useRequest<{ current: { id: string } | null }>(paymentBranchId ? `${base}/cash?branch=${paymentBranchId}&kind=RETAIL` : null);
  const exportParams = new URLSearchParams({ download: "csv" });
  if (branch !== "all") exportParams.set("branch", branch);
  if (query) exportParams.set("q", query);
  if (from) exportParams.set("from", from);
  if (to) exportParams.set("to", to);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(search.trim()); setFrom(fromDraft); setTo(toDraft); setPage(1);
  }

  return <>
    <Header title="Cuentas por cobrar" text="Seguimiento de saldos y vencimientos por cliente."
      actions={<>
        <Button variant="secondary" asChild><a href={`${base}/credit?${exportParams}`}><ArrowDownToLine size={16} aria-hidden /> Exportar</a></Button>
        <ActionForm label="Nuevo cliente" secondary onSaved={() => { setPage(1); reload(); }}
          onSave={(form, id) => request(`${base}/credit/customers`, customerForm(form, id))}
          form={<>
            <label>Nombre<input name="name" className="op-input" minLength={2} maxLength={120} required /></label>
            <label>Tipo de cliente<select name="kind" className="op-input" defaultValue="PERSON"><option value="PERSON">Persona</option><option value="COMPANY">Empresa</option></select></label>
            <label>Razón social (opcional)<input name="legalName" className="op-input" maxLength={140} /></label>
            <label>NIT (opcional)<input name="taxId" className="op-input" maxLength={22} /></label>
            <label>Correo (opcional)<input name="email" className="op-input" type="email" maxLength={254} /></label>
            <label>Teléfono (opcional)<input name="phone" className="op-input" type="tel" maxLength={25} /></label>
            <div className="field-pair">
              <label>Límite de crédito (Q)<input name="limit" className="op-input" inputMode="decimal" defaultValue="0" maxLength={12} /></label>
              <label>Plazo (días)<input name="termsDays" className="op-input" type="number" min={0} max={365} defaultValue={0} /></label>
            </div>
            <label>Observaciones de crédito<input name="notes" className="op-input" maxLength={180} /></label>
          </>} />
      </>} />
    {branchError && <p className="form-error" role="alert">{branchError}</p>}
    <section className="credit-toolbar" aria-label="Filtros de cartera">
      <SelectField label="Sucursal" value={branch} onChange={(value) => { setBranch(value); setPage(1); }}
        options={[{ value: "all", label: "Todas las sucursales" }, ...branches.map((item) => ({ value: item.id, label: item.name }))]} />
      <span className="muted">Período {overview.data ? dateLabel.formatRange(new Date(overview.data.from), new Date(overview.data.to)) : "—"}</span>
    </section>
    <form className="ops-filters credit-filters" onSubmit={applyFilters}>
      <label className="ops-field">Buscar cliente<div className="credit-search"><Search size={16} aria-hidden /><input className="op-input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre del cliente…" maxLength={100} /></div></label>
      <label className="ops-field">Desde<input className="op-input" type="date" value={fromDraft} onChange={(event) => setFromDraft(event.target.value)} /></label>
      <label className="ops-field">Hasta<input className="op-input" type="date" value={toDraft} onChange={(event) => setToDraft(event.target.value)} /></label>
      <Button variant="secondary">Aplicar filtros</Button>
    </form>

    <LoadState skeleton="overview" active={!!overview.data} error={overview.error} retry={overview.refresh}>
      {overview.data && <>
        <div className="ops-grid ops-metrics credit-metrics" aria-label="Resumen de cartera">
          <Metric icon={FileText} title="Pendiente" value={money(overview.data.totalPendingCents)} />
          <Metric icon={CircleAlert} title="Vencido" value={money(overview.data.overdueCents)} alert={overview.data.overdueCents > 0} />
          <Metric icon={Coins} title="Cobros del período" value={money(overview.data.collectionsCents)} />
          <Metric icon={HandCoins} title="Crédito disponible" value={money(overview.data.totalAvailableCents)} />
        </div>

        <section className="surface ops-panel credit-aging" aria-labelledby="aging-title">
          <div className="fuel-panel-heading"><h2 id="aging-title">Antigüedad de saldos</h2><span>Total pendiente <strong>{money(overview.data.totalPendingCents)}</strong></span></div>
          <div className="credit-aging-bar" role="img" aria-label={`Cartera vencida ${money(overview.data.overdueCents)} de ${money(overview.data.totalPendingCents)}`}>
            {buckets.map((bucket) => {
              const amount = overview.data!.aging[bucket.key];
              const width = overview.data!.totalPendingCents ? amount / overview.data!.totalPendingCents * 100 : 0;
              return <span key={bucket.key} className={`credit-aging-segment is-${bucket.tone}`} style={{ width: `${width}%` }} />;
            })}
          </div>
          <ul className="credit-aging-legend">
            {buckets.map((bucket) => <li key={bucket.key}>
              <span className={`credit-aging-dot is-${bucket.tone}`} aria-hidden />
              <span>{bucket.label}<strong>{money(overview.data!.aging[bucket.key])}</strong></span>
            </li>)}
          </ul>
        </section>

        <section className="surface ops-panel credit-customer-panel" aria-labelledby="debtors-title">
          <div className="fuel-panel-heading"><h2 id="debtors-title">Clientes con crédito</h2><span className="muted">{overview.data.total} registros</span></div>
          {overview.data.customers.length ? <div className="credit-table-wrap">
            <table className="credit-table">
              <thead><tr><th scope="col">Cliente</th><th scope="col">Vencimiento más antiguo</th><th scope="col">Estado</th><th scope="col" className="numeric">Saldo</th><th scope="col" className="numeric">Crédito disponible</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>{overview.data.customers.map((customer) => {
                const status = statusFor(customer);
                return <tr key={customer.id}>
                  <th scope="row"><button className="credit-customer-link" type="button" onClick={() => setSelected(customer)}>{customer.name}</button>
                    {customer.creditBlocked && <small className="credit-subtext">Crédito bloqueado</small>}
                  </th>
                  <td>{customer.oldestDueOn ? dateLabel.format(new Date(`${customer.oldestDueOn}T00:00:00Z`)) : "—"}</td>
                  <td><span className={`credit-status is-${status.tone}`}>{status.label}</span></td>
                  <td className="numeric">{money(customer.balanceCents)}</td>
                  <td className="numeric">{money(customer.availableCents)}</td>
                  <td className="credit-row-actions">
                    <Button variant="secondary" onClick={() => setSelected(customer)}>Ver estado</Button>
                    {canManage && <ActionForm label="Editar crédito" secondary onSaved={reload}
                      onSave={(form, id) => request(`${base}/credit/terms`, {
                        id, customerId: customer.id, creditEnabled: form.get("enabled") === "true", creditBlocked: form.get("blocked") === "true",
                        creditLimitCents: scaledInput(form.get("limit"), 2), creditTermsDays: Number(form.get("termsDays")), creditNotes: form.get("notes") || null,
                      })}
                      form={<>
                        <label>Límite (Q)<input name="limit" className="op-input" inputMode="decimal" defaultValue={(customer.creditLimitCents / 100).toFixed(2)} required /></label>
                        <label>Plazo (días)<input name="termsDays" className="op-input" type="number" min={0} max={365} defaultValue={customer.creditTermsDays} required /></label>
                        <label>Crédito<select name="enabled" className="op-input" defaultValue={String(customer.creditEnabled)}><option value="true">Habilitado</option><option value="false">Deshabilitado</option></select></label>
                        <label>Bloqueo<select name="blocked" className="op-input" defaultValue={String(customer.creditBlocked)}><option value="false">Sin bloqueo</option><option value="true">Bloqueado</option></select></label>
                        <label>Observaciones<input name="notes" className="op-input" maxLength={180} defaultValue={customer.creditNotes ?? ""} /></label>
                      </>} />}
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div> : <div className="empty"><p>{query ? "No hay clientes que coincidan con la búsqueda." : "Todavía no hay clientes con crédito habilitado o saldo pendiente."}</p>
            {canManage && <p>Registrá un cliente y definí su límite para comenzar.</p>}</div>}
          <Pager page={overview.data.page} total={overview.data.total} change={setPage} />
        </section>
      </>}
    </LoadState>

    {selected && paymentBranchId && <CustomerStatement key={selected.id} base={base} branchId={paymentBranchId} customer={selected}
      cashShiftId={cash.data?.current?.id ?? null} onChanged={() => { reload(); cash.refresh(); }} onClose={() => setSelected(null)} />}
  </>;
}

function Metric({ icon: Icon, title, value, alert = false }: { icon: LucideIcon; title: string; value: string; alert?: boolean }) {
  return <section className={`surface ops-panel ops-metric credit-metric ${alert ? "has-alert" : ""}`}>
    <span>{title}</span><strong>{value}</strong><Icon size={19} aria-hidden />
  </section>;
}

function CustomerStatement({ base, branchId, customer, cashShiftId, onChanged, onClose }: {
  base: string; branchId: string; customer: CreditCustomer; cashShiftId: string | null; onChanged: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [method, setMethod] = useState("CASH");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const statement = useRequest<CreditStatement>(`${base}/credit/statement/${customer.id}`);
  useEffect(() => { ref.current?.showModal(); }, []);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(""); setNotice("");
    try {
      const amountCents = scaledInput(fields.get("amount"), 2);
      await request(`${base}/credit/payments`, {
        id: crypto.randomUUID(), customerId: customer.id, branchId, amountCents, method,
        reference: fields.get("reference") || null, ...(method === "CASH" && { cashShiftId }),
      });
      form.reset();
      setNotice("Abono registrado y aplicado a las obligaciones con vencimiento más próximo.");
      statement.refresh(); onChanged();
    } catch (failure) { setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : message(failure)); }
    finally { setBusy(false); }
  }

  return <dialog ref={ref} className="credit-dialog" aria-labelledby="credit-statement-title" onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <div className="credit-dialog-heading"><div><h2 id="credit-statement-title">Estado de cuenta</h2><p className="muted">{customer.name}</p></div>
      <Button variant="secondary" type="button" onClick={() => ref.current?.close()}>Cerrar</Button>
    </div>
    <div className="credit-dialog-body"><LoadState active={!!statement.data} error={statement.error} retry={statement.refresh}>
      {statement.data && <>
        <div className="credit-statement-total"><span>Saldo pendiente</span><strong>{money(statement.data.balanceCents)}</strong><span>Crédito disponible {money(statement.data.customer.availableCents)}</span></div>
        <div className="credit-statement-columns">
          <section aria-labelledby="credit-obligations-title"><h3 id="credit-obligations-title">Obligaciones</h3>
            {statement.data.obligations.length ? <div className="credit-statement-list">{statement.data.obligations.map((item) => <article className="credit-statement-item" key={item.id}>
              <div><strong>{item.sourceLabel}</strong><span>{item.branch.name} · vence {dateLabel.format(new Date(`${item.dueOn}T00:00:00Z`))}</span></div>
              <strong>{money(item.balanceCents)}</strong>
            </article>)}</div> : <p className="muted">No hay obligaciones registradas.</p>}
          </section>
          <section aria-labelledby="credit-payments-title"><h3 id="credit-payments-title">Abonos recientes</h3>
            {statement.data.payments.length ? <div className="credit-statement-list">{statement.data.payments.slice(0, 12).map((payment) => <article className="credit-statement-item" key={payment.id}>
              <div><strong>{money(payment.amountCents)}</strong><span>{dateLabel.format(new Date(payment.createdAt))} · {payment.method}</span>
                {payment.applications.map((application) => <small key={application.obligationId}>{application.sourceLabel} · {money(application.amountCents)}</small>)}</div>
            </article>)}</div> : <p className="muted">No hay abonos registrados.</p>}
          </section>
        </div>
        <section className="credit-payment-panel" aria-labelledby="record-payment-title"><h3 id="record-payment-title">Registrar abono</h3>
          <p className="muted">El sistema aplica el pago primero a las obligaciones con vencimiento más próximo.</p>
          <form className="credit-payment-form" onSubmit={pay}>
            <label>Abono (Q)<input name="amount" className="op-input" inputMode="decimal" maxLength={12} required /></label>
            <label>Medio de pago<select className="op-input" value={method} onChange={(event) => setMethod(event.target.value)}>
              <option value="CASH">Efectivo</option><option value="CARD">Tarjeta</option><option value="TRANSFER">Transferencia</option>
            </select></label>
            {method !== "CASH" && <label>Referencia<input name="reference" className="op-input" maxLength={80} required /></label>}
            {method === "CASH" && !cashShiftId && <p className="form-error">Abrí una caja de esta sucursal antes de registrar efectivo.</p>}
            {notice && <p className="notice" role="status">{notice}</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button disabled={busy || (method === "CASH" && !cashShiftId)}>{busy ? "Registrando…" : "Registrar abono"}</Button>
          </form>
        </section>
      </>}
    </LoadState></div>
  </dialog>;
}
