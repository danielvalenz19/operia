"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, PanelLeftClose, PanelLeftOpen, ChartPie, FileText, Banknote, Bot, ListChecks, Activity, ArrowDown, ArrowDownToLine, ArrowRight, ArrowUpRight, BarChart3, BookOpen, Boxes, Building2, CalendarClock, ChevronLeft, ChevronRight, CircleHelp, Fuel, HandCoins, House, LogOut, MessageSquare, Package, Plus, Plug, ReceiptText, Users, Search, Settings2, ShoppingCart, Sparkles, Wallet, X, type LucideIcon } from "lucide-react";
import { receiptInput, workspaceInput, type Inventory, type Lot, type LotHistory, type Workspace, type WorkspaceAccess, type CapabilityKey } from "@operia/contracts";
import { marca } from "../lib/marca";
import { Logo, AccessBrand } from "../components/ui/brand";
import { Skeleton } from "../components/ui/skeleton";
import { ModuleFinder } from "../components/ui/module-finder";
import { Button } from "../components/ui/button";
import { SelectField } from "../components/ui/select";

import { message, request, RequestError } from "../lib/api";
import { CashScreen, CheckoutScreen } from "../components/operations/checkout";
import { QuotesScreen } from "../components/operations/quotes";
import { FiscalScreen } from "../components/operations/fiscal";
import { WhatsAppScreen } from "../components/operations/whatsapp";
import { ArmScreen } from "../components/operations/arm";
import { CrmScreen } from "../components/operations/crm";
import { OnboardingScreen, SubscriptionScreen } from "../components/operations/saas";
import { AnalyticsScreen, BusinessIntelligence } from "../components/operations/analytics";
import { AssistantScreen } from "../components/operations/assistant";
import { CatalogScreen } from "../components/operations/catalog";
import { ActivityScreen, KardexScreen, LotActions, kinds } from "../components/operations/kardex";
import { PurchasesScreen } from "../components/operations/purchases";
import { SettingsScreen, SupportScreen, ReportsScreen, IntegrationsScreen, InviteNotice } from "../components/operations/admin";
import { operationsBase, useRequest } from "../components/operations/shared";
import { FuelScreen } from "../components/fuel/screen";
import { CreditScreen } from "../components/operations/credit";
import { ExpensesScreen } from "../components/operations/expenses";

type Viewer = { name: string; email: string; emailVerified: boolean };
type Filters = { q: string; branch: string; status: string; page: number };
const defaults = { q: "", branch: "", status: "all", page: 1 };
const statusLabel = { expired: "Vencido", expiring: "Por vencer", current: "Vigente" };
const statusStyle = { expired: "danger", expiring: "warning", current: "success" };
const formatDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });

function FormError({ text }: { text: string }) {
  return text ? <p className="form-error" role="alert">{text}</p> : null;
}

function Account({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [visible, setVisible] = useState(false);
  const [register, setRegister] = useState(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).get("registro") === "1") setRegister(true); }, []);
  const [challenge, setChallenge] = useState<"totp" | "backup">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (challenge) {
        await request(`/api/auth/two-factor/${challenge === "totp" ? "verify-totp" : "verify-backup-code"}`, { ...values, trustDevice: false });
      } else {
        const result = await request<{ twoFactorRedirect?: boolean }>(
          `/api/auth/${register ? "sign-up" : "sign-in"}/email`, register ? { ...values, callbackURL: window.location.pathname + window.location.search } : values,
        );
        if (result.twoFactorRedirect) { setChallenge("totp"); return; }
      }
      await onSuccess();
    } catch (failure) {
      setError(challenge ? "Revisá el código del autenticador e intentá de nuevo." : failure instanceof RequestError && failure.status === 401 ? "Revisá tu correo y contraseña." : message(failure));
    } finally {
      setBusy(false);
    }
  }

  if (challenge) return <main className="access">
    <AccessBrand />
    <section className="access-panel" aria-labelledby="mfa-title">
      <h1 id="mfa-title">Verificá tu identidad</h1>
      <p className="muted">Ingresá {challenge === "totp" ? "el código de tu app de autenticación." : "un código de recuperación."}</p>
      <form className="stack-form" onSubmit={submit}>
        <label>Código<input key={challenge} name="code" className="op-input" inputMode={challenge === "totp" ? "numeric" : "text"}
          pattern={challenge === "totp" ? "[0-9]{6}" : undefined} autoComplete="one-time-code" required /></label>
        <FormError text={error} />
        <Button disabled={busy}>Verificar</Button>
      </form>
      <button type="button" className="text-button" onClick={() => { setError(""); setChallenge(challenge === "totp" ? "backup" : "totp"); }}>
        {challenge === "totp" ? "Usar código de recuperación" : "Usar app de autenticación"}
      </button>
      <button type="button" className="text-button account-help" onClick={() => { setError(""); setChallenge(undefined); }}>Volver al inicio de sesión</button>
    </section>
  </main>;

  return (
    <main className="access">
      <AccessBrand />
      <section className="access-panel" aria-labelledby="auth-title">
        <h1 id="auth-title">{register ? "Creá tu cuenta" : `Ingresá a ${marca.nombre}`}</h1>
        <p className="muted">{register ? "Prepará el espacio de trabajo de tu empresa." : "Usá el correo de tu cuenta para continuar."}</p>
        <form className="stack-form" onSubmit={submit}>
          {register && <label>Nombre<input className="op-input" name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Correo electrónico<input className="op-input" name="email" type="email" autoComplete="email" spellCheck={false} required /></label>
          <div className="password-field">
            <label htmlFor="account-password">Contraseña</label>
            <input id="account-password" className="op-input" name="password" type={visible ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} minLength={register ? 10 : undefined} required />
            <button type="button" aria-label={visible ? "Ocultar clave" : "Mostrar clave"} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
          {register && <small className="muted">Usá al menos 10 caracteres.</small>}
          <FormError text={error} />
          <Button disabled={busy}>{busy ? "Un momento…" : register ? "Crear cuenta" : "Ingresar"} <ArrowRight size={16} aria-hidden /></Button>
        </form>
        <button className="text-button" type="button" disabled={busy} onClick={() => { setVisible(false); setRegister(!register); setError(""); }}>
          {register ? "Ya tengo una cuenta" : "Creá una cuenta"}
        </button>
        {!register && <a className="text-button account-help" href="/recuperar">Olvidé mi contraseña</a>}
        <a className="text-button account-help" href="/ayuda">Centro de Ayuda</a>
        <a className="text-button account-help demo-link" href="/comercial">Conocé {marca.nombre}</a>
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
      <table className="lots-table" role="table">
        <thead role="rowgroup"><tr role="row">
          <th role="columnheader" scope="col">Producto</th>
          <th role="columnheader" scope="col">Lote</th>
          <th role="columnheader" scope="col">Sucursal</th>
          <th role="columnheader" scope="col" className="number">Unidades</th>
          <th role="columnheader" scope="col" aria-sort="ascending"><span className="lot-sort">Vencimiento <ArrowDown size={13} aria-hidden /></span></th>
        </tr></thead>
        <tbody role="rowgroup">{lots.map((lot) => (
          <tr role="row" key={lot.id}>
            <th role="rowheader" scope="row" className="lot-product"><span>{lot.product.name}</span><small className="muted">{lot.product.sku}</small></th>
            <td role="cell" className="lot-code"><span className="mobile-cell-label" aria-hidden>Lote</span><button type="button" className="table-link" onClick={() => onSelect(lot)} aria-label={`Ver lote ${lot.code} de ${lot.product.name}`}><span>{lot.code}</span><ArrowUpRight size={13} aria-hidden /></button></td>
            <td role="cell" className="lot-branch"><span className="mobile-cell-label" aria-hidden>Sucursal</span>{lot.branch.name}</td>
            <td role="cell" className="number lot-quantity"><span className="mobile-cell-label" aria-hidden>Unidades</span>{formatUnits.format(lot.quantity)}</td>
            <td role="cell" className="lot-expiry">
              <span className="mobile-cell-label" aria-hidden>Vencimiento</span>
              <div className="lot-expiry-value">
                {lot.expiresAt ? <time dateTime={lot.expiresAt}>{formatDate.format(new Date(lot.expiresAt))}</time> : <span>Sin vencimiento</span>}
                {lot.quarantined ? <span className="op-badge op-badge-danger">Cuarentena</span> : <Status status={lot.status} />}
              </div>
            </td>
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
        ) : <Skeleton label="Cargando movimientos…" />}
        <LotActions base={base} lot={lot} branches={branches} onSaved={() => { dialog.current?.close(); onChange(); }} />
        <div className="dialog-actions"><Button variant="secondary" onClick={() => dialog.current?.close()}>Cerrar detalle</Button></div>
      </div>
    </dialog>
  );
}

function InventoryScreen({ space, initialBranch }: { space: Workspace; initialBranch?: string }) {
  const endpoint = `/api/v1/organizations/${encodeURIComponent(space.slug)}/lots`;
  const [filters, setFilters] = useState<Filters>({ ...defaults, branch: initialBranch ?? "" });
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
  function resetFilters() {
    setSearch("");
    setFilters(defaults);
  }

  return (
    <>
      <header className="page-title inventory-title">
        <div><h1>Lotes y vencimientos</h1><p className="muted">Consultá existencias por sucursal y detectá qué lotes requieren atención.</p></div>
        <ReceiptDialog endpoint={endpoint} branches={inventory?.branches ?? []} onSaved={() => {
          setNotice("Entrada registrada.");
          resetFilters();
          reload((id) => id + 1);
        }} />
      </header>
      <p className="notice" role="status">{notice}</p>
      <section className="surface inventory" aria-label="Consulta de lotes">
        <form className="filters" onSubmit={(event) => { event.preventDefault(); setFilters({ ...filters, q: search.trim(), page: 1 }); }}>
          <div className="filter-search">
            <label>Buscar producto o lote
              <span className="search-field"><Search size={17} aria-hidden /><input className="op-input" type="search" name="q" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={160} placeholder="Nombre, SKU o lote" /></span>
            </label>
            <Button variant="secondary">Buscar</Button>
          </div>
          <div className="filter-field"><label htmlFor="branch-filter">Sucursal</label>
            <SelectField id="branch-filter" label="Sucursal" value={filters.branch || "all"}
              onChange={(value) => setFilters({ ...filters, branch: value === "all" ? "" : value, page: 1 })}
              options={[{ value: "all", label: "Todas" }, ...(inventory?.branches ?? []).map((branch) => ({ value: branch.id, label: branch.name }))]} />
          </div>
          <div className="filter-field"><label htmlFor="status-filter">Estado</label>
            <SelectField id="status-filter" label="Estado" value={filters.status}
              onChange={(status) => setFilters({ ...filters, status, page: 1 })}
              options={[{ value: "all", label: "Todos" }, { value: "expiring", label: "Por vencer", hint: "Próximos 30 días" }, { value: "expired", label: "Vencido" }, { value: "current", label: "Vigente" }]} />
          </div>
        </form>
        <div aria-busy={busy}>
          {busy ? <Skeleton kind="table" label="Cargando lotes…" />
            : error ? <div className="empty"><FormError text={error} /><Button variant="secondary" onClick={() => reload((id) => id + 1)}>Reintentar</Button></div>
            : inventory?.lots.length ? <LotsTable lots={inventory.lots} onSelect={setSelected} />
            : <div className="empty"><Package size={24} aria-hidden /><p>{filtered ? "Ningún lote coincide con los filtros." : "Todavía no hay lotes registrados."}</p>
              {filtered && <Button variant="secondary" onClick={resetFilters}>Limpiar filtros</Button>}
            </div>}
        </div>
        {inventory && !busy && !error && (
          <footer className="table-footer">
            <div className="table-summary">
              <span role="status">{inventory.total === 1 ? "1 lote" : `${formatUnits.format(inventory.total)} lotes`}</span>
              {filtered && inventory.total > 0 && <button type="button" className="clear-filters" onClick={resetFilters}><X size={14} aria-hidden /> Limpiar filtros</button>}
            </div>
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

const navigationGroups = ["General", "Comercial", "Inventario", "Finanzas", "Clientes", "Analytics", "Administración"] as const;
const modules = [
  { id: "home", title: "Inicio", group: "General", capability: "ANALYTICS", icon: House, owner: true },
  { id: "activity", title: "Actividad", group: "General", icon: Activity },
  { id: "inventory", title: "Inventario", group: "Inventario", capability: "INVENTORY", icon: Boxes },
  { id: "catalog", title: "Catálogo", group: "Inventario", capability: "INVENTORY", icon: Package },
  { id: "purchases", title: "Compras", group: "Comercial", capability: "PURCHASES", icon: ShoppingCart },
  { id: "kardex", title: "Kardex", group: "Inventario", capability: "INVENTORY", icon: BookOpen },
  { id: "checkout", title: "Punto de venta", group: "Comercial", capability: "POS", icon: ReceiptText, owner: true, cashier: true },
  { id: "cash", title: "Caja", group: "Finanzas", capability: "POS", icon: Wallet, owner: true, cashier: true },
  { id: "credit", title: "Cuentas por cobrar", group: "Finanzas", capability: "CREDIT_MANAGEMENT", icon: HandCoins, cashier: true },
  { id: "expenses", title: "Gastos", group: "Finanzas", icon: ArrowDown, owner: true },
  { id: "fel", title: "Facturación FEL", group: "Finanzas", capability: "FEL", icon: ReceiptText, owner: true },
  { id: "quotes", title: "Cotizaciones", group: "Clientes", capability: "QUOTATIONS", icon: FileText, owner: true },
  { id: "whatsapp", title: "WhatsApp", group: "Clientes", capability: "WHATSAPP", icon: MessageSquare, owner: true },
  { id: "arm", title: "ARM", group: "Clientes", capability: "ARM", icon: Bot, owner: true },
  { id: "crm", title: "CRM", group: "Clientes", capability: "CRM", icon: Users, owner: true },
  { id: "fuel", title: "Gasolineras", group: "Comercial", capability: "FUEL_MANAGEMENT", icon: Fuel, owner: true },
  { id: "reports", title: "Reportes", group: "Analytics", capability: "ANALYTICS", icon: BarChart3, owner: true },
  { id: "analytics", title: "Analytics", group: "Analytics", capability: "ANALYTICS", icon: ChartPie, owner: true },
  { id: "intelligence", title: "Intelligence", group: "Analytics", capability: "AI_INTELLIGENCE", icon: Sparkles, owner: true },
  { id: "assistant", title: "Asistente", group: "Analytics", capability: "AI_INTELLIGENCE", icon: Sparkles, owner: true },
  { id: "integrations", title: "Integraciones", group: "Administración", icon: Plug, owner: true },
  { id: "onboarding", title: "Preparar empresa", group: "Administración", icon: ListChecks, owner: true },
  { id: "subscription", title: "Suscripción", group: "Administración", icon: Banknote, owner: true },
  { id: "settings", title: "Configuración", group: "Administración", icon: Settings2, owner: true },
  { id: "support", title: "Soporte", group: "Administración", icon: CircleHelp, owner: true },
] as const satisfies readonly {
  id: string; title: string; group: (typeof navigationGroups)[number]; icon: LucideIcon; owner?: boolean; cashier?: boolean; capability?: CapabilityKey;
}[];
type Module = (typeof modules)[number]["id"];

export default function Home() {
  const [compact, setCompact] = useState(false);
  const [viewer, setViewer] = useState<Viewer | null>();
  const [spaces, setSpaces] = useState<Workspace[]>([]);
  const [slug, setSlug] = useState("");
  const [{ module, initialBranch }, setView] = useState<{ module: Module; initialBranch?: string }>({ module: "inventory" });
  const setModule = (module: Module, initialBranch?: string) => setView({ module, initialBranch });
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");
  const active = slug === "__new__" ? undefined : spaces.find((space) => space.slug === slug) ?? spaces[0];

  const role = useRequest<WorkspaceAccess>(active ? `/api/v1/organizations/${encodeURIComponent(active.slug)}/access` : null);
  const isCashier = role.data?.role === "CASHIER";
  const allowed = modules.filter((item) => {
    if (!role.data) return false;
    if (role.data.webPilot && item.id === "integrations") return false;
    if (role.data.suspended) return role.data.role === "OWNER" && ["subscription", "support"].includes(item.id);
    if (item.id === "activity" && role.data.branchRestricted) return false;
    if ("capability" in item) {
      const capability = role.data.capabilities.find((entry) => entry.key === item.capability);
      if (!capability?.available || !capability.included || !capability.enabled) return false;
      if (item.id === "assistant" && !capability.configured) return false;
    }
    if (isCashier) return "cashier" in item || item.id === "activity";
    return !("owner" in item && item.owner) || role.data.role === "OWNER";
  });
  const actualModule = allowed.some((item) => item.id === module) ? module : role.data?.suspended ? "subscription" : isCashier ? "checkout" : "inventory";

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

  const moduleTitle = active && role.data ? allowed.find(item => item.id === actualModule)?.title : undefined;
  useEffect(() => {
    document.title = moduleTitle ? `${moduleTitle} | ${marca.nombre}` : `${marca.nombre} | Gestión comercial`;
    window.scrollTo(0, 0);
    document.querySelector(".module-nav [aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [moduleTitle, active?.id]);

  if (viewer === undefined) return error
    ? <main className="loading"><Logo /><FormError text={error} /><Button onClick={refresh}>Reintentar</Button></main>
    : <main><Skeleton kind="launch" label={`Cargando ${marca.nombre}…`} /></main>;
  if (viewer === null) return <Account onSuccess={refresh} />;

  return (
    <div className="shell" data-compact={compact}>
      <a className="skip" href="#contenido">Ir al contenido</a>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Logo inverted />
          <img className="compact-symbol" src={marca.favicon} alt={marca.nombre} width={34} height={34} />
          <button type="button" className="collapse-nav" aria-label={compact ? "Expandir menú" : "Contraer menú"}
            aria-expanded={!compact} onClick={() => setCompact(!compact)}>
            {compact ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </button>
        </div>
        {active && <>
          <nav className="module-nav" aria-label="Operación">{navigationGroups.map((group) => {
            const items = allowed.filter((item) => item.group === group);
            if (!items.length) return null;
            return <div className="nav-group" key={group}>
              <p>{group}</p>
              <ul>{items.map(({ id, title, icon: Icon }) => <li key={id}>
                <button type="button" title={compact ? title : undefined} aria-label={title} aria-current={actualModule === id ? "page" : undefined} onClick={() => setModule(id)}>
                  <Icon size={18} strokeWidth={1.7} aria-hidden /><span>{title}</span>
                </button>
              </li>)}</ul>
            </div>;
          })}</nav>
          <div className="mobile-modules">
            <SelectField label="Módulo" value={actualModule} onChange={(value) => setModule(value as Module)}
              options={allowed.map((item) => ({ value: item.id, label: item.title }))} />
          </div>
        </>}
      </aside>
      <div className="work-area">
        <header className="topbar">
          {spaces.length > 0 && (
            <div className="work-selector">
              <SelectField label="Empresa" value={active?.slug ?? "__new__"} onChange={(value) => { setSlug(value); setModule(module); }} icon={Building2}
                options={[...spaces.map((space) => ({ value: space.slug, label: space.name })),
                  { value: "__new__", label: "Crear otra empresa", icon: Plus, separator: true }]} />
            </div>
          )}
          <div className="account-bar">
            <a className="icon-control" href="/ayuda" aria-label="Centro de Ayuda" title="Centro de Ayuda"><CircleHelp size={18} aria-hidden /></a>
            {allowed.length > 0 && <ModuleFinder items={allowed} navigate={setModule} />}
            <a className="profile-link" href="/cuenta" aria-label={viewer.name}>
              <span className="account-initial" aria-hidden>{Array.from(viewer.name.trim())[0]?.toLocaleUpperCase("es-GT")}</span>
              <span className="account-name">{viewer.name}
                {role.data && <small>{role.data.role === "OWNER" ? "Propietario" : isCashier ? "Caja" : "Inventario"}</small>}
              </span>
            </a>
            <button className="icon-control account-exit" type="button" onClick={signOut} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={17} aria-hidden /></button>
          </div>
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
          {active && role.data?.suspended && <p role="status" className="form-error ops-section">La empresa está suspendida. El propietario puede consultar Suscripción y Soporte.</p>}
          {active && role.data?.suspended && role.data.role !== "OWNER" ? null : active && !role.data ? <><FormError text={role.error ?? ""} />{role.error ? <Button onClick={role.refresh}>Reintentar acceso</Button> : <Skeleton kind="page" label="Cargando espacio…" />}</> : active ? <SelectedModule key={active.id + actualModule} module={actualModule} initialBranch={initialBranch} space={active} viewer={viewer} canManage={role.data?.role === "OWNER"} navigate={setModule} refreshAccess={role.refresh} access={role.data!} />
            : !invite && <WorkspaceForm onCreated={(space) => { setSpaces((previous) => [...previous.filter((item) => item.id !== space.id), space]); setSlug(space.slug); }} onCancel={spaces.length ? () => setSlug(spaces[0].slug) : undefined} /> }
        </main>
      </div>
    </div>
  );
}


function SelectedModule({ module, initialBranch, space, viewer, canManage, navigate, refreshAccess, access }: { module: Module; initialBranch?: string; space: Workspace; viewer: Viewer; canManage: boolean; navigate: (module: Module, branch?: string) => void; refreshAccess: () => void; access: WorkspaceAccess }) {
  const allowed = (key: CapabilityKey) => access.capabilities.some((item) => item.key === key && item.available && item.included && item.enabled);
  switch (module) {
    case "onboarding": return <OnboardingScreen space={space} open={navigate} onSaved={refreshAccess} />;
    case "subscription": return <SubscriptionScreen space={space} />;
    case "analytics": return <AnalyticsScreen space={space} canCustomize={allowed("CUSTOM_DASHBOARDS")} fuel={allowed("FUEL_MANAGEMENT")} credit={allowed("CREDIT_MANAGEMENT")} />;
    case "intelligence": return <BusinessIntelligence space={space} credit={allowed("CREDIT_MANAGEMENT")} />;
    case "inventory": return <InventoryScreen initialBranch={initialBranch} space={space} />;
    case "fel": return <FiscalScreen space={space} />;
    case "quotes": return <QuotesScreen space={space} />;
    case "whatsapp": return <WhatsAppScreen space={space} />;
    case "arm": return <ArmScreen space={space} whatsapp={allowed("WHATSAPP")} openQuotes={() => navigate("quotes")} />;
    case "crm": return <CrmScreen space={space} />;
    case "fuel": return <FuelScreen space={space} />;
    case "catalog": return <CatalogScreen space={space} />;
    case "purchases": return <PurchasesScreen space={space} />;
    case "kardex": return <KardexScreen space={space} canManage={canManage} />;
    case "activity": return <ActivityScreen space={space} />;
    case "checkout": return <CheckoutScreen space={space} canManage={canManage} creditAvailable={allowed("CREDIT_MANAGEMENT")} fiscalAvailable={allowed("FEL")} goToCash={branch => navigate("cash", branch)} />;
    case "cash": return <CashScreen initialBranch={initialBranch} space={space} canManage={canManage} />;
    case "credit": return <CreditScreen space={space} canManage={canManage} />;
    case "expenses": return <ExpensesScreen space={space} />;
    case "assistant": return <AssistantScreen space={space} />;
    case "integrations": return <IntegrationsScreen space={space} />;
    case "settings": return <SettingsScreen space={space} viewer={viewer} access={access} refreshAccess={refreshAccess} />;
    case "support": return <SupportScreen space={space} />;
    case "home":
    case "reports":
      return <ReportsScreen space={space} dashboard={module === "home"} openStock={allowed("INVENTORY") ? branch => navigate("inventory", branch) : undefined} openCash={allowed("POS") ? branch => navigate("cash", branch) : undefined} openSettings={() => navigate("settings")} />;
  }
}
