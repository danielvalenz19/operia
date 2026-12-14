"use client";

import { useRef } from "react";
import { Maximize2, X } from "lucide-react";

export function Screenshot({ src, caption }: { src: string; caption: string }) {
  const viewer = useRef<HTMLDialogElement>(null);
  return <figure className="help-figure">
    <button type="button" className="help-figure-open" onClick={() => viewer.current?.showModal()} aria-label={`Ampliar captura. ${caption}`}>
      <img src={src} alt={caption} loading="lazy" />
      <span><Maximize2 size={15} aria-hidden /> Ampliar</span>
    </button>
    <figcaption>{caption} · Datos ficticios</figcaption>
    <dialog ref={viewer} className="help-viewer" aria-label={caption}>
      <button type="button" onClick={() => viewer.current?.close()} autoFocus><X size={20} aria-hidden /> Cerrar</button>
      <img src={src} alt={caption} />
    </dialog>
  </figure>;
}
