"use client";

import { useState, type FormEvent } from "react";
import type { AssistantReply, Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, money, operationsBase, useBranches, useRequest } from "./shared";

export function AssistantScreen({ space }: { space: Workspace }) {
  const base = operationsBase(space);
  const setup = useRequest<{ enabled: boolean; dailyLimit: number }>(`${base}/assistant`);
  const branches = useBranches(space);
  const [reply, setReply] = useState<AssistantReply>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError(""); setReply(undefined);
    try {
      setReply(await request<AssistantReply>(`${base}/assistant`, { id: crypto.randomUUID(), branchId: branches.branchId, question: fields.get("question") }));
    } catch (failure) { setError(message(failure)); } finally { setBusy(false); }
  }
  return <>
    <Header title="Asistente de catálogo" text="Consultá precios y existencias de la sucursal." actions={
      <BranchSelect branches={branches.branches} branchId={branches.branchId} onChange={(id) => { branches.setBranchId(id); setReply(undefined); setError(""); }} />
    } />
    <section className="surface ops-panel"><LoadState active={!!setup.data} error={setup.error} retry={setup.refresh}>
      {setup.data?.enabled ? <form className="stack-form" onSubmit={ask}>
        <label>Consulta del catálogo<textarea name="question" className="op-input" minLength={3} maxLength={400} rows={3} required placeholder="¿Cuántas unidades quedan del SKU GASA-01?" /></label>
        <p className="muted">Usá nombres o códigos de producto. Evitá datos personales.</p>
        <Button disabled={busy || !branches.branchId}>{busy ? "Consultando…" : "Preguntar"}</Button>
      </form> : <p className="muted">La prueba del asistente requiere configurar el modelo y seleccionar el plan Intelligence.</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {reply && <div className="ops-section"><p role="status" className="assistant-reply">{reply.text}</p>
        {reply.sources.length ? <ul className="ops-records">{reply.sources.map((item) => <li key={item.sku} className="ops-record">
          <div className="ops-record-main"><strong>{item.name}</strong><small>{item.sku}</small></div>
          <span>{item.available} unidades · {item.priceCents > 0 ? money(item.priceCents) : "Sin precio"}</span>
        </li>)}</ul> : null}
      </div>}
    </LoadState></section>
  </>;
}
