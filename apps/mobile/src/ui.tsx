import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

export const color = { paper: "#FFF7F0", ink: "#2C221D", muted: "#655148", border: "#F3D8C7",
  brand: "#B63D0D", tint: "#FFE7D7", white: "#FFFFFF", error: "#991B1B" };
export const money = (cents: number) => new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(cents / 100);
export const dateTime = (value: string) => new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Guatemala",
}).format(new Date(value));
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper }, body: { padding: 20, gap: 12 },
  title: { fontSize: 30, color: color.ink, fontWeight: "700" },
  heading: { fontSize: 19, color: color.ink, fontWeight: "700" },
  text: { color: color.ink, fontSize: 16 }, muted: { color: color.muted, fontSize: 14 },
  amount: { color: color.ink, fontSize: 26, fontVariant: ["tabular-nums"], fontWeight: "700" },
  card: { padding: 15, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 14, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  error: { color: color.error, fontSize: 15 }, stacked: { gap: 8 },
  field: { minHeight: 48, borderWidth: 1, borderColor: "#8A6654", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: color.white, color: color.ink, fontSize: 16 },
  button: { minHeight: 48, justifyContent: "center", alignItems: "center", paddingHorizontal: 15, paddingVertical: 9, borderRadius: 8, borderWidth: 1 },
});

export function Action({ label, onPress, secondary, disabled, selected }: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; selected?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { borderColor: secondary ? "#8A6654" : color.brand,
      backgroundColor: selected ? color.tint : secondary ? color.white : color.brand, opacity: disabled ? .45 : pressed ? .75 : 1 }]}>
    <Text style={{ color: secondary || selected ? color.brand : color.white, fontSize: 15, fontWeight: "600", textAlign: "center" }}>{label}</Text>
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.stacked}><Text style={styles.muted}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} {...props} style={[styles.field, props.style]} /></View>;
}

export function Status({ busy, error, retry, children }: { busy?: boolean; error?: string; retry?: () => void; children?: ReactNode }) {
  if (error) return <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text>
    {retry && <Action secondary label="Reintentar" onPress={retry} />}</View>;
  if (busy) return <ActivityIndicator color={color.brand} accessibilityLabel="Cargando" />;
  return children;
}
