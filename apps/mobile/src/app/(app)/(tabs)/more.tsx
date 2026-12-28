import Constants from "expo-constants";
import { router } from "expo-router";
import { Alert, Linking, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandCard, Button, Card, Page, Row, Section, TabTitle, T } from "@/components/ui";
import { isTeam, useAuth } from "@/lib/auth";
import { docTotal, money } from "@/lib/format";
import { color } from "@/lib/theme";
import { useWorkspace, useWs } from "@/lib/workspace";

export default function More() {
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
            <Row icon="people-outline" title="Customers" sub={`${ws.customers.length} saved`} />
            <Row icon="star-outline" title="Reviews" sub={ws.reviews.length ? `${avg.toFixed(1)} average from ${ws.reviews.length}` : "None yet"} />
            <Row icon="desktop-outline" title="Full dashboard" sub="Marketing, reports, settings and more" onPress={() => Linking.openURL("https://app.tradefuelco.com")} />
          </Card>
        </Section>

        <BrandCard onPress={() => Linking.openURL("tel:+19146706978")}>
          <T weight="bold" size={15}>Questions? Call Joel</T>
          <T size={13}>The person who runs your ads.</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
            <Ionicons name="call" size={16} color={color.ink} />
            <T weight="bold" size={15}>914-670-6978</T>
          </View>
        </BrandCard>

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
