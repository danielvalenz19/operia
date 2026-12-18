import { ScrollView, Text, View } from "react-native";
import { useScope } from "../../src/workspace";
import { useData } from "../../src/data";
import { money, Status, styles } from "../../src/ui";

type Report = { netCents: number; expiringLots: number; expiredLots: number };
export default function Home() {
  const { space, branch, access, ops, allowed } = useScope();
  const report = useData<Report>(branch && access.role === "OWNER" && allowed("ANALYTICS") ? `${ops}/reports?branch=${branch.id}` : undefined);
  return <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
    <Text style={styles.title}>{space.name}</Text>
    <Text style={styles.muted}>{branch?.name ?? "Elegí una sucursal"}</Text>
    <Status busy={report.busy && !report.data} error={report.error} retry={report.refresh}>
      {report.data ? <>
        <View style={styles.card}><Text style={styles.muted}>Ventas de hoy</Text><Text style={styles.amount}>{money(report.data.netCents)}</Text></View>
        <View style={styles.card}><Text style={styles.heading}>Inventario</Text>
          <Text style={styles.text}>{report.data.expiringLots} lotes por vencer</Text>
          <Text style={styles.text}>{report.data.expiredLots} lotes vencidos</Text></View>
      </> : <View style={styles.card}><Text style={styles.heading}>Operación</Text><Text style={styles.text}>Abrí un módulo de la barra inferior para continuar.</Text></View>}
    </Status>
  </ScrollView>;
}
