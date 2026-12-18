"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ScanBarcode, ShoppingCart, Plus } from "lucide-react";
import { scaledInput, type CashOverview, type CatalogPage, type CatalogProduct, type CreditCustomer, type ReceiptEmailStatus, type RegisterKind, type SerializedInventoryPage, type Ticket, type Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { FiscalRecipientFields, prepareFiscalSale } from "./fiscal";
import { ActionForm } from "../ui/action-form";
import { SelectField } from "../ui/select";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, Pager, localDateTime, money, operationsBase, useBranches, useRequest } from "./shared";

type RecordSummary = Pick<Ticket, "id" | "number" | "totalCents" | "createdAt" | "returned">;
type CartItem = {
  productId: string;
  variantId?: string;
  presentationId: string | null;
  serializedItemId?: string;
  serializedLabel?: string;
  title: string;
  unit: string;
  expectedCents: number;
  quantity: number;
};
const methods = [{ id: "CASH", name: "Efectivo" }, { id: "CARD", name: "Tarjeta" }, { id: "TRANSFER", name: "Transferencia" }] as const;

export function CashScreen({ space, canManage, initialBranch }: { space: Workspace; initialBranch?: string; canManage: boolean }) {
  const { branches, branchId, setBranchId, error } = useBranches(space, initialBranch);
  return <>
    <Header title="Caja" text="Abrí el turno, registrá movimientos y conciliá el efectivo al cierre." actions={<BranchSelect branches={branches} branchId={branchId} onChange={setBranchId} />} />
    {error && <p className="form-error" role="alert">{error}</p>}
    {branchId && <CashDesk key={branchId} base={operationsBase(space)} branchId={branchId} kind="RETAIL" canManage={canManage} />}
  </>;
}

export function CashDesk({ base, branchId, kind, canManage, onChanged, activityRevision }: {
  base: string; branchId: string; kind: RegisterKind; canManage: boolean; onChanged?: () => void; activityRevision?: number;
}) {
  const path = `${base}/cash?branch=${branchId}&kind=${kind}`;
  const primary = useRequest<CashOverview>(path);
  const [selected, setSelected] = useState("");
  const alternate = useRequest<CashOverview>(selected ? `${path}&register=${selected}` : null);
  const shift = selected ? alternate : primary;
  const [notice, setNotice] = useState("");
  const current = shift.data?.current;
  const { refresh: reloadPrimary } = primary;
  const { refresh: reloadAlternate } = alternate;
  useEffect(() => {
    if (activityRevision === undefined) return;
    reloadPrimary(); reloadAlternate();
  }, [activityRevision, reloadPrimary, reloadAlternate]);
  const saved = (text: string) => {
    setNotice(text); primary.refresh();
    if (selected) alternate.refresh();
    onChanged?.();
  };
  return <>
    <div className="ops-filters register-choice">
      {primary.data && <div className="ops-field">
        <label htmlFor={`register-desk-${kind}`}>Caja</label>
        <SelectField id={`register-desk-${kind}`} label="Caja" value={selected || primary.data.registerId}
          options={primary.data.registers.map((item) => ({ value: item.id, label: item.name, hint: item.openShiftId ? "Turno abierto" : "Turno cerrado" }))}
          onChange={(id) => { setNotice(""); setSelected(id === primary.data?.registerId ? "" : id); }} />
      </div>}
      {canManage && <ActionForm label="Agregar caja" secondary onSaved={() => saved("Caja agregada.")}
        onSave={(form, id) => request(`${base}/cash/registers`, { id, branchId, kind, name: form.get("name") })}
        form={<label>Nombre de la caja<input name="name" className="op-input" minLength={2} maxLength={60} required /></label>} />}
    </div>
    <p className="notice" role="status">{notice}</p>
    <section className="surface ops-panel" aria-label="Caja de la sucursal">
      <LoadState active={!!shift.data} error={primary.error ?? shift.error} retry={shift.refresh}>
        {current ? <>
          <div className="fuel-panel-heading"><div><h2>Caja abierta</h2><p className="muted">{localDateTime(current.openedAt)}</p></div>
            <div className="ops-actions">
              <ActionForm label="Movimiento de efectivo" secondary onSaved={() => saved("Movimiento registrado.")}
                onSave={(form, id) => request(`${base}/cash/movements`, { id, shiftId: current.id, kind: form.get("kind"), amountCents: scaledInput(form.get("amount"), 2), reason: form.get("reason") })}
                form={<>
                  <label>Movimiento<select className="op-input" name="kind"><option value="IN">Ingreso</option><option value="OUT">Egreso</option></select></label>
                  <label>Importe (Q)<input name="amount" className="op-input" inputMode="decimal" maxLength={11} required /></label>
                  <label>Motivo<input name="reason" className="op-input" minLength={3} maxLength={180} required /></label>
                </>} />
              <ActionForm label="Cerrar caja" onSaved={() => saved("Arqueo guardado.")}
                onSave={(form, id) => request(`${base}/cash/close`, { id, shiftId: current.id, countedCents: scaledInput(form.get("count"), 2), reason: form.get("reason") })}
                form={<>
                  <p className="muted">Efectivo esperado {money(current.expectedCents)}</p>
                  <label>Efectivo contado (Q)<input name="count" className="op-input" inputMode="decimal" maxLength={11} required /></label>
                  <label>Nota de diferencia<input name="reason" maxLength={180} className="op-input" /></label>
                </>} />
            </div>
          </div>
          <div className="fuel-quote"><span>Saldo de apertura<strong>{money(current.openingCents)}</strong></span><span>Efectivo esperado<strong>{money(current.expectedCents)}</strong></span></div>
          {shift.data?.movements.length ? <ul className="ops-records">{shift.data.movements.map((item) => <li className="ops-record" key={item.id}>
            <div className="ops-record-main"><strong>{item.reason}</strong><small>{localDateTime(item.createdAt)}</small></div>
            <strong className={item.amountCents < 0 ? "ops-negative" : ""}>{money(item.amountCents)}</strong>
          </li>)}</ul> : <p className="ops-state muted">Aún no hay movimientos en esta caja.</p>}
        </> : <div className="fuel-panel-heading"><div><h2>Caja cerrada</h2><p className="muted">Registrá el fondo inicial para abrir el turno.</p></div>
          <ActionForm label="Abrir caja" onSaved={() => saved("Caja abierta.")}
            onSave={(form, id) => request(`${base}/cash/open`, { id, branchId, registerId: shift.data?.registerId, openingCents: scaledInput(form.get("opening"), 2) })}
            form={<label>Fondo inicial (Q)<input name="opening" className="op-input" inputMode="decimal" maxLength={11} defaultValue="0.00" required /></label>} />
        </div>}
      </LoadState>
    </section>
    {shift.data?.history.length ? <section className="surface ops-panel ops-section" aria-label="Arqueos anteriores">
      <h2>Arqueos anteriores</h2>
      <ul className="ops-records">{shift.data.history.map((item) => <li className="ops-record" key={item.id}>
        <div className="ops-record-main"><strong>{item.closedAt && localDateTime(item.closedAt)}</strong><small>{item.closingNote}</small></div>
        <span>Esperado {money(item.expectedCents ?? 0)}</span><span>Contado {money(item.countedCents ?? 0)}</span>
        <strong>Diferencia {money((item.countedCents ?? 0) - (item.expectedCents ?? 0))}</strong>
      </li>)}</ul>
    </section> : null}
  </>;
}

export function CheckoutScreen({ space, goToCash, canManage, creditAvailable, fiscalAvailable }: { space: Workspace; goToCash: (branch: string) => void; canManage: boolean; creditAvailable: boolean; fiscalAvailable: boolean }) {
  const branches = useBranches(space);
  return <>
    <Header title="Punto de venta" text="Registrá ventas y consultá su ticket interno." actions={
      <BranchSelect branches={branches.branches} branchId={branches.branchId} onChange={branches.setBranchId} />
    } />
    {branches.error && <p role="alert" className="form-error">{branches.error}</p>}
    {branches.branchId && <RegisterPicker key={branches.branchId} base={operationsBase(space)} branchId={branches.branchId}
      storage={`operia.cart.${space.id}.${branches.branchId}`} goToCash={() => goToCash(branches.branchId)} canManage={canManage} creditAvailable={creditAvailable} fiscalAvailable={fiscalAvailable} />}
  </>;
}

function RegisterPicker({ base, branchId, storage, goToCash, canManage, creditAvailable, fiscalAvailable }: { base: string; branchId: string; storage: string; goToCash: () => void; canManage: boolean; creditAvailable: boolean; fiscalAvailable: boolean }) {
  const lookup = useRequest<CashOverview>(`${base}/cash?branch=${branchId}`);
  const [register, setRegister] = useState("");
  const registerId = register || lookup.data?.registerId;
  return <LoadState skeleton="checkout" active={!!lookup.data} error={lookup.error} retry={lookup.refresh}>
    {lookup.data && registerId && <>
      <div className="ops-filters register-choice">
        <div className="ops-field">
          <label htmlFor="sale-register">Caja de venta</label>
          <SelectField id="sale-register" label="Caja de venta" value={registerId} onChange={setRegister}
            options={lookup.data.registers.map((item) => ({ value: item.id, label: item.name, hint: item.openShiftId ? "Turno abierto" : "Turno cerrado" }))} />
        </div>
      </div>
      <Register key={registerId} base={base} branchId={branchId} registerId={registerId}
        storage={registerId === branchId ? storage : `${storage}.${registerId}`} goToCash={goToCash} canManage={canManage} creditAvailable={creditAvailable} fiscalAvailable={fiscalAvailable} />
    </>}
  </LoadState>;
}

function Register({ base, branchId, registerId, storage, goToCash, canManage, creditAvailable, fiscalAvailable }: { base: string; branchId: string; registerId: string; storage: string; goToCash: () => void; canManage: boolean; creditAvailable: boolean; fiscalAvailable: boolean }) {
  const cash = useRequest<CashOverview>(`${base}/cash?branch=${branchId}&register=${registerId}`);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>();
  const [page, setPage] = useState(1);
  const [ticket, setTicket] = useState<Ticket>();
  const [notice, setNotice] = useState("");
  const [fiscalNotice, setFiscalNotice] = useState("");
  const [pickerProductId, setPickerProductId] = useState("");
  const [pickerSearch, setPickerSearch] = useState("");
  const lookup = useRequest<CatalogPage>(`${base}/catalog?status=active&branch=${branchId}&q=${encodeURIComponent(search)}`);
  const sales = useRequest<{ records: RecordSummary[]; total: number }>(`${base}/sales?branch=${branchId}&page=${page}`);
  const ticketDialog = useRef<HTMLDialogElement>(null);
  const operation = useRef("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storage);
      const previous = saved ? JSON.parse(saved) as { items?: CartItem[]; operation?: string } : {};
      operation.current = previous.operation ?? "";
      setCart(Array.isArray(previous.items) ? previous.items : []);
    } catch { setCart([]); }
  }, [storage]);

  useEffect(() => {
    if (!cart) return;
    try { localStorage.setItem(storage, JSON.stringify({ items: cart, operation: operation.current })); } catch {}
  }, [cart, storage]);

  useEffect(() => {
    if (ticket && !ticketDialog.current?.open) ticketDialog.current?.showModal();
  }, [ticket]);

  function add(product: CatalogProduct, presentation?: CatalogProduct["presentations"][number], serialized?: SerializedInventoryPage["items"][number], variant?: CatalogProduct["variants"][number]) {
    const presentationId = presentation?.id ?? null;
    const selectedVariant = variant ?? (serialized?.variantId ? product.variants.find((item) => item.id === serialized.variantId) : undefined);
    const expectedCents = serialized?.variantPriceCents ?? selectedVariant?.priceCents ?? presentation?.priceCents ?? product.priceCents;
    setCart((items = []) => {
      if (serialized) {
        if (items.some((item) => item.serializedItemId === serialized.id)) return items;
        const identifier = [serialized.serial && `Serie ${serialized.serial}`, serialized.imei && `IMEI ${serialized.imei}`, serialized.imei2 && `IMEI 2 ${serialized.imei2}`].filter(Boolean).join(" · ");
        return [...items, { productId: product.id, variantId: serialized.variantId ?? undefined, presentationId: null,
          serializedItemId: serialized.id, serializedLabel: identifier, title: product.name,
          unit: serialized.variantName || "Unidad serializada", quantity: 1, expectedCents }];
      }
      const existing = items.find((item) => item.productId === product.id && item.variantId === selectedVariant?.id && item.presentationId === presentationId);
      if (existing) return items.map((item) => item === existing ? { ...item, expectedCents, quantity: Math.min(item.quantity + 1, 999) } : item);
      return [...items, { productId: product.id, variantId: selectedVariant?.id, presentationId,
        title: selectedVariant ? `${product.name} · ${selectedVariant.name}` : product.name,
        unit: presentation?.name ?? product.baseUnit, quantity: 1, expectedCents }];
    });
  }

  function atCheckout() {
    operation.current ||= crypto.randomUUID();
    try { localStorage.setItem(storage, JSON.stringify({ items: cart, operation: operation.current })); } catch {}
    return operation.current;
  }

  function purchased(value: Ticket) {
    operation.current = "";
    setCart([]);
    setSearch("");
    setTicket(value);
    setFiscalNotice("");
    setPage(1);
    cash.refresh();
    lookup.refresh();
    sales.refresh();
  }

  return <>
    <p className="notice" role="status">{notice}</p>
    {cash.data && !cash.data.current && <section className="surface ops-panel ops-section fuel-panel-heading">
      <div><h2>Caja cerrada</h2><p className="muted">Abrí caja para cobrar en esta sucursal.</p></div>
      <Button variant="secondary" onClick={goToCash}>Ir a Caja</Button>
    </section>}
    <div className="ops-register">
      <section className="surface ops-panel sale-products" aria-label="Productos para vender">
        <form className="ops-filters" onSubmit={(event) => {
          event.preventDefault();
          const code = search.trim().toUpperCase();
          const product = lookup.data?.products.find((item) => item.sku === code || item.presentations.some((part) => part.barcode === code)
            || item.variants.some((variant) => variant.sku === code || variant.barcode === code))
            ?? (lookup.data?.products.length === 1 ? lookup.data.products[0] : undefined);
          const present = product?.presentations.find((part) => part.barcode === code);
          const variant = product?.variants.find((part) => part.sku === code || part.barcode === code);
          if (product && product.available && !product.restricted && (variant?.priceCents ?? present?.priceCents ?? product.priceCents)) {
            if (product.trackSerialized) { setPickerProductId(product.id); setPickerSearch(variant ? "" : code); }
            else add(product, present, undefined, variant);
            setSearch("");
          }
        }}>
          <label className="ops-field">Escanear o buscar<span className="search-field"><ScanBarcode size={18} aria-hidden /><input className="op-input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="SKU, código o nombre" /></span></label>
        </form>
        <LoadState active={!!lookup.data} error={lookup.error} retry={lookup.refresh}>
          {lookup.data?.products.length ? <ul className="ops-records">{lookup.data.products.map((item) => <li className="ops-record" key={item.id}>
            <div className="ops-record-main"><strong>{item.name}</strong><small>{item.sku} · {item.available} unidades vendibles</small></div>
            {item.restricted ? <span className="op-badge op-badge-danger">Restringido</span> : <div className="ops-actions">
              {item.trackSerialized ? <Button variant="secondary" disabled={!item.available || (!item.priceCents && !item.variants.some((variant) => variant.active && variant.priceCents))}
                onClick={() => { setPickerProductId(item.id); setPickerSearch(""); }} aria-label={`Elegir serie o IMEI de ${item.name}`}>
                  Elegir serie o IMEI · {item.available} disponibles · {money(item.priceCents)}
                </Button> : item.variants.some((variant) => variant.active) ? item.variants.filter((variant) => variant.active).map((variant) => <Button key={variant.id} variant="secondary"
                  disabled={!variant.available || !(variant.priceCents ?? item.priceCents)}
                  onClick={() => add(item, undefined, undefined, variant)} aria-label={`Agregar ${variant.name} de ${item.name}`}>
                  {variant.name} · {variant.available} · {money(variant.priceCents ?? item.priceCents)}
                </Button>) : <>
                {item.priceCents > 0 && <Button variant="secondary" disabled={!item.available} onClick={() => add(item)} aria-label={`Agregar ${item.name}`}><Plus aria-hidden size={16} />{item.baseUnit} · {money(item.priceCents)}</Button>}
                {item.presentations.map((part) => <Button key={part.id} variant="secondary" disabled={item.available < part.baseUnits}
                  onClick={() => add(item, part)} aria-label={`Agregar ${part.name} de ${item.name}`}>{part.name} · {money(part.priceCents)}</Button>)}
                {!item.priceCents && !item.presentations.length && <span className="muted">Sin precio de venta</span>}
              </>}
            </div>}
            {item.trackSerialized && <SerializedPicker base={base} branchId={branchId} product={item} open={pickerProductId === item.id}
              initialQuery={pickerSearch} onClose={() => { setPickerProductId(""); setPickerSearch(""); }}
              onSelect={(serial) => { add(item, undefined, serial); setPickerProductId(""); setPickerSearch(""); }} />}
          </li>)}</ul> : <p className="ops-state muted">No hay productos para esta búsqueda.</p>}
        </LoadState>
        {!!cart?.length && <a className="jump-cart op-btn op-btn-primary" href="#carrito">
          <ShoppingCart size={17} aria-hidden /> Ver carrito ({cart.reduce((n, item) => n + item.quantity, 0)})
        </a>}
      </section>
      <section id="carrito" tabIndex={-1} className="surface ops-panel sale-cart" aria-label="Carrito">
        <h2><ShoppingCart size={19} aria-hidden />Carrito</h2>
        {cart?.length ? <>
          <ul className="ops-records">{cart.map((item, index) => <li className="ops-record" key={item.productId + (item.variantId ?? "") + item.presentationId + (item.serializedItemId ?? "")}>
            <div className="ops-record-main"><strong>{item.title}</strong><small>{item.unit} · {money(item.expectedCents)}{item.serializedLabel ? ` · ${item.serializedLabel}` : ""}</small></div>
            <label className="ops-field">Cantidad<input aria-label={`Cantidad de ${item.title} ${item.unit}`} className="op-input ops-quantity" type="number" min="1" max="999" disabled={!!item.serializedItemId}
              value={item.quantity} onChange={(event) => {
                const value = Number(event.target.value);
                if (Number.isInteger(value) && value > 0 && value <= 999) setCart(cart.map((row, i) => i === index ? { ...row, quantity: value } : row));
              }} /></label>
            <Button variant="secondary" onClick={() => setCart(cart.filter((_, i) => i !== index))} aria-label={`Quitar ${item.title} ${item.unit}`}>Quitar</Button>
          </li>)}</ul>
          <PayForm cart={cart} current={cash.data?.current} branchId={branchId} base={base} onSubmitId={atCheckout} onPaid={purchased} canManage={canManage} creditAvailable={creditAvailable} />
        </> : <p className="ops-state muted">Buscá o escaneá un artículo para comenzar.</p>}
        {cash.error && <p className="form-error" role="alert">{cash.error}</p>}
      </section>
    </div>
    <section className="surface ops-panel ops-section" aria-label="Historial de ventas">
      <h2>Historial de ventas</h2>
      <LoadState active={!!sales.data} error={sales.error} retry={sales.refresh}>
        {sales.data?.records.length ? <ul className="ops-records">{sales.data.records.map((sale) => <li key={sale.id} className="ops-record">
          <div className="ops-record-main"><strong>Venta {sale.number}</strong><small>{localDateTime(sale.createdAt)}{sale.returned ? " · Devuelta" : ""}</small></div>
          <strong>{money(sale.totalCents)}</strong><Button variant="secondary" onClick={async () => {
            try { setFiscalNotice(""); setTicket(await request<Ticket>(`${base}/sales/${sale.id}`)); } catch (error) { setNotice(message(error)); }
          }}>Ver ticket</Button>
        </li>)}</ul> : <p className="ops-state muted">Todavía no hay ventas registradas en esta sucursal.</p>}
        <Pager page={page} total={sales.data?.total ?? 0} change={setPage} />
      </LoadState>
    </section>
    <dialog className="cash-ticket" ref={ticketDialog} aria-labelledby="ticket-title" onClose={(event) => {
      if (event.target === event.currentTarget) setTicket(undefined);
    }}>
      {ticket && <div className="dialog-content">
        {ticket.brand?.logoData && <img className="ticket-company-logo" src={ticket.brand.logoData} alt="" />}
        {ticket.brand && <p className="ticket-company-name">{ticket.brand.displayName}</p>}
        <h2 id="ticket-title">Ticket interno {ticket.number}</h2>
        <p className="muted">{ticket.branch.name} · {localDateTime(ticket.createdAt)} · {fiscalAvailable ? "FEL pendiente de integración" : "Comprobante interno"}</p>
        {ticket.returned && <p className="form-error">Venta devuelta.</p>}
        <ul className="ops-records">{ticket.items.map((item) => <li key={item.id} className="ops-record">
          <div className="ops-record-main"><strong>{item.productName}</strong><small>{item.quantity} × {item.unitName}{item.serializedItem ? ` · ${[item.serializedItem.serial && `Serie ${item.serializedItem.serial}`, item.serializedItem.imei && `IMEI ${item.serializedItem.imei}`, item.serializedItem.imei2 && `IMEI 2 ${item.serializedItem.imei2}`].filter(Boolean).join(" · ")}` : ""}{item.returned ? ` · ${item.returned} devueltas` : ""}</small></div><strong>{money(item.unitPriceCents * item.quantity)}</strong>
        </li>)}</ul>
        <div className="fuel-quote">
          <span>Total<strong>{money(ticket.totalCents)}</strong></span>
          <span>Descuento<strong>{money(ticket.discountCents)}</strong></span>
          <span>Vuelto<strong>{money(ticket.changeCents)}</strong></span>
          {ticket.returnedCents > 0 && <span>Reintegrado<strong>{money(ticket.returnedCents)}</strong></span>}
        </div>
        <ul className="ops-records">{ticket.payments.map((item) => <li key={item.id} className="ops-record"><span>{methods.find((method) => method.id === item.method)?.name}{item.reference ? ` · ${item.reference}` : ""}</span><strong>{money(item.amountCents)}</strong></li>)}</ul>
        {fiscalNotice && <p role="status" className="notice">{fiscalNotice}</p>}
        <ReceiptEmails key={ticket.id} endpoint={`${base}/sales/${ticket.id}/receipt-emails`} />
        <div className="dialog-actions">
          {fiscalAvailable && canManage && !ticket.returned && !ticket.returnedCents && !ticket.creditCents && <ActionForm label="Crear documento FEL de prueba"
            secondary onSaved={() => setFiscalNotice("Documento listo para certificar en Facturación FEL.")}
            onSave={(form) => prepareFiscalSale(base, ticket.id, form)} form={<FiscalRecipientFields />} />}
          {fiscalAvailable && canManage && !ticket.returned && !ticket.returnedCents && <ActionForm label="Preparar datos FEL" secondary onSaved={() => setFiscalNotice("Datos guardados para revisión fiscal.")}
            onSave={(form) => request(`${base}/integrations/fel/prepare`, { saleId: ticket.id, recipient: form.get("recipient"), recipientId: form.get("recipientId") })}
            form={<><label>Nombre del receptor<input name="recipient" className="op-input" minLength={2} maxLength={140} required /></label>
              <label>NIT del receptor o CF<input name="recipientId" className="op-input" maxLength={18} required /></label></>} />}
          {canManage && !ticket.returned && cash.data?.current && ticket.payments.every((item) => item.method === "CASH") &&
            <ActionForm label="Devolver venta" secondary onSaved={() => { cash.refresh(); sales.refresh(); lookup.refresh(); }}
              onSave={async (form, id) => {
                const items = ticket.items.map((line) => ({ lineId: line.id, quantity: Number(form.get(`return-${line.id}`)) })).filter((line) => line.quantity > 0);
                await request(`${base}/sales/returns`, { id, saleId: ticket.id, shiftId: cash.data!.current!.id, reason: form.get("reason"), items });
                setTicket(await request<Ticket>(`${base}/sales/${ticket.id}`));
              }}
              form={<><p className="muted">Elegí cantidades a devolver. Las unidades quedarán en cuarentena y el reintegro se registra en caja.</p>
                {ticket.items.filter((item) => item.returned < item.quantity).map((item) =>
                  <label key={item.id}>{item.productName} · {item.unitName}<input className="op-input" name={`return-${item.id}`} type="number"
                    min={0} max={item.quantity - item.returned} defaultValue={item.serializedItem ? 0 : item.quantity - item.returned} required /></label>)}
                <label>Motivo de devolución<input className="op-input" name="reason" minLength={3} maxLength={180} required /></label></>} />}
          <Button variant="secondary" onClick={() => window.print()}>Imprimir ticket</Button>
          <Button onClick={() => ticketDialog.current?.close()}>Cerrar ticket</Button>
        </div>
      </div>}
    </dialog>
  </>;
}

function SerializedPicker({ base, branchId, product, open, initialQuery, onClose, onSelect }: {
  base: string; branchId: string; product: CatalogProduct; open: boolean; initialQuery: string;
  onClose: () => void; onSelect: (item: SerializedInventoryPage["items"][number]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState(initialQuery);
  const [applied, setApplied] = useState(initialQuery);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (open) {
      setSearch(initialQuery); setApplied(initialQuery); setPage(1);
      if (!dialog.current?.open) dialog.current?.showModal();
    } else if (dialog.current?.open) dialog.current.close();
  }, [open, initialQuery, product.id]);
  const result = useRequest<SerializedInventoryPage>(open
    ? `${base}/serialized-items?branch=${branchId}&product=${product.id}&q=${encodeURIComponent(applied)}&page=${page}` : null);
  return <dialog className="cash-ticket" ref={dialog} aria-labelledby={`serial-picker-${product.id}`} onClose={onClose}>
    <div className="dialog-content">
      <h2 id={`serial-picker-${product.id}`}>Elegir unidad · {product.name}</h2>
      <form className="ops-filters" onSubmit={(event) => { event.preventDefault(); setApplied(search.trim()); setPage(1); }}>
        <label className="ops-field">Buscar o escanear serie / IMEI<input className="op-input" type="search" value={search}
          onChange={(event) => setSearch(event.target.value)} placeholder="Número de serie o IMEI" /></label>
        <Button variant="secondary">Buscar</Button>
      </form>
      <LoadState active={!!result.data} error={result.error} retry={result.refresh}>
        {result.data?.items.length ? <ul className="ops-records">{result.data.items.map((item) => <li className="ops-record" key={item.id}>
          <div className="ops-record-main"><strong>{item.variantName ? `${item.variantName} · ${item.productName}` : item.productName}</strong>
            <small>{[item.serial && `Serie ${item.serial}`, item.imei && `IMEI ${item.imei}`, item.imei2 && `IMEI 2 ${item.imei2}`].filter(Boolean).join(" · ")}</small></div>
          <Button variant="secondary" onClick={() => onSelect(item)}>Agregar · {money(item.variantPriceCents ?? product.priceCents)}</Button>
        </li>)}</ul> : <p className="ops-state muted">No hay unidades disponibles para esta búsqueda.</p>}
        <Pager page={page} total={result.data?.total ?? 0} change={setPage} />
      </LoadState>
      <div className="dialog-actions"><Button variant="secondary" onClick={onClose}>Cerrar</Button></div>
    </div>
  </dialog>;
}

const emailStates = { QUEUED: "En cola", SENDING: "Enviando", SENT: "Aceptado por correo", REVIEW: "Requiere revisión" };

function ReceiptEmails({ endpoint }: { endpoint: string }) {
  const list = useRequest<ReceiptEmailStatus[]>(endpoint);
  const pending = list.data?.some((entry) => entry.state === "QUEUED" || entry.state === "SENDING");
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(list.refresh, 2500);
    return () => window.clearInterval(timer);
  }, [pending, list.refresh]);

  return <div className="ops-section">
    <ActionForm label="Enviar comprobante por correo" secondary onSaved={list.refresh}
      onSave={(form, id) => request(endpoint, { id, email: form.get("email") })}
      form={<>
        <label>Correo del cliente<input type="email" name="email" className="op-input" maxLength={254} required /></label>
        <p className="muted">Verificá que el cliente haya solicitado el comprobante y que la dirección sea correcta.</p>
      </>} />
    {list.error && <div className="ops-section">
      <p className="form-error" role="alert">{list.error}</p>
      <Button variant="secondary" onClick={list.refresh}>Consultar estado del correo</Button>
    </div>}
    {list.data && list.data.length > 0 && <ul className="ops-records" aria-label="Correos del comprobante">
      {list.data.map((entry) => <li className="ops-record" key={entry.id}><span>{entry.recipient}</span><span>{emailStates[entry.state]}</span></li>)}
    </ul>}
  </div>;
}

function PayForm({ cart, base, branchId, current, onSubmitId, onPaid, canManage, creditAvailable }: {
  cart: CartItem[]; base: string; branchId: string; current: CashOverview["current"] | undefined;
  canManage: boolean; onSubmitId: () => string; onPaid: (ticket: Ticket) => void; creditAvailable: boolean;
}) {
  const [discount, setDiscount] = useState("");
  const [kind, setKind] = useState<"cash" | "split" | "credit" | "mixed">("cash");
  const [customerId, setCustomerId] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const creditCustomers = useRequest<{ records: CreditCustomer[] }>(creditAvailable ? `${base}/credit/customers?page=1` : null);
  const gross = cart.reduce((total, item) => total + item.quantity * item.expectedCents, 0);
  const discountCents = discount ? scaledInput(discount, 2) : 0;
  const total = gross - discountCents;
  let parsedCredit = 0;
  try { parsedCredit = creditAmount ? scaledInput(creditAmount, 2) : 0; } catch {}
  const creditCents = kind === "credit" ? total : kind === "mixed" ? parsedCredit : 0;
  const needsCredit = kind === "credit" || kind === "mixed";
  const eligibleCustomers = creditCustomers.data?.records.filter((customer) => customer.availableCents > 0 && !customer.creditBlocked) ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current || saving) return;
    setError(""); setSaving(true);
    const fields = new FormData(event.currentTarget);
    try {
      if (!(total > 0)) throw new Error("El total debe ser mayor que Q0.");
      const parseMoney = (key: string) => fields.get(key) ? scaledInput(fields.get(key), 2) : 0;
      const payments = kind === "cash" ? [{ method: "CASH" as const, amountCents: total }]
        : kind === "credit" ? []
        : methods.map((method) => ({ method: method.id, amountCents: parseMoney(method.id), reference: fields.get(`${method.id}-ref`) })).filter((item) => item.amountCents !== 0);
      if (kind === "mixed" && creditCents <= 0) throw new Error("Ingresá el saldo que se financiará al crédito.");
      if (payments.reduce((sum, item) => sum + item.amountCents, 0) + creditCents !== total) {
        throw new Error("Los pagos y el saldo al crédito deben sumar el total de la venta.");
      }
      if (creditCents > 0 && !customerId) throw new Error("Elegí un cliente para vender al crédito.");
      if (creditCents > 0 && !eligibleCustomers.some((customer) => customer.id === customerId)) {
        throw new Error("El cliente no tiene crédito disponible. Actualizá la lista o elegí otro cliente.");
      }
      const result = await request<Ticket>(`${base}/sales`, {
        id: onSubmitId(), branchId, shiftId: current.id, discountCents, discountReason: fields.get("reason"),
        tenderedCents: parseMoney("received"), payments, creditCents,
        ...(creditCents > 0 && { customerId, ...(fields.get("dueOn") && { dueOn: fields.get("dueOn") }) }),
        items: cart.map(({ productId, variantId, presentationId, serializedItemId, quantity, expectedCents }) => ({ productId, variantId, presentationId, serializedItemId, quantity, expectedCents })),
      });
      onPaid(result);
      setKind("cash"); setCreditAmount(""); setCustomerId("");
    } catch (failure) { setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : message(failure)); } finally { setSaving(false); }
  }

  return <form className="stack-form ops-section" onSubmit={submit}>
    {canManage && <div className="field-pair"><label>Descuento de la venta (Q)<input className="op-input" name="discount" inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} maxLength={11} /></label>
      {discountCents > 0 && <label>Motivo del descuento<input className="op-input" name="reason" maxLength={180} required /></label>}</div>}
    <div className="fuel-quote"><span>Total a cobrar<strong>{Number.isFinite(total) ? money(total) : "—"}</strong></span></div>
    <label>Forma de pago<select className="op-input" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
      <option value="cash">Efectivo</option><option value="split">Tarjeta, transferencia o pago mixto</option>
      {creditAvailable && <><option value="credit">Crédito comercial</option><option value="mixed">Pago parcial y crédito</option></>}
    </select></label>
    {needsCredit && <div className="credit-sale-fields">
      <label>Cliente<select className="op-input" value={customerId} onChange={(event) => setCustomerId(event.target.value)} required>
        <option value="">Elegí un cliente</option>
        {eligibleCustomers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name} · disponible {money(customer.availableCents)}</option>)}
      </select></label>
      {kind === "mixed" && <label>Saldo al crédito (Q)<input className="op-input" name="credit" inputMode="decimal" value={creditAmount} onChange={(event) => setCreditAmount(event.target.value)} maxLength={11} required /></label>}
      <label>Vence el (opcional)<input className="op-input" type="date" name="dueOn" /></label>
      {creditCustomers.error && <p className="form-error" role="alert">No se pudo cargar la lista de clientes. Reintentá antes de confirmar.</p>}
      {creditCustomers.data && !eligibleCustomers.length && <p className="muted">No hay clientes con crédito disponible. Habilitalo en Cuentas por cobrar.</p>}
    </div>}
    {(kind === "split" || kind === "mixed") && methods.map((method) => <div className="field-pair" key={method.id}>
      <label>{method.name} aplicado (Q)<input className="op-input" name={method.id} inputMode="decimal" maxLength={11} /></label>
      {method.id !== "CASH" && <label>Referencia de {method.name.toLowerCase()}<input className="op-input" name={`${method.id}-ref`} maxLength={80} /></label>}
    </div>)}
    {kind !== "credit" && <label>Efectivo recibido (Q)<input className="op-input" name="received" inputMode="decimal" maxLength={11} /></label>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <Button disabled={!current || saving || !(total > 0)}>{saving ? "Confirmando…" : "Confirmar venta"}</Button>
  </form>;
}
