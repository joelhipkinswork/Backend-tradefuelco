import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { Choice, CustomerPicker, num, Toggle } from "@/components/form";
import { Button, Card, Input, Page, Section, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { useWorkspace, useWs } from "@/lib/workspace";

/** `/job/new?customerId=…`; without one, pick (or add) the customer first. */
export default function NewJob() {
  const { customerId } = useLocalSearchParams<{ customerId?: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const [picked, setPicked] = useState(customerId);
  const [f, setF] = useState({ title: "", service: "", value: "", address: "" });
  const [urgent, setUrgent] = useState(false);
  const [busy, setBusy] = useState(false);
  const customer = ws.customers.find((c) => c.id === picked);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  if (!customer)
    return (
      <Page keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title: "New job · who for?" }} />
        <CustomerPicker customers={ws.customers} onPick={(c) => setPicked(c.id)} onNew={() => router.replace({ pathname: "/customer/edit", params: { then: "job" } })} />
      </Page>
    );

  async function save() {
    if (!f.title.trim()) return Alert.alert("Add a title", "A few words on the work, like “Paint living room”.");
    setBusy(true);
    const res = await run(() => crm<{ id: string }>("POST", "jobs", {
      customerId: customer!.id, title: f.title.trim(), service: f.service.trim() || ws.company.services[0] || "", urgent,
      ...(f.value.trim() && { value: num(f.value) }), ...(f.address.trim() && { address: f.address.trim() }),
    }));
    setBusy(false);
    if (res) router.replace(`/job/${res.id}`);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "New job" }} />
      <Page keyboardShouldPersistTaps="handled">
        <Card>
          <T weight="bold" size={16}>{customer.name}</T>
          <T tone="muted" size={13}>{[customer.address, customer.city].filter(Boolean).join(", ") || "No address saved"}</T>
        </Card>
        <Card style={{ gap: 12 }}>
          <Input label="What's the work?" placeholder="Paint living room and hallway" value={f.title} onChangeText={set("title")} autoFocus />
          {ws.company.services.length > 0
            ? <Choice label="Service" options={ws.company.services} value={f.service} onChange={set("service")} />
            : <Input label="Service" placeholder="Interior painting" value={f.service} onChangeText={set("service")} />}
          <Input label="Value ($, optional)" keyboardType="decimal-pad" placeholder="0" value={f.value} onChangeText={set("value")} />
        </Card>
        <Section title="Details">
          <Card style={{ gap: 12 }}>
            <Input label="Job address (if not the customer's)" placeholder={customer.address || "12 Oak Lane"} value={f.address} onChangeText={set("address")} />
            <Toggle label="Urgent" sub="Shows first on the board" value={urgent} onChange={setUrgent} />
          </Card>
        </Section>
        <Button title="Save job" icon="checkmark" loading={busy} disabled={busy} onPress={save} />
      </Page>
    </KeyboardAvoidingView>
  );
}
