import { Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marca } from "../../../../lib/marca";
import { actualizado, manuales, porId, temaDe, version } from "../../../../lib/ayuda/contenido";
import { CuerpoArticulo } from "../../articulo";

export function generateStaticParams() { return manuales.map(([manual]) => ({ manual })); }
export async function generateMetadata({ params }: { params: Promise<{ manual: string }> }) {
  const { manual } = await params;
  return { title: manuales.find(([id]) => id === manual)?.[1] ?? "Manuales" };
}

export default async function Manual({ params }: { params: Promise<{ manual: string }> }) {
  const { manual } = await params;
  const match = manuales.find(([id]) => id === manual);
  if (!match) notFound();
  const [, title, ids] = match;
  const articles = ids.map((id) => porId.get(id)!);
  const email = process.env.CUADREVO_HELP_SUPPORT_EMAIL?.trim();
  const validEmail = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
  return <main id="contenido-ayuda" className="help-manual">
    <nav className="help-manual-navigation" aria-label="Acciones del manual">
      <Link href="/ayuda/manuales">Volver a los manuales</Link>
      <a href={`/ayuda/manuales/${manual}.pdf`} className="help-download" download><Download size={17} aria-hidden /> Descargar PDF</a>
    </nav>
    <header className="help-cover">
      <img src={marca.logo} width="190" height="45" alt="Cuadrevo" />
      <h1>{title}</h1><p>Versión {version} · {actualizado}</p>
      <p>Soporte · {validEmail ? <a href={`mailto:${validEmail}`}>{validEmail}</a> : "Cuadrevo → Administración → Soporte"}</p>
    </header>
    <nav className="help-manual-index" aria-label="Índice del manual"><h2>Contenido</h2><ol>
      {articles.map((article) => <li key={article.id}><a href={`#${article.id}`}>{article.titulo}</a></li>)}
    </ol></nav>
    {articles.map((article) => <article key={article.id} id={article.id} className="help-manual-chapter">
      <header><p>{temaDe(article.tema)?.[1]} / {article.submodulo}</p><h2>{article.titulo}</h2><p>{article.objetivo}</p></header>
      <CuerpoArticulo article={article} print manualIds={ids} />
    </article>)}
  </main>;
}
