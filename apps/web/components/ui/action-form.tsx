"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./button";
import { message, RequestError } from "../../lib/api";

export function ActionForm({ label, form, onSave, onSaved, onConflict, secondary = false, disabled = false }: {
  label: string;
  form: ReactNode;
  onSave: (data: FormData, operationId: string) => Promise<unknown>;
  onSaved: () => void;
  onConflict?: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const operationId = useRef<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    setError("");
    setBusy(true);
    try {
      await onSave(new FormData(element), operationId.current);
      operationId.current = "";
      element.reset();
      ref.current?.close();
      onSaved();
    } catch (failure) {
      if (failure instanceof RequestError && failure.status === 409) onConflict?.();
      setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : message(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Button variant={secondary ? "secondary" : "primary"} disabled={disabled} onClick={() => {
      operationId.current ||= crypto.randomUUID();
      setError("");
      ref.current?.showModal();
    }}>{label}</Button>
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <div className="dialog-content">
        <h2 id={titleId}>{label}</h2>
        <form className="stack-form action-dialog-form" onSubmit={submit}>
          <fieldset disabled={busy}>{form}</fieldset>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="dialog-actions">
            <Button variant="secondary" type="button" disabled={busy} onClick={() => ref.current?.close()}>Cerrar</Button>
            <Button disabled={busy}>{busy ? "Guardando…" : "Guardar"}</Button>
          </div>
        </form>
      </div>
    </dialog>
  </>;
}
