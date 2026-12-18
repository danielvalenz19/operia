"use client";

import { useEffect, useState } from "react";
import type { Workspace } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { Header, LoadState, localDateTime, operationsBase, useRequest } from "./shared";

type Conversation = { id: string; phone: string; state: string; assignedTo: string | null; consent: string; consentAt: string | null;
  lastInboundAt: string | null; channel: { displayPhone: string; state: string }; customer: { name: string; active: boolean } };
type Channel = { id: string; displayPhone: string; state: string; phoneNumberId: string };
type Thread = { conversation: Conversation; messages: { id: string; direction: string; state: string; content: string; createdAt: string }[] };
const receipts: Record<string, string> = { RECEIVED: "Recibido", INTERNAL: "Nota interna", ACCEPTED: "Aceptado por Meta",
  SENDING: "En proceso", UNKNOWN: "Pendiente de verificación", SENT: "Enviado", DELIVERED: "Entregado", READ: "Leído", FAILED: "Falló" };

export function WhatsAppScreen({ space }: { space: Workspace }) {
  const root = operationsBase(space) + "/communications/whatsapp";
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState<"OPEN" | "CLOSED" | "ALL">("OPEN");
  const [notice, setNotice] = useState("");
  const inbox = useRequest<{ channels: Channel[]; conversations: Conversation[]; team: { id: string; name: string }[]; actorId: string }>(root);
  const url = selected ? `${root}/conversations/${selected}` : null;
  const thread = useRequest<Thread>(url);
  const current = thread.data?.conversation;
  const refreshInbox = inbox.refresh;
  const refreshThread = thread.refresh;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") { refreshInbox(); refreshThread(); }
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [refreshInbox, refreshThread]);

  const endsAt = current?.lastInboundAt ? new Date(current.lastInboundAt).getTime() + 86_400_000 : null;
  const inWindow = !!endsAt && endsAt > Date.now();
  const canReply = current?.state === "OPEN" && current.customer.active && current.channel.state === "ACTIVE"
    && (!current.assignedTo || current.assignedTo === inbox.data?.actorId) && current.consent === "GRANTED" && inWindow;
  const visible = inbox.data?.conversations.filter((item) => filter === "ALL" || item.state === filter);
  function updated(text: string) { setNotice(text); refreshInbox(); refreshThread(); }

  return <>
    <Header title="WhatsApp" text="Atendé conversaciones desde los números vinculados a esta empresa."
      actions={<Button variant="secondary" onClick={() => { refreshInbox(); refreshThread(); }}>Actualizar bandeja</Button>} />
    {notice && <p role="status" className="notice">{notice}</p>}
    <section className="surface ops-panel">
      <div className="fuel-panel-heading"><h2>Canales vinculados</h2>
        <ActionForm label="Vincular canal" onSaved={() => updated("Meta verificó el número.")}
          onSave={(form) => request(root + "/channels", Object.fromEntries(form))}
          form={<>
            <label>ID de cuenta de WhatsApp Business<input className="op-input" name="wabaId" inputMode="numeric" pattern="[0-9]{5,30}" required /></label>
            <label>ID del número en Meta<input className="op-input" name="phoneNumberId" inputMode="numeric" pattern="[0-9]{5,30}" required /></label>
            <label>Token de acceso de Meta<input className="op-input" name="token" type="password" autoComplete="new-password" required /></label>
          </>} />
      </div>
      <LoadState active={!!inbox.data} error={inbox.error} retry={refreshInbox}>
        {inbox.data?.channels.length ? <ul className="ops-records">{inbox.data.channels.map((channel) => <li key={channel.id} className="ops-record">
          <div className="ops-record-main"><strong>{channel.displayPhone}</strong><small>{channel.state === "ACTIVE" ? "Activo" : "Revocado"}</small></div>
          {channel.state === "ACTIVE" && <ActionForm label="Revocar canal" secondary onSaved={() => updated("Canal revocado.")}
            onSave={() => request(`${root}/channels/${channel.id}/revoke`, {})} form={<p>Confirmá la revocación del canal {channel.displayPhone}.</p>} />}
        </li>)}</ul> : <p className="ops-state">Vinculá un número de Meta para recibir conversaciones.</p>}
      </LoadState>
    </section>
    <div className="whatsapp-layout" data-selected={!!current}>
      <section className="surface ops-panel" aria-label="Conversaciones">
        <h2>Conversaciones</h2>
        <label className="ops-field">Estado<select className="op-input" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
          <option value="OPEN">Abiertas</option><option value="CLOSED">Cerradas</option><option value="ALL">Todas</option></select></label>
        {visible?.length ? <ul className="ops-records">{visible.map((item) => <li key={item.id} className="ops-record">
          <Button variant="secondary" aria-pressed={item.id === selected} onClick={() => { setSelected(item.id); setNotice(""); }}>{item.customer.name}</Button>
        </li>)}</ul> : <p className="ops-state muted">Sin conversaciones en esta vista.</p>}
      </section>
      <section className="surface ops-panel" aria-label="Historial">
        {!selected ? <p className="ops-state">Elegí una conversación para ver el historial.</p> :
          <LoadState active={!!thread.data} error={thread.error} retry={refreshThread}>
            {current && thread.data && <>
              <h2>{current.customer.name}</h2>
              <p className="muted">{current.phone} · {current.channel.displayPhone}</p>
              <p role="status">{inWindow && endsAt ? `Atención abierta hasta ${localDateTime(new Date(endsAt).toISOString())}` : "Ventana de atención cerrada"}</p>
              <ul className="ops-records whatsapp-messages">{thread.data.messages.map((entry) => <li key={entry.id} data-direction={entry.direction}>
                <small>{receipts[entry.state] ?? entry.state} · {localDateTime(entry.createdAt)}</small><p>{entry.content}</p>
              </li>)}</ul>
              <div className="ops-actions">
                <ActionForm key={selected + "-reply"} label="Responder por WhatsApp" disabled={!canReply}
                  onSave={async (form, id) => {
                    const reply = await request<{ state: string }>(url + "/messages", { id, kind: "TEXT", text: form.get("text") });
                    updated(receipts[reply.state] ?? "Respuesta registrada.");
                  }} onSaved={refreshThread}
                  form={<label>Respuesta<textarea className="op-input" name="text" rows={4} maxLength={3500} required /></label>} />
                <ActionForm key={selected + "-note"} label="Agregar nota interna" secondary
                  onSave={(form, id) => request(url + "/messages", { id, kind: "NOTE", text: form.get("text") })}
                  onSaved={() => updated("Nota interna guardada.")}
                  form={<label>Nota<textarea className="op-input" name="text" rows={4} maxLength={3500} required /></label>} />
              </div>
            </>}
          </LoadState>}
      </section>
      {current && <section className="surface ops-panel">
        <h2>Atención</h2>
        <dl className="ops-records">
          <dt>Asignación</dt><dd>{inbox.data?.team.find((user) => user.id === current.assignedTo)?.name ?? "Sin asignar"}</dd>
          <dt>Consentimiento operativo</dt><dd>{current.consent === "GRANTED" ? "Registrado" : current.consent === "REVOKED" ? "Revocado" : "Sin registrar"}</dd>
        </dl>
        <div className="ops-actions">
          <ActionForm key={selected + "-assignment"} label="Asignar conversación" secondary
            onSave={(form) => request(url!, { action: "ASSIGN", userId: form.get("userId") || null })} onSaved={() => updated("Asignación actualizada.")}
            form={<label>Persona responsable<select name="userId" className="op-input" defaultValue={current.assignedTo ?? ""}>
              <option value="">Sin asignar</option>{inbox.data?.team.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>} />
          <ActionForm key={selected + "-consent"} label="Registrar consentimiento" secondary
            onSave={(form) => request(url!, { action: "CONSENT", consent: form.get("consent"), evidence: form.get("evidence") })}
            onSaved={() => updated("Preferencia de contacto actualizada.")}
            form={<><label>Decisión<select className="op-input" name="consent"><option value="GRANTED">Autorizó atención por WhatsApp</option>
              <option value="REVOKED">Revocó la autorización</option></select></label>
              <label>Fuente y evidencia<textarea name="evidence" className="op-input" rows={3} maxLength={1000} required /></label></>} />
          <ActionForm key={selected + current.state} label={current.state === "OPEN" ? "Cerrar conversación" : "Reabrir conversación"} secondary
            onSave={() => request(url!, { action: current.state === "OPEN" ? "CLOSE" : "REOPEN" })} onSaved={() => updated("Estado actualizado.")}
            form={<p>Confirmá el cambio de estado para {current.customer.name}.</p>} />
        </div>
      </section>}
    </div>
  </>;
}
