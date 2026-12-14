"use client";

import { useEffect, useRef, useState } from "react";
import { Search as SearchIcon, ArrowUpRight } from "lucide-react";

type Result = { id: string; title: string; group: string; description: string; index: string };
let pendingIndex: Promise<Result[]> | undefined;
function loadIndex() {
  pendingIndex ??= fetch("/ayuda/indice.json").then(async (response) => {
    if (!response.ok) throw new Error("No se pudo cargar el índice de ayuda.");
    return await response.json() as Result[];
  }).catch((error: unknown) => { pendingIndex = undefined; throw error; });
  return pendingIndex;
}
const normalize = (value: string) => value.toLocaleLowerCase("es-GT").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function Search({ compact = false }: { compact?: boolean }) {
  const [term, setTerm] = useState("");
  const [data, setData] = useState<Result[]>();
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  function load() {
    setError(false);
    void loadIndex().then(setData, () => setError(true));
  }
  useEffect(() => {
    if (compact) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === "/" && !(event.target instanceof HTMLElement && event.target.closest("input,textarea,select,[contenteditable]"))) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [compact]);

  const words = normalize(term.trim()).split(/[^\p{Letter}\p{Number}]+/u).filter(Boolean);
  const matches = words.length ? (data ?? []).filter((row) => words.every((word) => row.index.includes(word)))
    .map((row) => ({ ...row, score: words.reduce((sum, word) => sum + (normalize(row.title).includes(word) ? 3 : 0), 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 10) : [];

  return <search className="help-search" aria-label={compact ? "Búsqueda en la barra" : "Buscar en la documentación"}>
    <label><SearchIcon size={21} aria-hidden />
      <input ref={input} type="search" aria-label="Buscar en la ayuda" placeholder={compact ? "Buscá en la ayuda" : "Buscá una tarea, un módulo o un problema"}
        value={term} onFocus={() => { if (!data) load(); }} onChange={(event) => setTerm(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.preventDefault(); setTerm(""); }
          if (event.key === "ArrowDown") { event.preventDefault(); results.current?.querySelector("a")?.focus(); }
          if (event.key === "Enter" && matches.length) window.location.assign("/ayuda/" + matches[0].id);
        }} />
      {!compact && <kbd aria-hidden>/</kbd>}
    </label>
    {!!words.length && <div className="help-search-results" onKeyDown={(event) => {
      if (event.key === "Escape") { setTerm(""); input.current?.focus(); }
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const links = Array.from(results.current?.querySelectorAll("a") ?? []);
      const next = links.indexOf(document.activeElement as HTMLAnchorElement) + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0) input.current?.focus(); else links[next]?.focus();
    }}>
      <p role="status">{error ? "No se pudo cargar el índice." : !data ? "Cargando índice…" : matches.length ? `${matches.length} resultados mostrados` : "No encontramos resultados. Probá con otro término."}</p>
      {error && <button type="button" onClick={load}>Reintentar búsqueda</button>}
      <ul ref={results}>{matches.map((row) => <li key={row.id}><a href={"/ayuda/" + row.id}>
        <span><strong>{row.title}</strong><small>{row.group} · {row.description}</small></span><ArrowUpRight size={16} aria-hidden />
      </a></li>)}</ul>
    </div>}
  </search>;
}
