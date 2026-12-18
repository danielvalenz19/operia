"use client";

import { Skeleton } from "../../components/ui/skeleton";

import { useState, type FormEvent } from "react";
import { supportStatusLabels, type SupportStatus } from "@operia/contracts";
import { ActionForm } from "../../components/ui/action-form";
import { Button } from "../../components/ui/button";
import { localDateTime, useRequest } from "../../components/operations/shared";
import { message, request } from "../../lib/api";

type Setup = { totpURI: string; backupCodes: string[] };
type TicketMetadata = { id: string; organizationId: string; organization: string; priority: string; status: SupportStatus; createdAt: string };

export default function PlatformSupportPage() {
  const access = useRequest<{ enrolled: boolean }>("/api/v1/platform/support/access");
  const [setup, setSetup] = useState<Setup>();
  const [backup, setBackup] = useState<string[]>();
  const [records, setRecords] = useState<TicketMetadata[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true); setError("");
    try {
      if (!access.data?.enrolled && !setup) {
        setSetup(await request<Setup>("/api/auth/two-factor/enable", { password: values.password }));
      } else if (setup) {
        await request("/api/auth/two-factor/verify-totp", { code: values.code, trustDevice: false });
        setBackup(setup.backupCodes); setSetup(undefined); access.refresh();
      } else {
        const response = await request<{ records: TicketMetadata[] }>("/api/v1/platform/support/inbox", { code: values.code });
        setRecords(response.records);
      }
      form.reset();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  const secret = setup ? new URL(setup.totpURI).searchParams.get("secret") : null;
  return <main className="content">
    <header className="page-title"><div><h1>Soporte de Cuadrevo</h1><p className="muted">Consultá el estado de las solicitudes por empresa.</p></div><a href="/">Volver a Cuadrevo</a></header>
    <section className="surface ops-panel">
      {access.error && <p role="alert" className="form-error">{access.error}</p>}
      {!access.data && !access.error && <Skeleton kind="list" label="Comprobando acceso…" />}
      {access.data && records === undefined && <form className="stack-form" onSubmit={submit}>
        {setup && <div className="ops-state">
          <p>Agregá Cuadrevo a tu app de autenticación como cuenta basada en tiempo.</p>
          <label>Clave de configuración<input className="op-input" value={secret ?? ""} readOnly /></label>
        </div>}
        {backup && <details open><summary>Códigos de recuperación · Guardalos en un lugar seguro</summary>
          <ul>{backup.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
        </details>}
        {!setup && !access.data.enrolled ? <label>Contraseña<input className="op-input" name="password" type="password" autoComplete="current-password" required /></label>
          : <label>Código del autenticador<input className="op-input" name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required /></label>}
        {error && <p role="alert" className="form-error">{error}</p>}
        <Button disabled={busy}>{setup ? "Confirmar configuración" : access.data.enrolled ? "Consultar solicitudes" : "Configurar autenticación"}</Button>
      </form>}
      {records && <>
        <div className="fuel-panel-heading"><h2>Solicitudes recientes</h2><Button variant="secondary" onClick={() => { setRecords(undefined); setBackup(undefined); }}>Ocultar solicitudes</Button></div>
        {records.length ? <ul className="ops-records">{records.map((record) => <li className="ops-record" key={record.id}>
          <div className="ops-record-main"><strong>{record.organization}</strong><small>{record.id} · {localDateTime(record.createdAt)}</small></div>
          <span>{({ NORMAL: "Normal", HIGH: "Alta", CRITICAL: "Crítica" } as Record<string, string>)[record.priority]} · {supportStatusLabels[record.status]}</span>
          {record.status !== "RESOLVED" && <ActionForm label={record.status === "OPEN" ? "Tomar solicitud" : "Resolver solicitud"} secondary onSaved={() => undefined}
            onSave={async (form) => {
              const next = record.status === "OPEN" ? "IN_PROGRESS" : "RESOLVED";
              await request("/api/v1/platform/support/triage", { code: form.get("code"), organizationId: record.organizationId, ticketId: record.id, expected: record.status, next });
              setRecords((previous) => previous?.map((item) => item.id === record.id ? { ...item, status: next } : item));
            }}
            form={<label>Código del autenticador<input className="op-input" name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required /></label>} />}

        </li>)}</ul> : <p className="ops-state">Todavía no hay solicitudes.</p>}
      </>}
    </section>
  </main>;
}
