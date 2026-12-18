import { createContext, useContext, useState, type ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import type { Branch, CapabilityKey, Inventory, Workspace, WorkspaceAccess } from "@operia/contracts";
import { useData } from "./data";
import { Action, color, Status, styles } from "./ui";

type Scope = { space: Workspace; access: WorkspaceAccess; branch: Branch | undefined; ops: string; org: string;
  allowed: (key: CapabilityKey) => boolean; offline: boolean };
const context = createContext<Scope | null>(null);
export function useScope() {
  const value = useContext(context);
  if (!value) throw new Error("La organización no está disponible.");
  return value;
}

export function WorkspaceProvider({ children, signOut }: { children: ReactNode; signOut: () => void }) {
  const list = useData<{ organizations: Workspace[] }>("/api/v1/organizations");
  const [slug, setSlug] = useState("");
  const [selection, setSelection] = useState<{ slug: string; branch: string }>();
  const [menu, setMenu] = useState<"company" | "branch" | null>(null);
  const space = list.data?.organizations.find((entry) => entry.slug === slug) ?? list.data?.organizations[0];
  const org = space ? "/api/v1/organizations/" + encodeURIComponent(space.slug) : "";
  const access = useData<WorkspaceAccess>(space ? org + "/access" : undefined);
  const lots = useData<Pick<Inventory, "branches">>(space && access.data && !access.data.suspended ? org + "/lots" : undefined);
  const branch = lots.data?.branches.find((item) => selection?.slug === space?.slug && item.id === selection?.branch) ?? lots.data?.branches[0];
  const network = useNetInfo();
  const offline = network.isConnected === false || network.isInternetReachable === false;

  if (!space || !access.data) return <View style={[styles.screen, styles.body]}>
    <Text style={styles.title}>Cuadrevo</Text>
    <Status busy={list.busy || access.busy} error={list.error || access.error} retry={space ? access.refresh : list.refresh}>
      <Text style={styles.text}>Tu cuenta aún no tiene una empresa. Ingresá desde la web de Cuadrevo para crearla o aceptar una invitación.</Text>
    </Status>
    <Action label="Cerrar sesión" secondary onPress={signOut} />
  </View>;
  const allowed = (key: CapabilityKey) => access.data!.capabilities.some((cap) => cap.key === key && cap.available && cap.included && cap.enabled);
  return <context.Provider value={{ space, access: access.data, branch, org, ops: org + "/operations", allowed, offline }}>
    <View style={local.scope}>
      <View style={styles.row}><Action label={space.name} secondary onPress={() => setMenu("company")} />
        {branch && <Action label={branch.name} secondary onPress={() => setMenu("branch")} />}</View>
      {offline && <Text accessibilityRole="alert" style={styles.error}>Sin conexión · Las operaciones requieren el servidor.</Text>}
      {lots.error && !access.data.suspended && <Status error={lots.error} retry={lots.refresh} />}
    </View>
    {access.data.suspended ? <View style={styles.body}><Text style={styles.heading}>Empresa suspendida</Text>
      <Action secondary label="Cerrar sesión" onPress={signOut} /></View> : children}
    <Modal visible={menu !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setMenu(null)}>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.body, { paddingTop: 56 }]}>
        <Text style={styles.heading}>{menu === "company" ? "Cambiar empresa" : "Elegir sucursal"}</Text>
        {menu === "company" ? list.data?.organizations.map((item) => <Action secondary selected={item.id === space.id}
          key={item.id} label={item.name} onPress={() => { setSlug(item.slug); setMenu(null); }} />) :
          lots.data?.branches.map((item) => <Action secondary selected={item.id === branch?.id}
            key={item.id} label={item.name} onPress={() => { setSelection({ slug: space.slug, branch: item.id }); setMenu(null); }} />)}
        <Action secondary label="Cerrar" onPress={() => setMenu(null)} />
      </ScrollView>
    </Modal>
  </context.Provider>;
}
const local = StyleSheet.create({ scope: { paddingHorizontal: 16, paddingVertical: 9, backgroundColor: color.paper, gap: 5 } });
