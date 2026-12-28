import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ContactButtons } from "@/components/contact";
import { Notes } from "@/components/notes";
import { Button, Card, Chip, Empty, Page, Section, Segments, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { ago, money } from "@/lib/format";
import { leadTone } from "@/lib/tones";
import { LEAD_STATUSES } from "@/lib/types";
import { useWorkspace, useWs } from "@/lib/workspace";
import { useColors } from "@/lib/appearance";

export default function LeadScreen() {
  const color = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const lead = ws.leads.find((l) => l.id === id);
  if (!lead) return <Empty icon="flash-outline" title="Lead not found" text="It may have been removed." />;

  async function makeJob() {
    setBusy(true);
    const res = await run(() => crm<{ id: string }>("POST", `leads/${lead!.id}/job`));
    setBusy(false);
    if (res) router.replace(`/job/${res.id}`);
  }

  return (
    <>
      <Stack.Screen options={{ title: lead.ref }} />
      <Page>
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <T weight="wideBlack" size={21} style={{ flex: 1, letterSpacing: -0.4 }}>{lead.name}</T>
            <Chip label={lead.status} tone={leadTone[lead.status]} />
          </View>
          <T tone="muted">{lead.service}{lead.city ? ` · ${lead.city}` : ""}</T>
          <T size={13} tone="muted">{lead.source} · {ago(lead.createdAt)} ago{lead.value ? ` · worth about ${money(lead.value)}` : ""}</T>
          {!!lead.message && (
            <View style={{ backgroundColor: color.cream, borderRadius: 10, padding: 12, marginTop: 4 }}>
              <T>“{lead.message}”</T>
            </View>
          )}
          <ContactButtons phone={lead.phone} email={lead.email} />
          {!!lead.phone && <T size={13} tone="muted" selectable>{lead.phone}{lead.email ? ` · ${lead.email}` : ""}</T>}
        </Card>

        <Section title="Status">
          <Segments options={LEAD_STATUSES} value={lead.status} onChange={(s) => run(() => crm("PATCH", "leads/status", { ids: [lead.id], status: s }))} />
        </Section>

        {lead.jobId ? (
          <Button title="Open the job" icon="hammer" variant="dark" onPress={() => router.push(`/job/${lead.jobId}`)} />
        ) : (
          <Button title="Turn into a job" icon="hammer" loading={busy} onPress={makeJob} />
        )}

        <Notes notes={lead.notes} onAdd={(text) => run(() => crm("POST", `leads/${lead.id}/notes`, { text }))} />
      </Page>
    </>
  );
}
