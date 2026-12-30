import { router, Stack, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { ContactButtons, openMaps } from "@/components/contact";
import { Button, Card, Chip, Empty, Page, Row, Section, T } from "@/components/ui";
import { useColors } from "@/lib/appearance";
import { docTotal, money, when } from "@/lib/format";
import { invoiceLabel, invoiceTone, stageTone } from "@/lib/tones";
import { useWs } from "@/lib/workspace";

export default function CustomerScreen() {
  const color = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ws = useWs();
  const c = ws.customers.find((x) => x.id === id);
  if (!c) return <Empty icon="person-outline" title="Customer not found" text="They may have been removed." />;

  const jobs = ws.jobs.filter((j) => j.customerId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const invoices = ws.invoices.filter((i) => i.customerId === c.id);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const visits = ws.appointments.filter((a) => a.customerId === c.id && new Date(a.start) >= since).sort((a, b) => a.start.localeCompare(b.start));
  const paid = invoices.filter((i) => i.status === "Paid").reduce((s, i) => s + docTotal(i), 0);
  const owed = invoices.filter((i) => i.status === "Sent").reduce((s, i) => s + docTotal(i), 0);
  const address = [c.address, c.city].filter(Boolean).join(", ");

  return (
    <>
      <Stack.Screen
        options={{
          title: c.ref,
          headerRight: () => (
            <Pressable onPress={() => router.push({ pathname: "/customer/edit", params: { id: c.id } })} hitSlop={10} accessibilityRole="button">
              <T weight="semibold" tone="fuel">Edit</T>
            </Pressable>
          ),
        }}
      />
      <Page>
        <Card>
          <T weight="wideBlack" size={21} style={{ letterSpacing: -0.4 }}>{c.name}</T>
          {!!address && (
            <Pressable onPress={() => openMaps(address)} accessibilityRole="link" accessibilityHint="Opens directions">
              <T tone="muted">{address}</T>
            </Pressable>
          )}
          <T size={13} tone="muted">{[c.phone, c.email].filter(Boolean).join(" · ") || "No phone or email yet"}</T>
          {c.unsubscribed && <T size={13} style={{ color: color.amber }}>Opted out of marketing emails</T>}
          <View style={{ marginTop: 8 }}><ContactButtons phone={c.phone} email={c.email} /></View>
        </Card>

        {(paid > 0 || owed > 0) && (
          <Card style={{ flexDirection: "row", justifyContent: "space-around" }}>
            <View style={{ alignItems: "center" }}><T weight="bold" size={18}>{money(paid)}</T><T size={12} tone="muted">Paid</T></View>
            <View style={{ alignItems: "center" }}><T weight="bold" size={18} style={owed ? { color: color.fuelText } : undefined}>{money(owed)}</T><T size={12} tone="muted">Owed</T></View>
          </Card>
        )}

        {!!c.notes && (
          <Section title="Notes"><Card><T>{c.notes}</T></Card></Section>
        )}

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button small icon="hammer" title="New job" onPress={() => router.push({ pathname: "/job/new", params: { customerId: c.id } })} style={{ flex: 1 }} />
          <Button small icon="calendar" title="Book a visit" variant="outline" onPress={() => router.push({ pathname: "/visit/new", params: { customerId: c.id } })} style={{ flex: 1 }} />
        </View>

        {visits.length > 0 && (
          <Section title="Visits">
            <Card style={{ paddingVertical: 4 }}>
              {visits.map((a) => <Row key={a.id} icon="calendar-outline" title={a.service} sub={when(a.start)} right={<Chip label={a.status} tone={a.status === "Pending" ? "amber" : "green"} />} onPress={() => router.push("/schedule")} />)}
            </Card>
          </Section>
        )}

        <Section title={`Jobs · ${jobs.length}`}>
          {jobs.length === 0 ? <T tone="muted" size={14}>No jobs yet.</T> : (
            <Card style={{ paddingVertical: 4 }}>
              {jobs.map((j) => (
                <Row key={j.id} icon="hammer-outline" title={j.title} sub={`${j.ref}${j.value ? ` · ${money(j.value)}` : ""}`} right={<Chip label={j.stage} tone={stageTone[j.stage]} />} onPress={() => router.push(`/job/${j.id}`)} />
              ))}
            </Card>
          )}
        </Section>

        {invoices.length > 0 && (
          <Section title="Invoices">
            <Card style={{ paddingVertical: 4 }}>
              {invoices.map((i) => <Row key={i.id} icon="receipt-outline" title={`Invoice ${i.ref}`} sub={money(docTotal(i))} right={<Chip label={invoiceLabel(i)} tone={invoiceTone(i)} />} onPress={() => router.push(`/job/${i.jobId}`)} />)}
            </Card>
          </Section>
        )}
      </Page>
    </>
  );
}
