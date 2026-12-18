"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import {
  analyticsDimensions, analyticsExportRows, analyticsMetrics, analyticsQuery, type AnalyticsQuery, type AnalyticsResult,
  type AnalyticsWidget, type Dashboard, type IntelligenceInput, type IntelligenceUsage, type ReportSchedules, type Workspace,
} from "@operia/contracts";
import { ArrowDown, ArrowUp, Download, Plus, RotateCcw, X } from "lucide-react";
import { message, request } from "../../lib/api";
import { Button } from "../ui/button";
import { ActionForm } from "../ui/action-form";
import { Header, LoadState, localDateTime, money, operationsBase, useBranches, useRequest } from "./shared";

function defaultQuery(): AnalyticsQuery {
  const to = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guatemala" }).format(new Date());
  const from = new Date(Date.parse(to) - 6 * 86_400_000).toISOString().slice(0, 10);
  return { from, to, branches: [], channel: "all", comparison: "previous" };
}

const formats = new Intl.NumberFormat("es-GT", { maximumFractionDigits: 3 });
const views = { kpi: "Indicador", line: "Línea", bar: "Barras", table: "Tabla" } as const;
const layouts = { executive: "Resumen ejecutivo", sales: "Ventas y margen", inventory: "Inventario", credit: "Cartera", fuel: "Combustible" } as const;
const ranks = { product: "Producto", category: "Categoría", customer: "Cliente", employee: "Empleado", variant: "Variante" } as const;

const display = (metric: AnalyticsWidget["metric"], value: number) => {
  const unit = analyticsMetrics[metric].unit;
  return unit === "GTQ" ? money(value) : unit === "mgal" ? formats.format(value / 1000) + " gal" : formats.format(value);
};

function AnalyticsFilters({ value, change, branches, fuel }: {
  value: AnalyticsQuery; change: (next: AnalyticsQuery) => void; branches: { id: string; name: string }[]; fuel: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = analyticsQuery.safeParse(draft);
    if (!result.success) { setError("Revisá las fechas y la selección de sucursales."); return; }
    setError("");
    change(result.data);
  }
  return <form className="surface ops-panel analytics-filters" onSubmit={submit}>
    <label className="ops-field">Desde<input className="op-input" type="date" required value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
    <label className="ops-field">Hasta<input className="op-input" type="date" required value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
    <label className="ops-field">Comparar con<select className="op-input" value={draft.comparison} onChange={(e) => setDraft({ ...draft, comparison: e.target.value as AnalyticsQuery["comparison"] })}>
      <option value="previous">Período anterior</option><option value="year">Año anterior</option><option value="custom">Período personalizado</option><option value="none">Sin comparación</option>
    </select></label>
    {fuel && <label className="ops-field">Canal<select className="op-input" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value as AnalyticsQuery["channel"] })}>
      <option value="all">Todos</option><option value="retail">POS</option><option value="fuel">Combustible</option>
    </select></label>}
    {draft.comparison === "custom" && <>
      <label className="ops-field">Comparar desde<input className="op-input" type="date" required value={draft.compareFrom ?? ""} onChange={(e) => setDraft({ ...draft, compareFrom: e.target.value })} /></label>
      <label className="ops-field">Comparar hasta<input className="op-input" type="date" required value={draft.compareTo ?? ""} onChange={(e) => setDraft({ ...draft, compareTo: e.target.value })} /></label>
    </>}
    <details className="analytics-branch-filter">
      <summary>{draft.branches.length ? `${draft.branches.length} sucursales` : "Todas las sucursales"}</summary>
      <fieldset><legend className="sr-only">Filtrar sucursales</legend>
        {branches.map((branch) => <label key={branch.id}><input type="checkbox" checked={draft.branches.includes(branch.id)} onChange={(e) =>
          setDraft({ ...draft, branches: e.target.checked ? [...draft.branches, branch.id] : draft.branches.filter((id) => id !== branch.id) })} /> {branch.name}</label>)}
      </fieldset>
    </details>
    <Button>Aplicar filtros</Button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </form>;
}

function Records({ title, rows, format }: { title: string; rows: { label: string; value: number }[]; format: (value: number) => string }) {
  return <div className="table-frame" tabIndex={0} role="region" aria-label={title}><table>
    <thead><tr><th scope="col">Grupo</th><th scope="col" className="number">Valor</th></tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row.label + index}><th scope="row">{row.label}</th><td className="number">{format(row.value)}</td></tr>)}</tbody>
  </table></div>;
}

function dailyRows(result: AnalyticsResult, metric: AnalyticsWidget["metric"]) {
  const groups = result.groups.filter((group) => group.dimension === "day");
  if (!groups.length) return [];
  const days = new Map(groups.map((group) => [group.label, group.values[metric]]));
  const output = [];
  for (let day = Date.parse(result.from); day <= Date.parse(result.to); day += 86_400_000) {
    const label = new Date(day).toISOString().slice(0, 10);
    output.push({ label, value: days.get(label) ?? 0 });
  }
  return output;
}

function Trend({ title, rows, format }: { title: string; rows: { label: string; value: number }[]; format: (value: number) => string }) {
  const chartTitle = useId();
  if (!rows.length) return <p className="ops-state">No hay operaciones para este filtro.</p>;
  const low = Math.min(0, ...rows.map((row) => row.value));
  const high = Math.max(0, ...rows.map((row) => row.value));
  const y = (n: number) => 138 - ((n - low) / (high - low || 1)) * 126;
  const x = (index: number) => rows.length === 1 ? 300 : 8 + index / (rows.length - 1) * 584;
  return <>
    <div className="analytics-chart">
    <div className="analytics-chart-scale" aria-hidden="true"><span>{format(high)}</span><span>{format(low)}</span></div>
    <svg className="analytics-trend" viewBox="0 0 600 150" role="img" aria-labelledby={chartTitle}>
      <title id={chartTitle}>{title}. {format(low)} a {format(high)}.</title>
      <line x1="8" x2="592" y1={y(0)} y2={y(0)} className="analytics-zero" />
      <polyline fill="none" points={rows.map((row, index) => `${x(index)},${y(row.value)}`).join(" ")} />
      {rows.length <= 35 && rows.map((row, index) => <circle key={row.label} cx={x(index)} cy={y(row.value)} r="3"><title>{row.label} · {format(row.value)}</title></circle>)}
    </svg>
    </div>
    <div className="analytics-axis"><span>{rows[0].label}</span><span>{rows.at(-1)?.label}</span></div>
    <details className="analytics-table-toggle"><summary>Ver valores</summary><Records title={title} rows={rows} format={format} /></details>
  </>;
}

function Bars({ title, rows, format }: { title: string; rows: { label: string; value: number }[]; format: (value: number) => string }) {
  if (!rows.length) return <p className="ops-state">No hay operaciones para este filtro.</p>;
  const max = Math.max(1, ...rows.map((row) => Math.abs(row.value)));
  return <ul className="analytics-bars" aria-label={title}>{rows.slice(0, 20).map((row, index) => <li key={row.label + index}>
    <div><span>{row.label}</span><strong>{format(row.value)}</strong></div>
    <div className="analytics-bar-track" aria-hidden="true"><span className={row.value < 0 ? "negative" : undefined} style={{ width: (Math.abs(row.value) / max * 100) + "%" }} /></div>
  </li>)}</ul>;
}

function Widget({ widget, result }: { widget: AnalyticsWidget; result: AnalyticsResult }) {
  const title = widget.title || analyticsMetrics[widget.metric].label;
  const format = (value: number) => display(widget.metric, value);
  const rows = widget.dimension === "day" ? dailyRows(result, widget.metric)
    : result.groups.filter((group) => group.dimension === widget.dimension).map((group) => ({ label: group.label, value: group.values[widget.metric] }));
  return <section className="surface ops-panel analytics-widget" data-wide={widget.width === "full"}>
    <h2>{title}</h2>
    {widget.view === "kpi" ? <strong className="analytics-kpi">{format(result.sales[widget.metric])}</strong>
      : widget.view === "line" ? <Trend title={title} rows={rows} format={format} />
      : widget.view === "bar" ? <Bars title={title} rows={rows} format={format} />
      : rows.length ? <Records title={title} rows={rows} format={format} /> : <p className="ops-state">Sin datos para este filtro.</p>}
  </section>;
}

function Facts({ facts }: { facts: [string, string][] }) {
  return <dl className="analytics-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function OperationalAlerts({ result }: { result: AnalyticsResult }) {
  const alerts = [
    ["Inventario bajo mínimo", result.stock.low, "productos"],
    ["Lotes por vencer", result.stock.expiring, "lotes en los próximos 30 días"],
    ["Lotes vencidos", result.stock.expired, "lotes con saldo"],
    ["Costos de venta faltantes", result.sales.retailMissingCost, "asignaciones o devoluciones"],
    ["Arqueos con diferencia", result.cash.differences, "cierres"],
  ] as const;
  const active = alerts.filter(([, value]) => value > 0);
  return <section className="surface ops-panel analytics-widget">
    <h2>Alertas de operación</h2>
    {active.length || result.portfolio?.overdueCents ? <ul className="ops-records">
      {active.map(([title, value, unit]) => <li className="ops-record" key={title}><strong>{title}</strong><span>{value} {unit}</span></li>)}
      {!!result.portfolio?.overdueCents && <li className="ops-record"><strong>Cartera vencida al corte</strong><span>{money(result.portfolio.overdueCents)}</span></li>}
    </ul> : <p className="ops-state">Sin alertas con los filtros seleccionados.</p>}
  </section>;
}

const frequencyLabels: Record<string, string> = { DAILY: "Diario", WEEKLY: "Semanal", MONTHLY: "Mensual", ONCE: "Una vez" };
const executionLabels: Record<string, string> = {
  READY: "En cola", RUNNING: "En proceso", SUCCEEDED: "Disponible", FAILED: "Fallido", CANCELLED: "Cancelado",
};

function ScheduledReports({ base, query }: { base: string; query: AnalyticsQuery }) {
  const [show, setShow] = useState(false);
  const schedules = useRequest<ReportSchedules>(show ? `${base}/analytics/schedules` : null);
  return <section className="surface ops-panel ops-section">
    <div className="fuel-panel-heading"><div><h2>Reportes programados</h2><p className="muted">Se generan a las 08:00 de Guatemala para los filtros elegidos.</p></div>
      <Button variant="secondary" aria-expanded={show} onClick={() => setShow((value) => !value)}>{show ? "Ocultar historial" : "Ver programaciones"}</Button></div>
    {show && <LoadState active={!!schedules.data} error={schedules.error} retry={schedules.refresh}>
      <div className="ops-actions ops-section">
        <ActionForm label="Programar reporte" secondary onSaved={schedules.refresh} onSave={(form, id) => request(`${base}/analytics/schedules`, {
          id, name: form.get("name"), frequency: form.get("frequency"), starts: form.get("starts"), channel: query.channel, branches: query.branches,
        })} form={<>
          <label>Nombre<input name="name" className="op-input" minLength={2} maxLength={80} required /></label>
          <label>Frecuencia<select name="frequency" className="op-input">{Object.entries(frequencyLabels).map(([id, title]) =>
            <option key={id} value={id}>{title}</option>)}</select></label>
          <label>Primera ejecución<input name="starts" className="op-input" type="date" required /></label>
          <p className="muted">{query.branches.length ? `${query.branches.length} sucursales elegidas` : "Todas las sucursales"} · canal {query.channel === "all" ? "todos" : query.channel === "retail" ? "POS" : "combustible"}</p>
        </>} />
        <Button variant="secondary" onClick={schedules.refresh}>Actualizar historial</Button>
      </div>
      {schedules.data?.schedules.length ? <ul className="ops-records">{schedules.data.schedules.map((job) => <li className="ops-record" key={job.id}>
        <div className="ops-record-main"><strong>{job.name}</strong><small>{frequencyLabels[job.frequency]} · {job.cancelled ? "Cancelado" : job.nextAt ? localDateTime(job.nextAt) : "Finalizado"}</small></div>
        {!job.cancelled && <ActionForm label={"Cancelar " + job.name} secondary onSaved={schedules.refresh}
          onSave={() => request(`${base}/analytics/schedules/${job.id}/cancel`, {})} form={<p>Se conservarán los reportes ya generados.</p>} />}
      </li>)}</ul> : <p className="ops-state">Todavía no hay programaciones.</p>}
      {!!schedules.data?.executions.length && <ul className="ops-records" aria-label="Historial de ejecuciones">{schedules.data.executions.map((job) =>
        <li className="ops-record" key={job.id}><div className="ops-record-main"><strong>{job.schedule.name}</strong><small>{localDateTime(job.dueAt)} · {executionLabels[job.status]}</small></div>
          {job.status === "SUCCEEDED" && <a className="op-btn op-btn-secondary" href={`${base}/analytics/executions/${job.id}?format=csv`}>Descargar CSV</a>}</li>)}</ul>}
    </LoadState>}
  </section>;
}

function StandardPanel({ mode, result }: { mode: keyof typeof layouts; result: AnalyticsResult }) {
  const [rank, setRank] = useState<keyof typeof ranks>("product");
  const flow = mode === "executive" || mode === "sales" || mode === "fuel";
  const outstanding = result.portfolio;
  return <div className="analytics-grid">
    {flow && <section className="surface ops-panel analytics-widget" data-wide="true">
      <div className="fuel-panel-heading"><div><h2>Ventas netas</h2><strong className="analytics-kpi">{money(result.sales.netCents)}</strong></div>
        {result.comparison && <p className="muted">{result.netGrowthPercent === null ? "Base de comparación sin ventas netas positivas"
          : `${formats.format(result.netGrowthPercent)} % frente a ${money(result.comparison.sales.netCents)}`}
          <br />{result.comparison.from} a {result.comparison.to}</p>}</div>
      <Trend title="Ventas netas por día" rows={dailyRows(result, "netCents")} format={money} />
      <Facts facts={[["Venta bruta", money(result.sales.grossCents)], ["Transacciones", formats.format(result.sales.transactions)],
        ["Ticket promedio", result.sales.ticketCents === null ? "Sin transacciones" : money(result.sales.ticketCents)],
        ["Devoluciones", money(result.sales.returnsCents)], ["Descuentos", money(result.sales.discountsCents)]]} />
    </section>}
    {(mode === "executive" || mode === "sales") && <>
      <section className="surface ops-panel analytics-widget"><h2>Rentabilidad POS</h2>
        <Facts facts={[["Venta neta POS", money(result.sales.retailNetCents)], ["Costo histórico registrado", money(result.sales.retailKnownCostCents)],
          ["Margen bruto POS", result.sales.retailMarginCents === null ? "Sin margen completo" : money(result.sales.retailMarginCents)],
          ["Gastos registrados · sucursales", money(result.expensesCents)]]} />
        {!!result.sales.retailMissingCost && <p className="muted">{result.sales.retailMissingCost} asignaciones o devoluciones con costo incompleto.</p>}
      </section>
      <section className="surface ops-panel analytics-widget"><h2>Arqueos</h2>
        <Facts facts={[["Cierres", String(result.cash.closed)], ["Cierres con diferencia", String(result.cash.differences)],
          ["Diferencia neta", money(result.cash.differenceCents)]]} />
      </section>
      {result.branches.length > 1 && <Widget result={result} widget={{ id: "branches", title: "Ventas netas por sucursal", metric: "netCents", dimension: "branch", view: "bar", width: "half" }} />}
      <section className="surface ops-panel analytics-widget"><div className="fuel-panel-heading"><h2>Ranking POS</h2>
        <label className="ops-field">Agrupar por<select className="op-input" value={rank} onChange={(e) => setRank(e.target.value as keyof typeof ranks)}>
          {Object.entries(ranks).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
        </select></label></div>
        <p className="muted">Importes brutos antes de descuentos y devoluciones.</p>
        <Bars title="Venta bruta POS" rows={result.rankings.filter((item) => item.dimension === rank).map((item) => ({ label: item.label, value: item.amountCents }))} format={money} />
      </section>
    </>}
    {(mode === "executive" || mode === "credit") && outstanding && <section className="surface ops-panel analytics-widget">
      <h2>Cartera al {result.to}</h2>
      <Facts facts={[["Saldo pendiente", money(outstanding.outstandingCents)], ["Saldo vencido", money(outstanding.overdueCents)],
        ...(result.collectionsCents === null ? [] : [["Abonos recibidos", money(result.collectionsCents)] as [string, string]])]} />
      <Bars title="Principales deudores" rows={outstanding.topDebtors.map((item) => ({ label: item.name, value: item.balanceCents }))} format={money} />
    </section>}
    {(mode === "executive" || mode === "inventory") && <section className="surface ops-panel analytics-widget">
      <h2>Inventario al consultar</h2>
      <Facts facts={[["Valor con costo conocido", money(result.stock.knownValueCents)], ["Unidades sin costo", String(result.stock.missingCost)],
        ["Productos bajo mínimo", String(result.stock.low)], ["Productos agotados", String(result.stock.out)], ["Lotes por vencer en 30 días", String(result.stock.expiring)],
        ["Lotes vencidos", String(result.stock.expired)], ["Series disponibles", String(result.stock.serialized)]]} />
    </section>}
    {mode === "executive" && <OperationalAlerts result={result} />}
    {mode === "fuel" && <Widget result={result} widget={{ id: "fuel", title: "Galones por combustible", metric: "fuelMilliGallons", dimension: "fuel", view: "bar", width: "full" }} />}
  </div>;
}

const newWidget = (): AnalyticsWidget => ({ id: crypto.randomUUID(), title: "", metric: "netCents", dimension: "day", view: "line", width: "full" });
const newDashboard = (): Dashboard => ({ id: crypto.randomUUID(), name: "", description: "", version: 0, archived: false, isDefault: false, widgets: [newWidget()] });
function DashboardEditor({ draft, setDraft, save, close, busy }: {
  draft: Dashboard; setDraft: (draft: Dashboard) => void; save: () => void; close: () => void; busy: boolean;
}) {
  const [dragging, setDragging] = useState<number>();
  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= draft.widgets.length) return;
    const widgets = [...draft.widgets];
    widgets.splice(to, 0, widgets.splice(from, 1)[0]);
    setDraft({ ...draft, widgets });
  }
  const changeWidget = (index: number, changes: Partial<AnalyticsWidget>) => setDraft({
    ...draft, widgets: draft.widgets.map((widget, i) => i === index ? { ...widget, ...changes } : widget),
  });
  return <form className="surface ops-panel stack-form ops-section" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <h2>{draft.version ? "Editar panel" : "Nuevo panel"}</h2>
    <fieldset disabled={busy} className="analytics-editor">
      <label>Nombre<input className="op-input" required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
      <label>Descripción<input className="op-input" maxLength={280} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
      <div className="analytics-editor-options">
        <label><input type="checkbox" checked={draft.isDefault} disabled={draft.archived} onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })} /> Usar al abrir Analytics</label>
        <label><input type="checkbox" checked={draft.archived} onChange={(e) => setDraft({ ...draft, archived: e.target.checked, isDefault: e.target.checked ? false : draft.isDefault })} /> Archivar</label>
      </div>
      <div className="analytics-editor-list" aria-label="Widgets">
        {draft.widgets.map((widget, index) => <fieldset key={widget.id} className="analytics-editor-widget"
          onDragOver={(e) => { if (dragging !== undefined) e.preventDefault(); }}
          onDrop={(e) => { e.preventDefault(); if (dragging !== undefined) move(dragging, index); setDragging(undefined); }}>
          <legend draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(index)); setDragging(index); }}
            onDragEnd={() => setDragging(undefined)}>Widget {index + 1}</legend>
          <label>Título<input className="op-input" maxLength={80} value={widget.title} onChange={(e) => changeWidget(index, { title: e.target.value })} /></label>
          <label>Métrica<select className="op-input" value={widget.metric} onChange={(e) => changeWidget(index, { metric: e.target.value as AnalyticsWidget["metric"] })}>
            {Object.entries(analyticsMetrics).map(([id, metric]) => <option key={id} value={id}>{metric.label}</option>)}
          </select></label>
          <label>Dimensión<select className="op-input" value={widget.dimension} onChange={(e) => changeWidget(index, { dimension: e.target.value as AnalyticsWidget["dimension"] })}>
            {Object.entries(analyticsDimensions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Vista<select className="op-input" value={widget.view} onChange={(e) => changeWidget(index, { view: e.target.value as AnalyticsWidget["view"] })}>
            {Object.entries(views).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Ancho<select className="op-input" value={widget.width} onChange={(e) => changeWidget(index, { width: e.target.value as AnalyticsWidget["width"] })}>
            <option value="half">Media columna</option><option value="full">Ancho completo</option>
          </select></label>
          <div className="analytics-widget-actions">
            <button type="button" className="icon-control" aria-label={`Subir widget ${index + 1}`} disabled={!index} onClick={() => move(index, index - 1)}><ArrowUp size={16} /></button>
            <button type="button" className="icon-control" aria-label={`Bajar widget ${index + 1}`} disabled={index === draft.widgets.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={16} /></button>
            <button type="button" className="icon-control" aria-label={`Quitar widget ${index + 1}`} disabled={draft.widgets.length <= 1} onClick={() => setDraft({ ...draft, widgets: draft.widgets.filter((item) => item.id !== widget.id) })}><X size={16} /></button>
          </div>
        </fieldset>)}
      </div>
      <div className="ops-actions"><Button type="button" variant="secondary" disabled={draft.widgets.length >= 16} onClick={() => setDraft({ ...draft, widgets: [...draft.widgets, newWidget()] })}><Plus size={16} /> Agregar widget</Button>
        <Button type="submit">Guardar panel</Button><Button type="button" variant="secondary" onClick={close}>Cancelar</Button></div>
    </fieldset>
  </form>;
}

export function AnalyticsScreen({ space, canCustomize, fuel, credit }: { space: Workspace; canCustomize: boolean; fuel: boolean; credit: boolean }) {
  const base = operationsBase(space);
  const branches = useBranches(space);
  const [query, setQuery] = useState(defaultQuery);
  const [mode, setMode] = useState<keyof typeof layouts>("executive");
  const [load, setLoad] = useState(0);
  const [result, setResult] = useState<AnalyticsResult>();
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState<Dashboard>();
  const saved = useRequest<{ dashboards: Dashboard[] }>(canCustomize ? `${base}/analytics/dashboards` : null);
  const active = selected === "" ? undefined : saved.data?.dashboards.find((item) => selected ? item.id === selected : item.isDefault);
  useEffect(() => {
    const controller = new AbortController();
    request<AnalyticsResult>(`${base}/analytics/query`, query, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((failure) => { if (!controller.signal.aborted) setError(message(failure)); });
    return () => controller.abort();
  }, [base, query, load]);

  function reload(next?: AnalyticsQuery) {
    setResult(undefined); setError("");
    if (next) setQuery(next);
    else setLoad((value) => value + 1);
  }
  async function withStatus(run: () => Promise<void>) {
    setBusy(true); setActionError("");
    try { await run(); } catch (failure) { setActionError(message(failure)); } finally { setBusy(false); }
  }
  async function download(format: "csv" | "excel") {
    if (!result) return;
    if (format === "excel") {
      const { default: writeSpreadsheet } = await import("write-excel-file/browser");
      await writeSpreadsheet(analyticsExportRows(result).map((row) => row.map((value) => ({ value }))), {
        columns: [{ width: 38 }, { width: 30 }, { width: 28 }, { width: 20 }, { width: 25 }],
      }).toFile("cuadrevo-analytics.xlsx");
      return;
    }
    const csv = analyticsExportRows(result).map((row) => row.map((value) => {
      const safe = typeof value === "string" && (/^\s*[=+@-]|^[\t\r\n]/).test(value) ? "'" + value : String(value);
      return '"' + safe.replaceAll('"', '""') + '"';
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "cuadrevo-analytics.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
  function choose(value: string) {
    if (draft && !window.confirm("¿Descartar los cambios del panel?")) return;
    setDraft(undefined);
    setSelected(value.startsWith("saved:") ? value.slice(6) : "");
    if (!value.startsWith("saved:")) setMode(value as keyof typeof layouts);
    if (value === "fuel") reload({ ...query, channel: "fuel" });
    else if (query.channel === "fuel") reload({ ...query, channel: "all" });
  }
  return <div className="ops-report-page analytics-page">
    <Header title="Analytics" text="Compará ventas, cartera y existencias a partir de los registros de tu empresa."
      actions={<Button variant="secondary" onClick={() => reload()}><RotateCcw size={16} /> Actualizar</Button>} />
    <div className="analytics-toolbar">
      <label className="ops-field">Panel<select className="op-input" value={active ? "saved:" + active.id : mode} onChange={(e) => choose(e.target.value)}>
        {Object.entries(layouts).filter(([id]) => id !== "fuel" || fuel).filter(([id]) => id !== "credit" || credit)
          .map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        {saved.data?.dashboards.map((item) => <option key={item.id} value={"saved:" + item.id}>{item.name}{item.archived ? " · Archivado" : ""}</option>)}
      </select></label>
      {canCustomize && <div className="ops-actions">
        <Button type="button" variant="secondary" disabled={!!draft} onClick={() => setDraft(newDashboard())}>Nuevo panel</Button>
        {active && <>
          <Button type="button" variant="secondary" disabled={!!draft} onClick={() => setDraft(active)}>Editar</Button>
          <Button type="button" variant="secondary" disabled={!!draft} onClick={() => setDraft({ ...active, id: crypto.randomUUID(), name: (active.name + " · Copia").slice(0, 80), version: 0, archived: false, isDefault: false })}>Duplicar</Button>
          <Button type="button" variant="secondary" disabled={!!draft || busy} onClick={() => {
            if (window.confirm(`¿Eliminar el panel «${active.name}»?`)) void withStatus(async () => {
              await request(`${base}/analytics/dashboards/delete`, { id: active.id, version: active.version }); setSelected(""); saved.refresh();
            });
          }}>Eliminar</Button>
        </>}
      </div>}
    </div>
    {saved.error && <p className="form-error" role="alert">{saved.error}</p>}
    {draft && <DashboardEditor draft={draft} setDraft={setDraft} busy={busy} close={() => setDraft(undefined)} save={() => void withStatus(async () => {
      const record = await request<Dashboard>(`${base}/analytics/dashboards`, draft); setSelected(record.id); setDraft(undefined); saved.refresh();
    })} />}
    <AnalyticsFilters key={mode} value={query} change={reload} branches={branches.branches} fuel={fuel} />
    {actionError && <p role="alert" className="form-error">{actionError}</p>}
    <LoadState skeleton="overview" active={!!result} error={error || branches.error} retry={reload}>
      {result && <>
        <p className="ops-print-meta">{space.name} · {result.from} a {result.to} · {result.branches.map((item) => item.name).join(", ")} · {result.generatedAt}</p>
        <div className="analytics-toolbar"><p className="muted">{result.from} a {result.to} · {result.branches.length} {result.branches.length === 1 ? "sucursal" : "sucursales"}</p>
          <div className="ops-actions"><Button variant="secondary" disabled={busy} onClick={() => void withStatus(() => download("csv"))}><Download size={16} /> CSV</Button>
            <Button variant="secondary" disabled={busy} onClick={() => void withStatus(() => download("excel"))}>Excel</Button>
            <Button variant="secondary" onClick={() => window.print()}>Imprimir / PDF</Button></div></div>
        {active || draft ? <div className="analytics-grid">{(draft ?? active)?.widgets.map((widget) => <Widget key={widget.id} widget={widget} result={result} />)}</div>
          : <StandardPanel mode={mode} result={result} />}
      </>}
    </LoadState>
    {canCustomize && <ScheduledReports base={base} query={query} />}
  </div>;
}

const intelligenceMetricLabels: Record<string, string> = {
  retailNetCents: "Ventas netas POS", retailKnownCostCents: "Costo POS registrado", retailMissingCost: "Registros sin costo",
  retailMarginCents: "Margen bruto POS", discountsCents: "Descuentos", ticketCents: "Ticket promedio",
  outstandingCents: "Pendiente al corte", overdueCents: "Vencido al corte", collectionsCents: "Abonos recibidos",
  knownValueCents: "Valor registrado", missingCost: "Unidades sin costo", low: "Productos bajo mínimo", out: "Productos agotados",
  expiring: "Lotes por vencer", expired: "Lotes vencidos", serialized: "Series disponibles", closed: "Cajas cerradas",
  differences: "Cierres con diferencia", differenceCents: "Diferencia de efectivo", expensesCents: "Gastos registrados",
};
const toolLabels = { sales: "Ventas y margen", portfolio: "Cartera y cobros", inventory: "Inventario", cash: "Caja y gastos" } as const;

export function BusinessIntelligence({ space, credit }: { space: Workspace; credit: boolean }) {
  const base = operationsBase(space);
  const branches = useBranches(space);
  const usage = useRequest<IntelligenceUsage>(`${base}/analytics/intelligence`);
  const [query, setQuery] = useState(defaultQuery);
  const [reply, setReply] = useState<{ text: string; source: { tool: keyof typeof toolLabels; from: string; to: string; facts: Record<string, unknown> } }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError(""); setReply(undefined);
    try {
      setReply(await request(`${base}/analytics/intelligence`, { ...data, query, id: crypto.randomUUID() } as IntelligenceInput));
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); usage.refresh(); }
  }
  return <>
    <Header title="Cuadrevo Intelligence" text="Interpretá un resumen de tu empresa con las cifras que devuelve Analytics." />
    <LoadState active={!!usage.data} error={usage.error} retry={usage.refresh}>
      {usage.data && <>
        <div className="analytics-toolbar"><p>{usage.data.used} de {usage.data.limit} consultas iniciadas este mes · {usage.data.inputTokens + usage.data.outputTokens} tokens registrados</p>
          <Button variant="secondary" disabled={busy} onClick={async () => {
            setBusy(true); setError("");
            try { await request(`${base}/analytics/intelligence/settings`, { enabled: !usage.data?.enabled }); usage.refresh(); }
            catch (failure) { setError(message(failure)); } finally { setBusy(false); }
          }}>{usage.data.enabled ? "Deshabilitar análisis" : "Habilitar análisis"}</Button>
        </div>
        {usage.data.used >= Math.ceil(usage.data.limit * .8) && <p role="status" className="notice">
          {usage.data.used >= usage.data.limit ? "Cuota mensual alcanzada." : "El consumo alcanzó el 80 % de la cuota mensual."}
        </p>}
        {!usage.data.configured && <p className="ops-state">El proveedor de IA está pendiente de configuración.</p>}
        {usage.data.enabled && usage.data.configured && <>
          <AnalyticsFilters value={query} change={(next) => { setQuery(next); setReply(undefined); }} branches={branches.branches} fuel={false} />
          <form className="surface ops-panel stack-form" onSubmit={ask}>
            <label>Datos que querés analizar<select className="op-input" name="tool">{Object.entries(toolLabels).filter(([id]) => id !== "portfolio" || credit).map(([id, label]) =>
              <option key={id} value={id}>{label}</option>)}</select></label>
            <label>Pregunta<textarea className="op-input" name="question" rows={3} minLength={3} maxLength={400} required placeholder="¿Cómo cambió el rendimiento frente al período anterior?" /></label>
            <Button disabled={busy}>{busy ? "Consultando…" : "Consultar"}</Button>
          </form>
        </>}
      </>}
    </LoadState>
    {error && <p role="alert" className="form-error">{error}</p>}
    {reply && <section className="surface ops-panel ops-section" aria-live="polite">
      <h2>Análisis · {toolLabels[reply.source.tool]}</h2><p className="assistant-reply ops-section">{reply.text}</p>
      <details className="ops-section"><summary>Cifras del sistema · {reply.source.from} a {reply.source.to}</summary>
        <Facts facts={Object.entries(reply.source.facts).flatMap(([key, value]) =>
          typeof value === "number" ? [[analyticsMetrics[key as keyof typeof analyticsMetrics]?.label ?? intelligenceMetricLabels[key] ?? "Indicador", key.toLowerCase().endsWith("cents") ? money(value) : formats.format(value)] as [string, string]] : [])} />
      </details>
    </section>}
  </>;
}
