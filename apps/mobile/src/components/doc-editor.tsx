import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack } from "expo-router";
import { leave } from "@/components/form";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Button, Card, Empty, Input, Page, Section, Segments, T } from "@/components/ui";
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

const DUE = ["On receipt", "7 days", "14 days", "30 days"] as const;
type Due = (typeof DUE)[number];
const dueDate = (d: Due) => new Date(Date.now() + (d === "On receipt" ? 0 : parseInt(d)) * 86_400_000).toISOString();
const dueFrom = (iso: string): Due => {
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  return days <= 1 ? "On receipt" : days <= 9 ? "7 days" : days <= 20 ? "14 days" : "30 days";
};

/**
 * New quote or invoice for a job (`id` "new" + `jobId`), or edit a draft one.
 * Sent ones can't be changed here; the dashboard shows their full history.
 */
export function DocEditor({ kind, id, jobId }: { kind: "quote" | "invoice"; id: string; jobId?: string }) {
  const color = useColors();
  const ws = useWs();
  const { run } = useWorkspace();
  const Kind = kind === "quote" ? "Quote" : "Invoice";
  const docs = kind === "quote" ? ws.quotes : ws.invoices;
  const path = kind === "quote" ? "quotes" : "invoices";
  const existing = id === "new" ? undefined : docs.find((q) => q.id === id);
  const job = ws.jobs.find((j) => j.id === (existing?.jobId ?? jobId));
  const lastTax = [...ws.quotes, ...ws.invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.taxPct ?? 0;
  // A new invoice starts from the job's accepted (or newest) quote, so nothing is typed twice.
  const fromQuote = !existing && kind === "invoice" && job
    ? ws.quotes.filter((q) => q.jobId === job.id).sort((a, b) => Number(b.status === "Accepted") - Number(a.status === "Accepted") || b.createdAt.localeCompare(a.createdAt))[0]
    : undefined;
  const start = existing ?? fromQuote;

  const [items, setItems] = useState<Draft[]>(() => (start ? start.items.map(toDraft) : job ? [{ ...blank(), description: job.title, price: job.value ? String(job.value) : "" }] : [blank()]));
  const [tax, setTax] = useState(String(start?.taxPct ?? lastTax));
  const [terms, setTerms] = useState(existing?.terms ?? "");
  const [due, setDue] = useState<Due>(() => (existing && "due" in existing ? dueFrom(existing.due) : "14 days"));
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);

  if (id !== "new" && !existing) return <Empty icon="document-text-outline" title={`${Kind} not found`} text="It may have been removed." />;
  if (!job) return <Empty icon="hammer-outline" title="Job not found" text={`Open a job first, then make its ${kind}.`} />;
  if (existing && existing.status !== "Draft")
    return <Empty icon="lock-closed-outline" title={`${Kind} ${existing.ref} was sent`} text={`Sent ${kind}s can't be changed. Make a new one if the price changed.`} />;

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
    const body = { customerId: job!.customerId, jobId: job!.id, items: rows, taxPct, terms: terms.trim(), ...(kind === "invoice" && { due: dueDate(due) }) };
    const saved = await run(() => (existing ? crm<{ id: string }>("PUT", `${path}/${existing.id}`, body) : crm<{ id: string }>("POST", path, body)));
    if (!saved) return setBusy(null);
    if (send) {
      const r = await run(() => crm<SendResult>("POST", `${path}/${saved.id}/send`));
      setBusy(null);
      if (r) Alert.alert(r.emailed ? `${Kind} sent` : `${Kind} saved`, sentMessage(r, Kind));
    } else setBusy(null);
    leave(`/job/${job!.id}`);
  }

  function remove() {
    if (!existing) return;
    const go = async () => {
      if ((await run(() => crm("DELETE", `${path}/${existing.id}`))) !== null) leave(`/job/${job!.id}`);
    };
    if (Platform.OS === "web") return window.confirm(`Delete this draft ${kind}?`) && go();
    Alert.alert("Delete this draft?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: go }]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: existing ? `${Kind} ${existing.ref}` : `New ${kind}` }} />
      <Page keyboardShouldPersistTaps="handled">
        <Card>
          <T weight="bold" size={16}>{customer?.name ?? "Customer"}</T>
          <T tone="muted" size={13}>{job.ref} · {job.title}</T>
          {!customer?.email && <T size={13} style={{ color: color.amber, marginTop: 6 }}>No email on file, so this {kind} can be saved but not emailed.</T>}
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

        <Section title={kind === "invoice" ? "Due, tax & terms" : "Tax & terms"}>
          <Card style={{ gap: 12 }}>
            {kind === "invoice" && (
              <View style={{ gap: 6 }}>
                <T size={13} weight="medium" tone="muted">Payment due</T>
                <Segments options={DUE} value={due} onChange={setDue} />
              </View>
            )}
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
