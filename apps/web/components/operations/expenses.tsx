"use client";

import { useState } from "react";
import { scaledInput, expenseInput, type OperationalExpense, type Workspace } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { Header, LoadState, Pager, money, operationsBase, useBranches, useRequest } from "./shared";

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guatemala" }).format(new Date());
const dateLabel = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });
const methodLabels = { CASH: "Efectivo", CARD: "Tarjeta", TRANSFER: "Transferencia", OTHER: "Otro" };

type ExpensePage = { from: string; to: string; records: OperationalExpense[]; total: number; page: number; pageSize: number };

export function ExpensesScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const { branches, branchId, setBranchId, error: branchError } = useBranches(space);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromDraft, setFromDraft] = useState("");
  const [toDraft, setToDraft] = useState("");
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState<keyof typeof methodLabels>("CASH");
  const params = new URLSearchParams({ branch: branchId, page: String(page) });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const result = useRequest<ExpensePage>(branchId ? `${base}/expenses?${params}` : null);
  const cash = useRequest<{ current: { id: string } | null }>(branchId ? `${base}/cash?branch=${branchId}&kind=RETAIL` : null);
  const shiftId = cash.data?.current?.id ?? null;

  return <>
    <Header title="Gastos operativos" text="Registrá gastos separados de compras de inventario, retiros y otros movimientos de caja."
      actions={<div className="ops-actions">
        <label className="ops-field">Sucursal<select className="op-input" value={branchId} onChange={(event) => { setBranchId(event.target.value); setPage(1); }}>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select></label>
        <ActionForm label="Registrar gasto" disabled={!branchId || (method === "CASH" && !shiftId)} onSaved={() => { setPage(1); result.refresh(); }}
          onSave={(form, id) => {
            const parsed = expenseInput.safeParse({ id, branchId, cashShiftId: method === "CASH" ? shiftId : null,
              category: form.get("category"), description: form.get("description"), amountCents: scaledInput(form.get("amount"), 2),
              businessDate: form.get("businessDate"), method, reference: form.get("reference") || null, notes: form.get("notes") || null });
            if (!parsed.success) throw new Error("Revisá la categoría, fecha, importe y medio de pago.");
            return request(`${base}/expenses`, parsed.data);
          }}
          form={<>
            <label>Categoría<input name="category" className="op-input" minLength={2} maxLength={60} placeholder="Servicios, transporte…" required /></label>
            <label>Descripción<input name="description" className="op-input" minLength={2} maxLength={180} required /></label>
            <div className="field-pair">
              <label>Importe (Q)<input name="amount" className="op-input" inputMode="decimal" maxLength={12} required /></label>
              <label>Fecha<input name="businessDate" className="op-input" type="date" defaultValue={today()} required /></label>
            </div>
            <label>Medio de pago<select className="op-input" value={method} onChange={(event) => setMethod(event.target.value as keyof typeof methodLabels)}>
              <option value="CASH">Efectivo</option><option value="CARD">Tarjeta</option><option value="TRANSFER">Transferencia</option><option value="OTHER">Otro</option>
            </select></label>
            <label>Documento de referencia (opcional)<input name="reference" className="op-input" maxLength={180} /></label>
            <label>Observaciones (opcional)<input name="notes" className="op-input" maxLength={180} /></label>
            {method === "CASH" && !shiftId && <p className="muted">Abrí una caja minorista de esta sucursal para registrar un gasto en efectivo.</p>}
          </>} />
      </div>} />
    {branchError && <p className="form-error" role="alert">{branchError}</p>}
    <form className="surface ops-panel ops-filters" onSubmit={(event) => {
      event.preventDefault(); setFrom(fromDraft); setTo(toDraft); setPage(1);
    }}>
      <label className="ops-field">Desde<input className="op-input" type="date" value={fromDraft} onChange={(event) => setFromDraft(event.target.value)} /></label>
      <label className="ops-field">Hasta<input className="op-input" type="date" value={toDraft} onChange={(event) => setToDraft(event.target.value)} /></label>
      <Button variant="secondary">Aplicar fechas</Button>
      <span className="muted">{result.data?.from ?? "—"} – {result.data?.to ?? "—"}</span>
    </form>
    <section className="surface ops-panel" aria-labelledby="expense-history-title">
      <div className="fuel-panel-heading"><h2 id="expense-history-title">Registro de gastos</h2><span className="muted">{result.data?.total ?? 0} registros</span></div>
      <LoadState skeleton="table" active={!!result.data} error={result.error ?? cash.error} retry={() => { result.refresh(); cash.refresh(); }}>
        {result.data?.records.length ? <>
          <p className="expense-scroll-hint muted">Deslizá la tabla para consultar todas las columnas.</p>
          <div className="table-frame" tabIndex={0} role="region" aria-label="Tabla de gastos"><table>
          <thead><tr><th scope="col">Fecha</th><th scope="col">Gasto</th><th scope="col">Medio</th><th scope="col">Referencia</th><th scope="col" className="number">Importe</th></tr></thead>
          <tbody>{result.data.records.map((expense) => <tr key={expense.id}>
            <td className="date">{dateLabel.format(new Date(`${expense.businessDate}T00:00:00Z`))}</td>
            <th scope="row">{expense.category}<small>{expense.description}</small></th>
            <td>{methodLabels[expense.method]}</td><td>{expense.reference ?? "—"}</td><td className="number">{money(expense.amountCents)}</td>
          </tr>)}</tbody>
        </table></div>
        </> : <div className="empty"><p>No hay gastos registrados para este período.</p><p>Los pagos en efectivo también se reflejan como egresos de la caja abierta.</p></div>}
        <Pager page={result.data?.page ?? 1} total={result.data?.total ?? 0} change={setPage} />
      </LoadState>
    </section>
  </>;
}
