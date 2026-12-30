import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Button, Card, Empty, Input, Page, Section, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { money } from "@/lib/format";
import { sentMessage } from "@/lib/sent";
import { useColors } from "@/lib/appearance";
import { total, type LineItem, type SendResult } from "@/lib/types";
import { useWorkspace, useWs } from "@/lib/workspace";

/** A line as typed: numbers stay text until saved so "1." or "" can be typed. */
interface Draft { id: string; description: string; qty: string; price: string }

const uid = () => `li_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const num = (s: string) => {
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const toDraft = (i: LineItem): Draft => ({ id: i.id, description: i.description, qty: String(i.qty), price: i.price ? String(i.price) : "" });
const blank = (): Draft => ({ id: uid(), description: "", qty: "1", price: "" });

/**
 * New quote for a job (`/quote/new?jobId=…`) or edit a draft quote (`/quote/<id>`).
 * Sent quotes can't be changed here; the dashboard shows their full history.
 */
export default function QuoteScreen() {
  const color = useColors();
  const { id, jobId } = useLocalSearchParams<{ id: string; jobId?: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const existing = id === "new" ? undefined : ws.quotes.find((q) => q.id === id);
  const job = ws.jobs.find((j) => j.id === (existing?.jobId ?? jobId));
  const lastTax = [...ws.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.taxPct ?? 0;

  const [items, setItems] = useState<Draft[]>(() => (existing ? existing.items.map(toDraft) : job ? [{ ...blank(), description: job.title, price: job.value ? String(job.value) : "" }] : [blank()]));
  const [tax, setTax] = useState(String(existing?.taxPct ?? lastTax));
  const [terms, setTerms] = useState(existing?.terms ?? "");
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);

  if (id !== "new" && !existing) return <Empty icon="document-text-outline" title="Quote not found" text="It may have been removed." />;
  if (!job) return <Empty icon="hammer-outline" title="Job not found" text="Open a job first, then make its quote." />;
  if (existing && existing.status !== "Draft")
    return <Empty icon="lock-closed-outline" title={`Quote ${existing.ref} was sent`} text="Sent quotes can't be changed. Make a new one if the price changed." />;

  const customer = ws.customers.find((c) => c.id === job.customerId);
  const prices = ws.priceList.filter((p) => p.service === job.service);
  const rows: LineItem[] = items.filter((i) => i.description.trim()).map((i) => ({ id: i.id, description: i.description.trim(), qty: num(i.qty) || 1, price: num(i.price) }));
  const taxPct = Math.min(20, num(tax));
  const sum = total({ items: rows, taxPct });
  const change = (lineId: string, c: Partial<Draft>) => setItems((xs) => xs.map((x) => (x.id === lineId ? { ...x, ...c } : x)));

  function fillFromPrices() {
    setItems(prices.map((p) => ({ id: uid(), description: p.description, qty: "1", price: String(p.price) })));
  }

  async function save(send: boolean) {
    if (!rows.length) return Alert.alert("Add a line", "Add at least one line with a description.");
    if (send && sum <= 0) return Alert.alert("No price yet", "The total is $0. Add a price before sending.");
    setBusy(send ? "send" : "draft");
    const body = { customerId: job!.customerId, jobId: job!.id, items: rows, taxPct, terms: terms.trim() };
    const saved = await run(() => (existing ? crm<{ id: string }>("PUT", `quotes/${existing.id}`, body) : crm<{ id: string }>("POST", "quotes", body)));
    if (!saved) return setBusy(null);
    if (send) {
      const r = await run(() => crm<SendResult>("POST", `quotes/${saved.id}/send`));
      setBusy(null);
      if (r) Alert.alert(r.emailed ? "Quote sent" : "Quote saved", sentMessage(r, "Quote"));
    } else setBusy(null);
    router.back();
  }

  function remove() {
    if (!existing) return;
    const go = async () => {
      if ((await run(() => crm("DELETE", `quotes/${existing.id}`))) !== null) router.back();
    };
    if (Platform.OS === "web") return window.confirm("Delete this draft quote?") && go();
    Alert.alert("Delete this draft?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: go }]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: existing ? `Quote ${existing.ref}` : "New quote" }} />
      <Page keyboardShouldPersistTaps="handled">
        <Card>
          <T weight="bold" size={16}>{customer?.name ?? "Customer"}</T>
          <T tone="muted" size={13}>{job.ref} · {job.title}</T>
          {!customer?.email && <T size={13} style={{ color: color.amber, marginTop: 6 }}>No email on file, so this quote can be saved but not emailed.</T>}
        </Card>

        <Section
          title="Lines"
          action={prices.length > 0 ? <Button small variant="ghost" icon="list" title="From price list" onPress={fillFromPrices} /> : undefined}
        >
          {items.map((it, n) => (
            <Card key={it.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <T weight="semibold" size={13} tone="muted">Line {n + 1}</T>
                {items.length > 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove line ${n + 1}`} hitSlop={12} onPress={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}>
                    <Ionicons name="trash-outline" size={18} color={color.muted} />
                  </Pressable>
                )}
              </View>
              <Input placeholder="What's the work?" value={it.description} onChangeText={(v) => change(it.id, { description: v })} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ width: 90 }}>
                  <Input label="Qty" keyboardType="decimal-pad" value={it.qty} onChangeText={(v) => change(it.id, { qty: v })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Price each ($)" keyboardType="decimal-pad" placeholder="0" value={it.price} onChangeText={(v) => change(it.id, { price: v })} />
                </View>
              </View>
            </Card>
          ))}
          <Button variant="outline" icon="add" title="Add a line" onPress={() => setItems((xs) => [...xs, blank()])} />
        </Section>

        <Section title="Tax & terms">
          <Card style={{ gap: 12 }}>
            <Input label="Sales tax (%)" keyboardType="decimal-pad" value={tax} onChangeText={setTax} />
            <Input label="Terms (optional)" placeholder="Leave empty to use your usual wording" multiline value={terms} onChangeText={setTerms} />
          </Card>
        </Section>

        <Card style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <T weight="bold">Total{taxPct > 0 ? ` (incl. ${taxPct}% tax)` : ""}</T>
          <T weight="black" size={22} style={{ fontVariant: ["tabular-nums"] }}>{money(sum)}</T>
        </Card>

        <View style={{ gap: 10, marginTop: 4 }}>
          <Button title={customer?.email ? "Save & send to customer" : "Save & send"} icon="send" loading={busy === "send"} disabled={!!busy} onPress={() => save(true)} />
          <Button title="Save as draft" variant="outline" loading={busy === "draft"} disabled={!!busy} onPress={() => save(false)} />
          {existing && <Button title="Delete draft" variant="ghost" icon="trash-outline" disabled={!!busy} onPress={remove} />}
        </View>
      </Page>
    </KeyboardAvoidingView>
  );
}
