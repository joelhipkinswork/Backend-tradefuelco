import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Chip, Empty, Page, Row, Search, Segments, TabTitle, T } from "@/components/ui";
import { money } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { stageTone } from "@/lib/tones";
import { JOB_STAGES, type JobStage } from "@/lib/types";
import { useRefresh } from "@/lib/useRefresh";
import { useWs } from "@/lib/workspace";

type Filter = "Active" | JobStage | "All";
const FILTERS: readonly Filter[] = ["Active", ...JOB_STAGES, "All"];
const ACTIVE: JobStage[] = ["Request", "Qualifying", "Quoted", "Approved", "In progress"];

export default function Jobs() {
  const color = useColors();
  const ws = useWs();
  const refresh = useRefresh();
  const [filter, setFilter] = useState<Filter>("Active");
  const [q, setQ] = useState("");
  const customer = useMemo(() => new Map(ws.customers.map((c) => [c.id, c])), [ws.customers]);

  const counts = useMemo(() => {
    const c: Partial<Record<Filter, number>> = { Active: ws.jobs.filter((j) => ACTIVE.includes(j.stage)).length, All: ws.jobs.length };
    for (const s of JOB_STAGES) c[s] = ws.jobs.filter((j) => j.stage === s).length;
    return c;
  }, [ws.jobs]);

  const needle = q.trim().toLowerCase();
  const rows = ws.jobs
    .filter((j) => (filter === "All" ? true : filter === "Active" ? ACTIVE.includes(j.stage) : j.stage === filter))
    .filter((j) => !needle || [j.title, j.service, j.city, j.address, customer.get(j.customerId)?.name ?? ""].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.createdAt.localeCompare(a.createdAt));

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.cream }}>
      <Page {...refresh}>
        <TabTitle title="Jobs" sub={`${counts.Active} active · ${counts["In progress"] ?? 0} in progress`} right={<Button small icon="add" title="Job" accessibilityLabel="Add a job" onPress={() => router.push("/job/new")} />} />
        <Search value={q} onChangeText={setQ} placeholder="Search job, customer, town" />
        <Segments options={FILTERS} value={filter} onChange={setFilter} counts={counts} />
        {rows.length === 0 ? (
          <Empty icon="hammer-outline" title={needle ? "No matches" : "No jobs here"} text={needle ? "Try a different search." : "Turn a lead into a job and it shows up here."} />
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {rows.map((j, i) => (
              <View key={j.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
                <Row
                  title={`${j.urgent ? "⚡ " : ""}${j.title}`}
                  sub={`${customer.get(j.customerId)?.name ?? "No customer"}${j.city ? ` · ${j.city}` : ""}`}
                  onPress={() => router.push(`/job/${j.id}`)}
                  right={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Chip label={j.stage} tone={stageTone[j.stage]} />
                      {!!j.value && <T size={12} tone="muted">{money(j.value)}</T>}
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
