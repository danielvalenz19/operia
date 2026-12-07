"use client";

import { useRef, useState, type FormEvent } from "react";
import { catalogInput, presentationInput, scaledInput, type CatalogPage, type CatalogProduct, type ImportPreview, type Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, Pager, money, operationsBase, useBranches, useRequest } from "./shared";

export function CatalogScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const { branches, branchId, setBranchId } = useBranches(space);
  const params = new URLSearchParams({ q: applied, page: String(page) });
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  if (branchId) params.set("branch", branchId);
  const result = useRequest<CatalogPage>(`${base}/catalog?${params}`);
  const saved = (text: string) => { setNotice(text); result.refresh(); };
  return <>
    <Header title="Catálogo" text="Productos, precios, presentaciones y existencias vendibles." actions={<>
      <a className="op-btn op-btn-secondary" href={`${base}/catalog/export`}>Exportar CSV</a>
      <ImportCatalog base={base} branchId={branchId} onSaved={(count) => { setPage(1); saved(`${count} productos importados.`); }} />
      <ProductEditor base={base} onSaved={() => saved("Producto creado.")} />
    </>} />
    <p className="notice" role="status">{notice}</p>
    <section className="surface ops-panel" aria-label="Productos del catálogo">
      <form className="ops-filters" onSubmit={(event) => {
        event.preventDefault();
        setApplied(query.trim());
        setCategory(String(new FormData(event.currentTarget).get("category") ?? "").trim());
        setPage(1);
      }}>
        <label className="ops-field">Buscar producto<input className="op-input" type="search" placeholder="Nombre, SKU o código" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label className="ops-field">Categoría<input className="op-input" name="category" /></label>
        <div className="ops-field"><label htmlFor="catalog-status">Estado</label><select id="catalog-status" className="op-input" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
          <option value="">Todos</option><option value="active">Activos</option><option value="archived">Archivados</option>
        </select></div>
        <BranchSelect branches={branches} branchId={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
        <Button>Buscar</Button>
      </form>
      <LoadState active={!!result.data} error={result.error} retry={result.refresh}>
        {result.data?.products.length ? <ul className="ops-records">{result.data.products.map((product) =>
          <li key={product.id} className="ops-record">
            <div className="ops-record-main"><strong>{product.name}</strong><small>{product.sku}{product.category ? ` · ${product.category}` : ""}</small>
              <small>{product.active ? (product.restricted ? "Venta restringida" : "Activo") : "Archivado"}{!product.trackLots ? " · Sin seguimiento por lote" : ""}</small></div>
            <div><strong>{money(product.priceCents)}</strong><small>por {product.baseUnit.toLocaleLowerCase("es-GT")}</small></div>
            <div><strong>{product.available} disponibles</strong><small>{product.available < product.minimumStock ? "Bajo mínimo" : `Mínimo ${product.minimumStock}`}</small></div>
            <div className="ops-actions"><ProductEditor key={JSON.stringify(product)} product={product} base={base} onSaved={() => saved("Producto actualizado.")} />
              <PresentationEditor product={product} base={base} onSaved={() => saved("Presentación agregada.")} /></div>
            {product.presentations.length > 0 && <details className="ops-record-extra"><summary>Presentaciones ({product.presentations.length})</summary>
              <ul>{product.presentations.map((item) => <li key={item.id}>{item.name} · {item.baseUnits} unidades base · {money(item.priceCents)}{item.barcode ? ` · ${item.barcode}` : ""}</li>)}</ul>
            </details>}
          </li>)}</ul> : <p className="ops-state muted">No hay productos para estos filtros.</p>}
        <Pager page={page} total={result.data?.total ?? 0} change={setPage} />
      </LoadState>
    </section>
  </>;
}

function ProductEditor({ base, product, onSaved }: { base: string; product?: CatalogProduct; onSaved: () => void }) {
  return <ActionForm label={product ? "Editar producto" : "Nuevo producto"} secondary={!!product} onSaved={onSaved}
    onSave={async (form) => {
      const model = catalogInput.safeParse({
        ...Object.fromEntries(form), priceCents: scaledInput(form.get("price"), 2), minimumStock: Number(form.get("minimumStock")),
        trackLots: form.get("trackLots") === "on", active: form.get("active") === "on", restricted: form.get("restricted") === "on",
      });
      if (!model.success) throw new Error("Revisá los datos del producto.");
      return request(`${base}/catalog/products${product ? `/${product.id}` : ""}`, model.data);
    }}
    form={<>
      <label>Nombre del producto<input className="op-input" name="name" required minLength={2} maxLength={160} defaultValue={product?.name} /></label>
      <div className="field-pair"><label>SKU<input className="op-input" name="sku" required maxLength={64} defaultValue={product?.sku} /></label>
        <label>Unidad base<input className="op-input" name="baseUnit" required maxLength={40} defaultValue={product?.baseUnit ?? "Unidad"} /></label></div>
      <div className="field-pair"><label>Categoría<input className="op-input" name="category" maxLength={80} defaultValue={product?.category ?? ""} /></label>
        <label>Marca<input className="op-input" name="brand" maxLength={80} defaultValue={product?.brand ?? ""} /></label></div>
      <label>Principio activo, si aplica<input className="op-input" name="activeIngredient" maxLength={100} defaultValue={product?.activeIngredient ?? ""} /></label>
      <div className="field-pair"><label>Precio por unidad (Q)<input className="op-input" name="price" inputMode="decimal" required maxLength={11} defaultValue={((product?.priceCents ?? 0) / 100).toFixed(2)} /></label>
        <label>Stock mínimo<input className="op-input" name="minimumStock" type="number" min="0" max="1000000" defaultValue={product?.minimumStock ?? 0} required /></label></div>
      <label className="fuel-check"><input type="checkbox" name="trackLots" defaultChecked={product?.trackLots ?? true} /> Controlar por lote y vencimiento</label>
      <label className="fuel-check"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Producto activo</label>
      <label className="fuel-check"><input type="checkbox" name="restricted" defaultChecked={product?.restricted} /> Restringir venta</label>
    </>} />;
}

function PresentationEditor({ base, product, onSaved }: { base: string; product: CatalogProduct; onSaved: () => void }) {
  return <ActionForm label="Agregar presentación" secondary onSaved={onSaved} onSave={async (form) => {
    const input = presentationInput.safeParse({
      ...Object.fromEntries(form), productId: product.id, baseUnits: Number(form.get("baseUnits")), priceCents: scaledInput(form.get("price"), 2),
    });
    if (!input.success) throw new Error("Revisá los datos de la presentación.");
    return request(`${base}/catalog/presentations`, input.data);
  }} form={<>
    <label>Nombre de la presentación<input name="name" className="op-input" required maxLength={64} placeholder="Caja de 12" /></label>
    <label>Código de barras<input name="barcode" className="op-input" maxLength={64} /></label>
    <div className="field-pair"><label>Unidades base<input name="baseUnits" className="op-input" type="number" min="1" max="1000000" required /></label>
      <label>Precio de la presentación (Q)<input name="price" className="op-input" inputMode="decimal" maxLength={11} required /></label></div>
  </>} />;
}

function ImportCatalog({ base, branchId, onSaved }: { base: string; branchId: string; onSaved: (count: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useRef("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<ImportPreview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = [["sku", "SKU"], ["name", "Nombre"], ["baseUnit", "Unidad"], ["category", "Categoría"], ["price", "Precio (Q)"], ["minimumStock", "Stock mínimo"], ["openingQty", "Stock inicial"], ["openingLot", "Lote inicial"], ["openingExpiry", "Vencimiento inicial"], ["openingCost", "Costo inicial (Q)"]] as const;

  async function openFile(file?: File) {
    setError(""); setHeaders([]); setRows([]); setMap({}); setPreview(undefined);
    id.current = crypto.randomUUID();
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 1024 * 1024) throw new Error("El archivo debe pesar menos de 1 MB.");
      const matrix = file.name.toLowerCase().endsWith(".xlsx")
        ? await (await import("read-excel-file/browser")).readSheet(file)
        : (await import("csv-parse/browser/esm/sync")).parse(await file.text(), { bom: true, skip_empty_lines: true, relax_column_count: true, delimiter: (await file.text()).split(/\r?\n/)[0].includes(";") ? ";" : "," }) as string[][];
      const [titles, ...records] = matrix;
      if (!titles?.length || !records.length || records.length > 100) throw new Error("Usá una fila de encabezados y entre 1 y 100 filas.");
      const labels = titles.map((cell) => String(cell ?? "").trim());
      const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      setHeaders(labels);
      setRows(records.map((record) => record.map((cell) => cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? ""))));
      setMap(Object.fromEntries(fields.map(([key, title]) => {
        const index = labels.findIndex((label) => normalized(label) === normalized(title));
        return [key, index < 0 ? "" : String(index)];
      })));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo leer el archivo.");
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setBusy(true);
    const column = (row: string[], field: string) => map[field] ? row[Number(map[field])] : undefined;
    const body = { id: id.current, branchId: branchId || undefined, rows: rows.map((row) => ({
      sku: column(row, "sku"), name: column(row, "name"), baseUnit: column(row, "baseUnit") || undefined,
      category: column(row, "category"), priceCents: column(row, "price") ? scaledInput(column(row, "price")!, 2) : 0,
      minimumStock: column(row, "minimumStock") ? Number(column(row, "minimumStock")) : 0,
      opening: column(row, "openingQty") && column(row, "openingQty") !== "0" ? {
        quantity: Number(column(row, "openingQty")), code: column(row, "openingLot"),
        expiry: column(row, "openingExpiry") || null,
        costCents: column(row, "openingCost") ? scaledInput(column(row, "openingCost")!, 2) : 0,
      } : undefined,
    })) };
    try {
      if (!preview) {
        setPreview(await request<ImportPreview>(`${base}/catalog/import/preview`, body));
      } else {
        const result = await request<{ created: number }>(`${base}/catalog/import`, body);
        ref.current?.close();
        onSaved(result.created);
      }
    } catch (failure) { setError(message(failure)); } finally { setBusy(false); }
  }

  return <><Button variant="secondary" onClick={() => { void openFile(); ref.current?.querySelector("form")?.reset(); ref.current?.showModal(); }}>Importar catálogo</Button>
    <dialog ref={ref} aria-labelledby="import-title" onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <div className="dialog-content"><h2 id="import-title">Importar catálogo</h2>
        <p className="muted">Acepta CSV y Excel XLSX. Usá encabezados y hasta 100 productos por archivo. El stock inicial se registra en la sucursal seleccionada.</p>
        <form className="stack-form" onSubmit={submit}>
          <label>Archivo de catálogo<input className="op-input" type="file" accept=".csv,.xlsx" onChange={(event) => { void openFile(event.target.files?.[0]); }} disabled={busy} /></label>
          {headers.length > 0 && <div className="field-pair">{fields.map(([key, title]) => <label key={key}>{title}
            <select className="op-input" value={map[key] ?? ""} required={key === "sku" || key === "name"} disabled={busy} onChange={(event) => { setMap({ ...map, [key]: event.target.value }); setPreview(undefined); }}>
              <option value="">Elegí columna</option>{headers.map((label, index) => <option value={index} key={index}>{label || `Columna ${index + 1}`}</option>)}
            </select>
          </label>)}</div>}
          {error && <p role="alert" className="form-error">{error}</p>}
          {preview && <div className="fuel-quote" role="status"><span>{preview.valid} filas válidas · {preview.issues.length} con errores</span>
            {preview.issues.length > 0 && <ul>{preview.issues.map((issue) => <li key={issue.row}>Fila {issue.row}. {issue.message}</li>)}</ul>}
          </div>}
          <div className="dialog-actions"><Button type="button" variant="secondary" onClick={() => ref.current?.close()} disabled={busy}>Cerrar</Button>
            <Button disabled={busy || !rows.length || !!preview?.issues.length}>{busy ? "Procesando…" : preview ? "Confirmar importación" : "Ver vista previa"}</Button></div>
        </form>
      </div>
    </dialog>
  </>;
}
