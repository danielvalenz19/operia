import { access, readFile, writeFile } from "node:fs/promises";
import { articulos, capturasSecundarias, porId, manuales, temaDe } from "../apps/web/lib/ayuda/contenido.ts";
import { metricas } from "../apps/web/lib/ayuda/detalles.ts";

const root = new URL("../", import.meta.url);
const publicPath = new URL("apps/web/public/ayuda/", root);
const audit = new URL("docs/ayuda/", root);
const update = process.argv.includes("--write");
const gatePdf = process.argv.includes("--pdf");
if (articulos.length !== porId.size) throw new Error("Hay identificadores duplicados.");

function checkArticle(a) {
  if (!/^[a-z0-9-]+$/.test(a.id) || a.pasos.length < 2 || a.pasos.some((line) => !line.trim())) throw new Error(`Artículo incompleto: ${a.id}`);
  if (!temaDe(a.tema) || !a.titulo || !a.objetivo || !a.roles || !a.ruta || !a.resultado) throw new Error(`Metadatos incompletos: ${a.id}`);
  if (a.campos?.some((row) => row.length !== 7)) throw new Error(`Diccionario inválido: ${a.id}`);
  if (/\boperia\b/iu.test(JSON.stringify(a))) throw new Error(`Marca anterior en contenido público: ${a.id}`);
  for (const id of a.relacionados) if (!porId.has(id)) throw new Error(`Relacionado inválido: ${a.id} → ${id}`);
}
for (const article of articulos) {
  checkArticle(article);
}
const captures = new Set([...articulos.map((a) => a.captura).filter(Boolean), ...Object.values(capturasSecundarias).flat()]);
for (const id of captures) await access(new URL(`capturas/${id}.jpg`, publicPath));
for (const [id, , ids] of manuales) {
  if (!ids.length || ids.some((article) => !porId.has(article))) throw new Error(`Manual vacío o inválido: ${id}`);
  if (gatePdf) {
    const file = await readFile(new URL(`manuales/${id}.pdf`, publicPath));
    if (file.subarray(0, 5).toString() !== "%PDF-") throw new Error(`PDF inválido: ${id}`);
  }
}

const normalize = (value) => value.toLocaleLowerCase("es-GT").normalize("NFD").replace(/\p{Diacritic}/gu, "");
const index = articulos.map((a) => ({
  id: a.id, title: a.titulo, group: temaDe(a.tema)[1], description: a.objetivo,
  index: normalize([Object.values(a).flat(Infinity).join(" "), temaDe(a.tema).join(" "), a.id === "indicadores" ? metricas.flat().join(" ") : ""].join(" ")),
}));
const evidence = JSON.parse(await readFile(new URL("validacion.json", audit), "utf8"));
const taskTopics = new Set(["acceso", "administracion", "inventario", "compras", "ventas", "caja", "clientes", "crm", "analisis", "combustible", "integraciones", "mobile"]);
const rows = articulos.map((a) => {
  const [roles, permission] = a.roles.split(" · ");
  const proof = Object.entries(evidence).filter(([, ids]) => ids.includes(a.id)).map(([test]) => test);
  return [a.id, temaDe(a.tema)[1], a.submodulo, a.titulo, a.objetivo, a.ruta, roles,
    permission ?? "Según el acceso de la tarea", a.requisitos, taskTopics.has(a.tema) ? "Revisada en implementación, con restricciones del artículo" : "Material formativo",
    manuales.filter(([, , ids]) => ids.includes(a.id)).map(([id]) => id).join(", "), a.captura ? `${a.captura}.jpg (vista asociada)` : "Sin vista específica",
    a.campos ? "Procedimiento y diccionario" : "Procedimiento sin diccionario dedicado",
    proof.length ? proof.join(", ") : "Pendiente de validación específica", a.campos ? "Aplica" : "Pendiente si la tarea incluye formulario; consultas y guías pueden carecer de formulario propio"];
});
const columns = ["ID", "Módulo", "Submódulo", "Funcionalidad", "Descripción", "Ruta", "Roles", "Permisos", "Dependencias", "Estado de implementación", "Manual", "Capturas", "Estado documental", "Validación", "Justificación de campos"];
const csv = [columns, ...rows].map((line) => line.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(",")).join("\n") + "\n";

async function ensure(location, content) {
  if (update) await writeFile(location, content);
  else if (await readFile(location, "utf8") !== content) throw new Error(`Archivo generado desactualizado: ${location.pathname}`);
}
await ensure(new URL("indice.json", publicPath), JSON.stringify(index) + "\n");
await ensure(new URL("matriz.csv", audit), csv);
console.log(JSON.stringify({
  articulos: articulos.length, tareas: articulos.filter((a) => taskTopics.has(a.tema)).length,
  manuales: manuales.length, evidenciaRelacionada: rows.filter((r) => r[13] !== "Pendiente de validación específica").length,
  capturasReferenciadas: captures.size,
  diagramas: articulos.filter((a) => a.tema === "guias").length,
}));
