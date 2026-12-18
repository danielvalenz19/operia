"use client";

import { Skeleton } from "../ui/skeleton";

import { useEffect, useState } from "react";
import { Fuel, RefreshCw } from "lucide-react";
import { fuelLabels, fuelPriceInput, fuelReceiptInput, fuelStationInput, fuels, scaledInput, type Branch, type FuelOverview, type Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { Button } from "../ui/button";
import { FuelClosingPanel } from "./closing";
import { CashDesk } from "../operations/checkout";
import { operationsBase } from "../operations/shared";
import { CreditPanel } from "./credit";
import { DispatchForm } from "./dispatch-form";
import { dateLabel, gallons, money } from "./format";
import { ActionForm as FuelForm } from "../ui/action-form";

export function FuelScreen({ space }: { space: Workspace }) {
  const base = `/api/v1/organizations/${encodeURIComponent(space.slug)}/fuel`;
  const [branch, setBranch] = useState("");
  const [dispatchPage, setDispatchPage] = useState(1);
  const [pricePage, setPricePage] = useState(1);
  const [movementDay, setMovementDay] = useState("");
  const [receiptPage, setReceiptPage] = useState(1);
  const [data, setData] = useState<FuelOverview>();
  const [createdStation, setCreatedStation] = useState<Branch>();
  const [requestId, reload] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    const query = new URLSearchParams({ dispatchPage: String(dispatchPage), pricePage: String(pricePage), receiptPage: String(receiptPage) });
    if (branch) query.set("branch", branch);
    if (movementDay) query.set("day", movementDay);
    request<FuelOverview>(`${base}?${query}`, undefined, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((failure) => { if (!controller.signal.aborted) setError(message(failure)); });
    return () => controller.abort();
  }, [base, branch, dispatchPage, pricePage, receiptPage, movementDay, requestId]);

  useEffect(() => {
    if (!createdStation) return;
    selectStation(createdStation.id);
    setCreatedStation(undefined);
  }, [createdStation]);

  function selectStation(id: string) {
    setBranch(id);
    setDispatchPage(1);
    setPricePage(1);
    setReceiptPage(1);
    setData(undefined);
  }

  const refresh = () => reload((value) => value + 1);
  function saved(text: string) {
    setNotice(text);
    refresh();
  }

  return <>
    <header className="page-title fuel-title">
      <div><h1>Gasolineras</h1><p className="muted">Precios por galón, movimientos de combustible y cuentas por cobrar.</p></div>
      {data?.settings && data.branches.length > 0 && <div className="fuel-title-actions">
        <div className="fuel-inline-field"><label htmlFor="fuel-station">Estación</label><select id="fuel-station" className="op-input" value={data.branchId ?? ""} onChange={(event) => {
          selectStation(event.target.value); setNotice("");
        }}>
          {data.branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></div>
        <button className="icon-control" type="button" aria-label="Actualizar precios y despachos" onClick={refresh}><RefreshCw size={18} aria-hidden /></button>
        <DispatchForm base={base} data={data} onConflict={refresh} onSaved={() => { setDispatchPage(1); saved("Despacho registrado."); }} />
        <FuelForm label="Agregar estación" secondary onSaved={() => saved("Estación agregada.")}
          onSave={async (form) => {
            const input = fuelStationInput.safeParse({ name: form.get("name") });
            if (!input.success) throw new Error("Ingresá un nombre para la estación.");
            setCreatedStation(await request<Branch>(`${base}/stations`, input.data));
          }}
          form={<label>Nombre de la estación<input className="op-input" name="name" minLength={2} maxLength={100} required /></label>} />
      </div>}
    </header>
    <p className="notice" role="status">{notice}</p>
    {error && <div className="surface fuel-panel fuel-error"><p className="form-error" role="alert">{error}</p><Button variant="secondary" onClick={refresh}>Reintentar</Button></div>}
    {!data ? (!error && <Skeleton kind="overview" label="Cargando Gasolineras…" />)
      : !data.settings ? <section className="surface fuel-panel fuel-activation">
        <Fuel size={30} aria-hidden />
        <h2>Activá Gasolineras en {space.name}</h2>
        <p className="muted">Registrá el precio de cada combustible y usalo en los despachos de la estación.</p>
        <FuelSettings base={base} onSaved={() => saved("Gasolineras activado.")} />
      </section>
      : <div className="fuel-sections">
        <section className="surface fuel-panel" aria-labelledby="fuel-prices-title">
          <div className="fuel-panel-heading">
            <div><h2 id="fuel-prices-title">Precios vigentes</h2><p className="muted">{dateLabel(data.today)} · Precio en quetzales por galón</p></div>
            <FuelForm label="Cambiar precio" secondary disabled={!data.branchId} onSaved={() => { setPricePage(1); saved("Precio guardado."); }}
              onSave={async (form) => {
                const input = fuelPriceInput.safeParse({
                  branchId: data.branchId, fuel: form.get("fuel"), effectiveOn: form.get("effectiveOn"),
                  priceCents: scaledInput(form.get("price"), 2),
                });
                if (!input.success) throw new Error("Revisá el precio y la fecha de vigencia.");
                return request(`${base}/prices`, input.data);
              }}
              form={<>
                <label>Combustible<select name="fuel" className="op-input">
                  {fuels.map((fuel) => <option key={fuel} value={fuel}>{fuelLabels[fuel]}</option>)}
                </select></label>
                <div className="field-pair">
                  <label>Precio por galón (Q)<input name="price" className="op-input" inputMode="decimal" placeholder="30.00" maxLength={8} required /></label>
                  <label>Vigente desde<input name="effectiveOn" className="op-input" type="date" min={data.today} defaultValue={data.today} required /></label>
                </div>
              </>} />
          </div>
          <div className="fuel-price-grid">{fuels.map((fuel) => {
            const current = data.prices.find((entry) => entry.fuel === fuel);
            return <div key={fuel}><span>{fuelLabels[fuel]}</span><strong>{current ? money(current.priceCents) : "Sin precio"}</strong>
              {current && <small>Desde {dateLabel(current.effectiveOn)}</small>}</div>;
          })}</div>
          {(data.history.length > 0 || pricePage > 1) && <details className="fuel-history">
            <summary>Historial de precios</summary>
            <ul>{data.history.map((price) => <li key={price.id}>
              <strong>{fuelLabels[price.fuel]}</strong><span>{dateLabel(price.effectiveOn)}{price.effectiveOn > data.today ? " · Programado" : ""}</span>
              <span>{money(price.priceCents)}</span>
            </li>)}</ul>
            <HistoryPager kind="precios" page={pricePage} next={data.hasMorePrices} onPage={setPricePage} />
          </details>}
        </section>
        {data.branchId && data.movements && <section className="surface fuel-panel" aria-labelledby="fuel-movements-title">
          <div className="fuel-panel-heading">
            <div><h2 id="fuel-movements-title">Entradas y salidas</h2><p className="muted">Galones registrados el {dateLabel(data.movements.day)}.</p></div>
            <FuelForm label="Registrar entrada" secondary onSaved={() => saved("Entrada de combustible registrada.")}
              onSave={async (form, id) => {
                const cost = String(form.get("cost") ?? "").trim();
                const input = fuelReceiptInput.safeParse({
                  id, branchId: data.branchId, fuel: form.get("fuel"), businessDate: form.get("receivedOn"),
                  milliGallons: scaledInput(form.get("volume"), 3), totalCostCents: cost ? scaledInput(cost, 2) : null,
                  supplier: form.get("supplier"), reference: form.get("reference"),
                });
                if (!input.success) throw new Error("Revisá los galones, el proveedor, la fecha y el costo.");
                await request(`${base}/receipts`, input.data);
                setMovementDay(input.data.businessDate);
                setReceiptPage(1);
              }}
              form={<>
                <label>Combustible<select name="fuel" className="op-input">
                  {fuels.map((fuel) => <option key={fuel} value={fuel}>{fuelLabels[fuel]}</option>)}
                </select></label>
                <div className="field-pair">
                  <label>Galones recibidos<input name="volume" className="op-input" inputMode="decimal" required /></label>
                  <label>Fecha de recepción<input key={data.movements.day} name="receivedOn" className="op-input" type="date" max={data.today} defaultValue={data.movements.day} required /></label>
                </div>
                <label>Proveedor<input name="supplier" className="op-input" minLength={2} maxLength={100} required /></label>
                <div className="field-pair">
                  <label>Referencia (opcional)<input name="reference" className="op-input" maxLength={80} /></label>
                  <label>Costo total en Q (opcional)<input name="cost" className="op-input" inputMode="decimal" /></label>
                </div>
              </>} />
          </div>
          <div className="fuel-inline-field">
            <label htmlFor="fuel-movements-day">Fecha de movimientos</label>
            <input id="fuel-movements-day" className="op-input" type="date" value={movementDay || data.today} max={data.today}
              onChange={(event) => {
                if (event.target.value && event.target.value <= data.today) {
                  setMovementDay(event.target.value);
                  setReceiptPage(1);
                }
              }} />
          </div>
          <ul className="fuel-list">{data.movements.volumes.map((row) => <li key={row.fuel}>
            <strong>{fuelLabels[row.fuel]}</strong>
            <div className="fuel-list-value"><span>{gallons(row.received)} gal recibidos</span><small>{gallons(row.dispensed)} gal despachados</small></div>
          </li>)}</ul>
          {(data.movements.receipts.length > 0 || receiptPage > 1) && <details className="fuel-history">
            <summary>Recepciones del día</summary>
            <ul>{data.movements.receipts.map((entry) => <li key={entry.id}>
              <strong>{entry.supplier}</strong>
              <span>{fuelLabels[entry.fuel]} · {gallons(entry.milliGallons)} gal{entry.reference ? ` · ${entry.reference}` : ""}</span>
              <span>{entry.totalCostCents === null ? "Sin costo registrado" : money(entry.totalCostCents)}</span>
            </li>)}</ul>
            <HistoryPager kind="recepciones" page={receiptPage} next={data.movements.hasMoreReceipts} onPage={setReceiptPage} />
          </details>}
        </section>}
        {data.branchId && data.movements && <FuelClosingPanel base={base} branchId={data.branchId}
          movements={data.movements} onSaved={saved} refresh={refresh} />}
        <section className="surface fuel-panel" aria-labelledby="fuel-dispatch-title">
          <div className="fuel-panel-heading">
            <div><h2 id="fuel-dispatch-title">Despachos</h2><p className="muted">Historial de la estación seleccionada.</p></div>
          </div>
          {!data.prices.length && <p className="fuel-empty muted">Ingresá el precio vigente de un combustible para registrar el primer despacho.</p>}
          {data.prices.length > 0 && !data.recent.length && dispatchPage === 1 && <p className="fuel-empty muted">Esta estación aún no tiene despachos registrados.</p>}
          {data.recent.length > 0 && <ul className="fuel-list">{data.recent.map((dispatch) => <li key={dispatch.id}>
            <div><strong>{fuelLabels[dispatch.fuel]} · {gallons(dispatch.milliGallons)} gal</strong>
              <small>{dateLabel(dispatch.businessDate)} · {money(dispatch.unitPriceCents)} por galón</small>
              {dispatch.discountCents > 0 && <small>Descuento {money(dispatch.discountCents)}</small>}
            </div>
            <div className="fuel-list-value"><strong>{money(dispatch.totalCents)}</strong>
              <small>{dispatch.customer ? `Crédito · ${dispatch.customer.name}` : "Contado"}</small></div>
          </li>)}</ul>}
          <HistoryPager kind="despachos" page={dispatchPage} next={data.hasMoreDispatches} onPage={setDispatchPage} />
        </section>
        {(data.settings.creditEnabled || data.customers.length > 0) && <CreditPanel base={base} data={data} onChange={saved} />}
        {data.branchId && <section className="fuel-sections" aria-labelledby="fuel-cash-title">
          <h2 id="fuel-cash-title">Caja de estación</h2>
          <CashDesk key={data.branchId} base={operationsBase(space)} branchId={data.branchId} kind="FUEL" canManage onChanged={refresh} activityRevision={requestId} />
        </section>}
        <section className="surface fuel-panel fuel-panel-heading" aria-labelledby="fuel-settings-title">
          <div><h2 id="fuel-settings-title">Configuración de crédito</h2>
            <p className="muted">{data.settings.creditEnabled ? "Esta empresa admite despachos a crédito." : "Esta empresa registra despachos al contado."}</p></div>
          <FuelSettings base={base} enabled={data.settings.creditEnabled} onSaved={() => saved("Configuración guardada.")} />
        </section>
      </div>}
  </>;
}

function FuelSettings({ base, enabled, onSaved }: { base: string; enabled?: boolean; onSaved: () => void }) {
  return <FuelForm label={enabled === undefined ? "Activar Gasolineras" : "Configurar crédito"} secondary={enabled !== undefined}
    onSaved={onSaved} onSave={(fields) => request(`${base}/settings`, { creditEnabled: fields.get("credit") === "on" })}
    form={<>
      <label className="fuel-check"><input type="checkbox" name="credit" key={String(enabled)} defaultChecked={enabled} /> Permitir ventas a crédito</label>
      <p className="muted">Podés cambiar esta opción después. Los saldos existentes siguen disponibles para registrar abonos.</p>
    </>} />;
}

function HistoryPager({ kind, page, next, onPage }: { kind: string; page: number; next: boolean; onPage: (page: number) => void }) {
  if (page === 1 && !next) return null;
  return <nav className="fuel-list-actions" aria-label={`Páginas de ${kind}`}>
    <Button variant="secondary" disabled={page === 1} onClick={() => onPage(Math.max(1, page - 1))}>Anterior</Button>
    <span>Página {page}</span>
    <Button variant="secondary" disabled={!next} onClick={() => onPage(page + 1)}>Siguiente</Button>
  </nav>;
}
