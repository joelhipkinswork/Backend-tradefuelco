import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Chip, Empty, Page, Row, Search, Segments, TabTitle, T } from "@/components/ui";
import { ago, money } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { leadTone } from "@/lib/tones";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/types";
import { useRefresh } from "@/lib/useRefresh";
import { useWs } from "@/lib/workspace";

type Filter = "Open" | LeadStatus | "All";
const FILTERS: readonly Filter[] = ["Open", ...LEAD_STATUSES, "All"];
const OPEN: LeadStatus[] = ["New", "Contacted", "Qualified"];

export default function Leads() {
  const color = useColors();
  const ws = useWs();
  const refresh = useRefresh();
  const [filter, setFilter] = useState<Filter>("Open");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const c: Partial<Record<Filter, number>> = { Open: ws.leads.filter((l) => OPEN.includes(l.status)).length, All: ws.leads.length };
    for (const s of LEAD_STATUSES) c[s] = ws.leads.filter((l) => l.status === s).length;
    return c;
  }, [ws.leads]);

  const needle = q.trim().toLowerCase();
  const rows = ws.leads
    .filter((l) => (filter === "All" ? true : filter === "Open" ? OPEN.includes(l.status) : l.status === filter))
    .filter((l) => !needle || [l.name, l.phone, l.email, l.city, l.service].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.cream }}>
      <Page {...refresh}>
        <TabTitle title="Leads" sub={`${counts.New ?? 0} new · ${counts.Open} open`} right={<Button small icon="add" title="Lead" accessibilityLabel="Add a lead" onPress={() => router.push("/lead/new")} />} />
        <Search value={q} onChangeText={setQ} placeholder="Search name, phone, town" />
        <Segments options={FILTERS} value={filter} onChange={setFilter} counts={counts} />
        {rows.length === 0 ? (
          <Empty icon="flash-outline" title={needle ? "No matches" : "No leads here"} text={needle ? "Try a different search." : "Leads from your ads, site and calls land here."} />
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {rows.map((l, i) => (
              <View key={l.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
                <Row
                  title={l.name}
                  sub={`${l.service}${l.city ? ` · ${l.city}` : ""} · ${l.source}`}
                  onPress={() => router.push(`/lead/${l.id}`)}
                  right={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Chip label={l.status} tone={leadTone[l.status]} />
                      <T size={12} tone="muted">{l.value ? `${money(l.value)} · ` : ""}{ago(l.createdAt)}</T>
                    </View>
                  }
                />
              </View>
            ))}
          </Card>
        )}
      </Page>
    </SafeAreaView>
  );
}
