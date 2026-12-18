import { useState } from "react";
import { Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { saleInput, type CashOverview, type CatalogPage, type Ticket } from "@operia/contracts";
import { MobileError, operiaRequest } from "./auth";
import { useData } from "./data";
import { Action, Field, money, Status, styles } from "./ui";
import { useScope } from "./workspace";

type Line = { productId: string; variantId: string | null; expectedCents: number; quantity: number; name: string };

export function MobilePos() {
  const { branch, ops, offline } = useScope();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [shiftId, setShiftId] = useState("");
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState("");
  const [ticket, setTicket] = useState<Ticket>();
  const [retryVerified, setRetryVerified] = useState(false);
  const [pending, setPending] = useState<ReturnType<typeof saleInput.parse>>();
  const cash = useData<CashOverview>(branch ? `${ops}/cash?branch=${branch.id}` : undefined);
  const catalog = useData<CatalogPage>(branch ? `${ops}/catalog?${new URLSearchParams({ branch: branch.id, q: search, status: "active" })}` : undefined);
  const registers = cash.data?.registers.filter((entry) => entry.openShiftId) ?? [];
  const shift = registers.find((entry) => entry.openShiftId === shiftId)?.openShiftId ?? registers[0]?.openShiftId;
  const total = lines.reduce((sum, line) => sum + line.quantity * line.expectedCents, 0);

  function add(line: Line) {
    setLines((previous) => {
      const index = previous.findIndex((item) => item.productId === line.productId && item.variantId === line.variantId);
      if (index < 0) return [...previous, line];
      return previous.map((item, n) => n === index ? { ...item, quantity: Math.min(999, item.quantity + 1) } : item);
    });
  }

  async function confirm() {
    if (!branch || !shift || !total || busy || offline || (pending && !retryVerified)) return;
    const body = pending ?? saleInput.safeParse({ id: randomUUID(), branchId: branch.id, shiftId: shift, items: lines,
      payments: [{ method: "CASH", amountCents: total }] }).data;
    if (!body) { setWarning("Revisá los artículos y el total de la venta."); return; }
    // The same operation identifier is retained after an uncertain answer.
    setPending(body); setWarning(""); setBusy(true); setRetryVerified(false);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      setTicket(await operiaRequest(`${ops}/sales`, { body, signal: controller.signal }));
      setLines([]); setPending(undefined); cash.refresh(); catalog.refresh();
    } catch (error) {
      if (error instanceof MobileError && [400, 403, 404, 409].includes(error.status)) {
        setWarning(error.message); setPending(undefined);
      } else setWarning("No se pudo confirmar el resultado de la venta. Consultá el ticket antes de repetir.");
    } finally { clearTimeout(timer); setBusy(false); }
  }

  async function check() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      setTicket(await operiaRequest(`${ops}/sales/${pending.id}`));
      setLines([]); setPending(undefined); setWarning("");
    } catch (error) {
      const missing = error instanceof MobileError && error.status === 404;
      setRetryVerified(missing);
      setWarning(missing ? "La venta aún no figura. Podés repetir la misma solicitud." : "No se pudo verificar el ticket.");
    } finally { setBusy(false); }
  }

  return <>
    {!!warning && <Text style={styles.error} accessibilityRole="alert">{warning}</Text>}
    {ticket ? <View style={styles.card}><Text style={styles.heading}>Ticket {ticket.number}</Text>
      {ticket.items.map((line) => <Text key={line.id} style={styles.text}>{line.quantity} × {line.productName}</Text>)}
      <Text style={styles.amount}>{money(ticket.totalCents)}</Text>
      <Action label="Nueva venta" secondary onPress={() => setTicket(undefined)} />
    </View> : <>
      <Status busy={cash.busy && !cash.data} error={cash.error} retry={cash.refresh}>
        <Text style={styles.heading}>Caja abierta</Text>
        {registers.length ? registers.map((register) => <Action key={register.id} label={register.name} secondary disabled={!!pending}
          selected={register.openShiftId === shift} onPress={() => setShiftId(register.openShiftId!)} />) :
          <Text style={styles.muted}>Abrí una caja de esta sucursal desde Cuadrevo Web.</Text>}
      </Status>
      <Field label="Buscar por SKU o nombre" value={filter} onChangeText={setFilter} onSubmitEditing={() => setSearch(filter)} />
      <Action label="Buscar artículos" secondary onPress={() => setSearch(filter)} />
      <Status busy={catalog.busy && !catalog.data} error={catalog.error} retry={catalog.refresh}>
        {catalog.data?.products.filter((p) => p.active && !p.restricted && !p.trackSerialized).slice(0, 8).map((p) => {
          const variants = p.variants.filter((variant) => variant.active);
          return <View style={styles.card} key={p.id}><Text style={styles.heading}>{p.name}</Text>
            {variants.length ? variants.map((variant) => <Action secondary key={variant.id}
              label={`Agregar ${variant.name} · ${money(variant.priceCents ?? p.priceCents)}`}
              disabled={!!pending || !(variant.priceCents ?? p.priceCents) || variant.available < 1}
              onPress={() => add({ productId: p.id, variantId: variant.id, expectedCents: variant.priceCents ?? p.priceCents, quantity: 1, name: `${p.name} · ${variant.name}` })} />)
              : <Action secondary label={`Agregar · ${money(p.priceCents)}`} disabled={!!pending || !p.priceCents || p.available < 1}
                onPress={() => add({ productId: p.id, variantId: null, expectedCents: p.priceCents, quantity: 1, name: p.name })} />}
          </View>;
        })}
      </Status>
      <View style={styles.card}><Text style={styles.heading}>Carrito</Text>
        {lines.map((item, index) => <View key={item.productId + item.variantId} style={styles.row}>
          <Text style={styles.text}>{item.quantity} × {item.name}</Text>
          <Action secondary disabled={!!pending} label="Quitar" onPress={() => setLines(lines.filter((_, n) => n !== index))} />
        </View>)}
        <Text style={styles.amount}>{money(total)}</Text><Text style={styles.muted}>Cobro en efectivo por el importe exacto.</Text>
        {pending && <Action label="Consultar resultado" secondary disabled={busy || offline} onPress={() => void check()} />}
        <Action disabled={busy || offline || !shift || !total || (!!pending && !retryVerified)} label={pending ? "Repetir la misma solicitud" : "Confirmar venta en efectivo"}
          onPress={() => void confirm()} />
      </View>
    </>}
  </>;
}
