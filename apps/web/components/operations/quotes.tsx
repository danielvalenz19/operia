"use client";

import { useState } from "react";
import type { CatalogPage, Customer, Opportunity, Workspace } from "@operia/contracts";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { message, request } from "../../lib/api";
import { BranchSelect, Header, LoadState, money, operationsBase, useBranches, useRequest } from "./shared";

type QuoteLine = { sku: string; description: string; quantity: number; expectedCents: number; availableUnits: number; variantId: string | null; productId: string };
type Quote = { id: string; customerId: string; branchId: string; totalCents: number; discountCents: number; state: string; version: number;
  validUntil: string; createdAt: string; shareActive: boolean; saleId: string | null; snapshot: { customerName: string; branchName: string; opportunityTitle?: string | null; discountReason: string | null; lines: QuoteLine[] } };
type PublicQuoteLine = Pick<QuoteLine, "description" | "sku" | "quantity" | "expectedCents">;
const labels: Record<string, string> = { DRAFT: "Borrador", ISSUED: "Emitida", ACCEPTED: "Aceptada", REJECTED: "Rechazada",
  CANCELLED: "Cancelada", EXPIRED: "Vencida", CONVERTED: "Convertida en venta" };

const quoteDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "long", timeZone: "America/Guatemala" });

export function QuoteDocument({ issuer, lines, validUntil, createdAt, id, customer, totalCents, discountCents }: {
  issuer: string; createdAt: string; id: string; customer?: string; lines: PublicQuoteLine[]; validUntil: string; totalCents: number; discountCents: number;
}) {
  return <article className="quote-document">
    <header className="quote-document-header">
      <div><h2>{issuer}</h2><p>Cotización {id.slice(0, 13).toUpperCase()}</p>{customer && <p>Cliente {customer}</p>}</div>
      <div><small>Creada el {quoteDate.format(new Date(createdAt))}</small>
        <small>Vigente hasta el {quoteDate.format(new Date(new Date(validUntil).getTime() - 1))}</small></div>
    </header>
    <table><thead><tr><th scope="col">Artículo</th><th scope="col">Cantidad</th><th scope="col">Precio</th><th scope="col">Importe</th></tr></thead>
      <tbody>{lines.map((line) => <tr key={line.sku + line.description}><th scope="row">{line.description}<small>{line.sku}</small></th>
        <td>{line.quantity}</td><td>{money(line.expectedCents)}</td><td>{money(line.quantity * line.expectedCents)}</td></tr>)}</tbody>
    </table>
    {discountCents > 0 && <p>Descuento {money(discountCents)}</p>}
    <p><strong>Total {money(totalCents)}</strong></p>
  </article>;
}

export function QuotesScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const root = `${base}/crm/quotes`;
  const lookup = useRequest<{ quotes: Quote[] }>(root);
  const [customerTerm, setCustomerTerm] = useState("");
  const [customerId, setCustomerId] = useState("");
  const opportunities = useRequest<{ opportunities: Opportunity[] }>(customerId ? `${base}/crm/contacts/${customerId}/profile` : null);
  const people = useRequest<{ records: Customer[] }>(`${base}/crm/customers?${new URLSearchParams({ q: customerTerm })}`);
  const { branches, branchId, setBranchId } = useBranches(space);
  const [selected, setSelected] = useState("");
  const [lines, setLines] = useState([0]);
  const [term, setTerm] = useState("");
  const [share, setShare] = useState("");
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const catalog = useRequest<CatalogPage>(`${base}/catalog?${new URLSearchParams({ q: term })}`);
  const quote = lookup.data?.quotes.find((item) => item.id === selected);
  const cash = useRequest<{ registers: { id: string; name: string; openShiftId: string | null }[] }>(
    quote?.state === "ACCEPTED" ? `${base}/cash?branch=${quote.branchId}` : null);
  const openRegisters = cash.data?.registers.filter((entry) => !!entry.openShiftId) ?? [];

  async function act(action: string) {
    if (!quote || busy) return;
    setBusy(true); setFailure(""); setFeedback(""); setShare("");
    try {
      const data = await request<{ token?: string }>(`${root}/${quote.id}/action`, { version: quote.version, action });
      if (data.token) setShare(`${window.location.origin}/cotizacion#${data.token}`);
      setFeedback("Cotización actualizada."); lookup.refresh();
    } catch (error) { setFailure(message(error)); lookup.refresh(); }
    finally { setBusy(false); }
  }
  return <>
    <Header title="Cotizaciones" text="Cotizá desde el catálogo y registrá la venta cuando el cliente confirme." />
    {feedback && <p role="status" className="notice">{feedback}</p>}
    {failure && <p role="alert" className="form-error">{failure}</p>}
    <div className="ops-grid">
      <section className="surface ops-panel"><div className="fuel-panel-heading"><h2>Cotizaciones</h2></div>
        <div className="ops-filters ops-section"><BranchSelect branches={branches} branchId={branchId} onChange={setBranchId} /></div>
        <ActionForm label="Crear cotización" disabled={!branchId || !people.data || !catalog.data}
          onSave={async (form, id) => {
            const items = lines.map((key) => {
              const [productId, variantId] = String(form.get(`item-${key}`)).split(":");
              return { productId, variantId: variantId || undefined, quantity: Number(form.get(`quantity-${key}`)) };
            });
            const saved = await request<Quote>(root, { id, branchId, lines: items, customerId: form.get("customerId"), opportunityId: form.get("opportunityId") || undefined, validThrough: form.get("validThrough"),
              discountCents: Math.round(Number(form.get("discount")) * 100), discountReason: form.get("discountReason") || undefined });
            setSelected(saved.id);
          }}
          onSaved={() => { lookup.refresh(); setLines([0]); setTerm(""); setCustomerId(""); setFeedback("Cotización guardada."); }}
          form={<>
            <label>Buscar contacto<input className="op-input" type="search" value={customerTerm} onChange={(event) => setCustomerTerm(event.target.value)} /></label>
            <label>Cliente<select className="op-input" name="customerId" value={customerId} onChange={(event) => setCustomerId(event.target.value)} required><option value="">Elegí un contacto</option>
              {people.data?.records.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
            <label>Oportunidad asociada<select key={customerId} className="op-input" name="opportunityId">
              <option value="">Sin oportunidad</option>{opportunities.data?.opportunities.filter((item) => item.stage !== "LOST")
                .map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            <label>Válida hasta<input className="op-input" name="validThrough" type="date" required /></label>
            <label>Buscar artículo por SKU o nombre<input className="op-input" type="search" value={term} onChange={(event) => setTerm(event.target.value)} /></label>
            {lines.map((key, index) => <fieldset key={key}>
              <label>Artículo {index + 1}<QuoteItemSelect name={`item-${key}`} products={catalog.data?.products} /></label>
              <label>Cantidad {index + 1}<input className="op-input" name={`quantity-${key}`} defaultValue="1" type="number" min="1" max="999" required /></label>
              {lines.length > 1 && <Button type="button" variant="secondary" onClick={() => setLines(lines.filter((line) => line !== key))}>Quitar artículo {index + 1}</Button>}
            </fieldset>)}
            <Button type="button" variant="secondary" disabled={lines.length >= 30} onClick={() => setLines([...lines, Math.max(...lines) + 1])}>Agregar artículo</Button>
            <label>Descuento en quetzales<input className="op-input" name="discount" type="number" min="0" step="0.01" /></label>
            <label>Motivo del descuento<input className="op-input" name="discountReason" maxLength={160} /></label>
          </>} />
        <LoadState active={!!lookup.data} error={lookup.error} retry={lookup.refresh}>
          {lookup.data?.quotes.length ? <ul className="ops-records">{lookup.data.quotes.map((entry) => <li className="ops-record" key={entry.id}>
            <div className="ops-record-main"><strong>{entry.snapshot.customerName}</strong><small>{labels[entry.state]} · {money(entry.totalCents)}</small></div>
            <Button variant="secondary" aria-pressed={selected === entry.id} onClick={() => { setSelected(entry.id); setShare(""); setFailure(""); }}>Ver cotización</Button>
          </li>)}</ul> : <p className="ops-state">Todavía no hay cotizaciones.</p>}
        </LoadState>
      </section>
      <section className="surface ops-panel">
        {quote ? <>
          <h2>{quote.snapshot.customerName}</h2>
          <p>{labels[quote.state]} · {quote.snapshot.branchName}{quote.snapshot.opportunityTitle && ` · ${quote.snapshot.opportunityTitle}`}</p>
          <QuoteDocument issuer={space.name} id={quote.id} createdAt={quote.createdAt} customer={quote.snapshot.customerName} lines={quote.snapshot.lines} validUntil={quote.validUntil} totalCents={quote.totalCents} discountCents={quote.discountCents} />
          {quote.snapshot.lines.some((line) => line.availableUnits < line.quantity) && <p className="muted">Al cotizar faltaban existencias para uno o más artículos.</p>}
          {quote.saleId && <p>Venta registrada.</p>}
          <div className="ops-actions">
            <Button variant="secondary" onClick={() => window.print()}>Imprimir o guardar PDF</Button>
            {quote.state === "DRAFT" && <ActionForm label="Emitir cotización" disabled={busy}
              onSave={async (form) => { await request(`${root}/${quote.id}/action`, { version: quote.version, action: "ISSUE", approveDiscount: form.has("approve") }); }}
              onSaved={lookup.refresh} onConflict={lookup.refresh}
              form={<><p>Emití la cotización por {money(quote.totalCents)}.</p>
                {quote.discountCents > 0 && <label className="fuel-check"><input type="checkbox" name="approve" required /> Apruebo el descuento de {money(quote.discountCents)}.</label>}</>} />}
            {quote.state === "ISSUED" && (["ACCEPT", "REJECT"] as const).map((action) => <ActionForm key={action}
              label={action === "ACCEPT" ? "Registrar aceptación" : "Registrar rechazo"} secondary={action === "REJECT"}
              onSave={(form) => request(`${root}/${quote.id}/action`, { version: quote.version, action, evidence: form.get("evidence") })}
              onSaved={lookup.refresh} onConflict={lookup.refresh}
              form={<label>Evidencia de la decisión<textarea className="op-input" name="evidence" maxLength={1000} rows={3} required /></label>} />)}
            {["DRAFT", "ISSUED", "ACCEPTED"].includes(quote.state) && <Button variant="secondary" disabled={busy} onClick={() => void act("CANCEL")}>Cancelar cotización</Button>}
            {["ISSUED", "ACCEPTED"].includes(quote.state) && <Button variant="secondary" disabled={busy} onClick={() => void act("SHARE")}>{quote.shareActive ? "Renovar enlace" : "Generar enlace"}</Button>}
            {quote.shareActive && <Button variant="secondary" disabled={busy} onClick={() => void act("REVOKE_LINK")}>Revocar enlace</Button>}
            {quote.state === "ACCEPTED" && <ActionForm label="Registrar venta en efectivo" disabled={!openRegisters.length}
              onSave={(form, id) => request(`${base}/sales`, { id, quoteId: quote.id, customerId: quote.customerId, branchId: quote.branchId,
                shiftId: form.get("shiftId"), discountCents: quote.discountCents, discountReason: quote.snapshot.discountReason,
                items: quote.snapshot.lines.map(({ productId, variantId, quantity, expectedCents }) => ({ productId, variantId, quantity, expectedCents })),
                payments: [{ method: "CASH", amountCents: quote.totalCents }] })}
              onSaved={() => { setShare(""); setFeedback("Venta registrada."); lookup.refresh(); }} onConflict={lookup.refresh}
              form={<><p>Confirmá el cobro de {money(quote.totalCents)}.</p>
                <label>Caja abierta<select className="op-input" name="shiftId" required>{openRegisters.map((register) =>
                  <option key={register.id} value={register.openShiftId!}>{register.name}</option>)}</select></label></>} />}
          </div>
          {quote.state === "ACCEPTED" && !openRegisters.length && <p className="muted">Abrí una caja de esta sucursal para registrar la venta.</p>}
          {share && <label className="ops-field">Enlace público<input className="op-input" value={share} readOnly onFocus={(event) => event.currentTarget.select()} /></label>}
        </> : <p className="ops-state">Seleccioná una cotización para revisarla.</p>}
      </section>
    </div>
  </>;
}

function QuoteItemSelect({ name, products }: { name: string; products: CatalogPage["products"] | undefined }) {
  const [selection, setSelection] = useState<{ value: string; label: string }>();
  const options = (products ?? []).filter((item) => item.active && !item.restricted && !item.trackSerialized)
    .flatMap((item) => {
      const variants = item.variants.filter((variant) => variant.active);
      return variants.length ? variants.map((variant) => ({ value: `${item.id}:${variant.id}`, label: `${variant.sku ?? item.sku} · ${item.name} · ${variant.name}` }))
        : [{ value: item.id, label: `${item.sku} · ${item.name}` }];
    });
  const preserved = selection && !options.some((option) => option.value === selection.value) ? [selection, ...options] : options;
  return <select className="op-input" name={name} value={selection?.value ?? ""} required
    onChange={(event) => setSelection(preserved.find((option) => option.value === event.target.value))}>
    <option value="">Elegí un artículo</option>{preserved.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
  </select>;
}
