import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useScope } from "../../src/workspace";
import { useData } from "../../src/data";
import { Action, dateTime, Status, styles } from "../../src/ui";

export default function Conversations() {
  const { ops, allowed, access } = useScope();
  const [selected, setSelected] = useState<{ ops: string; id: string }>();
  const enabled = access.role === "OWNER" && allowed("WHATSAPP");
  const endpoint = enabled ? ops + "/communications/whatsapp" : undefined;
  const inbox = useData<{ conversations: { id: string; state: string; customer: { name: string } }[] }>(endpoint);
  const thread = useData<{ messages: { id: string; direction: string; content: string; createdAt: string }[] }>(
    endpoint && selected?.ops === ops ? endpoint + "/conversations/" + selected.id : undefined);
  return <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
    <Text style={styles.title}>Bandeja</Text>
    <Status busy={inbox.busy && !inbox.data} error={inbox.error} retry={inbox.refresh}>
      {!enabled ? <Text style={styles.muted}>Bandeja no disponible.</Text> : !inbox.data?.conversations.length ?
        <Text style={styles.muted}>Aún no hay conversaciones.</Text> : inbox.data.conversations.map((entry) =>
          <Action key={entry.id} label={entry.customer.name} secondary selected={selected?.ops === ops && selected.id === entry.id}
            onPress={() => setSelected({ ops, id: entry.id })} />)}
    </Status>
    <Status busy={thread.busy && !thread.data} error={thread.error} retry={thread.refresh}>
      {thread.data?.messages.map((message) => <View style={styles.card} key={message.id}>
        <Text style={styles.muted}>{message.direction === "NOTE" ? "Nota interna" : message.direction === "OUTBOUND" ? "Respuesta" : "Cliente"} · {dateTime(message.createdAt)}</Text>
        <Text style={styles.text}>{message.content}</Text>
      </View>)}
    </Status>
  </ScrollView>;
}
