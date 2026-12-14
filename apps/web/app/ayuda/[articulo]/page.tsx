import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { actualizado, articulos, hrefArticulo, porId, temaDe, temas, version } from "../../../lib/ayuda/contenido";
import { CuerpoArticulo, secciones } from "../articulo";
import { Topics } from "../topics";

export function generateStaticParams() { return articulos.map(({ id }) => ({ articulo: id })); }

export async function generateMetadata({ params }: { params: Promise<{ articulo: string }> }) {
  const article = porId.get((await params).articulo);
  return article ? { title: article.titulo, description: article.objetivo } : {};
}

export default async function HelpArticle({ params }: { params: Promise<{ articulo: string }> }) {
  const article = porId.get((await params).articulo);
  if (!article) notFound();
  const list = articulos.filter(({ tema }) => article.tema === tema);
  const index = list.indexOf(article);
  const before = list[index - 1];
  const after = list[index + 1];
  const group = temaDe(article.tema)?.[1];
  return <div className="help-wrap help-reading">
    <aside className="help-sidebar"><Topics><nav aria-label="Temas y artículos">
      {temas.map(([id, title]) => <details key={id} open={id === article.tema || undefined}><summary>{title}</summary>
        <ul>{articulos.filter(({ tema }) => tema === id).map((entry) => <li key={entry.id}>
          <Link href={hrefArticulo(entry.id)} aria-current={entry.id === article.id ? "page" : undefined}>{entry.titulo}</Link>
        </li>)}</ul>
      </details>)}
    </nav></Topics></aside>
    <main id="contenido-ayuda" className="help-article">
      <nav className="help-crumbs" aria-label="Ubicación">
        <Link href="/ayuda">Ayuda</Link><ChevronRight size={14} aria-hidden />
        <Link href={`/ayuda#${article.tema}`}>{group}</Link>
      </nav>
      <h1>{article.titulo}</h1><p className="help-lead">{article.objetivo}</p>
      <p className="help-version">Versión {version} · {actualizado}</p>
      <details className="help-mobile-toc"><summary>En este artículo</summary>
        <ul>{secciones(article).map(([key, name]) => <li key={key}><a href={`#${key}`}>{name}</a></li>)}</ul>
      </details>
      <CuerpoArticulo article={article} />
      {(before || after) && <nav className="help-paging" aria-label="Continuar en el tema">
        {before && <Link href={hrefArticulo(before.id)}><ArrowLeft size={17} aria-hidden /><span><small>Anterior</small>{before.titulo}</span></Link>}
        {after && <Link href={hrefArticulo(after.id)}><span><small>Siguiente</small>{after.titulo}</span><ArrowRight size={17} aria-hidden /></Link>}
      </nav>}
    </main>
    <aside className="help-toc"><nav aria-label="En este artículo"><h2>En este artículo</h2>
      <ul>{secciones(article).map(([key, name]) => <li key={key}><a href={`#${key}`}>{name}</a></li>)}</ul>
    </nav></aside>
  </div>;
}
