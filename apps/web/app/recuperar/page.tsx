"use client";

import { useEffect, useState, type FormEvent } from "react";
import { message, request } from "../../lib/api";
import { Button } from "../../components/ui/button";

export default function PasswordRecovery() {
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [modeReady, setModeReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get("token") ?? "");
    if (params.has("error")) setError("El enlace expiró o ya se usó. Solicitá uno nuevo.");
    setModeReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice("");
    try {
      if (token) {
        if (data.get("newPassword") !== data.get("confirmation")) throw new Error("Las contraseñas deben coincidir.");
        await request("/api/auth/reset-password", { token, newPassword: data.get("newPassword") });
        window.history.replaceState(null, "", "/recuperar");
        setNotice("Contraseña actualizada. Ya podés iniciar sesión.");
      } else {
        await request("/api/auth/request-password-reset", { email: data.get("email"), redirectTo: `${window.location.origin}/recuperar` });
        setNotice("Si el correo pertenece a una cuenta, recibirás un enlace de recuperación.");
      }
    } catch (failure) {
      setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : message(failure));
    } finally { setBusy(false); }
  }

  return <main className="access"><div className="access-brand"><img src="/brand/logos/operia-invertido.svg" alt="Operia" width="132" height="37" /></div>
    <section className="access-panel"><h1>{token ? "Elegí otra contraseña" : "Recuperar contraseña"}</h1>
      <p className="muted">{token ? "Usá por lo menos 10 caracteres." : "Te enviaremos un enlace si tu correo está registrado."}</p>
      {notice ? <p role="status">{notice}</p> : modeReady && <form className="stack-form" onSubmit={submit}>
        {token ? <>
          <label>Nueva contraseña<input className="op-input" type="password" name="newPassword" autoComplete="new-password" minLength={10} required /></label>
          <label>Confirmar contraseña<input className="op-input" type="password" name="confirmation" autoComplete="new-password" minLength={10} required /></label>
        </> : <label>Correo electrónico<input className="op-input" name="email" type="email" autoComplete="email" spellCheck={false} required /></label>}
        {error && <p role="alert" className="form-error">{error}</p>}
        <Button disabled={busy}>{busy ? "Procesando…" : token ? "Cambiar contraseña" : "Enviar enlace"}</Button>
      </form>}
      <a href="/" className="text-button account-help">Volver a iniciar sesión</a>
    </section>
  </main>;
}
