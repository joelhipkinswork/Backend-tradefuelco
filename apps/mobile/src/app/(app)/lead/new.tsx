import { router } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { Choice, num } from "@/components/form";
import { Button, Card, Input, Page, Section } from "@/components/ui";
import { crm } from "@/lib/api";
import { SOURCES, type Source } from "@/lib/types";
import { useWorkspace, useWs } from "@/lib/workspace";

/** Someone called or walked up: save them as a lead from the phone. */
export default function NewLead() {
  const ws = useWs();
  const { run } = useWorkspace();
  const [f, setF] = useState({ name: "", phone: "", email: "", city: "", service: "", value: "", message: "" });
  const [source, setSource] = useState<Source>("Referral");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!f.name.trim()) return Alert.alert("Add a name", "Who is this lead?");
    if (!f.phone.trim() && !f.email.trim()) return Alert.alert("Add a phone or email", "So you can get back to them.");
    setBusy(true);
    const res = await run(() => crm<{ id: string }>("POST", "leads", {
      name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), city: f.city.trim(),
      service: f.service.trim() || ws.company.services[0] || "General", source, message: f.message.trim(),
      ...(f.value.trim() && { value: num(f.value) }),
    }));
    setBusy(false);
    if (res) router.replace(`/lead/${res.id}`);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Page keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <Input label="Name" placeholder="Jane Smith" value={f.name} onChangeText={set("name")} autoCapitalize="words" autoFocus />
          <Input label="Phone" placeholder="(914) 555-0100" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" />
          <Input label="Email" placeholder="jane@example.com" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" />
          <Input label="Town" placeholder="Rye" value={f.city} onChangeText={set("city")} autoCapitalize="words" />
        </Card>
        <Section title="What they need">
          <Card style={{ gap: 12 }}>
            {ws.company.services.length > 0
              ? <Choice label="Service" options={ws.company.services} value={f.service} onChange={set("service")} />
              : <Input label="Service" placeholder="Interior painting" value={f.service} onChangeText={set("service")} />}
            <Input label="Rough value ($, optional)" keyboardType="decimal-pad" placeholder="0" value={f.value} onChangeText={set("value")} />
            <Input label="Notes (optional)" placeholder="What they said, best time to call…" multiline value={f.message} onChangeText={set("message")} />
          </Card>
        </Section>
        <Section title="Where they came from">
          <Card><Choice options={SOURCES} value={source} onChange={setSource} /></Card>
        </Section>
        <Button title="Save lead" icon="checkmark" loading={busy} disabled={busy} onPress={save} />
      </Page>
    </KeyboardAvoidingView>
  );
}
