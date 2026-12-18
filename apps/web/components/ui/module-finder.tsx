"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X, type LucideIcon } from "lucide-react";

const normalize = (term: string) => term.normalize("NFD").replace(/\p{Mark}/gu, "").toLowerCase().trim();

export function ModuleFinder<T extends string>({ items, navigate }: {
  items: readonly { id: T; title: string; group: string; icon: LucideIcon }[];
  navigate: (id: T) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");
  const [term, setTerm] = useState("");
  const matches = items.filter(item => normalize(item.title).includes(normalize(term)));
  useEffect(() => {
    if (navigator.platform.startsWith("Mac")) setShortcutLabel("⌘ K");
    function shortcut(event: KeyboardEvent) {
      if ((!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== "k" ||
        document.querySelector("dialog[open], [role='listbox']")) return;
      event.preventDefault();
      dialog.current?.showModal();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function choose(id: T) {
    dialog.current?.close();
    navigate(id);
  }
  return <>
    <button type="button" className="find-module" aria-label="Buscar módulo" aria-haspopup="dialog"
      aria-keyshortcuts="Control+k Meta+k" onClick={() => dialog.current?.showModal()}>
      <Search size={17} aria-hidden /><span>Buscar módulo</span><kbd>{shortcutLabel}</kbd>
    </button>
    <dialog ref={dialog} className="finder" aria-label="Buscar módulo" onClose={() => setTerm("")}
      onKeyDown={event => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const targets = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input, li button"));
        const next = targets.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowUp" ? -1 : 1);
        targets[(next + targets.length) % targets.length]?.focus();
      }}>
      <form onSubmit={event => { event.preventDefault(); if (matches[0]) choose(matches[0].id); }}>
        <Search size={20} aria-hidden />
        <input aria-label="Nombre del módulo" autoComplete="off" placeholder="Buscar módulo…" value={term} onChange={e => setTerm(e.target.value)} />
        <button type="button" aria-label="Cerrar búsqueda" onClick={() => dialog.current?.close()}><X size={18} aria-hidden /></button>
      </form>
      {matches.length ? <ul>{matches.map(({ id, title, icon: Icon, group }) => <li key={id}>
        <button type="button" onClick={() => choose(id)}><Icon size={18} aria-hidden />{title}<small>{group}</small></button>
      </li>)}</ul> : <p role="status">No hay coincidencias. Probá con otro nombre.</p>}
    </dialog>
  </>;
}
