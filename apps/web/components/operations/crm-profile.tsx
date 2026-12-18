"use client";

import type { Workspace, Customer } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { LoadState, localDateTime, money, operationsBase, useRequest } from "./shared";

type Activity = { id: string; title: string; kind: string; dueAt: string | null; completedAt: string | null; createdAt: string };
type Profile = { customer: Customer; outstandingCents: number; sales: { id: string; number: string; totalCents: number; returnedCents: number; createdAt: string }[];
  opportunities: { id: string; title: string }[]; activities: Activity[] };
const activityLabels: Record<string, string> = { NOTE: "Nota", CALL: "Llamada", MEETING: "Reunión", TASK: "Tarea" };

export function CrmProfile({ space, id, close }: { space: Workspace; id: string; close: () => void }) {
  const base = `${operationsBase(space)}/crm`;
  const url = `${base}/contacts/${id}`;
  const profile = useRequest<Profile>(url + "/profile");
  return <section className="surface ops-panel" aria-label="Perfil del contacto">
    <div className="fuel-panel-heading"><h2>{profile.data?.customer.name ?? "Perfil del contacto"}</h2><Button variant="secondary" onClick={close}>Cerrar perfil</Button></div>
    <LoadState active={!!profile.data} error={profile.error} retry={profile.refresh}>
      {profile.data && <>
        <p>{[profile.data.customer.phone, profile.data.customer.email].filter(Boolean).join(" · ")}</p>
        <dl className="quote-contact-totals"><dt>Saldo pendiente</dt><dd>{money(profile.data.outstandingCents)}</dd>
          <dt>Oportunidades recientes</dt><dd>{profile.data.opportunities.length}</dd></dl>
        <div className="fuel-panel-heading"><h3>Actividades</h3>
          <ActionForm label="Registrar actividad" onSaved={profile.refresh}
            onSave={(form, operationId) => request(url + "/activities", { id: operationId, kind: form.get("kind"), title: form.get("title"),
              dueAt: form.get("dueAt") ? new Date(String(form.get("dueAt")) + "T17:00:00-06:00").toISOString() : undefined })}
            form={<>
              <label>Tipo<select name="kind" className="op-input">{Object.entries(activityLabels).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label>
              <label>Asunto<textarea name="title" className="op-input" rows={3} maxLength={1000} required /></label>
              <label>Vencimiento en Guatemala<input type="date" name="dueAt" className="op-input" /></label>
            </>} />
        </div>
        {profile.data.activities.length ? <ul className="ops-records">{profile.data.activities.map((activity) => <li className="ops-record" key={activity.id}>
          <div className="ops-record-main"><strong>{activity.title}</strong><small>{activityLabels[activity.kind]} · {localDateTime(activity.createdAt)}
            {activity.dueAt ? ` · Vence ${localDateTime(activity.dueAt)}` : ""}{activity.completedAt ? " · Completada" : ""}</small></div>
          {activity.kind === "TASK" && !activity.completedAt && <ActionForm label="Completar tarea" secondary onSaved={profile.refresh}
            onSave={() => request(`${base}/activities/${activity.id}/complete`, {})} form={<p>{activity.title}</p>} />}
        </li>)}</ul> : <p className="ops-state">Todavía no hay actividades.</p>}
        <h3>Compras recientes</h3>
        {profile.data.sales.length ? <ul className="ops-records">{profile.data.sales.map((sale) => <li className="ops-record" key={sale.id}>
          <div className="ops-record-main"><strong>Ticket {sale.number}</strong><small>{localDateTime(sale.createdAt)}</small></div><strong>{money(sale.totalCents - sale.returnedCents)}</strong>
        </li>)}</ul> : <p className="ops-state">Todavía no hay compras registradas.</p>}
      </>}
    </LoadState>
  </section>;
}
