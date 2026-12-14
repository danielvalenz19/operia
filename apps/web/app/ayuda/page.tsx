import Link from "next/link";
import { ArrowRight, BookOpen, Boxes, CreditCard, Download, ListChecks, SearchCheck } from "lucide-react";
import { actualizado, articulos, hrefArticulo, temas, version } from "../../lib/ayuda/contenido";
import { Search } from "./search";

const accesos = [
  ["implementar-empresa", "Configurá tu empresa", ListChecks],
  ["ciclo-venta", "Vendé y cerrá caja", CreditCard],
  ["recibir-compra", "Recibí mercadería", Boxes],
  ["ciclo-credito", "Vendé al crédito y cobrá", BookOpen],
] as const;

export default function HelpHome() {
  return <main id="contenido-ayuda" className="help-home">
    <section className="help-hero">
      <div className="help-wrap">
        <div className="help-hero-main">
          <h1>¿En qué te podemos ayudar?</h1>
          <p>Consultá los pasos para preparar tu empresa, operar una sucursal y resolver las dudas del día a día.</p>
          <Search />
        </div>
        <nav className="help-popular" aria-label="Empezá por una tarea">
          <h2>Empezá por una tarea</h2>
          {accesos.map(([id, title, Icon]) => <Link key={id} href={hrefArticulo(id)}><Icon size={19} aria-hidden /><span>{title}</span><ArrowRight size={16} aria-hidden /></Link>)}
        </nav>
      </div>
    </section>
    <section className="help-wrap help-topics">
      <div className="help-section-header"><div><h2>Explorá la documentación</h2><p>Encontrá procedimientos por módulo, industria o rol.</p></div>
        <Link href="/ayuda/manuales"><Download size={18} aria-hidden /> Manuales en PDF</Link>
      </div>
      <div className="help-topic-grid">{temas.map(([id, label, description]) => {
        const links = articulos.filter(({ tema }) => tema === id);
        return <details key={id} id={id} className="help-topic"><summary>
          <span><strong>{label}</strong><small>{description}</small></span><span className="help-count">{links.length}</span>
        </summary><ul>{links.map((article) => <li key={article.id}><Link href={hrefArticulo(article.id)}>{article.titulo}</Link></li>)}</ul></details>;
      })}</div>
    </section>
    <section className="help-wrap help-end"><SearchCheck size={24} aria-hidden /><div><h2>¿Se detuvo una operación?</h2><p>Revisá los pasos de diagnóstico para ventas, acceso, inventario, caja y cartera.</p></div>
      <Link href={hrefArticulo("solucion-venta")}>Solución de problemas <ArrowRight size={16} aria-hidden /></Link>
    </section>
    <p className="help-wrap help-version">Documentación {version} · Actualizada el {actualizado}</p>
  </main>;
}
