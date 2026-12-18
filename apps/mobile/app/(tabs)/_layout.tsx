import { Tabs } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { authClient } from "../../src/auth";
import { api, store } from "../../src/data";
import { color, styles } from "../../src/ui";
import { useScope, WorkspaceProvider } from "../../src/workspace";

function Menu() {
  const scope = useScope();
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: color.brand,
    tabBarInactiveTintColor: color.muted, tabBarLabelStyle: { fontSize: 12, fontWeight: "600" } }}>
    <Tabs.Screen name="index" options={{ title: "Inicio" }} />
    <Tabs.Screen name="inventory" options={{ title: "Inventario", href: scope.allowed("INVENTORY") ? "/inventory" : null }} />
    <Tabs.Screen name="commercial" options={{ title: "Comercial", href: scope.access.role !== "STOCK_MANAGER" ? "/commercial" : null }} />
    <Tabs.Screen name="conversations" options={{ title: "Bandeja", href: scope.access.role === "OWNER" && scope.allowed("WHATSAPP") ? "/conversations" : null }} />
    <Tabs.Screen name="more" options={{ title: "Más" }} />
  </Tabs>;
}

export default function Layout() {
  const [signingOut, setSigningOut] = useState(false);
  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try { await authClient.signOut(); store.dispatch(api.util.resetApiState()); }
    finally { setSigningOut(false); }
  };
  return <SafeAreaView style={styles.screen} edges={["top"]}>
    <WorkspaceProvider signOut={() => void signOut()}><Menu /></WorkspaceProvider>
  </SafeAreaView>;
}
