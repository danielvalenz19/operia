import Link from "next/link";
import { ArrowRight, CircleAlert } from "lucide-react";
import { capturas, capturasSecundarias, hrefArticulo, imagen, porId, type Articulo } from "../../lib/ayuda/contenido";
import { metricas } from "../../lib/ayuda/detalles";
import { Screenshot } from "./visual";

export function secciones(a: Articulo) {
  const items = [["antes", "Antes de empezar"], ["pasos", a.tema === "soluciones" ? "Diagnóstico y consulta" : "Paso a paso"]];
  if (a.captura) items.push(["capturas", "Capturas"]);
  if (a.campos) items.push(["campos", "Diccionario de campos"]);
  if (a.id === "indicadores") items.push(["indicadores", "Lectura de los indicadores"]);
  if (a.ejemplo) items.push(["ejemplo", "Ejemplo práctico"]);
  items.push(["resultado", "Resultado y restricciones"]);
  if (a.estados) items.push(["estados", "Estados y transiciones"]);
  if (a.error) items.push(["errores", "Errores frecuentes"]);
  if (a.relacionados.length) items.push(["relacionados", "Artículos relacionados"]);
  return items;
}

export function CuerpoArticulo({ article: a, print = false, manualIds = [] }: { article: Articulo; print?: boolean; manualIds?: readonly string[] }) {
  const related = print ? a.relacionados.filter((id) => manualIds.includes(id)) : a.relacionados;
  const anchor = (key: string) => print ? a.id + "-" + key : key;
  const shot = (id: string) => {
    const caption = capturas[id] ?? `Vista de ${a.submodulo} en Cuadrevo.`;
    return print
      ? <figure key={id} className="help-figure"><img src={imagen(id)} alt={caption} /><figcaption>{caption} · Datos ficticios</figcaption></figure>
      : <Screenshot key={id} src={imagen(id)} caption={caption} />;
  };
  return <>
    <section id={anchor("antes")}><h2>Antes de empezar</h2>
      <dl className="help-facts">
        <div><dt>Requisitos</dt><dd>{a.requisitos}</dd></div>
        <div><dt>Quién puede hacerlo</dt><dd>{a.roles}</dd></div>
        <div><dt>Ruta</dt><dd>{a.ruta}</dd></div>
      </dl>
    </section>
    <section id={anchor("pasos")}><h2>{a.tema === "soluciones" ? "Diagnóstico y consulta" : "Paso a paso"}</h2>
      {a.tema === "guias" && <ol className="help-flow" aria-label="Flujo del proceso">{a.pasos.map((paso, i) => <li key={paso}><span>{i + 1}</span>{paso.split(/[.,]/)[0]}</li>)}</ol>}
      <ol className="help-steps">{a.pasos.map((paso, i) => <li key={paso}><span aria-hidden>{i + 1}</span><div>{paso}</div></li>)}</ol>
    </section>
    {a.captura && <section id={anchor("capturas")}><h2>Capturas</h2>{[a.captura, ...(capturasSecundarias[a.id] ?? [])].map(shot)}</section>}
    {a.campos && <section id={anchor("campos")}><h2>Diccionario de campos</h2>
      <div className="help-table" tabIndex={print ? undefined : 0} role="region" aria-label="Diccionario de campos">
        <table><thead><tr>{["Campo y descripción", "Tipo", "Obligatorio", "Valores y validaciones", "Ejemplo", "Impacto"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{a.campos.map(([field, description, type, required, validation, example, impact]) => <tr key={field}>
            <th scope="row"><strong>{field}</strong><small>{description}</small></th>
            {[type, required, validation, example, impact].map((cell, i) => <td key={i}>{cell}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
    {a.id === "indicadores" && <section id={anchor("indicadores")}><h2>Lectura de los indicadores</h2><dl className="help-metrics">
      {metricas.map(([title, calculation, source, interpretation, decision]) => <div key={title}>
        <dt>{title}</dt><dd>{calculation} {source} {interpretation} {decision}</dd>
      </div>)}
    </dl></section>}
    {a.ejemplo && <section id={anchor("ejemplo")}><h2>Ejemplo práctico</h2><p>{a.ejemplo}</p></section>}
    <section id={anchor("resultado")}><h2>Resultado y restricciones</h2><p>{a.resultado}</p>
      {a.impacto && <p><strong>Impacto operativo.</strong> {a.impacto}</p>}
    </section>
    {a.estados && <section id={anchor("estados")}><h2>Estados y transiciones</h2><p>{a.estados}</p></section>}
    {a.error && <section id={anchor("errores")}><h2>Errores frecuentes</h2><p className="help-warning"><CircleAlert size={19} aria-hidden /> {a.error}</p></section>}
    {!!related.length && <section className="help-related-section" id={anchor("relacionados")}><h2>Artículos relacionados</h2><ul className="help-related">
      {related.map((id) => <li key={id}>{print
        ? <a href={`#${id}`}>{porId.get(id)?.titulo}</a>
        : <Link href={hrefArticulo(id)}>{porId.get(id)?.titulo}<ArrowRight size={16} aria-hidden /></Link>}
      </li>)}
    </ul></section>}
  </>;
}
