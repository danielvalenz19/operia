import { ArrowRight, Boxes, CalendarClock, CircleAlert, PackageMinus } from "lucide-react";
import type { Report } from "@operia/contracts";
import { money } from "./shared";

const quantity = new Intl.NumberFormat("es-GT");
const day = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });

export function Summary({ data, openStock }: { data: Report; openStock?: () => void }) {
  const payments = [
    { name: "Efectivo en ventas", cents: data.cashSalesCents, tone: "cash" },
    { name: "Tarjeta y transferencia", cents: data.electronicCents, tone: "electronic" },
    { name: "Ventas a crédito", cents: data.creditSalesCents, tone: "credit" },
  ];
  const inventory = [
    { name: "Unidades vendibles", count: data.stockUnits, icon: Boxes, tone: "" },
    { name: "Productos bajo mínimo", count: data.stockLow, icon: PackageMinus, tone: "warning" },
    { name: "Lotes por vencer en 30 días", count: data.expiringLots, icon: CalendarClock, tone: "warning" },
    { name: "Lotes vencidos", count: data.expiredLots, icon: CircleAlert, tone: "danger" },
  ];
  return <div className="summary">
    <section className="surface summary-sales">
      <div className="summary-heading">
        <h2>Ventas netas</h2>
        <span>{day.format(new Date(data.from))}{data.from !== data.to && " – " + day.format(new Date(data.to))}</span>
      </div>
      <div className="sale-total"><strong>{money(data.netCents)}</strong>
        <span>{data.sales === 1 ? "1 venta" : quantity.format(data.sales) + " ventas"}</span>
      </div>
      <div className="summary-heading payment-total"><h3>Ventas antes de devoluciones</h3><strong>{money(data.soldCents)}</strong></div>
      <div className="payment-bar" aria-hidden>
        {payments.filter(item => item.cents > 0).map(item =>
          <span key={item.tone} className={item.tone} style={{ flexGrow: item.cents }} />)}
      </div>
      <dl className="payment-list">
        {payments.map(item => <div key={item.tone}>
          <dt><i className={item.tone} aria-hidden />{item.name}</dt><dd>{money(item.cents)}</dd>
        </div>)}
        <div className="returns"><dt>Devoluciones</dt><dd>{money(data.returnedCents)}</dd></div>
      </dl>
    </section>
    <section className="surface summary-postings">
      <h2>Movimientos y margen</h2>
      <dl>
        <div><dt>Abonos recibidos</dt><dd>{money(data.collectionsCents)}</dd><dd>Pagos de deudas anteriores</dd></div>
        <div><dt>Gastos registrados</dt><dd>{money(data.expensesCents)}</dd><dd>En efectivo {money(data.cashExpensesCents)}</dd></div>
        <div><dt>Recepciones registradas</dt><dd>{money(data.purchaseCents)}</dd><dd>Costo de mercadería recibida</dd></div>
        <div><dt>Margen bruto</dt><dd>{data.grossMarginCents === null ? "Incompleto" : money(data.grossMarginCents)}</dd>
          <dd>{data.uncostedUnits ? `${data.uncostedUnits} unidades sin costo registrado` : "Ventas netas menos costo de venta"}</dd></div>
      </dl>
    </section>
    <section className="surface summary-stock">
      <div className="summary-heading"><h2>Inventario actual</h2>
        {openStock && <button type="button" className="table-link" onClick={openStock}>Ver existencias <ArrowRight size={16} aria-hidden /></button>}
      </div>
      <dl>{inventory.map(({ name, count, icon: Icon, tone }) => <div key={name} data-tone={count ? tone : ""}>
        <dt><Icon size={18} aria-hidden />{name}</dt><dd>{quantity.format(count)}</dd>
      </div>)}</dl>
    </section>
  </div>;
}
