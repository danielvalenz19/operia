"use client";

import { Skeleton } from "../ui/skeleton";

import { useState } from "react";
import { closingDifferences, fuelClosingInput, fuelLabels, fuelReadingGroups, scaledInput, type FuelClosing, type FuelMovements, type FuelReading } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { localDateTime, useRequest } from "../operations/shared";
import { Button } from "../ui/button";
import { dateLabel, gallons } from "./format";

type ReadingKind = "tanks" | "meters";
const equipment = { tanks: "tanque", meters: "surtidor" } as const;

function Readings({ kind, readings }: { kind: ReadingKind; readings: FuelReading[] }) {
  const [rows, setRows] = useState(readings.length || 1);
  return <section aria-label={kind === "tanks" ? "Tanques" : "Surtidores"}>
    <h3>{kind === "tanks" ? "Lecturas de tanques" : "Contadores de surtidores"}</h3>
    {Array.from({ length: rows }, (_, index) => {
      const saved = readings[index];
      return <div className="field-pair fuel-reading" key={index}>
        <label>Identificador de {equipment[kind]}<input className="op-input" name={`${kind}-name`} defaultValue={saved?.name} maxLength={50} required /></label>
        <label>Lectura inicial (gal)<input className="op-input" name={`${kind}-opening`} defaultValue={saved ? saved.opening / 1000 : undefined} inputMode="decimal" maxLength={13} required /></label>
        <label>Lectura final (gal)<input className="op-input" name={`${kind}-closing`} defaultValue={saved ? saved.closing / 1000 : undefined} inputMode="decimal" maxLength={13} required /></label>
        {index === rows - 1 && rows > 1 && <Button variant="secondary" type="button" onClick={() => setRows(rows - 1)}>Quitar último {equipment[kind]}</Button>}
      </div>;
    })}
    {rows < (kind === "tanks" ? 20 : 30) && <Button variant="secondary" type="button" onClick={() => setRows(rows + 1)}>Agregar {equipment[kind]}</Button>}
  </section>;
}

function parseReadings(form: FormData, kind: ReadingKind) {
  const openings = form.getAll(`${kind}-opening`);
  const closings = form.getAll(`${kind}-closing`);
  return form.getAll(`${kind}-name`).map((name, index) => ({
    name, opening: scaledInput(openings[index], 3), closing: scaledInput(closings[index], 3),
  }));
}

function ClosingReadings({ record }: { record?: FuelClosing }) {
  const [imported, setImported] = useState<{ tanks: FuelReading[]; meters: FuelReading[]; revision: number }>();
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");

  async function load(file: File) {
    setFailure(""); setNotice("");
    try {
      if (file.size > 32 * 1024) throw new Error("El archivo supera 32 KB.");
      const text = await file.text();
      const { parse } = await import("csv-parse/browser/esm/sync");
      const [header, ...rows] = parse(text, {
        bom: true, skip_empty_lines: true, trim: true, delimiter: text.split(/\r?\n/)[0].includes(";") ? ";" : ",",
      }) as string[][];
      if (header?.join(",").toLowerCase() !== "tipo,equipo,inicial,final") throw new Error("El encabezado debe ser tipo,equipo,inicial,final.");
      if (rows.length > 50) throw new Error("El archivo admite hasta 50 lecturas.");
      const draft: { tanks: FuelReading[]; meters: FuelReading[] } = { tanks: [], meters: [] };
      rows.forEach(([rawKind, name, before, after], index) => {
        const kind = rawKind.toLowerCase();
        if (kind !== "tanque" && kind !== "surtidor") throw new Error(`Revisá el tipo en la fila ${index + 2}.`);
        draft[kind === "tanque" ? "tanks" : "meters"].push({ name, opening: scaledInput(before, 3), closing: scaledInput(after, 3) });
      });
      const result = fuelReadingGroups.safeParse(draft);
      if (!result.success) throw new Error(result.error.issues.find((issue) => issue.path.length === 0)?.message
        ?? "Revisá los equipos y las lecturas. Incluí al menos un tanque y un surtidor.");
      setImported((previous) => ({ ...result.data, revision: (previous?.revision ?? 0) + 1 }));
      setNotice(`${rows.length} lecturas cargadas. Revisalas antes de guardar el cierre.`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "No se pudo leer el CSV.");
    }
  }

  return <>
    <details className="fuel-history">
      <summary>Importar lecturas CSV</summary>
      <label>Archivo de lecturas<input type="file" accept=".csv,text/csv" className="op-input" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void load(file);
      }} /></label>
      <p className="muted">Usá tipo, equipo, inicial y final, en galones. El tipo es tanque o surtidor.</p>
    </details>
    {failure && <p className="form-error" role="alert">{failure}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    <Readings key={`tanks-${imported?.revision ?? 0}`} kind="tanks" readings={imported?.tanks ?? record?.tanks ?? []} />
    <Readings key={`meters-${imported?.revision ?? 0}`} kind="meters" readings={imported?.meters ?? record?.meters ?? []} />
  </>;
}

export function FuelClosingPanel({ base, branchId, movements, onSaved, refresh }: {
  base: string; branchId: string; movements: FuelMovements; onSaved: (text: string) => void; refresh: () => void;
}) {
  return <section className="surface fuel-panel" aria-labelledby="fuel-closing-title">
    <div className="fuel-panel-heading">
      <div><h2 id="fuel-closing-title">Conciliación física</h2>
        <p className="muted">Compará las lecturas de tanques y surtidores con los movimientos del {dateLabel(movements.day)}.</p></div>
    </div>
    <ul className="fuel-list fuel-closing-list">{movements.volumes.map(({ fuel, received, dispensed: dispatched }) => {
      const record = movements.closings.find((entry) => entry.fuel === fuel);
      const totals = record && closingDifferences(record);
      const changed = record && (record.received !== received || record.dispatched !== dispatched);
      return <li key={fuel}>
        <div>
          <strong>{fuelLabels[fuel]}</strong>
          <small>{record ? `Revisión ${record.revision}${changed ? " · Movimientos posteriores al cierre" : ""}` : "Cierre pendiente"}</small>
          {totals && <div className="fuel-closing-values">
            <span>Tanques <strong>{gallons(totals.tankClosing)} gal</strong></span>
            <span>Diferencia en tanques <strong>{gallons(totals.tankDifference)} gal</strong></span>
            <span>Diferencia en surtidores <strong>{gallons(totals.meterDifference)} gal</strong></span>
          </div>}
          {record?.reason && <small>{record.reason}</small>}
          {record && <ClosingHistory key={`${branchId}/${movements.day}/${fuel}/${record.revision}`}
            endpoint={`${base}/closings?${new URLSearchParams({ branch: branchId, day: movements.day, fuel })}`} />}

        </div>
        <ActionForm key={`${movements.day}-${record?.revision ?? 0}`} secondary label={`${record ? "Revisar cierre de" : "Cerrar"} ${fuelLabels[fuel]}`}
          onConflict={refresh} onSaved={() => onSaved("Cierre físico guardado.")}
          onSave={async (form, id) => {
            const values = fuelClosingInput.safeParse({
              id, branchId, fuel, businessDate: movements.day, received, dispatched, previousRevision: record?.revision ?? 0,
              tanks: parseReadings(form, "tanks"), meters: parseReadings(form, "meters"), reason: form.get("reason"),
            });
            if (!values.success) throw new Error(values.error.issues.find((issue) => !issue.path.length)?.message ?? "Ingresá lecturas válidas con hasta tres decimales.");
            await request(`${base}/closings`, values.data);
          }}
          form={<>
            <p className="muted">{gallons(received)} gal recibidos · {gallons(dispatched)} gal en despachos.</p>
            <ClosingReadings record={record} />
            <label>Motivo de diferencia o corrección<input className="op-input" name="reason" maxLength={300} required={!!record} /></label>
          </>} />
      </li>;
    })}</ul>
  </section>;
}

function ClosingHistory({ endpoint }: { endpoint: string }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const history = useRequest<{ records: FuelClosing[]; hasNext: boolean }>(open ? `${endpoint}&page=${page}` : null);

  return <details className="fuel-history" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Historial de lecturas</summary>
    {history.error && <p className="form-error" role="alert">{history.error}</p>}
    {!history.data && !history.error && <Skeleton kind="list" label="Consultando revisiones…" />}
    {history.data && <>
      <ul>{history.data.records.map((record) => <li key={record.id}>
        <div><strong>Revisión {record.revision}</strong><small>{localDateTime(record.createdAt)}</small>
          {record.reason && <small>{record.reason}</small>}
        </div>
        <div>
          {record.tanks.map((tank) => <small key={tank.name}>Tanque {tank.name} · {gallons(tank.opening)} → {gallons(tank.closing)} gal</small>)}
          {record.meters.map((meter) => <small key={meter.name}>Surtidor {meter.name} · {gallons(meter.opening)} → {gallons(meter.closing)} gal</small>)}
        </div>
      </li>)}</ul>
      {(page > 1 || history.data.hasNext) && <div className="fuel-list-actions">
        <Button variant="secondary" onClick={() => setPage(page - 1)} disabled={page === 1}>Anterior</Button>
        <Button variant="secondary" onClick={() => setPage(page + 1)} disabled={!history.data.hasNext}>Siguiente</Button>
      </div>}
    </>}
  </details>;
}
