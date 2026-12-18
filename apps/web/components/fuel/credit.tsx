"use client";

import { Skeleton } from "../ui/skeleton";

import { useEffect, useId, useRef, useState } from "react";
import { fuelCustomerInput, fuelLabels, fuelPaymentInput, fuelPaymentLabels, scaledInput, type FuelCustomer, type FuelDispatch, type FuelOverview, type FuelStatement } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { Button } from "../ui/button";
import { ActionForm as FuelForm } from "../ui/action-form";
import { FuelPaymentFields } from "./payment-fields";
import { dateLabel, gallons, money, paymentDateLabel } from "./format";

export function CreditPanel({ base, data, onChange }: { base: string; data: FuelOverview; onChange: (text: string) => void }) {
  const openByCustomer = new Map<string, number>();
  for (const dispatch of data.open) {
    if (dispatch.customer) openByCustomer.set(dispatch.customer.id, (openByCustomer.get(dispatch.customer.id) ?? 0) + dispatch.outstandingCents);
  }
  const total = data.open.reduce((sum, item) => sum + item.outstandingCents, 0);
  const overdue = data.open.reduce((sum, item) => sum + (item.dueOn && item.dueOn < data.today ? item.outstandingCents : 0), 0);
  const customers = [...data.customers].sort((a, b) => (openByCustomer.get(b.id) ?? 0) - (openByCustomer.get(a.id) ?? 0));
  const [filter, setFilter] = useState("");
  const visible = customers.filter((customer) => customer.name.toLocaleLowerCase("es-GT").includes(filter.trim().toLocaleLowerCase("es-GT")));

  return <section className="surface fuel-panel" aria-labelledby="fuel-credit-title">
    <div className="fuel-panel-heading">
      <div><h2 id="fuel-credit-title">Cuentas por cobrar</h2><p className="muted">Saldos y abonos de todas las estaciones de esta empresa.</p></div>
      {data.settings?.creditEnabled && <FuelForm label="Agregar cliente" secondary onSaved={() => onChange("Cliente agregado.")}
        onSave={async (form) => {
          const input = fuelCustomerInput.safeParse({ name: form.get("name"), creditCents: scaledInput(form.get("limit"), 2), termsDays: Number(form.get("terms")) });
          if (!input.success) throw new Error("Revisá el nombre, el límite y el plazo.");
          return request(`${base}/customers`, input.data);
        }}
        form={<>
          <label>Nombre del cliente o flotilla<input className="op-input" name="name" required minLength={2} maxLength={100} /></label>
          <div className="field-pair">
            <label>Límite de crédito (Q)<input className="op-input" name="limit" inputMode="decimal" required maxLength={13} /></label>
            <label>Plazo (días)<input className="op-input" name="terms" type="number" min={0} max={365} defaultValue={30} required /></label>
          </div>
        </>} />}
    </div>
    <div className="fuel-quote"><span>Saldo pendiente<strong>{money(total)}</strong></span><span>Saldo vencido<strong>{money(overdue)}</strong></span></div>
    {customers.length > 0 && <label className="fuel-inline-field">Buscar cliente<input className="op-input" type="search" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>}
    {visible.length ? <ul className="fuel-list">
      {visible.map((customer) => <li key={customer.id}>
        <div><strong>{customer.name}</strong><small>Límite {money(customer.creditCents)} · {customer.termsDays} días</small></div>
        <div className="fuel-list-actions"><strong>{money(openByCustomer.get(customer.id) ?? 0)}</strong>
          <StatementDialog customer={customer} base={base} today={data.today} onChange={onChange} />
        </div>
      </li>)}
    </ul> : <p className="fuel-empty muted">{customers.length ? "Ningún cliente coincide con la búsqueda." : "Agregá un cliente para registrar su primer despacho a crédito."}</p>}
  </section>;
}

function StatementDialog({ customer, base, today, onChange }: {
  customer: FuelCustomer; base: string; today: string; onChange: (text: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshKey, refresh] = useState(0);
  const [result, setResult] = useState<FuelStatement>();
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setResult(undefined);
    setError("");
    request<FuelStatement>(`${base}/customers/${customer.id}/statement?page=${page}`, undefined, controller.signal)
      .then(setResult)
      .catch((error) => { if (!controller.signal.aborted) setError(message(error)); });
    return () => controller.abort();
  }, [base, customer.id, open, page, refreshKey]);

  function paid() {
    setFeedback("Abono registrado.");
    refresh((value) => value + 1);
    onChange("Abono registrado.");
  }

  return <>
    <Button variant="secondary" aria-label={`Estado de cuenta de ${customer.name}`} onClick={() => {
      setFeedback(""); setPage(1); setResult(undefined); setOpen(true); ref.current?.showModal();
    }}>Estado de cuenta</Button>
    <dialog className="fuel-statement" ref={ref} aria-labelledby={titleId} onClose={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      {open && <div className="dialog-content">
        <div className="fuel-panel-heading"><div><h2 id={titleId}>Estado de cuenta</h2><p className="muted">{customer.name}</p></div>
          <Button variant="secondary" onClick={() => ref.current?.close()}>Cerrar estado de cuenta</Button>
        </div>
        {feedback && <p className="notice" role="status">{feedback}</p>}
        {error ? <div className="fuel-empty"><p role="alert" className="form-error">{error}</p><Button variant="secondary" onClick={() => refresh((value) => value + 1)}>Reintentar</Button></div>
          : !result ? <Skeleton kind="table" label="Cargando despachos…" />
          : !result.dispatches.length ? <p className="fuel-empty muted">Este cliente aún no tiene despachos a crédito.</p>
          : <ul className="fuel-list statement-list">{result.dispatches.map((dispatch) => <li key={dispatch.id}>
            <div>
              <strong>{fuelLabels[dispatch.fuel]} · {gallons(dispatch.milliGallons)} gal</strong>
              <small>{dateLabel(dispatch.businessDate)} · {dispatch.branch.name}{dispatch.plate ? ` · ${dispatch.plate}` : ""}{dispatch.voucher ? ` · Vale ${dispatch.voucher}` : ""}</small>
              <small>{money(dispatch.unitPriceCents)} por galón{dispatch.discountCents > 0 ? ` · Descuento ${money(dispatch.discountCents)}` : ""} · Total {money(dispatch.totalCents)}</small>
              {dispatch.dueOn && <small>Vence {dateLabel(dispatch.dueOn)}</small>}
              {dispatch.payments.length > 0 && <ul className="fuel-payment-list" aria-label="Abonos">{dispatch.payments.map((item) =>
                <li key={item.id}>Abono {money(item.amountCents)} · {paymentDateLabel(item.createdAt)}{item.paymentMethod ? ` · ${fuelPaymentLabels[item.paymentMethod]}` : ""}{item.reference ? ` · ${item.reference}` : ""}</li>
              )}</ul>}
            </div>
            <div className="fuel-list-actions">
              {dispatch.outstandingCents ? <>
                <span className={dispatch.dueOn && dispatch.dueOn < today ? "op-badge op-badge-danger" : "op-badge op-badge-warning"}>{dispatch.dueOn && dispatch.dueOn < today ? "Vencido" : "Pendiente"} {money(dispatch.outstandingCents)}</span>
                <PaymentForm dispatch={dispatch} base={base} onPaid={paid} cash={result.cash.find((entry) => entry.branchId === dispatch.branch.id)} />
              </> : <span className="op-badge op-badge-success">Pagado</span>}
            </div>
          </li>)}</ul>}
        {result && result.count > result.pageSize && <div className="dialog-actions">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
          <Button variant="secondary" disabled={page * result.pageSize >= result.count} onClick={() => setPage(page + 1)}>Siguiente</Button>
        </div>}
      </div>}
    </dialog>
  </>;
}

function PaymentForm({ dispatch, base, onPaid, cash }: { dispatch: FuelDispatch; base: string; onPaid: () => void; cash?: FuelStatement["cash"][number] }) {
  return <FuelForm label="Registrar abono" secondary onSaved={onPaid}
    onSave={async (data, id) => {
      const input = fuelPaymentInput.safeParse({ id, dispatchId: dispatch.id, amountCents: scaledInput(data.get("amount"), 2), reference: data.get("reference"), paymentMethod: data.get("paymentMethod") ?? undefined, cashShiftId: data.get("cashShiftId") || undefined });
      if (!input.success) throw new Error("Ingresá un importe válido.");
      return request(`${base}/payments`, input.data);
    }}
    form={<>
      <p className="muted">Saldo del despacho {money(dispatch.outstandingCents)}</p>
      <label>Importe del abono (Q)<input className="op-input" name="amount" inputMode="decimal" required maxLength={13} /></label>
      <FuelPaymentFields registers={cash?.registers ?? []} tracked={!!cash?.tracked} />
      <label>Referencia (opcional)<input className="op-input" name="reference" maxLength={80} /></label>
    </>} />;
}
