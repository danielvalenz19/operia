"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ActionForm } from "../../components/ui/action-form";
import { Button } from "../../components/ui/button";
import { Header, LoadState, localDateTime, useRequest } from "../../components/operations/shared";
import { message, request } from "../../lib/api";

type Session = { id: string; expiresAt: string; userAgent: string | null; token: string };
type Account = { user: { name: string; email: string; emailVerified: boolean; twoFactorEnabled: boolean }; session: { id: string } };
type Enrollment = { totpURI: string; backupCodes: string[] };

export default function AccountSecurity() {
  const account = useRequest<Account | null>("/api/auth/get-session");
  const sessions = useRequest<Session[]>(account.data?.user ? "/api/auth/list-sessions" : null);
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [recovery, setRecovery] = useState<string[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const user = account.data?.user;

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { code } = Object.fromEntries(new FormData(event.currentTarget));
    if (!enrollment || busy) return;
    setBusy(true); setError("");
    try {
      await request("/api/auth/two-factor/verify-totp", { code, trustDevice: false });
      setRecovery(enrollment.backupCodes); setEnrollment(undefined); account.refresh(); sessions.refresh();
      setNotice("Autenticación de dos pasos habilitada.");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  return <main className="content">
    <Header title="Seguridad de la cuenta" text="Revisá tu correo, autenticación y sesiones abiertas." actions={<Link className="op-btn op-btn-secondary" href="/">Volver a Cuadrevo</Link>} />
    <LoadState active={account.data !== undefined} retry={account.refresh} error={account.error}>
      {!user ? <p className="ops-state">Iniciá sesión para administrar tu cuenta.</p> : <>
        <section className="surface ops-panel">
          <h2>Cuenta de {user.name}</h2>
          <p className="muted ops-section">{user.email} · {user.emailVerified ? "Correo verificado" : "Verificación pendiente"}</p>
          {!user.emailVerified && <ActionForm label="Reenviar verificación" secondary onSaved={() => setNotice("Se solicitó un enlace de verificación.")}
            onSave={() => request("/api/auth/send-verification-email", { email: user.email, callbackURL: "/cuenta" })}
            form={<p>Enviaremos un enlace al correo de esta cuenta.</p>} />}
          <h2 className="ops-section">Autenticación de dos pasos</h2>
          <p className="muted ops-section">{user.twoFactorEnabled ? "Habilitada" : "Pendiente de configuración"}</p>
          {!enrollment && !user.twoFactorEnabled && <ActionForm label="Configurar autenticación" secondary onSaved={() => setNotice("")}
            onSave={async (form) => setEnrollment(await request("/api/auth/two-factor/enable", { password: form.get("password") }))}
            form={<label>Contraseña actual<input className="op-input" type="password" name="password" autoComplete="current-password" required /></label>} />}
          {enrollment && <form className="stack-form ops-section" onSubmit={verify}>
            <label>Clave para el autenticador<input className="op-input" readOnly value={new URL(enrollment.totpURI).searchParams.get("secret") ?? ""} /></label>
            <label>Código del autenticador<input className="op-input" name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required /></label>
            <div className="ops-actions"><Button disabled={busy}>Confirmar autenticación</Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setEnrollment(undefined)}>Cancelar</Button></div>
          </form>}
          {recovery && <details className="ops-section" open><summary>Códigos de recuperación · Guardalos en un lugar seguro</summary>
            <ul>{recovery.map((item) => <li key={item}><code>{item}</code></li>)}</ul>
            <Button variant="secondary" onClick={() => setRecovery(undefined)}>Ocultar códigos</Button>
          </details>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </section>
        <section className="surface ops-panel ops-section">
          <div className="fuel-panel-heading"><h2>Sesiones activas</h2>
            {(sessions.data?.length ?? 0) > 1 && <ActionForm label="Cerrar otras sesiones" secondary onSaved={sessions.refresh}
              onSave={() => request("/api/auth/revoke-other-sessions", {})} form={<p>Tu sesión actual seguirá abierta.</p>} />}
          </div>
          <LoadState active={!!sessions.data} retry={sessions.refresh} error={sessions.error}>
            {sessions.data?.length ? <ul className="ops-records">{sessions.data.map((session) => <li className="ops-record" key={session.id}>
              <div className="ops-record-main"><strong>{session.id === account.data?.session.id ? "Sesión actual" : "Otra sesión"}</strong>
                <small>Vence {localDateTime(session.expiresAt)}</small><small>{session.userAgent?.slice(0, 120) || "Dispositivo sin identificar"}</small></div>
              {session.id !== account.data?.session.id && <ActionForm label="Cerrar sesión" secondary onSaved={sessions.refresh}
                onSave={() => request("/api/auth/revoke-session", { token: session.token })} form={<p>Se solicitará iniciar sesión nuevamente en ese dispositivo.</p>} />}
            </li>)}</ul> : <p className="ops-state">Sin sesiones activas.</p>}
          </LoadState>
        </section>
      </>}
    </LoadState>
  </main>;
}
