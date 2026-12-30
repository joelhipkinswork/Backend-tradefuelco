import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { leave } from "@/components/form";
import { Button, Card, Empty, Input, Page, Section } from "@/components/ui";
import { crm } from "@/lib/api";
import { useWorkspace, useWs } from "@/lib/workspace";

/** `/customer/edit` adds a customer, `/customer/edit?id=…` changes one. `then=job|visit` goes on to that after a new one. */
export default function EditCustomer() {
  const { id, then } = useLocalSearchParams<{ id?: string; then?: "job" | "visit" }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const existing = id ? ws.customers.find((c) => c.id === id) : undefined;
  const [f, setF] = useState({
    name: existing?.name ?? "", phone: existing?.phone ?? "", email: existing?.email ?? "",
    address: existing?.address ?? "", city: existing?.city ?? "", notes: existing?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  if (id && !existing) return <Empty icon="person-outline" title="Customer not found" text="They may have been removed." />;
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!f.name.trim()) return Alert.alert("Add a name", "Who is this customer?");
    setBusy(true);
    const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]));
    const res = await run(() => (existing ? crm<{ id: string }>("PATCH", `customers/${existing.id}`, body) : crm<{ id: string }>("POST", "customers", body)));
    setBusy(false);
    if (!res) return;
    if (existing) return leave(`/customer/${existing.id}`);
    if (then === "job") router.replace({ pathname: "/job/new", params: { customerId: res.id } });
    else if (then === "visit") router.replace({ pathname: "/visit/new", params: { customerId: res.id } });
    else router.replace(`/customer/${res.id}`);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: existing ? "Edit customer" : "New customer" }} />
      <Page keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <Input label="Name" placeholder="Jane Smith" value={f.name} onChangeText={set("name")} autoCapitalize="words" autoFocus={!existing} />
          <Input label="Phone" placeholder="(914) 555-0100" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" />
          <Input label="Email" placeholder="jane@example.com" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" />
        </Card>
        <Section title="Address">
          <Card style={{ gap: 12 }}>
            <Input label="Street" placeholder="12 Oak Lane" value={f.address} onChangeText={set("address")} />
            <Input label="Town" placeholder="Rye" value={f.city} onChangeText={set("city")} autoCapitalize="words" />
          </Card>
        </Section>
        <Section title="Notes">
          <Card>
            <Input placeholder="Gate code, dog, preferred times…" multiline value={f.notes} onChangeText={set("notes")} />
          </Card>
        </Section>
        <Button title={existing ? "Save changes" : "Save customer"} icon="checkmark" loading={busy} disabled={busy} onPress={save} />
      </Page>
    </KeyboardAvoidingView>
  );
}
