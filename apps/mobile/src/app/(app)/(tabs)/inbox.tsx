import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, Chip, Empty, Page, Row, Segments, TabTitle, T } from "@/components/ui";
import { ago } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { useRefresh } from "@/lib/useRefresh";
import { useWs } from "@/lib/workspace";

const FILTERS = ["All", "Unread", "Spam"] as const;
type Filter = (typeof FILTERS)[number];

export default function Inbox() {
  const color = useColors();
  const ws = useWs();
  const refresh = useRefresh();
  const [filter, setFilter] = useState<Filter>("All");
  const last = (t: (typeof ws.threads)[number]) => t.messages[t.messages.length - 1];
  const rows = ws.threads
    .filter((t) => (filter === "Spam" ? t.spam : !t.spam && (filter === "All" || t.unread)))
    .sort((a, b) => (last(b)?.at ?? b.createdAt).localeCompare(last(a)?.at ?? a.createdAt));
  const unread = ws.threads.filter((t) => t.unread && !t.spam).length;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.cream }}>
      <Page {...refresh}>
        <TabTitle title="Inbox" sub={unread ? `${unread} need a reply` : "All replied"} />
        <Segments options={FILTERS} value={filter} onChange={setFilter} />
        {rows.length === 0 ? (
          <Empty icon="chatbubbles-outline" title="Nothing here" text="Missed calls, texts and web form messages show up here." />
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {rows.map((t, i) => {
              const m = last(t);
              return (
                <View key={t.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
                  <Row
                    icon={t.kind === "Missed call" ? "call-outline" : t.kind === "Web form" ? "globe-outline" : "chatbubble-outline"}
                    title={`${t.unread ? "● " : ""}${t.name || t.phone}`}
                    sub={m ? `${m.from === "you" ? "You: " : m.from === "assistant" ? "Auto-reply: " : ""}${m.text}` : t.kind}
                    onPress={() => router.push(`/thread/${t.id}`)}
                    right={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <T size={12} tone="muted">{ago(m?.at ?? t.createdAt)}</T>
                        {t.unread && <Chip label="New" tone="fuel" />}
                      </View>
                    }
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Page>
    </SafeAreaView>
  );
}
