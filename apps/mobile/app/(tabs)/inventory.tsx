import { useRef, useState } from "react";
import { FlatList, Modal, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { CatalogPage, CatalogProduct, Inventory, Lot } from "@operia/contracts";
import { useData } from "../../src/data";
import { Action, color, Field, money, Status, styles } from "../../src/ui";
import { useScope } from "../../src/workspace";

export default function InventoryScreen() {
  const { branch, org, ops, allowed } = useScope();
  const [mode, setMode] = useState<"products" | "lots">("products");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [scanner, setScanner] = useState(false);
  const accepted = useRef(false);
  const [permission, ask] = useCameraPermissions();
  const params = branch ? new URLSearchParams({ branch: branch.id, q: search, page: String(page) }) : undefined;
  const catalog = useData<CatalogPage>(allowed("INVENTORY") && mode === "products" && params ? `${ops}/catalog?${params}` : undefined);
  const lots = useData<Inventory>(allowed("INVENTORY") && mode === "lots" && params ? `${org}/lots?${params}` : undefined);
  const query = mode === "products" ? catalog : lots;
  const records = mode === "products" ? catalog.data?.products ?? [] : lots.data?.lots ?? [];
  const submit = (value: string) => { setText(value); setSearch(value.trim()); setPage(1); };

  if (!allowed("INVENTORY")) return <Text style={styles.body}>Inventario no disponible.</Text>;
  return <>
    <FlatList<CatalogProduct | Lot> style={styles.screen} contentContainerStyle={styles.body} data={records} keyExtractor={(item) => item.id}
      refreshing={query.busy && !!query.data} onRefresh={query.refresh}
      ListHeaderComponent={<View style={styles.stacked}>
        <Text style={styles.title}>Inventario</Text>
        <View style={styles.row}><Action label="Productos" secondary selected={mode === "products"} onPress={() => { setMode("products"); setPage(1); }} />
          <Action label="Lotes" secondary selected={mode === "lots"} onPress={() => { setMode("lots"); setPage(1); }} /></View>
        <Field label="Nombre, SKU o código" value={text} onChangeText={setText} maxLength={100} onSubmitEditing={() => submit(text)} />
        <View style={styles.row}><Action label="Buscar" onPress={() => submit(text)} />
          <Action label="Escanear código" secondary onPress={async () => {
            if (permission?.granted || (await ask()).granted) { accepted.current = false; setScanner(true); }
          }} /></View>
        {permission?.status === "denied" && !scanner && <Text style={styles.muted}>La búsqueda manual sigue disponible.</Text>}
      </View>}
      ListEmptyComponent={<Status busy={query.busy} error={query.error} retry={query.refresh}><Text style={styles.muted}>
        {branch ? "Sin coincidencias." : "Elegí una sucursal."}</Text></Status>}
      ListFooterComponent={query.data && query.data.total > 25 ? <View style={styles.row}>
        <Action label="Anterior" secondary disabled={page <= 1} onPress={() => setPage(page - 1)} />
        <Text style={styles.muted}>Página {page}</Text>
        <Action label="Siguiente" secondary disabled={page * 25 >= query.data.total} onPress={() => setPage(page + 1)} />
      </View> : null}
      renderItem={({ item }) => "sku" in item ? <View style={styles.card}>
        <Text style={styles.heading}>{item.name}</Text>
        <Text style={styles.muted}>{item.sku} · {item.available} disponibles</Text>
        <Text style={styles.text}>{item.priceCents > 0 ? money(item.priceCents) : "Sin precio asignado"}</Text>
        {item.variants.filter((entry) => entry.active).map((entry) => <Text key={entry.id} style={styles.muted}>
          {entry.name} · {entry.available} disponibles</Text>)}
      </View> : <View style={styles.card}>
        <Text style={styles.heading}>{item.product.name}</Text><Text style={styles.muted}>{item.product.sku} · Lote {item.code}</Text>
        <Text style={styles.text}>{item.quantity} unidades · {item.expiresAt?.slice(0, 10) ?? "Sin vencimiento"}</Text>
        <Text style={styles.muted}>{item.quarantined ? "En cuarentena" : item.status === "expired" ? "Vencido" : item.status === "expiring" ? "Por vencer" : "Vigente"}</Text>
      </View>} />
    <Modal visible={scanner} animationType="slide" onRequestClose={() => setScanner(false)}>
      <View style={{ flex: 1, backgroundColor: color.ink, paddingTop: 45 }}>
        {scanner && <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ["ean13","ean8","upc_a","upc_e","code128","qr"] }}
          onBarcodeScanned={({ data }) => {
            if (accepted.current || !data.trim() || data.length > 100) return;
            accepted.current = true; setScanner(false); setMode("products"); submit(data);
          }} />}
        <View style={styles.body}><Action label="Cerrar escáner" secondary onPress={() => setScanner(false)} /></View>
      </View>
    </Modal>
  </>;
}
