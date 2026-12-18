"use client";

import { useState } from "react";
import type { Branch, Activity, KardexMovement, Lot, SerializedInventoryPage, StockTransfer, Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, Pager, localDateTime, operationsBase, useBranches, useRequest } from "./shared";

export const kinds: Record<string, string> = {
  RECEIPT: "Entrada", PURCHASE: "Compra", PURCHASE_RETURN: "Devolución a proveedor", ADJUSTMENT: "Ajuste",
  TRANSFER_OUT: "Traslado de salida", TRANSFER_IN: "Traslado de entrada", SALE: "Venta", SALE_RETURN: "Devolución de venta",
};

export function KardexScreen({ space, canManage }: { space: Workspace; canManage: boolean }) {
  const base = operationsBase(space);
  const { branches, branchId, setBranchId } = useBranches(space);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const result = useRequest<{ movements: KardexMovement[]; total: number }>(branchId ? `${base}/stock/movements?branch=${branchId}&page=${page}&q=${encodeURIComponent(query)}` : null);
  return <>
    <Header title="Kardex" text="Entradas, ventas, devoluciones y ajustes de inventario." actions={<BranchSelect branches={branches} branchId={branchId} onChange={(id) => { setPage(1); setBranchId(id); }} />} />
    <section className="surface ops-panel" aria-label="Movimientos de inventario">
      <form className="ops-filters" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(filter.trim()); }}>
        <label className="ops-field">Buscar movimientos<input className="op-input" type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Nombre, lote o SKU" /></label>
        <Button>Buscar</Button>
      </form>
      <LoadState skeleton="table" active={!!result.data} error={result.error} retry={result.refresh}>
        {result.data?.movements.length ? <ul className="ops-records">{result.data.movements.map((item) => <li className="ops-record" key={item.id}>
          <div className="ops-record-main"><strong>{item.lot.product.name}</strong><small>{item.lot.product.sku} · {item.lot.code}</small></div>
          <div><strong>{kinds[item.kind] ?? item.kind}</strong><small>{item.reason}</small></div>
          <strong className={item.quantity < 0 ? "ops-negative" : ""}>{item.quantity > 0 ? "+" : ""}{item.quantity} unidades</strong>
          <div>{item.actor.name}<small>{localDateTime(item.createdAt)}</small></div>
        </li>)}</ul> : <p className="ops-state muted">No hay movimientos para esta búsqueda.</p>}
        <Pager page={page} total={result.data?.total ?? 0} change={setPage} />
      </LoadState>
    </section>
    <TransferPanel base={base} canManage={canManage} refreshKardex={result.refresh} />
  </>;
}

export function LotActions({ base, lot, branches, onSaved }: { base: string; lot: Lot; branches: Branch[]; onSaved: () => void }) {
  const destinations = branches.filter((branch) => branch.id !== lot.branch.id);
  const [serialPage, setSerialPage] = useState(1);
  const [selectedSerialIds, setSelectedSerialIds] = useState<string[]>([]);
  const serials = useRequest<SerializedInventoryPage>(lot.product.trackSerialized
    ? `${base}/serialized-items?branch=${lot.branch.id}&product=${lot.product.id}&lot=${lot.id}&page=${serialPage}` : null);
  return <div className="ops-actions">
    <ActionForm label="Ajustar conteo" secondary onSaved={onSaved}
      onSave={(form, id) => request(`${base}/stock/adjustments`, {
        id, lotId: lot.id, counted: Number(form.get("counted")), quarantined: form.get("quarantined") === "on", reason: form.get("reason"),
      })}
      form={<>
        <label>Unidades contadas<input type="number" name="counted" className="op-input" min="0" max="1000000" defaultValue={lot.quantity} required /></label>
        <label className="fuel-check"><input type="checkbox" name="quarantined" defaultChecked={lot.quarantined} /> Mantener en cuarentena</label>
        <label>Motivo del ajuste<input name="reason" className="op-input" required minLength={3} maxLength={180} /></label>
      </>} />
    {destinations.length > 0 && <ActionForm label="Despachar traslado" secondary disabled={!lot.quantity || (lot.product.trackSerialized && !selectedSerialIds.length)} onSaved={() => { setSelectedSerialIds([]); onSaved(); }}
      onSave={(form, id) => request(`${base}/stock/transfers`, {
        id, lotId: lot.id, destinationId: form.get("destination"),
        quantity: lot.product.trackSerialized ? selectedSerialIds.length : Number(form.get("quantity")),
        ...(lot.product.trackSerialized && { serializedItemIds: selectedSerialIds }), reason: form.get("reason"),
      })}
      form={<><label>Sucursal de destino<select className="op-input" name="destination" required>
        <option value="">Elegí una sucursal</option>{destinations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>{lot.product.trackSerialized ? <fieldset className="ops-subpanel"><legend>Unidades a trasladar · {selectedSerialIds.length} seleccionadas</legend>
        {serials.error && <p role="alert" className="form-error">{serials.error}</p>}
        {serials.data?.items.length ? <ul className="ops-records">{serials.data.items.map((item) => <li key={item.id}>
          <label className="fuel-check"><input type="checkbox" name="serializedItemIds" value={item.id} checked={selectedSerialIds.includes(item.id)}
            onChange={(event) => setSelectedSerialIds((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))} />
            {[item.serial && `Serie ${item.serial}`, item.imei && `IMEI ${item.imei}`, item.imei2 && `IMEI 2 ${item.imei2}`].filter(Boolean).join(" · ")}</label>
        </li>)}</ul> : <p className="muted">No hay unidades serializadas disponibles en este lote.</p>}
        {serials.data && Math.ceil(serials.data.total / 25) > 1 && <nav className="table-footer" aria-label="Paginación de unidades serializadas">
          <Button type="button" variant="secondary" disabled={serialPage <= 1} onClick={() => setSerialPage((page) => page - 1)}>Anterior</Button>
          <span>Página {serialPage} de {Math.ceil(serials.data.total / 25)}</span>
          <Button type="button" variant="secondary" disabled={serialPage >= Math.ceil(serials.data.total / 25)} onClick={() => setSerialPage((page) => page + 1)}>Siguiente</Button>
        </nav>}
      </fieldset> : <label>Unidades a trasladar<input type="number" name="quantity" className="op-input" min="1" max={lot.quantity} required /></label>}
        <label>Motivo del traslado<input name="reason" className="op-input" required minLength={3} maxLength={180} /></label></>} />}
  </div>;
}

const transferStatus = { IN_TRANSIT: "En tránsito", RECEIVED: "Recibido", DISCREPANCY: "Recibido con diferencia", CANCELLED: "Cancelado" };

function TransferPanel({ base, canManage, refreshKardex }: { base: string; canManage: boolean; refreshKardex: () => void }) {
  const [page, setPage] = useState(1);
  const data = useRequest<{ transfers: StockTransfer[]; total: number }>(`${base}/stock/transfers?page=${page}`);
  const saved = () => { data.refresh(); refreshKardex(); };
  return <section className="surface ops-panel ops-section" aria-label="Traslados entre sucursales">
    <h2>Traslados</h2>
    <LoadState active={!!data.data} error={data.error} retry={data.refresh}>
      {data.data?.transfers.length ? <ul className="ops-records">{data.data.transfers.map((transfer) =>
        <li className="ops-record" key={transfer.id}>
          <div className="ops-record-main"><strong>{transfer.source.product.name}</strong>
            <small>{transfer.source.branch.name} → {transfer.destination.name} · {transfer.source.code}</small>
            <small>{transfer.reason}{transfer.receivingNote ? ` · ${transfer.receivingNote}` : ""}</small></div>
          <div><strong>{transferStatus[transfer.status]}</strong>
            <small>{transfer.received === null ? `${transfer.quantity} despachadas` : `${transfer.received} recibidas de ${transfer.quantity}`}</small></div>
          {transfer.serializedItems.length > 0 && <ul className="ops-records" aria-label="Unidades serializadas del traslado">
            {transfer.serializedItems.map((item) => <li key={item.id}>{[item.serial && `Serie ${item.serial}`, item.imei && `IMEI ${item.imei}`, item.imei2 && `IMEI 2 ${item.imei2}`].filter(Boolean).join(" · ")} · {item.status}</li>)}
          </ul>}
          {canManage && transfer.status === "IN_TRANSIT" && <div className="ops-actions">
            <ActionForm label="Recibir traslado" onSaved={saved}
              onSave={(form, id) => request(`${base}/stock/transfers/receive`, { id, transferId: transfer.id, received: Number(form.get("received")),
                serializedItemIds: form.getAll("serializedItemIds"), note: form.get("note") })}
              form={<><label>Unidades recibidas<input name="received" type="number" min={0} max={transfer.quantity} defaultValue={transfer.quantity} className="op-input" required /></label>
                {transfer.source.product.trackSerialized && <fieldset className="ops-subpanel"><legend>Unidades que llegaron</legend>
                  {transfer.serializedItems.filter((item) => item.status === "IN_TRANSIT").map((item) => <label className="fuel-check" key={item.id}>
                    <input type="checkbox" name="serializedItemIds" value={item.id} defaultChecked />
                    {[item.serial && `Serie ${item.serial}`, item.imei && `IMEI ${item.imei}`, item.imei2 && `IMEI 2 ${item.imei2}`].filter(Boolean).join(" · ")}</label>)}
                </fieldset>}
                <label>Motivo de la diferencia<input name="note" className="op-input" maxLength={180} /></label></>} />
            <ActionForm label="Cancelar traslado" secondary onSaved={saved}
              onSave={(form, id) => request(`${base}/stock/transfers/cancel`, { id, transferId: transfer.id, reason: form.get("reason") })}
              form={<><p className="muted">Las unidades volverán a la sucursal de origen.</p>
                <label>Motivo<input name="reason" className="op-input" minLength={3} maxLength={180} required /></label></>} />
          </div>}
        </li>)}</ul> : <p className="ops-state muted">Todavía no hay traslados registrados.</p>}
      <Pager page={page} total={data.data?.total ?? 0} change={setPage} />
    </LoadState>
  </section>;
}

export function ActivityScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const data = useRequest<{ activity: Activity[] }>(`${base}/activity`);
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  return <><Header title="Actividad" text="Movimientos de operación y eventos de tu empresa." />
    {error && <p role="alert" className="form-error">{error}</p>}
    <section className="surface ops-panel ops-section">
      <LoadState active={!!data.data} error={data.error} retry={data.refresh}>
        {data.data?.activity.length ? <ul className="ops-records">{data.data.activity.map((event) =>
          <li className="ops-record" key={event.id}><div className="ops-record-main"><strong>{event.title}</strong>
            <small>{localDateTime(event.createdAt)}{event.description ? ` · ${event.description}` : ""}</small></div>
            {event.read ? <span className="op-badge op-badge-success">Leída</span> : <Button variant="secondary" disabled={!!pending} onClick={async () => {
              setPending(event.id); setError("");
              try { await request(`${base}/activity/${event.id}/read`, {}); data.refresh(); }
              catch (failure) { setError(message(failure)); } finally { setPending(""); }
            }}>Marcar como leída</Button>}
          </li>)}</ul> : <p className="ops-state muted">Todavía no hay actividad registrada para esta empresa.</p>}
      </LoadState>
    </section>
  </>;
}
