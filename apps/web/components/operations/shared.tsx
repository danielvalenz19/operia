"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Branch, Inventory, Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { Skeleton, type SkeletonKind } from "../ui/skeleton";
import { Store } from "lucide-react";
import { SelectField } from "../ui/select";
import { Button } from "../ui/button";

export function operationsBase(space: Workspace) {
  return `/api/v1/organizations/${encodeURIComponent(space.slug)}/operations`;
}

export function useRequest<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>();
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    request<T>(url, undefined, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setState({ url, data }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ url, error: message(error) }); });
    return () => controller.abort();
  }, [url, version]);
  const current = state?.url === url ? state : undefined;
  const reload = useCallback(() => refresh((id) => id + 1), []);
  return { data: current?.data, error: current?.error, refresh: reload };
}

export function useBranches(space: Workspace, initialBranch = "") {
  const lookup = useRequest<Pick<Inventory, "branches">>(`/api/v1/organizations/${encodeURIComponent(space.slug)}/lots`);
  const [id, setBranchId] = useState(initialBranch);
  const branches = lookup.data?.branches ?? [];
  const branchId = branches.find((item) => item.id === id)?.id
    ?? branches.find((item) => item.name === "Sucursal principal")?.id ?? branches[0]?.id ?? "";
  return { branches, branchId, setBranchId, error: lookup.error };
}

export function BranchSelect({ branches, branchId, onChange }: {
  branches: Branch[];
  branchId: string;
  onChange: (id: string) => void;
}) {
  return <div className="ops-field branch-picker">
    <label htmlFor="ops-branch">Sucursal</label>
    <SelectField id="ops-branch" label="Sucursal" icon={Store} value={branchId} onChange={onChange}
      options={branches.map(item => ({ value: item.id, label: item.name }))} />
  </div>;
}

export function Header({ title, text, actions }: { title: string; text: string; actions?: ReactNode }) {
  return <header className="page-title"><div><h1>{title}</h1><p className="muted">{text}</p></div>
    {actions && <div className="ops-actions">{actions}</div>}
  </header>;
}

export function LoadState({ error, active, retry, children, skeleton }: { skeleton?: SkeletonKind; error?: string; active: boolean; retry: () => void; children: ReactNode }) {
  if (error) return <div className="ops-state"><p role="alert" className="form-error">{error}</p><Button variant="secondary" onClick={retry}>Reintentar</Button></div>;
  if (!active) return <Skeleton kind={skeleton} />;
  return children;
}

export function Pager({ page, total, change }: { page: number; total: number; change: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / 25));
  if (pages === 1 && page === 1) return null;
  return <nav className="table-footer" aria-label="Paginación">
    <Button variant="secondary" onClick={() => change(page - 1)} disabled={page === 1}>Anterior</Button>
    <span>Página {page} de {pages}</span>
    <Button variant="secondary" disabled={page >= pages} onClick={() => change(page + 1)}>Siguiente</Button>
  </nav>;
}

const currency = new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" });
const clock = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guatemala" });
export const money = (cents: number) => currency.format(cents / 100);
export const localDateTime = (iso: string) => clock.format(new Date(iso));
