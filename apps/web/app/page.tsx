"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDownToLine, ArrowRight, Boxes, CalendarClock, ChevronLeft, ChevronRight, Fuel, LogOut, Package, Search } from "lucide-react";
import { receiptInput, workspaceInput, type Inventory, type Lot, type LotHistory, type Workspace } from "@operia/contracts";
import { Button } from "../components/ui/button";

import { message, request, RequestError } from "../lib/api";
import { CashScreen, CheckoutScreen } from "../components/operations/checkout";
import { AssistantScreen } from "../components/operations/assistant";
import { CatalogScreen } from "../components/operations/catalog";
import { ActivityScreen, KardexScreen, LotActions, kinds } from "../components/operations/kardex";
import { PurchasesScreen } from "../components/operations/purchases";
import { SettingsScreen, SupportScreen, ReportsScreen, IntegrationsScreen, InviteNotice } from "../components/operations/admin";
import { operationsBase, useRequest } from "../components/operations/shared";
import { FuelScreen } from "../components/fuel/screen";

type Viewer = { name: string; email: string; emailVerified: boolean };
type Filters = { q: string; branch: string; status: string; page: number };
const defaults = { q: "", branch: "", status: "all", page: 1 };
const statusLabel = { expired: "Vencido", expiring: "Por vencer", current: "Vigente" };
const statusStyle = { expired: "danger", expiring: "warning", current: "success" };
const formatDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });

function Logo({ inverted = false }: { inverted?: boolean }) {
  return <img src={`/brand/logos/operia-${inverted ? "invertido" : "principal"}.svg`} alt="Operia" width="132" height="37" />;
}

function FormError({ text }: { text: string }) {
  return text ? <p className="form-error" role="alert">{text}</p> : null;
}

function Account({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      await request(`/api/auth/${register ? "sign-up" : "sign-in"}/email`, register ? { ...values, callbackURL: window.location.pathname + window.location.search } : values);
      await onSuccess();
    } catch (failure) {
      setError(failure instanceof RequestError && failure.status === 401 ? "Revisá tu correo y contraseña." : message(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="access">
      <div className="access-brand"><Logo inverted /><p>Inventario de farmacia</p></div>
      <section className="access-panel" aria-labelledby="auth-title">
        <h1 id="auth-title">{register ? "Creá tu cuenta" : "Iniciá sesión"}</h1>
        <p className="muted">{register ? "Prepará el espacio de trabajo de tu empresa." : "Ingresá a tu espacio de trabajo."}</p>
        <form className="stack-form" onSubmit={submit}>
          {register && <label>Nombre<input className="op-input" name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Correo electrónico<input className="op-input" name="email" type="email" autoComplete="email" spellCheck={false} required /></label>
          <label>Contraseña<input className="op-input" name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 10 : undefined} required /></label>
          {register && <small className="muted">Usá al menos 10 caracteres.</small>}
          <FormError text={error} />
          <Button disabled={busy}>{busy ? "Un momento…" : register ? "Crear cuenta" : "Ingresar"} <ArrowRight size={16} aria-hidden /></Button>
        </form>
        <button className="text-button" type="button" disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>
          {register ? "Ya tengo una cuenta" : "Creá una cuenta"}
        </button>
        {!register && <a className="text-button account-help" href="/recuperar">Olvidé mi contraseña</a>}
      </section>
    </main>
  );
}

function WorkspaceForm({ onCreated, onCancel }: { onCreated: (space: Workspace) => void; onCancel?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = workspaceInput.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) { setError(result.error.issues[0].message); return; }
    setBusy(true);
    setError("");
    try {
      onCreated(await request<Workspace>("/api/v1/organizations", result.data));
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="workspace-panel surface">
      <h1>Creá tu empresa</h1>
      <p className="muted">Se creará una sucursal principal para comenzar a registrar inventario.</p>
      <form className="stack-form" onSubmit={submit}>
        <label>Nombre comercial<input className="op-input" name="name" required minLength={2} maxLength={100} /></label>
        <label>Identificador del espacio<input className="op-input" name="slug" autoComplete="off" spellCheck={false} required minLength={3} maxLength={63} placeholder="farmacia-central…" aria-describedby="slug-help" /></label>
        <small id="slug-help" className="muted">Usá letras, números y guiones.</small>
        <FormError text={error} />
        <div className="dialog-actions">
          {onCancel && <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Cancelar</Button>}
          <Button disabled={busy}>{busy ? "Creando empresa…" : "Crear empresa"}</Button>
        </div>
      </form>
    </section>
  );
}

function ReceiptDialog({ endpoint, branches, onSaved }: {
  endpoint: string; branches: Inventory["branches"]; onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const result = receiptInput.safeParse({ ...values, quantity: Number(values.quantity) });
    if (!result.success) { setError("Revisá los campos del lote."); return; }
    setBusy(true);
    setError("");
    try {
      await request(endpoint, result.data);
      form.reset();
      dialog.current?.close();
      onSaved();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button disabled={!branches.length} onClick={() => { setError(""); dialog.current?.showModal(); }}>
        <ArrowDownToLine size={17} aria-hidden /> Registrar entrada
      </Button>
      <dialog ref={dialog} aria-labelledby="receipt-title" onCancel={(event) => { if (busy) event.preventDefault(); }}>
        <div className="dialog-content">
          <h2 id="receipt-title">Registrar entrada</h2>
          <p className="muted">Agregá un lote al inventario de una sucursal.</p>
          <form className="stack-form" onSubmit={submit}>
            <label>Producto<input className="op-input" name="product" required minLength={2} maxLength={160} /></label>
            <div className="field-pair">
              <label>SKU<input className="op-input" name="sku" autoComplete="off" spellCheck={false} required maxLength={64} /></label>
              <label>Código de lote<input className="op-input" name="code" autoComplete="off" spellCheck={false} required maxLength={64} /></label>
            </div>
            <label>Sucursal<select className="op-input" name="branchId" required>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
            <div className="field-pair">
              <label>Vencimiento<input className="op-input" name="expiresAt" type="date" required /></label>
              <label>Unidades<input className="op-input" name="quantity" type="number" min={1} max={1_000_000} step={1} required /></label>
            </div>
            <FormError text={error} />
            <div className="dialog-actions">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</Button>
              <Button disabled={busy}>{busy ? "Registrando…" : "Guardar entrada"}</Button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}

const formatUnits = new Intl.NumberFormat("es-GT");
const formatMovementDate = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Guatemala",
});

function Status({ status }: { status: Lot["status"] }) {
  return <span className={`op-badge op-badge-${statusStyle[status]}`}>{statusLabel[status]}</span>;
}

function LotsTable({ lots, onSelect }: { lots: Lot[]; onSelect: (lot: Lot) => void }) {
  return (
    <div className="table-frame" tabIndex={0} role="region" aria-label="Tabla de lotes">
      <table role="table">
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Producto</th><th role="columnheader" scope="col">Lote</th><th role="columnheader" scope="col">Sucursal</th><th role="columnheader" scope="col">Vencimiento</th><th role="columnheader" scope="col" className="number">Unidades</th><th role="columnheader" scope="col">Estado</th></tr></thead>
        <tbody role="rowgroup">{lots.map((lot) => (
          <tr role="row" key={lot.id}>
            <th role="rowheader" scope="row" className="lot-product"><span>{lot.product.name}</span><small className="muted">{lot.product.sku}</small></th>
            <td role="cell" className="lot-code"><span className="mobile-cell-label" aria-hidden>Lote</span><button className="table-link" onClick={() => onSelect(lot)} aria-label={`Ver lote ${lot.code} de ${lot.product.name}`}>{lot.code}</button></td>
            <td role="cell" className="lot-branch"><span className="mobile-cell-label" aria-hidden>Sucursal</span>{lot.branch.name}</td>
            <td role="cell" className="date lot-date"><span className="mobile-cell-label" aria-hidden>Vencimiento</span>{lot.expiresAt ? <time dateTime={lot.expiresAt}>{formatDate.format(new Date(lot.expiresAt))}</time> : "Sin vencimiento"}</td>
            <td role="cell" className="number lot-quantity"><span className="mobile-cell-label" aria-hidden>Unidades</span>{formatUnits.format(lot.quantity)}</td>
            <td role="cell" className="lot-status">{lot.quarantined ? <span className="op-badge op-badge-danger">Cuarentena</span> : <Status status={lot.status} />}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function LotDetail({ endpoint, base, lot, branches, onChange, onClose }: { endpoint: string; base: string; lot: Lot; branches: Inventory["branches"]; onChange: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<LotHistory>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const controller = new AbortController();
    request<LotHistory>(`${endpoint}/${lot.id}`, undefined, controller.signal)
      .then(setHistory)
      .catch((failure) => { if (!controller.signal.aborted) setError(message(failure)); });
    return () => controller.abort();
  }, [endpoint, lot.id]);

  return (
    <dialog ref={dialog} aria-labelledby="lot-title" onClose={onClose}>
      <div className="dialog-content">
        <h2 id="lot-title">Lote {lot.code}</h2>
        <p className="muted">{lot.product.name} · {lot.product.sku}</p>
        <dl className="lot-facts">
          <div><dt>Sucursal</dt><dd>{lot.branch.name}</dd></div>
          <div><dt>Estado</dt><dd>{lot.quarantined ? <span className="op-badge op-badge-danger">Cuarentena</span> : <Status status={lot.status} />}</dd></div>
          <div><dt>Vencimiento</dt><dd>{lot.expiresAt ? formatDate.format(new Date(lot.expiresAt)) : "Sin vencimiento"}</dd></div>
          <div><dt>Unidades</dt><dd>{formatUnits.format(lot.quantity)}</dd></div>
        </dl>
        <h3>Movimientos recientes</h3>
        {error ? <FormError text={error} /> : history ? (
          <ul className="lot-movements">{history.movements.map((movement) => (
            <li key={movement.id}><time dateTime={movement.createdAt}>{formatMovementDate.format(new Date(movement.createdAt))}</time>
              <span>{kinds[movement.kind] ?? movement.kind} · {movement.quantity > 0 ? "+" : ""}{formatUnits.format(movement.quantity)} unidades</span></li>
          ))}</ul>
        ) : <p role="status" className="muted">Cargando movimientos…</p>}
        <LotActions base={base} lot={lot} branches={branches} onSaved={() => { dialog.current?.close(); onChange(); }} />
        <div className="dialog-actions"><Button variant="secondary" onClick={() => dialog.current?.close()}>Cerrar detalle</Button></div>
      </div>
    </dialog>
  );
}

function InventoryScreen({ space }: { space: Workspace }) {
  const endpoint = `/api/v1/organizations/${encodeURIComponent(space.slug)}/lots`;
  const [filters, setFilters] = useState<Filters>(defaults);
  const [search, setSearch] = useState("");
  const [inventory, setInventory] = useState<Inventory>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [requestId, reload] = useState(0);
  const [selected, setSelected] = useState<Lot>();

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ status: filters.status, page: String(filters.page) });
    if (filters.q) query.set("q", filters.q);
    if (filters.branch) query.set("branch", filters.branch);
    setBusy(true);
    setError("");
    request<Inventory>(`${endpoint}?${query}`, undefined, controller.signal)
      .then(setInventory)
      .catch((failure) => { if (!controller.signal.aborted) setError(message(failure)); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [endpoint, filters, requestId]);

  const pages = inventory ? Math.max(1, Math.ceil(inventory.total / inventory.pageSize)) : 1;
  const filtered = !!(filters.q || filters.branch || filters.status !== "all");

  return (
    <>
      <header className="page-title">
        <div><h1>Lotes y vencimientos</h1><p className="muted">Revisá existencias por sucursal y detectá los lotes que vencen en los próximos 30 días.</p></div>
        <ReceiptDialog endpoint={endpoint} branches={inventory?.branches ?? []} onSaved={() => {
          setNotice("Entrada registrada.");
          setSearch("");
          setFilters(defaults);
          reload((id) => id + 1);
        }} />
      </header>
      <p className="notice" role="status">{notice}</p>
      <section className="surface inventory" aria-label="Consulta de lotes">
        <form className="filters" onSubmit={(event) => { event.preventDefault(); setFilters({ ...filters, q: search.trim(), page: 1 }); }}>
          <label>Buscar producto o lote
            <span className="search-field"><Search size={17} aria-hidden /><input className="op-input" type="search" name="q" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={160} placeholder="Nombre, SKU o lote" /></span>
          </label>
          <div className="filter-field"><label htmlFor="branch-filter">Sucursal</label><select id="branch-filter" name="branch" className="op-input" value={filters.branch} onChange={(event) => setFilters({ ...filters, branch: event.target.value, page: 1 })}>
            <option value="">Todas las sucursales</option>
            {inventory?.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select></div>
          <div className="filter-field"><label htmlFor="status-filter">Estado</label><select id="status-filter" name="status" className="op-input" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value, page: 1 })}>
            <option value="all">Todos los estados</option>
            <option value="expiring">Por vencer</option><option value="expired">Vencido</option><option value="current">Vigente</option>
          </select></div>
          <Button variant="secondary">Buscar</Button>
        </form>
        <div aria-busy={busy}>
          {busy ? <p className="empty" role="status">Cargando lotes…</p>
            : error ? <div className="empty"><FormError text={error} /><Button variant="secondary" onClick={() => reload((id) => id + 1)}>Reintentar</Button></div>
            : inventory?.lots.length ? <LotsTable lots={inventory.lots} onSelect={setSelected} />
            : <div className="empty"><Package size={24} aria-hidden /><p>{filtered ? "Ningún lote coincide con los filtros." : "Todavía no hay lotes registrados."}</p>
              {filtered && <Button variant="secondary" onClick={() => { setSearch(""); setFilters(defaults); }}>Limpiar filtros</Button>}
            </div>}
        </div>
        {inventory && !busy && !error && (
          <footer className="table-footer">
            <span role="status">{inventory.total === 1 ? "1 lote" : `${inventory.total} lotes`}</span>
            {pages > 1 && <div className="pagination">
              <Button variant="secondary" disabled={filters.page === 1} aria-label="Página anterior" onClick={() => setFilters({ ...filters, page: filters.page - 1 })}><ChevronLeft size={16} aria-hidden /></Button>
              <span>Página {filters.page} de {pages}</span>
              <Button variant="secondary" disabled={filters.page >= pages} aria-label="Página siguiente" onClick={() => setFilters({ ...filters, page: filters.page + 1 })}><ChevronRight size={16} aria-hidden /></Button>
            </div>}
          </footer>
        )}
      </section>
      {selected && <LotDetail endpoint={endpoint} base={operationsBase(space)} lot={selected} branches={inventory?.branches ?? []} onChange={() => reload((id) => id + 1)} onClose={() => setSelected(undefined)} />}
    </>
  );
}

const modules = [
  { id: "home", title: "Inicio", owner: true },
  { id: "inventory", title: "Inventario", icon: Boxes },
  { id: "catalog", title: "Catálogo" },
  { id: "purchases", title: "Compras" },
  { id: "kardex", title: "Kardex" },
  { id: "activity", title: "Actividad" },
  { id: "checkout", title: "Punto de venta", owner: true, cashier: true },
  { id: "cash", title: "Caja", owner: true, cashier: true },
  { id: "reports", title: "Reportes", owner: true },
  { id: "fuel", title: "Gasolineras", owner: true, icon: Fuel },
  { id: "assistant", title: "Asistente", owner: true },
  { id: "integrations", title: "Integraciones", owner: true },
  { id: "settings", title: "Configuración", owner: true },
  { id: "support", title: "Soporte", owner: true },
] as const;
type Module = (typeof modules)[number]["id"];

export default function Home() {
  const [viewer, setViewer] = useState<Viewer | null>();
  const [spaces, setSpaces] = useState<Workspace[]>([]);
  const [slug, setSlug] = useState("");
  const [module, setModule] = useState<Module>("inventory");
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");
  const active = slug === "__new__" ? undefined : spaces.find((space) => space.slug === slug) ?? spaces[0];

  const role = useRequest<{ role: string }>(active ? `/api/v1/organizations/${encodeURIComponent(active.slug)}/role` : null);
  const isCashier = role.data?.role === "CASHIER";
  const allowed = modules.filter((item) => {
    if (isCashier) return "cashier" in item || item.id === "activity";
    return !("owner" in item && item.owner) || role.data?.role === "OWNER";
  });
  const actualModule = allowed.some((item) => item.id === module) ? module : isCashier ? "checkout" : "inventory";

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("invite");
    if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) setInvite(token);
  }, []);

  const refresh = useCallback(async () => {
    setError("");
    try {
      const session = await request<{ user?: Viewer } | null>("/api/auth/get-session");
      if (!session?.user) { setViewer(null); setSpaces([]); return; }
      const work = await request<{ organizations: Workspace[] }>("/api/v1/organizations");
      setSpaces(work.organizations);
      setViewer(session.user);
    } catch (failure) {
      setError(message(failure));
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function signOut() {
    setError("");
    try {
      await request("/api/auth/sign-out", {});
      setViewer(null);
      setSpaces([]);
      setSlug("");
      setModule("inventory");
    } catch (failure) {
      setError(message(failure));
    }
  }

  if (viewer === undefined) return <main className="loading"><Logo />{error ? <><FormError text={error} /><Button onClick={refresh}>Reintentar</Button></> : <p role="status">Cargando Operia…</p>}</main>;
  if (viewer === null) return <Account onSuccess={refresh} />;

  return (
    <div className="shell">
      <a className="skip" href="#contenido">Ir al contenido</a>
      <aside className="sidebar op-dark">
        <Logo inverted />
        {active && <>
          <nav aria-label="Operación">{allowed.map((item) => {
            const Icon = "icon" in item ? item.icon : undefined;
            return <button type="button" key={item.id} aria-current={actualModule === item.id ? "page" : undefined} onClick={() => setModule(item.id)}>
              {Icon && <Icon size={19} aria-hidden />}{item.title}
            </button>;
          })}</nav>
          <select className="op-input mobile-modules" aria-label="Módulo" value={actualModule} onChange={(event) => setModule(event.target.value as Module)}>
            {allowed.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </>}
      </aside>
      <div className="work-area">
        <header className="topbar">
          {spaces.length > 0 && (
            <div className="work-selector"><label htmlFor="work-select">Empresa</label>
              <select id="work-select" className="op-input" value={active?.slug ?? "__new__"} onChange={(event) => setSlug(event.target.value)}>
                {spaces.map((space) => <option key={space.id} value={space.slug}>{space.name}</option>)}
                <option value="__new__">Crear otra empresa</option>
              </select>
            </div>
          )}
          <div className="account-bar"><span className="account-name">{viewer.name}</span><button className="icon-control" type="button" onClick={signOut} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={18} aria-hidden /></button></div>
        </header>
        <main id="contenido" tabIndex={-1} className="content">
          <FormError text={error} />
          {invite && <InviteNotice token={invite} viewer={viewer} accepted={async (id) => {
            const result = await request<{ organizations: Workspace[] }>("/api/v1/organizations");
            setSpaces(result.organizations);
            setSlug(result.organizations.find((space) => space.id === id)?.slug ?? "");
            setInvite("");
            setModule("inventory");
            window.history.replaceState(null, "", "/");
          }} />}
          {active ? <SelectedModule key={active.id + actualModule} module={actualModule} space={active} viewer={viewer} canManage={role.data?.role === "OWNER"} navigate={setModule} />
            : !invite && <WorkspaceForm onCreated={(space) => { setSpaces((previous) => [...previous.filter((item) => item.id !== space.id), space]); setSlug(space.slug); }} onCancel={spaces.length ? () => setSlug(spaces[0].slug) : undefined} /> }
        </main>
      </div>
    </div>
  );
}


function SelectedModule({ module, space, viewer, canManage, navigate }: { module: Module; space: Workspace; viewer: Viewer; canManage: boolean; navigate: (module: Module) => void }) {
  switch (module) {
    case "inventory": return <InventoryScreen space={space} />;
    case "fuel": return <FuelScreen space={space} />;
    case "catalog": return <CatalogScreen space={space} />;
    case "purchases": return <PurchasesScreen space={space} />;
    case "kardex": return <KardexScreen space={space} canManage={canManage} />;
    case "activity": return <ActivityScreen space={space} />;
    case "checkout": return <CheckoutScreen space={space} canManage={canManage} goToCash={() => navigate("cash")} />;
    case "cash": return <CashScreen space={space} />;
    case "assistant": return <AssistantScreen space={space} />;
    case "integrations": return <IntegrationsScreen space={space} />;
    case "settings": return <SettingsScreen space={space} viewer={viewer} />;
    case "support": return <SupportScreen space={space} />;
    case "home":
    case "reports":
      return <ReportsScreen space={space} dashboard={module === "home"} openStock={() => navigate("inventory")} openCash={() => navigate("cash")} openSettings={() => navigate("settings")} />;
  }
}
