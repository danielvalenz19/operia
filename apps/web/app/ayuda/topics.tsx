"use client";

import { useEffect, useRef } from "react";

export function Topics({ children }: { children: React.ReactNode }) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)");
    const sync = () => { if (panel.current) panel.current.open = !media.matches; };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return <details ref={panel}><summary>Temas y artículos</summary>{children}</details>;
}
