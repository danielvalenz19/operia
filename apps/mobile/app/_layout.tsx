import { AppState, Platform, View } from "react-native";
import { Stack } from "expo-router";
import { Provider } from "react-redux";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useEffect } from "react";
import { authClient } from "../src/auth";
import { api, store } from "../src/data";
import { Status, styles } from "../src/ui";

function SessionRoutes() {
  const session = authClient.useSession();
  const refetch = session.refetch;
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refetch();
      if (state === "background" && Platform.OS !== "web") store.dispatch(api.util.resetApiState());
    });
    return () => subscription.remove();
  }, [refetch]);
  if (session.isPending) return <SafeAreaView style={[styles.screen, styles.body]}><Status busy /></SafeAreaView>;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={!session.data}><Stack.Screen name="sign-in" /></Stack.Protected>
    <Stack.Protected guard={!!session.data}><Stack.Screen name="(tabs)" /></Stack.Protected>
  </Stack>;
}

export default function Layout() {
  return <SafeAreaProvider><Provider store={store}><View style={styles.screen}><SessionRoutes /></View></Provider></SafeAreaProvider>;
}
