import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, LifeBuoy } from "lucide-react";
import { marca } from "../../lib/marca";
import { Search } from "./search";
import "./ayuda.css";

export const metadata: Metadata = {
  title: "Centro de Ayuda",
  description: "Procedimientos, guías de operación y manuales de Cuadrevo.",
};

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return <div className="help">
    <a className="skip" href="#contenido-ayuda">Ir al contenido de ayuda</a>
    <header className="help-header"><div>
      <Link href="/ayuda" className="help-brand">
        <img src={marca.logoInvertido} width="137" height="32" alt="Cuadrevo" />
        <span>Centro de Ayuda</span>
      </Link>
      <nav aria-label="Accesos de ayuda">
        <Link href="/ayuda/manuales">Manuales PDF</Link>
        <Link href="/">Ir a Cuadrevo <ArrowUpRight size={15} aria-hidden /></Link>
      </nav>
    </div></header>
    <div className="help-quick-search"><Search compact /></div>
    {children}
    <footer className="help-footer">
      <div><LifeBuoy size={19} aria-hidden /><Link href="/ayuda/soporte">Cómo contactar a soporte</Link></div>
      <Link href="/ayuda/glosario">Glosario</Link>
    </footer>
  </div>;
}
