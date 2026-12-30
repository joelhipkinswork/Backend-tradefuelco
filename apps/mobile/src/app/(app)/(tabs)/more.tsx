import Constants from "expo-constants";
import { router } from "expo-router";
import { Alert, Linking, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandCard, Button, Card, Page, Row, Section, Segments, TabTitle, T } from "@/components/ui";
import { isTeam, useAuth } from "@/lib/auth";
import { docTotal, money } from "@/lib/format";
import { APPEARANCE_MODES, useAppearance, useColors } from "@/lib/appearance";
import { useWorkspace, useWs } from "@/lib/workspace";

const THEME_LABELS = ["System", "Light", "Dark"] as const;

export default function More() {
  const color = useColors();
  const { mode, setMode } = useAppearance();
  const ws = useWs();
  const { companies } = useWorkspace();
  const { user, signOut } = useAuth();
  const owed = ws.invoices.filter((i) => i.status === "Sent").reduce((s, i) => s + docTotal(i), 0);
  const openQuotes = ws.quotes.filter((q) => q.status === "Sent" || q.status === "Viewed").length;
  const avg = ws.reviews.length ? ws.reviews.reduce((s, r) => s + r.rating, 0) / ws.reviews.length : 0;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.cream }}>
      <Page>
        <TabTitle title="More" />
        <Card>
          <T weight="bold" size={17}>{ws.company.name}</T>
          <T size={13} tone="muted">{[ws.company.trade, ws.company.serviceArea].filter(Boolean).join(" · ") || "Your business"}</T>
          {ws.company.isDemo && <T size={13} tone="fuel" weight="semibold">Sample business: changes are saved, but nothing is ever sent.</T>}
          {(isTeam(user) || companies.length > 1) && (
            <Button small variant="outline" icon="swap-horizontal" title="Switch business" onPress={() => router.push("/business")} />
          )}
        </Card>

        <Section title="Money">
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="receipt-outline" title="Quotes & invoices" sub={`${money(Math.round(owed))} owed · ${openQuotes} quote${openQuotes === 1 ? "" : "s"} waiting`} onPress={() => router.push("/money")} />
          </Card>
        </Section>

        <Section title="Your business">
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="calendar-outline" title="Schedule" sub={`${ws.appointments.filter((a) => new Date(a.start) > new Date() && a.status !== "Completed").length} visits coming up`} onPress={() => router.push("/schedule")} />
            <Row icon="people-outline" title="Customers" sub={`${ws.customers.length} saved`} onPress={() => router.push("/customers")} />
            <Row icon="star-outline" title="Reviews" sub={ws.reviews.length ? `${avg.toFixed(1)} average from ${ws.reviews.length}` : "None yet"} />
            <Row icon="desktop-outline" title="Full dashboard" sub="Marketing, reports, settings and more" onPress={() => Linking.openURL("https://app.tradefuelco.com")} />
          </Card>
        </Section>

        <BrandCard onPress={() => Linking.openURL("tel:+19146706978")}>
          <T weight="bold" size={15} tone="onFuel">Questions? Call Joel</T>
          <T size={13} tone="onFuel">The person who runs your ads.</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
            <Ionicons name="call" size={16} color={color.onFuel} />
            <T weight="bold" size={15} tone="onFuel">914-670-6978</T>
          </View>
        </BrandCard>

        <Section title="Appearance">
          <Card>
            <Segments options={THEME_LABELS} value={THEME_LABELS[APPEARANCE_MODES.indexOf(mode)]} onChange={(l) => setMode(APPEARANCE_MODES[THEME_LABELS.indexOf(l)])} />
            <T size={13} tone="muted">{mode === "system" ? "Follows your phone's light or dark setting." : `Always ${mode}, whatever your phone is set to.`}</T>
          </Card>
        </Section>

        <Section title="Account">
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="person-circle-outline" title={user?.name || user?.email || "You"} sub={user?.email} />
            <Row icon="help-buoy-outline" title="Get help" sub="contact@tradefuelco.com" onPress={() => Linking.openURL("mailto:contact@tradefuelco.com")} />
          </Card>
          <Button
            title="Sign out"
            variant="outline"
            icon="log-out-outline"
            onPress={() =>
              Platform.OS === "web"
                ? globalThis.confirm?.("Sign out?") && signOut()
                : Alert.alert("Sign out?", "You'll need your password to sign back in.", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: signOut }])
            }
          />
        </Section>

        <View style={{ alignItems: "center", paddingTop: 8 }}>
          <T size={12} tone="muted">Trade Fuel {Constants.expoConfig?.version ?? ""}</T>
        </View>
      </Page>
    </SafeAreaView>
  );
}
