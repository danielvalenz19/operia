import { marca } from "../../lib/marca";
import { Logo } from "../../components/ui/brand";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DemoForm, PublicPlans } from "./public-forms";
import { ProductVideo } from "./product-video";
import { sectors } from "./sectors";

export function CommercialPage({ sector }: { sector?: (typeof sectors)[number] }) {
  return <div className={sector ? "commercial" : "commercial commercial-home"}>
    <a className="skip" href="#contenido-comercial">Ir al contenido</a>
    <header className="commercial-header">
      <Link href="/comercial"><Logo /></Link>
      <nav aria-label="Comercial"><a href="#industrias">Industrias</a><a href="#planes">Planes</a><a href="/">Ingresar</a></nav>
    </header>
    <main id="contenido-comercial">
      <section className="commercial-hero">
        <div className="commercial-hero-copy">
          <h1>{sector?.heading ?? marca.descripcion}</h1>
          <p>{sector?.details ?? "Registrá cada venta, revisá qué productos quedan y mirá cuánto te deben en cada sucursal."}</p>
          <div className="commercial-cta"><a className="op-btn op-btn-primary" href="/?registro=1">Crear cuenta <ArrowRight size={17} aria-hidden /></a>
            <a className="op-btn op-btn-secondary" href="#demo">Solicitar demo</a></div>
        </div>
        {sector ? <figure className="commercial-product">
          <img src="/demo/inicio-cuadrevo.png" width={1440} height={900} alt="Ventas, cobros y existencias de una farmacia en Cuadrevo" />
          <figcaption>Farmacia Brisa Demo · Datos ficticios de demostración</figcaption>
        </figure> : <ProductVideo />}
      </section>
      <section className="commercial-section" id="industrias">
        <h2>La operación de tu negocio</h2>
        <div className="commercial-industry">{sectors.map((item) => <Link href={`/comercial/${item.slug}`} key={item.slug} aria-current={item.slug === sector?.slug ? "page" : undefined}>
          <strong>{item.title}</strong><span>{item.heading}</span><ArrowRight size={17} aria-hidden />
        </Link>)}</div>
      </section>
      <section className="commercial-section commercial-benefits">
        <h2>De la compra al cierre de caja</h2>
        <div><h3>Vender con existencias actualizadas</h3><p>Recibí compras, registrá lotes y variantes y consultá el stock por sucursal desde el POS.</p></div>
        <div><h3>Cobrar y dar seguimiento al crédito</h3><p>Consultá vencimientos, registrá abonos y revisá el estado de cuenta sin sumar el cobro como una venta nueva.</p></div>
        <div><h3>Entender el resultado de la operación</h3><p>Compará períodos y revisá ventas, costos registrados, cartera y stock. Intelligence interpreta los resúmenes disponibles cuando se configura el proveedor.</p></div>
      </section>
      <section className="commercial-section" id="planes">
        <h2>Planes para tu empresa</h2>
        <PublicPlans />
        <p className="commercial-note">Implementación asistida opcional por Q4,500, pago único. FEL certificado, WhatsApp y ARM están pendientes de disponibilidad comercial.</p>
      </section>
      <section className="commercial-section commercial-benefits" id="preguntas">
        <h2>Preguntas frecuentes</h2>
        <div className="commercial-questions">
          <details><summary>¿Puedo operar varias empresas con una cuenta?</summary><p>Sí. Podés cambiar de espacio y acceder a las sucursales que tu rol tenga asignadas.</p></details>
          <details><summary>¿Cuándo comienza un cobro?</summary><p>Seleccionar un plan guarda una preferencia. La contratación requiere una confirmación de pago por el proveedor habilitado.</p></details>
          <details><summary>¿Los comprobantes incluyen FEL certificado?</summary><p>Cuadrevo genera comprobantes internos y prepara el perfil fiscal. La certificación está pendiente.</p></details>
        </div>
      </section>
      <section className="commercial-section commercial-demo" id="demo">
        <div><h2>Probá el recorrido de tu negocio</h2><p>Coordiná una demostración de ventas, inventario y cobros para tu tipo de operación.</p></div>
        <DemoForm industry={sector?.id} />
      </section>
    </main>
    <footer className="commercial-footer" id="privacidad">
      <Link href="/ayuda">Centro de Ayuda</Link>
      <Link href="/comercial"><Logo /></Link>
      <p>Guatemala · Precios en GTQ. Los datos del formulario se registran para que el equipo responda a la solicitud de demostración.</p>
      <a href="#demo">Contacto</a>
    </footer>
  </div>;
}
