"use client";

import { useId, useState } from "react";
import { scaledInput, type CatalogPage, type Purchase, type PurchaseOrder, type Supplier, type Workspace } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, Pager, money, operationsBase, useBranches, useRequest } from "./shared";

const businessDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });

function parseSerializedItems(value: FormDataEntryValue | null) {
  return String(value ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [serial = "", imei = "", imei2 = ""] = line.split("|").map((part) => part.trim());
    return { serial: serial || null, imei: imei || null, imei2: imei2 || null };
  });
}

function serializedLabel(item: { serial: string | null; imei: string | null; imei2: string | null }) {
  return [item.serial && `Serie ${item.serial}`, item.imei && `IMEI ${item.imei}`, item.imei2 && `IMEI 2 ${item.imei2}`].filter(Boolean).join(" · ");
}

export function PurchasesScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const { branches, branchId, setBranchId } = useBranches(space);
  const suppliers = useRequest<{ suppliers: Supplier[] }>(`${base}/suppliers`);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const history = useRequest<{ receipts: Purchase[]; total: number }>(`${base}/purchases?page=${page}`);
  function saved(text: string) { setNotice(text); history.refresh(); suppliers.refresh(); }

  return <>
    <Header title="Compras" text="Registrá las recepciones y sus devoluciones con un documento de proveedor." actions={<>
      <BranchSelect branches={branches} branchId={branchId} onChange={setBranchId} />
      <ActionForm label="Agregar proveedor" secondary onSaved={() => saved("Proveedor agregado.")}
        onSave={(form) => request(`${base}/suppliers`, Object.fromEntries(form))}
        form={<>
          <label>Nombre del proveedor<input name="name" className="op-input" required minLength={2} maxLength={120} /></label>
          <label>NIT (opcional)<input name="taxId" className="op-input" maxLength={22} /></label>
          <label>Contacto<input name="contact" className="op-input" maxLength={120} /></label>
          <label>Condiciones comerciales<input name="terms" className="op-input" maxLength={200} /></label>
        </>} />
      <ReceivePurchase base={base} branchId={branchId} suppliers={suppliers.data?.suppliers ?? []}
        onSaved={() => { setPage(1); saved("Recepción confirmada."); }} />
    </>} />
    <p className="notice" role="status">{notice}</p>
    <section className="surface ops-panel" aria-label="Recepciones de compra">
      <h2>Recepciones de compra</h2>
      <LoadState active={!!history.data} error={history.error ?? suppliers.error} retry={() => { history.refresh(); suppliers.refresh(); }}>
        {history.data?.receipts.length ? <ul className="ops-records">{history.data.receipts.map((receipt) =>
          <li key={receipt.id}><details className="ops-purchase">
            <summary><span><strong>{receipt.document}</strong> · {receipt.supplier.name}</span><span>{receipt.branch.name} · {businessDate.format(new Date(receipt.businessDate))}</span></summary>
            <ul className="ops-records">{receipt.items.map((item) => <li className="ops-record" key={item.id}>
              <div className="ops-record-main"><strong>{item.productName}</strong><small>{item.sku} · {item.lot.code}</small></div>
              <div>{item.quantity} recibidas<small>{item.returned} devueltas · {money(item.unitCostCents)} por unidad</small></div>
              {item.serializedItems.length ? <div className="ops-section"><ul className="ops-records" aria-label={`Unidades serializadas de ${item.productName}`}>
                {item.serializedItems.map((device) => <li className="ops-record" key={device.id}>
                  <span>{serializedLabel(device)} · {device.status}</span>
                  <ActionForm label="Devolver esta unidad" secondary disabled={device.status !== "AVAILABLE" || item.returned === item.quantity}
                    onSaved={() => saved("Devolución al proveedor registrada.")}
                    onSave={(form, id) => request(`${base}/purchases/returns`, {
                      id, itemId: item.id, quantity: 1, serializedItemIds: [device.id], reason: form.get("reason"),
                    })}
                    form={<label>Motivo de devolución<input name="reason" className="op-input" minLength={3} maxLength={180} required /></label>} />
                </li>)}
              </ul></div> : <ActionForm label="Devolver al proveedor" secondary disabled={item.returned === item.quantity}
                onSaved={() => saved("Devolución al proveedor registrada.")}
                onSave={(form, id) => request(`${base}/purchases/returns`, { id, itemId: item.id, quantity: Number(form.get("quantity")), reason: form.get("reason") })}
                form={<>
                  <label>Unidades a devolver<input name="quantity" type="number" className="op-input" required min="1" max={item.quantity - item.returned} /></label>
                  <label>Motivo de devolución<input name="reason" className="op-input" minLength={3} maxLength={180} required /></label>
                </>} />}
            </li>)}</ul>
          </details></li>)}</ul> : <p className="ops-state muted">Todavía no hay recepciones registradas.</p>}
        <Pager page={page} total={history.data?.total ?? 0} change={setPage} />
      </LoadState>
    </section>
    <OrdersPanel base={base} branchId={branchId} suppliers={suppliers.data?.suppliers ?? []} onSaved={saved} />
    {suppliers.data && <section className="surface ops-panel ops-section" aria-label="Directorio de proveedores"><h2>Proveedores</h2>
      {suppliers.data.suppliers.length ? <ul className="ops-records">{suppliers.data.suppliers.map((supplier) => <li className="ops-record" key={supplier.id}>
        <div className="ops-record-main"><strong>{supplier.name}</strong><small>{[supplier.taxId, supplier.contact, supplier.terms].filter(Boolean).join(" · ")}</small></div>
      </li>)}</ul> : <p className="ops-state muted">Agregá un proveedor para recibir mercadería.</p>}
    </section>}
  </>;
}

function ReceivePurchase({ base, branchId, suppliers, onSaved }: { base: string; branchId: string; suppliers: Supplier[]; onSaved: () => void }) {
  const [lines, setLines] = useState([0]);
  return <ActionForm label="Recibir compra" disabled={!branchId || !suppliers.length} onSaved={() => { setLines([0]); onSaved(); }}
    onSave={async (form, id) => request(`${base}/purchases`, {
      id, branchId, supplierId: form.get("supplier"), document: form.get("document"),
      items: lines.map((line) => ({
        productId: form.get(`product-${line}`), quantity: Number(form.get(`units-${line}`)), unitCostCents: scaledInput(form.get(`cost-${line}`), 2),
        variantId: form.get(`variant-${line}`) || null,
        lot: form.get(`lot-${line}`), expiresOn: form.get(`expiry-${line}`) || null,
        serializedItems: parseSerializedItems(form.get(`serials-${line}`)),
      })),
    })} form={<>
      <label>Proveedor<select name="supplier" className="op-input" required><option value="">Elegí un proveedor</option>
        {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
      </select></label>
      <label>No. de documento<input name="document" className="op-input" required maxLength={80} /></label>
      {lines.map((line, index) => <PurchaseLine key={line} line={line} base={base} position={index + 1}
        remove={index === 0 ? undefined : () => setLines(lines.filter((item) => item !== line))} />)}
      <Button variant="secondary" type="button" disabled={lines.length >= 30} onClick={() => setLines([...lines, Math.max(...lines) + 1])}>Agregar artículo</Button>
    </>} />;
}

function PurchaseLine({ line, base, position, remove, ordering }: { line: number; base: string; position: number; remove?: () => void; ordering?: boolean }) {
  const selectId = useId();
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState("");
  const [variantId, setVariantId] = useState("");
  const result = useRequest<CatalogPage>(`${base}/catalog?status=active&q=${encodeURIComponent(query)}`);
  const selected = result.data?.products.find((item) => item.id === product);
  const variants = selected?.variants.filter((item) => item.active) ?? [];
  return <div className="ops-subpanel">
    <div className="ops-actions"><strong>Artículo {position}</strong>{remove && <Button type="button" variant="secondary" onClick={remove}>Quitar</Button>}</div>
    <label>Buscar por nombre o SKU<input className="op-input" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setProduct(""); }} /></label>
    <div className="ops-field"><label htmlFor={selectId}>Producto del catálogo</label><select id={selectId} className="op-input" name={`product-${line}`} required value={product} onChange={(event) => { setProduct(event.target.value); setVariantId(""); }}>
      <option value="">Elegí un producto</option>{result.data?.products.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.sku}</option>)}
    </select></div>
    {variants.length > 0 && <div className="ops-field"><label htmlFor={`variant-${line}`}>Variante</label><select id={`variant-${line}`} className="op-input" name={`variant-${line}`}
      value={variantId} onChange={(event) => setVariantId(event.target.value)} required>
      <option value="">Elegí una variante</option>{variants.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sku}</option>)}
    </select></div>}
    {result.error && <p role="alert" className="form-error">{result.error}</p>}
    <div className="field-pair"><label>{ordering ? "Unidades pedidas" : "Unidades recibidas"}<input className="op-input" type="number" name={`units-${line}`} min="1" max="1000000" required /></label>
      <label>Costo por unidad (Q)<input className="op-input" name={`cost-${line}`} inputMode="decimal" maxLength={11} required /></label></div>
    {ordering && <label>Impuesto estimado de la línea (Q)<input className="op-input" name={`tax-${line}`} inputMode="decimal" maxLength={11} defaultValue="0.00" required /></label>}
    {!ordering && selected?.trackLots && <div className="field-pair"><label>Código de lote<input className="op-input" name={`lot-${line}`} maxLength={64} required /></label>
      <label>Vencimiento<input className="op-input" type="date" name={`expiry-${line}`} required /></label></div>}
    {!ordering && selected?.trackSerialized && <label>Serie o IMEI de cada unidad
      <textarea className="op-input" name={`serials-${line}`} rows={4} placeholder="SERIE-01 | 123456789012345 | 234567890123456" aria-describedby={`serial-help-${line}`} required />
      <small id={`serial-help-${line}`} className="muted">Una unidad por línea: serie | IMEI 1 | IMEI 2. Debe haber tantas líneas como unidades recibidas.</small>
    </label>}
  </div>;
}

const orderState = { DRAFT: "Borrador", APPROVED: "Aprobada", SENT: "Enviada", PARTIALLY_RECEIVED: "Recepción parcial", RECEIVED: "Recibida", CANCELLED: "Cancelada" };

function OrdersPanel({ base, branchId, suppliers, onSaved }: { base: string; branchId: string; suppliers: Supplier[]; onSaved: (text: string) => void }) {
  const [page, setPage] = useState(1);
  const [lines, setLines] = useState([0]);
  const result = useRequest<{ orders: PurchaseOrder[]; total: number }>(`${base}/orders?page=${page}`);
  const saved = (value: string) => { result.refresh(); onSaved(value); };
  return <section className="surface ops-panel ops-section" aria-label="Órdenes de compra">
    <div className="fuel-panel-heading"><h2>Órdenes de compra</h2>
      <ActionForm label="Nueva orden" secondary disabled={!branchId || !suppliers.length} onSaved={() => { setLines([0]); setPage(1); saved("Orden creada."); }}
        onSave={(form, id) => request(`${base}/orders`, {
          id, branchId, supplierId: form.get("supplier"), document: form.get("document"), expectedOn: form.get("expectedOn") || null,
          items: lines.map((line) => ({ productId: form.get(`product-${line}`), variantId: form.get(`variant-${line}`) || null, quantity: Number(form.get(`units-${line}`)),
            unitCostCents: scaledInput(form.get(`cost-${line}`), 2), taxCents: scaledInput(form.get(`tax-${line}`), 2) })),
        })}
        form={<><label>Proveedor<select name="supplier" className="op-input" required><option value="">Elegí un proveedor</option>
          {suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
          <div className="field-pair"><label>No. de orden<input className="op-input" name="document" maxLength={80} required /></label>
            <label>Entrega prevista<input className="op-input" name="expectedOn" type="date" /></label></div>
          {lines.map((line, index) => <PurchaseLine ordering key={line} line={line} base={base} position={index + 1}
            remove={index ? () => setLines(lines.filter((id) => id !== line)) : undefined} />)}
          <Button type="button" variant="secondary" disabled={lines.length >= 30} onClick={() => setLines([...lines, Math.max(...lines) + 1])}>Agregar artículo</Button>
        </>} />
    </div>
    <LoadState active={!!result.data} error={result.error} retry={result.refresh}>
      {result.data?.orders.length ? <ul className="ops-records">{result.data.orders.map((order) => <li key={order.id}>
        <details className="ops-purchase">
          <summary><span><strong>{order.document}</strong> · {order.supplier.name} · {orderState[order.state]}</span>
            <span>{order.branch.name}{order.expectedOn ? ` · Entrega prevista ${businessDate.format(new Date(order.expectedOn))}` : ""}</span></summary>
          <ul className="ops-records">{order.lines.map((item) => <li className="ops-record" key={item.id}>
            <div className="ops-record-main"><strong>{item.productName}</strong><small>{item.sku}</small></div>
            <span>{item.received} recibidas de {item.planned} · {money(item.unitCostCents)} por unidad</span>
          </li>)}</ul>
          <div className="ops-actions">
            {order.state === "DRAFT" && <ChangeOrder label="Aprobar orden" action="APPROVE" base={base} order={order} onSaved={saved} />}
            {order.state === "APPROVED" && <ChangeOrder label="Marcar enviada" action="SEND" base={base} order={order} onSaved={saved} />}
            {["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(order.state) && <ReceiveOrder base={base} order={order} onSaved={saved} />}
            {order.state !== "RECEIVED" && order.state !== "CANCELLED" && <ChangeOrder label="Cerrar saldo de la orden" action="CANCEL" base={base} order={order} onSaved={saved} />}
          </div>
        </details>
      </li>)}</ul> : <p className="ops-state muted">Todavía no hay órdenes de compra.</p>}
      <Pager page={page} total={result.data?.total ?? 0} change={setPage} />
    </LoadState>
  </section>;
}

function ChangeOrder({ label, action, base, order, onSaved }: {
  label: string; action: string; base: string; order: PurchaseOrder; onSaved: (text: string) => void;
}) {
  return <ActionForm label={label} secondary onSaved={() => onSaved("Estado de la orden actualizado.")}
    onSave={() => request(`${base}/orders/${order.id}/state`, { action })}
    form={<p className="muted">Orden {order.document} de {order.supplier.name}.</p>} />;
}

function ReceiveOrder({ base, order, onSaved }: { base: string; order: PurchaseOrder; onSaved: (text: string) => void }) {
  const pending = order.lines.filter((line) => line.planned > line.received);
  return <ActionForm label="Recibir contra orden" onSaved={() => onSaved("Recepción de la orden registrada.")}
    onSave={(form, id) => request(`${base}/purchases`, {
      id, orderId: order.id, branchId: order.branchId, supplierId: order.supplierId, document: form.get("document"),
          items: pending.map((line) => ({
        orderLineId: line.id, productId: line.productId, variantId: line.variantId, quantity: Number(form.get(`qty-${line.id}`)),
        unitCostCents: scaledInput(form.get(`cost-${line.id}`), 2), lot: form.get(`lot-${line.id}`), expiresOn: form.get(`expiry-${line.id}`) || null,
            serializedItems: parseSerializedItems(form.get(`serials-${line.id}`)),
      })).filter((item) => item.quantity > 0),
    })}
    form={<><label>No. de documento del proveedor<input name="document" className="op-input" required maxLength={80} /></label>
      {pending.map((line) => <div className="ops-subpanel" key={line.id}><strong>{line.productName}</strong>
        <div className="field-pair">
          <label>Unidades recibidas<input type="number" name={`qty-${line.id}`} className="op-input" min={0} max={line.planned - line.received} defaultValue={0} required /></label>
          <label>Costo real por unidad (Q)<input name={`cost-${line.id}`} className="op-input" inputMode="decimal" defaultValue={(line.unitCostCents / 100).toFixed(2)} /></label>
        </div>
        {line.product.trackLots && <div className="field-pair"><label>Lote<input name={`lot-${line.id}`} className="op-input" maxLength={64} /></label>
          <label>Vencimiento<input name={`expiry-${line.id}`} className="op-input" type="date" /></label></div>}
        {line.product.trackSerialized && <label>Serie o IMEI de cada unidad recibida
          <textarea name={`serials-${line.id}`} className="op-input" rows={3} placeholder="SERIE-01 | 123456789012345 | 234567890123456" />
          <small className="muted">Una línea por cada unidad. Si la recepción es parcial, ingresá solo las unidades recibidas.</small>
        </label>}
      </div>)}</>}
  />;
}
