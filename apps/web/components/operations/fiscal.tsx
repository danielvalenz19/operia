"use client";

import { useState } from "react";
import type { Workspace } from "@operia/contracts";
import { message, request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { BranchSelect, Header, LoadState, localDateTime, money, operationsBase, useBranches, useRequest } from "./shared";

type Setup = { branchId: string; taxId: string; legalName: string; establishment: string; tradeName: string; address: string;
  postalCode: string; municipality: string; department: string; verifiedAt: string | null };
type FiscalFile = { saleId: string; branchId: string; recipient: string; state: string; authorization: string | null; totalCents: number; ticket: string };
const status: Record<string, string> = { READY: "Lista para enviar", PROCESSING: "En proceso", TEST_CERTIFIED: "Certificada en sandbox",
  REJECTED: "Rechazada", UNKNOWN_RESULT: "Pendiente de conciliación" };

export function FiscalRecipientFields() {
  return <>
    <label>Nombre del receptor<input className="op-input" name="recipient" maxLength={160} required /></label>
    <label>NIT del receptor<input className="op-input" name="recipientId" maxLength={15} required /></label>
    <label>Dirección del receptor<input className="op-input" name="recipientAddress" maxLength={160} required /></label>
    <label>Código postal del receptor<input className="op-input" name="postalCode" pattern="[0-9]{5}" required /></label>
    <label>Municipio del receptor<input className="op-input" name="municipality" maxLength={160} required /></label>
    <label>Departamento del receptor<input className="op-input" name="department" maxLength={160} required /></label>
    <label className="fuel-check"><input name="confirmedGeneralVat" type="checkbox" required /> Confirmo que todos los artículos son bienes gravados con IVA general.</label>
  </>;
}

export function prepareFiscalSale(base: string, saleId: string, form: FormData) {
  return request(`${base}/integrations/fel/documents`, { ...Object.fromEntries(form), saleId, confirmedGeneralVat: form.has("confirmedGeneralVat") });
}

export function FiscalScreen({ space }: { space: Workspace }) {
  const base = `${operationsBase(space)}/integrations/fel`;
  const query = useRequest<{ setups: Setup[]; documents: FiscalFile[] }>(base + "/documents");
  const { branches, branchId, setBranchId } = useBranches(space);
  const selected = query.data?.setups.find((setup) => setup.branchId === branchId);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(path: string, done: string) {
    setBusy(true); setError(""); setNotice("");
    try { await request(base + path, {}); query.refresh(); setNotice(done); }
    catch (failure) { setError(message(failure)); } finally { setBusy(false); }
  }

  return <>
    <Header title="Facturación FEL" text="Prepará facturas de prueba, verificá el establecimiento y descargá los archivos de Digifact." />
    {notice && <p role="status" className="notice">{notice}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <section className="surface ops-panel">
      <div className="fuel-panel-heading"><h2>Establecimiento de pruebas</h2></div>
      <div className="ops-filters ops-section"><BranchSelect branches={branches} branchId={branchId} onChange={setBranchId} /></div>
      {selected && <p className="muted">{selected.legalName} · NIT {selected.taxId} · Establecimiento {selected.establishment}
        {selected.verifiedAt ? ` · Verificado el ${localDateTime(selected.verifiedAt)}` : " · Pendiente de verificación"}</p>}
      <div className="ops-actions">
        <ActionForm key={branchId + (selected?.verifiedAt ?? "")} label={selected ? "Actualizar establecimiento" : "Configurar establecimiento"} disabled={!branchId}
          onSave={(form) => request(base + "/setup", { ...Object.fromEntries(form), branchId })}
          onSaved={() => { query.refresh(); setNotice("Establecimiento guardado. Verificá las credenciales."); }}
          form={<>
            <p className="muted">Usá datos y credenciales de sandbox.</p>
            <label>NIT emisor<input name="taxId" className="op-input" defaultValue={selected?.taxId} required /></label>
            <label>Razón social<input name="legalName" className="op-input" defaultValue={selected?.legalName} required /></label>
            <label>Nombre del establecimiento<input name="tradeName" className="op-input" defaultValue={selected?.tradeName} required /></label>
            <label>Código SAT del establecimiento<input name="establishment" className="op-input" pattern="[0-9]{1,5}" defaultValue={selected?.establishment} required /></label>
            <label>Dirección<input name="address" className="op-input" defaultValue={selected?.address} required /></label>
            <label>Código postal<input name="postalCode" className="op-input" pattern="[0-9]{5}" defaultValue={selected?.postalCode} required /></label>
            <label>Municipio<input name="municipality" className="op-input" defaultValue={selected?.municipality} required /></label>
            <label>Departamento<input name="department" className="op-input" defaultValue={selected?.department} required /></label>
            <label>Usuario de Digifact<input name="username" className="op-input" autoComplete="off" required /></label>
            <label>Contraseña de Digifact<input name="password" className="op-input" type="password" autoComplete="new-password" required /></label>
          </>} />
        {selected && <Button variant="secondary" disabled={busy} onClick={() => void act(`/setup/${branchId}/verify`, "Digifact confirmó las credenciales de pruebas.")}>Verificar con Digifact</Button>}
      </div>
    </section>
    <section className="surface ops-panel">
      <h2>Documentos de prueba</h2>
      <LoadState active={!!query.data} error={query.error} retry={query.refresh}>
        {query.data?.documents.filter((file) => file.branchId === branchId).length ? <ul className="ops-records">
          {query.data.documents.filter((file) => file.branchId === branchId).map((file) => <li className="ops-record" key={file.saleId}>
            <div className="ops-record-main"><strong>Ticket {file.ticket} · {file.recipient}</strong><small>{status[file.state] ?? file.state} · {money(file.totalCents)}</small>
              {file.authorization && <small>{file.authorization}</small>}</div>
            <div className="ops-actions">
              {file.state === "READY" && <Button variant="secondary" disabled={busy} onClick={() => void act(`/documents/${file.saleId}/certify`, "Estado del documento actualizado.")}>Certificar en pruebas</Button>}
              {file.state === "TEST_CERTIFIED" && ["pdf", "xml"].map((format) => <a className="text-action" key={format} href={`${base}/documents/${file.saleId}/artifacts/${format}`}>{format.toUpperCase()}</a>)}
            </div>
          </li>)}</ul> : <p className="ops-state">Prepará el documento desde el ticket de una venta de esta sucursal.</p>}
      </LoadState>
    </section>
  </>;
}

export function BillingPayments({ base }: { base: string }) {
  const query = useRequest<{ payments: { intentId: string; amountCents: number; receivedAt: string }[] }>(`${base}/integrations/billing/live/payments`);
  return <section className="surface ops-panel"><h2>Pagos confirmados de Cuadrevo</h2>
    <LoadState active={!!query.data} error={query.error} retry={query.refresh}>
      {query.data?.payments.length ? <ul className="ops-records">{query.data.payments.map((payment) => <li className="ops-record" key={payment.intentId}>
        <div className="ops-record-main"><strong>{money(payment.amountCents)}</strong><small>{localDateTime(payment.receivedAt)} · {payment.intentId}</small></div>
      </li>)}</ul> : <p className="ops-state">Todavía no hay pagos de Cuadrevo confirmados.</p>}
    </LoadState>
  </section>;
}
