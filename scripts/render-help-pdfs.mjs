import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { manuales } from "../apps/web/lib/ayuda/contenido.ts";

const origin = process.env.HELP_ORIGIN ?? "http://localhost:3000";
// These editions use a slightly more compact scale to keep closing text with its chapter.
const compactEditions = new Set(["general", "seguridad", "ventas", "farmacias"]);
const footer = '<div style="width:100%;font:9px Arial;color:#5d5048;padding:0 15mm;display:flex;justify-content:space-between"><span>Cuadrevo · Centro de Ayuda</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>';
const header = '<div style="width:100%;font:8px Arial;color:#5d5048;padding:0 15mm;text-align:right">Manuales de operación</div>';
const output = new URL("../apps/web/public/ayuda/manuales/", import.meta.url);
await mkdir(output, { recursive: true });
const ids = new Set(process.argv.slice(2));
const selected = manuales.filter(([id]) => !ids.size || ids.has(id));
if (!selected.length || (ids.size && ids.size !== selected.length)) throw new Error("Identificador de manual desconocido.");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 900 } });
  await page.emulateMedia({ media: "print" });
  for (const [id, title, articleIds] of selected) {
    const url = new URL(`/ayuda/manuales/${id}`, origin);
    const response = await page.goto(url.href, { waitUntil: "networkidle" });
    if (!response?.ok()) throw new Error(`Manual inaccesible: ${url}`);
    if (await page.locator(".help-cover h1").innerText() !== title) throw new Error(`Título inesperado: ${title}`);
    if (await page.locator(".help-manual-chapter").count() !== articleIds.length) throw new Error(`Índice incompleto: ${id}`);
    const complete = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0) &&
        Array.from(document.querySelectorAll(".help-manual a[href^='#']")).every((link) => document.getElementById(link.hash.slice(1)));
    });
    if (!complete) throw new Error(`Manual con imagen o enlace faltante: ${id}`);
    await page.pdf({ path: new URL(id + ".pdf", output).pathname, preferCSSPageSize: true, printBackground: true,
      scale: compactEditions.has(id) ? 0.97 : 1, displayHeaderFooter: true, headerTemplate: header, footerTemplate: footer, outline: true, tagged: true,
      margin: { top: "15mm", right: "15mm", bottom: "16mm", left: "15mm" } });
    console.log(id);
  }
} finally {
  await browser.close();
}
