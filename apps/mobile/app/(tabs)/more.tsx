import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { authClient } from "../../src/auth";
import { api, store, useData } from "../../src/data";
import { Action, dateTime, Status, styles } from "../../src/ui";
import { useScope } from "../../src/workspace";

export default function More() {
  const { access, allowed, ops } = useScope();
  const [panel, setPanel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const owner = access.role === "OWNER";
  const canReadActivity = !access.branchRestricted && (owner || access.permissions.includes("activity.read"));
  const activity = useData<{ activity: { id: string; title: string; description?: string; createdAt: string }[] }>(
    canReadActivity && panel === "Actividad" ? ops + "/activity" : undefined);
  const arm = useData<{ agent: { state: string; published: number | null } | null; runs: { id: string; state: string }[] }>(
    owner && allowed("ARM") && panel === "ARM" ? ops + "/arm" : undefined);
  const usage = useData<{ used: number; limit: number }>(owner && allowed("AI_INTELLIGENCE") && panel === "Intelligence" ? ops + "/analytics/intelligence" : undefined);

  async function close() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) setError(result.error.message || "No se pudo cerrar la sesión.");
      else store.dispatch(api.util.resetApiState());
    } catch { setError("No se pudo cerrar la sesión. Revisá tu conexión."); }
    finally { setBusy(false); }
  }

  return <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
    <Text style={styles.title}>Más</Text>
    <View style={styles.card}><Text style={styles.heading}>Plan</Text><Text style={styles.text}>{access.plan === "LOCAL_DEMO" ? "Demostración local" : access.plan}</Text></View>
    {canReadActivity && <Action label="Actividad" secondary onPress={() => setPanel(panel === "Actividad" ? "" : "Actividad")} />}
    <Status busy={activity.busy} error={activity.error} retry={activity.refresh}>
      {activity.data?.activity.slice(0, 25).map((entry) => <View key={entry.id} style={styles.card}>
        <Text style={styles.heading}>{entry.title}</Text><Text style={styles.muted}>{dateTime(entry.createdAt)}</Text>
        {!!entry.description && <Text style={styles.text}>{entry.description}</Text>}
      </View>)}
    </Status>
    {owner && allowed("ARM") && <Action label="ARM" secondary onPress={() => setPanel(panel === "ARM" ? "" : "ARM")} />}
    <Status busy={arm.busy} error={arm.error} retry={arm.refresh}>
      {arm.data && <View style={styles.card}><Text style={styles.heading}>ARM</Text>
        <Text style={styles.text}>{arm.data.agent?.state === "ACTIVE" ? `Versión ${arm.data.agent.published} activa` : "Sin versión activa"}</Text>
        <Text style={styles.muted}>{arm.data.runs.length} ejecuciones recientes</Text></View>}
    </Status>
    {owner && allowed("AI_INTELLIGENCE") && <Action label="Intelligence" secondary onPress={() => setPanel(panel === "Intelligence" ? "" : "Intelligence")} />}
    <Status busy={usage.busy} error={usage.error} retry={usage.refresh}>
      {usage.data && <View style={styles.card}><Text style={styles.heading}>Intelligence</Text><Text style={styles.text}>
        {usage.data.used} de {usage.data.limit} consultas mensuales</Text></View>}
    </Status>
    {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
    <Action label={busy ? "Saliendo…" : "Cerrar sesión"} secondary disabled={busy} onPress={() => void close()} />
  </ScrollView>;
}
