"use client";

import { useState, type FormEvent } from "react";
import { industries, industryLabels, planOptions, type Onboarding, type PlanVersion } from "@operia/contracts";
import { Skeleton } from "../../components/ui/skeleton";
import { Button } from "../../components/ui/button";
import { money, useRequest } from "../../components/operations/shared";
import { message, request } from "../../lib/api";

const features = {
  COMMERCIAL: "POS, inventario, compras, caja, cobranzas y paneles estándar.",
  CONNECT: "Comercial, paneles personalizados y CRM inicial.",
  INTELLIGENCE: "Connect y análisis asistido de datos de la empresa con cuota.",
} as const;

export function PublicPlans() {
  const plans = useRequest<{ plans: PlanVersion[] }>("/api/v1/plans");
  return <div className="commercial-plans">
    {planOptions.map((plan) => {
      const item = plans.data?.plans.find((record) => record.plan === plan.id);
      return <article key={plan.id}>
        <h3>Cuadrevo {plan.title}</h3>
        {!item && !plans.error ? <Skeleton kind="line" label="Consultando precio…" /> : <p className="commercial-price">{item ? money(item.amountCents) : "Consultá el precio"}{item && <small> / mes</small>}</p>}
        <p>{features[plan.id]}</p>
      </article>;
    })}
    {plans.error && <p className="form-error" role="status">{plans.error}</p>}
  </div>;
}

export function DemoForm({ industry }: { industry?: Onboarding["profile"]["industry"] }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      await request("/api/v1/demo-requests", { name: fields.get("name"), email: fields.get("email"), industry: fields.get("industry"), consent: fields.has("consent") });
      setSent(true);
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }
  if (sent) return <div className="commercial-form" role="status"><h3>Solicitud recibida</h3><p>El equipo de Cuadrevo tiene tu correo para coordinar la demostración.</p></div>;
  return <form className="commercial-form stack-form" onSubmit={submit}>
    <label>Nombre<input className="op-input" name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>
    <label>Correo de contacto<input className="op-input" type="email" name="email" autoComplete="email" maxLength={254} required /></label>
    <label>Tipo de negocio<select className="op-input" name="industry" defaultValue={industry ?? "GENERAL_RETAIL"}>{industries.map((item) =>
      <option value={item} key={item}>{industryLabels[item]}</option>)}</select></label>
    <label className="commercial-consent"><input type="checkbox" name="consent" required />
      <span>Acepto que Cuadrevo use estos datos para responder a mi solicitud.</span></label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <Button disabled={busy}>{busy ? "Enviando…" : "Solicitar demostración"}</Button>
  </form>;
}
