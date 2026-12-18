"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import styles from "./product-video.module.css";

const mobileFilm = "/demo/cuadrevo-720.mp4";

export function ProductVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const cover = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"cover" | "loading" | "watching" | "error">("cover");

  useEffect(() => {
    if (state === "watching") video.current?.focus({ preventScroll: true });
    if (state === "error") cover.current?.focus({ preventScroll: true });
  }, [state]);

  async function play() {
    const player = video.current;
    if (!player) return;
    setState("loading");
    player.src = window.matchMedia("(max-width: 767px)").matches ? mobileFilm : "/demo/cuadrevo-1080.mp4";
    try {
      await player.play();
    } catch (error) {
      setState(error instanceof DOMException && error.name === "AbortError" ? "cover" : "error");
    }
  }

  return <div className={styles.frame}>
    <video
      ref={video}
      width={1920}
      height={1080}
      poster="/demo/cuadrevo-portada.webp"
      muted
      playsInline
      preload="none"
      controls={state === "watching"}
      aria-label="Recorrido por Cuadrevo, sin audio"
      aria-describedby="resumen-video"
      onPlaying={() => setState("watching")}
      onError={() => setState("error")}
    >
      <a href={mobileFilm}>Ver el video de Cuadrevo</a>
    </video>
    {state !== "watching" && (
      <button ref={cover} type="button" className={styles.cover} onClick={play} disabled={state === "loading"}
        aria-describedby="resumen-video">
        {state === "error" && <span role="alert" className={styles.error}>No se pudo reproducir el video.</span>}
        <span className={styles.action}>
          {state === "error" ? <RotateCcw size={18} aria-hidden /> : <Play size={18} fill="currentColor" aria-hidden />}
          {state === "error" ? "Reintentar" : state === "loading" ? "Cargando…" : "Ver video"}
          <span className={styles.time}>1:10</span>
        </span>
      </button>
    )}
    <span id="resumen-video" className={styles.summary}>
      Video sin audio con datos de demostración. Cuadrevo conecta farmacias, gasolineras y tiendas.
      Una venta a crédito de Q95 descuenta una unidad del inventario y actualiza el saldo del cliente
      y las ventas de la sucursal. El recorrido termina con reportes y una sugerencia simulada de Intelligence.
    </span>
  </div>;
}
