import { useState } from "react";
import { Image, KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiOrigin, authClient } from "../src/auth";
import { Action, Field, styles } from "../src/ui";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (busy || !apiOrigin) return;
    setBusy(true); setError("");
    try {
      if (mfa) {
        const result = await authClient.twoFactor.verifyTotp({ code });
        if (result.error) setError(result.error.message ?? "Código inválido.");
      } else {
        const result = await authClient.signIn.email({ email: email.trim(), password, rememberMe: true });
        if (result.error) setError(result.error.message ?? "Revisá tu correo y contraseña.");
        else if (result.data && "twoFactorRedirect" in result.data && result.data.twoFactorRedirect) setMfa(true);
        if (!result.error) setPassword("");
      }
    } catch { setError("No se pudo conectar con Cuadrevo."); }
    finally { setBusy(false); }
  }

  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { maxWidth: 480, width: "100%", alignSelf: "center", paddingTop: 52 }]}>
        <Image source={require("../assets/logo.png")} accessibilityLabel="Cuadrevo" resizeMode="contain" style={{ width: 184, height: 44 }} />
        <Text style={styles.heading}>{mfa ? "Verificá tu identidad" : "Iniciá sesión"}</Text>
        <View style={styles.card}>
          {mfa ? <Field label="Código de autenticación" keyboardType="numeric" textContentType="oneTimeCode"
            maxLength={6} value={code} onChangeText={setCode} /> : <>
            <Field label="Correo electrónico" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <Field label="Contraseña" autoComplete="current-password" secureTextEntry value={password} onChangeText={setPassword} />
          </>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!apiOrigin && <Text accessibilityRole="alert" style={styles.error}>Configurá la URL HTTPS de Cuadrevo.</Text>}
          <Action label={busy ? "Conectando…" : mfa ? "Verificar" : "Ingresar"} disabled={busy || !apiOrigin || (mfa ? code.length !== 6 : !email || !password)}
            onPress={() => void submit()} />
          {apiOrigin && !mfa && <Action label="Recuperar contraseña en la web" secondary onPress={() => void Linking.openURL(apiOrigin + "/recuperar")} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
