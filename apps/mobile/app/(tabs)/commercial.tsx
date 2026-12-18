import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { opportunityLabels } from "@operia/contracts";
import type { CreditOverview, Customer, Opportunity, Ticket } from "@operia/contracts";
import { useData } from "../../src/data";
import { MobilePos } from "../../src/pos";
import { Action, dateTime, money, Status, styles } from "../../src/ui";
import { useScope } from "../../src/workspace";

type Sale = { id: string; number: string; totalCents: number; createdAt: string; returned: boolean };
export default function Commercial() {
  const { ops, branch, access, allowed } = useScope();
  const [mode, setMode] = useState("Ventas");
  const [sale, setSale] = useState("");
  const modes = [...(allowed("POS") && access.role !== "STOCK_MANAGER" ? ["Ventas", "POS"] : []),
    ...(allowed("CREDIT_MANAGEMENT") && access.role !== "STOCK_MANAGER" ? ["Créditos"] : []),
    ...(access.role === "OWNER" && allowed("CRM") ? ["Clientes", "CRM"] : []),
    ...(access.role === "OWNER" && allowed("QUOTATIONS") ? ["Cotizaciones"] : [])];
  const current = modes.includes(mode) ? mode : modes[0];
  const sales = useData<{ records: Sale[] }>(current === "Ventas" && branch ? `${ops}/sales?branch=${branch.id}` : undefined);
  const ticket = useData<Ticket>(current === "Ventas" && sale && branch ? `${ops}/sales/${sale}` : undefined);
  const credit = useData<CreditOverview>(current === "Créditos" && branch ? `${ops}/credit?branch=${branch.id}` : undefined);
  const customers = useData<{ records: Customer[] }>(current === "Clientes" ? ops + "/crm/customers" : undefined);
  const opportunities = useData<{ records: Opportunity[] }>(current === "CRM" ? ops + "/crm/opportunities" : undefined);
  const quotes = useData<{ quotes: { id: string; state: string; totalCents: number; branchId: string; snapshot: { customerName: string } }[] }>(
    current === "Cotizaciones" ? ops + "/crm/quotes" : undefined);
  const results = current === "Ventas" ? sales : current === "Créditos" ? credit : current === "Clientes" ? customers :
    current === "CRM" ? opportunities : quotes;

  return <ScrollView style={styles.screen} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Comercial</Text>
    <View style={styles.row}>{modes.map((entry) => <Action key={entry} label={entry} secondary selected={entry === current}
      onPress={() => { setMode(entry); setSale(""); }} />)}</View>
    {current === "POS" ? <MobilePos key={ops + branch?.id} /> : <Status busy={results.busy && !results.data} error={results.error} retry={results.refresh}>
      {current === "Ventas" && <>
        {sales.data?.records.map((entry) => <View style={styles.card} key={entry.id}>
          <Text style={styles.heading}>Ticket {entry.number} · {money(entry.totalCents)}</Text>
          <Text style={styles.muted}>{dateTime(entry.createdAt)}{entry.returned ? " · Devuelto" : ""}</Text>
          <Action secondary label={sale === entry.id ? "Cerrar ticket" : "Ver ticket"} onPress={() => setSale(sale === entry.id ? "" : entry.id)} />
          {sale === entry.id && <Status busy={ticket.busy} error={ticket.error} retry={ticket.refresh}>{ticket.data?.items.map((item) =>
            <Text key={item.id} style={styles.text}>{item.quantity} × {item.productName}</Text>)}</Status>}
        </View>)}
        {sales.data?.records.length === 0 && <Text style={styles.muted}>Todavía no hay ventas.</Text>}
      </>}
      {current === "Créditos" && credit.data && <>
        <View style={styles.card}><Text style={styles.muted}>Saldo pendiente</Text><Text style={styles.amount}>{money(credit.data.totalPendingCents)}</Text>
          <Text style={styles.muted}>Vencido {money(credit.data.overdueCents)}</Text></View>
        {credit.data.customers.map((item) => <View style={styles.card} key={item.id}><Text style={styles.heading}>{item.name}</Text>
          <Text style={styles.text}>{money(item.balanceCents)}</Text></View>)}
      </>}
      {current === "Clientes" && customers.data?.records.map((item) => <View style={styles.card} key={item.id}><Text style={styles.heading}>{item.name}</Text>
        <Text style={styles.muted}>{[item.phone, item.email].filter(Boolean).join(" · ") || "Sin datos de contacto registrados"}</Text></View>)}
      {current === "CRM" && opportunities.data?.records.map((item) => <View style={styles.card} key={item.id}><Text style={styles.heading}>{item.title}</Text>
        <Text style={styles.muted}>{item.customer.name} · {opportunityLabels[item.stage]}</Text></View>)}
      {current === "Cotizaciones" && quotes.data?.quotes.filter((quote) => quote.branchId === branch?.id).map((item) =>
        <View style={styles.card} key={item.id}><Text style={styles.heading}>{item.snapshot.customerName}</Text><Text style={styles.amount}>{money(item.totalCents)}</Text></View>)}
    </Status>}
  </ScrollView>;
}
