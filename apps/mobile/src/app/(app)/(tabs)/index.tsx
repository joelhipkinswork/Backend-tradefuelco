import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mark } from "@/components/logo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Chip, Empty, H1, Page, Row, Section, T, type IconName } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { docTotal, firstName, isToday, money, when } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { radius } from "@/lib/theme";
import { useWorkspace, useWs } from "@/lib/workspace";

/** Like the dashboard's StatCard: label and icon tile on top, the number below. */
function Stat({ icon, value, label, onPress }: { icon: IconName; value: string; label: string; onPress: () => void }) {
  const color = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.line, padding: 12, gap: 8 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: color.surface2, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={15} color={color.muted} />
        </View>
        <View>
          <T weight="bold" size={20} numberOfLines={1} adjustsFontSizeToFit style={{ letterSpacing: -0.4, fontVariant: ["tabular-nums"] }}>{value}</T>
          <T size={12} tone="muted" weight="medium" numberOfLines={1}>{label}</T>
        </View>
      </View>
    </Pressable>
  );
}

export default function Today() {
  const color = useColors();
  const ws = useWs();
  const { reload } = useWorkspace();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const visits = ws.appointments.filter((a) => isToday(a.start) && a.status !== "Completed").sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = ws.appointments.filter((a) => new Date(a.start) > new Date() && !isToday(a.start)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 3);
  const newLeads = ws.leads.filter((l) => l.status === "New");
  const unread = ws.threads.filter((t) => t.unread && !t.spam);
  const unpaid = ws.invoices.filter((i) => i.status === "Sent");
  const owed = unpaid.reduce((s, i) => s + docTotal(i), 0);
  const active = ws.jobs.filter((j) => j.stage === "In progress" || j.stage === "Approved");

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.cream }}>
      <Page refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T size={12} weight="semibold" tone="fuel" numberOfLines={1} style={{ textTransform: "uppercase", letterSpacing: 0.8 }}>{ws.company.name}</T>
            <T weight="medium" size={14} tone="muted">{hello},</T>
            <H1 size={28}>{firstName(user?.name)}</H1>
          </View>
          <Mark size={34} />
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Stat icon="flash" value={String(newLeads.length)} label="New leads" onPress={() => router.push("/leads")} />
          <Stat icon="chatbubbles" value={String(unread.length)} label="Need a reply" onPress={() => router.push("/inbox")} />
          <Stat icon="cash" value={money(Math.round(owed))} label="Owed to you" onPress={() => router.push("/money")} />
        </View>

        <Section title={`Today · ${visits.length} visit${visits.length === 1 ? "" : "s"}`} action={<Button small variant="ghost" icon="calendar" title="Schedule" onPress={() => router.push("/schedule")} />}>
          {visits.length === 0 ? (
            <Card><T tone="muted">Nothing booked for today.</T></Card>
          ) : (
            visits.map((a) => (
              <Card key={a.id}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <T weight="bold" size={16}>{new Date(a.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</T>
                  <Chip label={a.status} tone={a.status === "Confirmed" ? "green" : "amber"} />
                </View>
                <T weight="semibold">{a.customer} · {a.service}</T>
                {!!a.address && <T size={13} tone="muted">{a.address}</T>}
                {!!a.tech && <T size={13} tone="muted">With {a.tech} · {a.durationMin} min</T>}
              </Card>
            ))
          )}
        </Section>

        {newLeads.length > 0 && (
          <Section title="New leads">
            <Card style={{ paddingVertical: 4 }}>
              {newLeads.slice(0, 4).map((l) => (
                <Row key={l.id} icon="person-outline" title={l.name} sub={`${l.service}${l.city ? ` · ${l.city}` : ""} · ${l.source}`} onPress={() => router.push(`/lead/${l.id}`)} />
              ))}
            </Card>
          </Section>
        )}

        {active.length > 0 && (
          <Section title="Jobs on the go">
            <Card style={{ paddingVertical: 4 }}>
              {active.slice(0, 4).map((j) => (
                <Row key={j.id} icon="hammer-outline" title={j.title} sub={`${j.stage}${j.city ? ` · ${j.city}` : ""}`} onPress={() => router.push(`/job/${j.id}`)} />
              ))}
            </Card>
          </Section>
        )}

        {upcoming.length > 0 && (
          <Section title="Coming up">
            <Card style={{ paddingVertical: 4 }}>
              {upcoming.map((a) => (
                <Row key={a.id} icon="calendar-outline" title={`${a.customer} · ${a.service}`} sub={when(a.start)} onPress={() => router.push("/schedule")} />
              ))}
            </Card>
          </Section>
        )}

        {visits.length === 0 && newLeads.length === 0 && active.length === 0 && unread.length === 0 && (
          <Empty icon="sunny-outline" title="All caught up" text="New leads and messages show up here as they come in." />
        )}
      </Page>
    </SafeAreaView>
  );
}
