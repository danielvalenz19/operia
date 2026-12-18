"use client";

import { CrmProfile } from "./crm-profile";
import { useState } from "react";
import { opportunityLabels, opportunityStages, type Customer, type Opportunity, type Workspace } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm } from "../ui/action-form";
import { Button } from "../ui/button";
import { Header, LoadState, Pager, operationsBase, useRequest } from "./shared";

type Page<T> = { records: T[]; page: number; total: number };

export function CrmScreen({ space }: { space: Workspace }) {
  const base = `${operationsBase(space)}/crm`;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [contactPage, setContactPage] = useState(1);
  const [opportunityPage, setOpportunityPage] = useState(1);
  const [contactId, setContactId] = useState("");
  const [kanban, setKanban] = useState(false);
  const [notice, setNotice] = useState("");
  const contacts = useRequest<Page<Customer>>(`${base}/customers?${new URLSearchParams({ q: query, page: String(contactPage) })}`);
  const opportunities = useRequest<Page<Opportunity>>(`${base}/opportunities?page=${opportunityPage}`);

  return <>
    <Header title="CRM" text="Registrá clientes y da seguimiento a oportunidades comerciales." />
    <p role="status" className="notice">{notice}</p>
    <div className="ops-grid">
      <section className="surface ops-panel" aria-labelledby="crm-customers-title">
        <div className="fuel-panel-heading"><h2 id="crm-customers-title">Contactos</h2>
          <ActionForm label="Crear contacto" onSaved={() => {
            setNotice("Contacto registrado."); setSearch(""); setQuery(""); setContactPage(1); contacts.refresh();
          }} onSave={(form, id) => request(`${base}/customers`, { id, name: form.get("name"), email: form.get("email"), phone: form.get("phone") })}
          form={<>
            <label>Nombre del contacto<input name="name" className="op-input" minLength={2} maxLength={120} required /></label>
            <label>Correo (opcional)<input name="email" className="op-input" type="email" maxLength={254} /></label>
            <label>Teléfono (opcional)<input name="phone" className="op-input" type="tel" maxLength={25} /></label>
          </>} />
        </div>
        <form className="ops-filters ops-section" onSubmit={(event) => {
          event.preventDefault(); setQuery(search.trim()); setContactPage(1);
        }}>
          <label className="ops-field">Buscar contacto<input type="search" className="op-input" maxLength={100}
            placeholder="Nombre, correo o teléfono" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <Button variant="secondary">Buscar</Button>
        </form>
        <LoadState active={!!contacts.data} error={contacts.error} retry={contacts.refresh}>
          {contacts.data && (contacts.data.records.length ? <ul className="ops-records">{contacts.data.records.map((contact) => <li className="ops-record" key={contact.id}>
            <div className="ops-record-main"><strong>{contact.name}</strong>{contact.email && <small>{contact.email}</small>}{contact.phone && <small>{contact.phone}</small>}</div>
            <Button variant="secondary" onClick={() => setContactId(contact.id)}>Ver perfil</Button>
            <ActionForm label="Crear oportunidad" secondary onSaved={() => {
              setNotice("Oportunidad registrada."); setOpportunityPage(1); opportunities.refresh();
            }} onSave={(form, id) => request(`${base}/opportunities`, { id, customerId: contact.id, title: form.get("title") })}
              form={<><p className="muted">{contact.name}</p><label>Asunto<input name="title" className="op-input" minLength={3} maxLength={140} required /></label></>} />
          </li>)}</ul> : <p className="ops-state">{query ? "No hay contactos que coincidan." : "Todavía no hay contactos."}</p>)}
          {contacts.data && <Pager page={contactPage} total={contacts.data.total} change={setContactPage} />}
        </LoadState>
      </section>
      <section className="surface ops-panel" aria-labelledby="crm-opps-title">
        <div className="fuel-panel-heading"><h2 id="crm-opps-title">Oportunidades</h2>
          <Button variant="secondary" aria-pressed={kanban} onClick={() => setKanban(!kanban)}>{kanban ? "Ver lista" : "Ver tablero"}</Button></div>
        <LoadState active={!!opportunities.data} error={opportunities.error} retry={opportunities.refresh}>
          {kanban && opportunities.data && <div className="crm-kanban">{opportunityStages.map((stage) =>
            <section key={stage}><h3>{opportunityLabels[stage]}</h3>
              {opportunities.data!.records.filter((item) => item.stage === stage).map((item) => <div key={item.id} className="crm-card">
                <strong>{item.title}</strong><small>{item.customer.name}</small>
                <ActionForm label="Cambiar etapa" secondary onSaved={opportunities.refresh} onConflict={opportunities.refresh}
                  onSave={(form, id) => request(`${base}/opportunities/stage`, { id, opportunityId: item.id, stage: form.get("stage"), version: item.version })}
                  form={<label>Etapa<select className="op-input" name="stage" defaultValue={item.stage}>
                    {opportunityStages.map((target) => <option key={target} value={target}>{opportunityLabels[target]}</option>)}
                  </select></label>} /></div>)}</section>)}</div>}
          {!kanban && opportunities.data && (opportunities.data.records.length ? <ul className="ops-records">{opportunities.data.records.map((opportunity) => <li className="ops-record" key={opportunity.id}>
            <div className="ops-record-main"><strong>{opportunity.title}</strong><small>{opportunity.customer.name} · {opportunityLabels[opportunity.stage]}</small></div>
            <ActionForm label="Cambiar etapa" secondary onSaved={() => {
              setNotice("Etapa actualizada."); opportunities.refresh();
            }} onConflict={opportunities.refresh}
              onSave={(form, id) => request(`${base}/opportunities/stage`, { id, opportunityId: opportunity.id, version: opportunity.version, stage: form.get("stage") })}
              form={<label>Etapa<select className="op-input" name="stage" key={opportunity.stage} defaultValue={opportunity.stage}>
                {opportunityStages.map((stage) => <option key={stage} value={stage}>{opportunityLabels[stage]}</option>)}
              </select></label>} />
          </li>)}</ul> : <p className="ops-state">Creá la primera oportunidad desde un contacto.</p>)}
          {opportunities.data && <Pager page={opportunityPage} total={opportunities.data.total} change={setOpportunityPage} />}
        </LoadState>
      </section>
    </div>
    {contactId && <CrmProfile space={space} id={contactId} close={() => setContactId("")} />}
  </>;
}
