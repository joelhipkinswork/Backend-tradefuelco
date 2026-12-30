import { router } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Card, Chip, Empty, Page, Row, Segments, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { docTotal, money, when } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { invoiceLabel, invoiceTone, quoteTone } from "@/lib/tones";
import type { Invoice, PayMethod, Quote, SendResult } from "@/lib/types";
import { useRefresh } from "@/lib/useRefresh";
import { useWorkspace, useWs } from "@/lib/workspace";

const TABS = ["Invoices", "Quotes"] as const;

function sent(r: SendResult | null, what: string) {
  if (!r) return;
  const msg = r.emailed
    ? `${what} emailed to the customer.`
    : r.reason === "no-email" ? "This customer has no email, so nothing was sent."
    : r.reason === "sample" ? "The sample business never sends real emails."
    : r.reason === "not-set-up" ? "Email isn't set up on Trade Fuel yet, so nothing was sent."
    : "The email didn't go out. Try again later.";
  Alert.alert(r.emailed ? "Sent" : "Not sent", msg);
}

export default function Money() {
  const color = useColors();
  const ws = useWs();
  const { run } = useWorkspace();
  const refresh = useRefresh();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Invoices");
  const name = (customerId: string) => ws.customers.find((c) => c.id === customerId)?.name ?? "Customer";

  function invoiceMenu(i: Invoice) {
    const actions = [];
    if (i.status === "Draft") actions.push({ text: "Edit", onPress: () => router.push({ pathname: "/invoice/[id]", params: { id: i.id } }) });
    if (i.status === "Draft") actions.push({ text: "Send to customer", onPress: async () => sent(await run(() => crm<SendResult>("POST", `invoices/${i.id}/send`)), "Invoice") });
    if (i.status === "Sent") {
      actions.push({ text: "Send a reminder", onPress: async () => sent(await run(() => crm<SendResult>("POST", `invoices/${i.id}/remind`)), "Reminder") });
      for (const [method, label] of [["Cash", "Paid in cash"], ["Check", "Paid by check"]] as [PayMethod, string][])
        actions.push({ text: label, onPress: () => run(() => crm("POST", `invoices/${i.id}/paid`, { method })) });
    }
    if (i.jobId) actions.push({ text: "Open the job", onPress: () => router.push(`/job/${i.jobId}`) });
    Alert.alert(`Invoice ${i.ref}`, `${name(i.customerId)} · ${money(docTotal(i))}`, [...actions, { text: "Close", style: "cancel" as const }]);
  }

  function quoteMenu(q: Quote) {
    const actions = [];
    if (q.status === "Draft") actions.push({ text: "Edit", onPress: () => router.push({ pathname: "/quote/[id]", params: { id: q.id } }) });
    if (q.status === "Draft") actions.push({ text: "Send to customer", onPress: async () => sent(await run(() => crm<SendResult>("POST", `quotes/${q.id}/send`)), "Quote") });
    if (q.status === "Accepted" && !ws.invoices.some((i) => i.quoteId === q.id))
      actions.push({ text: "Turn into an invoice", onPress: () => run(() => crm("POST", `quotes/${q.id}/invoice`)) });
    if (q.jobId) actions.push({ text: "Open the job", onPress: () => router.push(`/job/${q.jobId}`) });
    Alert.alert(`Quote ${q.ref}`, `${name(q.customerId)} · ${money(docTotal(q))}`, [...actions, { text: "Close", style: "cancel" as const }]);
  }

  const invoices = [...ws.invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const quotes = [...ws.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const owed = ws.invoices.filter((i) => i.status === "Sent").reduce((s, i) => s + docTotal(i), 0);
  const overdue = ws.invoices.filter((i) => invoiceLabel(i) === "Overdue").reduce((s, i) => s + docTotal(i), 0);

  return (
    <Page {...refresh}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card style={{ flex: 1 }}><T weight="black" size={22}>{money(Math.round(owed))}</T><T size={12} tone="muted">Owed to you</T></Card>
        <Card style={{ flex: 1 }}><T weight="black" size={22} style={{ color: overdue ? color.red : color.ink }}>{money(Math.round(overdue))}</T><T size={12} tone="muted">Overdue</T></Card>
      </View>
      <Segments options={TABS} value={tab} onChange={setTab} />
      {tab === "Invoices" ? (
        invoices.length === 0 ? <Empty icon="receipt-outline" title="No invoices yet" text="Make invoices from the dashboard or from an accepted quote." /> : (
          <Card style={{ paddingVertical: 4 }}>
            {invoices.map((i) => (
              <Row key={i.id} title={`${i.ref} · ${name(i.customerId)}`} sub={`${money(docTotal(i))} · due ${when(i.due, false)}`} onPress={() => invoiceMenu(i)}
                right={<Chip label={invoiceLabel(i)} tone={invoiceTone(i)} />} />
            ))}
          </Card>
        )
      ) : quotes.length === 0 ? <Empty icon="document-text-outline" title="No quotes yet" text="Make quotes from the dashboard; they show up here." /> : (
        <Card style={{ paddingVertical: 4 }}>
          {quotes.map((q) => (
            <Row key={q.id} title={`${q.ref} · ${name(q.customerId)}`} sub={money(docTotal(q))} onPress={() => quoteMenu(q)} right={<Chip label={q.status} tone={quoteTone[q.status]} />} />
          ))}
        </Card>
      )}
    </Page>
  );
}
