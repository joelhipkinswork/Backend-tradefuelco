import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Logo } from "@/components/logo";
import { Button, Input, T } from "@/components/ui";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/appearance";
import { radius } from "@/lib/theme";

export default function Login() {
  const color = useColors();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      await signIn(await authApi.login(email.trim(), password));
    } catch (e) {
      Alert.alert("Couldn't sign in", (e as Error).message);
      setBusy(false);
    }
  }

  async function forgot() {
    if (!email.trim()) return Alert.alert("Forgot your password?", "Type your email above first, then tap this again.");
    try {
      await authApi.forgot(email.trim());
      Alert.alert("Check your email", "If there's an account for that email, we sent a link to set a new password.");
    } catch (e) {
      Alert.alert("That didn't work", (e as Error).message);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.chrome }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: "space-between" }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 18, paddingTop: 24 }}>
            <Logo light />
            <T weight="wideBlack" size={32} tone="white" style={{ letterSpacing: -1, lineHeight: 38, marginTop: 24 }}>
              Your jobs, leads and customers. In your pocket.
            </T>
            <T size={16} style={{ color: color.chromeMuted }}>Sign in with the account Trade Fuel set up for you.</T>
          </View>
          <View style={{ backgroundColor: color.cream, borderRadius: radius.card, borderTopRightRadius: radius.brandCorner, padding: 20, gap: 14, marginTop: 32 }}>
            <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
              textContentType="username" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} />
            <Input ref={passwordRef} label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password"
              textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
            <Button variant="brand" title="Sign in" loading={busy} disabled={!email.trim() || !password} onPress={submit} />
            <Pressable onPress={forgot} hitSlop={8} style={{ alignSelf: "center", padding: 4 }}>
              <T weight="semibold" size={14} tone="fuel">Forgot password?</T>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
