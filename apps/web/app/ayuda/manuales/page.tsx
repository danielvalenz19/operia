import Link from "next/link";
import { Download, BookOpen } from "lucide-react";
import { actualizado, hrefManual, manuales, version } from "../../../lib/ayuda/contenido";

export const metadata = { title: "Manuales PDF" };

export default function Manuales() {
  return <main className="help-wrap help-manuals" id="contenido-ayuda">
    <nav className="help-crumbs" aria-label="Ubicación"><Link href="/ayuda">Ayuda</Link> / Manuales PDF</nav>
    <h1>Manuales descargables</h1>
    <p className="help-lead">Elegí el manual de tu módulo o tipo de negocio. También podés consultar los procedimientos en línea.</p>
    <p className="help-version">Versión {version} · {actualizado}</p>
    <ul>{manuales.map(([id, title, ids]) => <li key={id}>
      <BookOpen size={22} aria-hidden /><div><Link href={hrefManual(id)}>{title}</Link><small>{ids.length} artículos</small></div>
      <a className="help-download" href={`/ayuda/manuales/${id}.pdf`} download aria-label={`Descargar PDF de ${title}`}><Download size={17} aria-hidden /> PDF</a>
    </li>)}</ul>
  </main>;
}
