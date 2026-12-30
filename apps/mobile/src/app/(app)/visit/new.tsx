import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { Choice, CustomerPicker, leave } from "@/components/form";
import { Button, Card, Input, Page, Section, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { when } from "@/lib/format";
import { useWorkspace, useWs } from "@/lib/workspace";

const DAYS_AHEAD = 21;
const LENGTHS = { "30 min": 30, "1 hour": 60, "2 hours": 120, "3 hours": 180, "Half day": 240, "Full day": 480 } as const;
type Length = keyof typeof LENGTHS;

const dayLabel = (d: Date, i: number) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
/** 7:00 to 18:30, every half hour. */
const TIMES = Array.from({ length: 24 }, (_, i) => {
  const h = 7 + Math.floor(i / 2);
  const m = i % 2 ? 30 : 0;
  return `${h % 12 || 12}:${m ? "30" : "00"} ${h < 12 ? "am" : "pm"}`;
});
const toMinutes = (t: string) => {
  const [hm, ap] = t.split(" ");
  const [h, m] = hm.split(":").map(Number);
  return ((h % 12) + (ap === "pm" ? 12 : 0)) * 60 + m;
};

/** Book an estimate or work visit: `/visit/new?customerId=…`, or pick the customer first. */
export default function NewVisit() {
  const { customerId } = useLocalSearchParams<{ customerId?: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const [picked, setPicked] = useState(customerId);
  const [service, setService] = useState("");
  const [day, setDay] = useState("Tomorrow");
  const [time, setTime] = useState("9:00 am");
  const [length, setLength] = useState<Length>("1 hour");
  const [tech, setTech] = useState("");
  const [busy, setBusy] = useState(false);
  const customer = ws.customers.find((c) => c.id === picked);

  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return { d, label: dayLabel(d, i) };
  }), []);
  const team = ws.members.filter((m) => m.status === "Active").map((m) => m.name || m.email.split("@")[0]);
  const services = ws.company.services.length ? ws.company.services : ["Estimate", "Work visit", "Follow-up"];

  if (!customer)
    return (
      <Page keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title: "Book a visit · who for?" }} />
        <CustomerPicker customers={ws.customers} onPick={(c) => setPicked(c.id)} onNew={() => router.replace({ pathname: "/customer/edit", params: { then: "visit" } })} />
      </Page>
    );

  const startAt = new Date(days.find((x) => x.label === day)!.d.getTime() + toMinutes(time) * 60_000);
  const clash = ws.appointments.find((a) => {
    const s = new Date(a.start).getTime();
    const e = s + a.durationMin * 60_000;
    return a.status !== "Completed" && startAt.getTime() < e && startAt.getTime() + LENGTHS[length] * 60_000 > s && (!tech || !a.tech || a.tech === tech);
  });

  async function save() {
    if (!service.trim()) return Alert.alert("Pick a service", "What's the visit for?");
    if (startAt < new Date()) return Alert.alert("That time has passed", "Pick a later time.");
    setBusy(true);
    const res = await run(() => crm("POST", "appointments", { customerId: customer!.id, service: service.trim(), start: startAt.toISOString(), durationMin: LENGTHS[length], tech }));
    setBusy(false);
    if (res) leave("/schedule");
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "Book a visit" }} />
      <Page keyboardShouldPersistTaps="handled">
        <Card>
          <T weight="bold" size={16}>{customer.name}</T>
          <T tone="muted" size={13}>{[customer.address, customer.city].filter(Boolean).join(", ") || "No address saved"}</T>
        </Card>
        <Section title="What for">
          <Card style={{ gap: 12 }}>
            <Choice options={services} value={service} onChange={setService} />
            <Input placeholder="Or type it" value={services.includes(service) ? "" : service} onChangeText={setService} />
          </Card>
        </Section>
        <Section title="When">
          <Card style={{ gap: 14 }}>
            <Choice label="Day" scroll options={days.map((x) => x.label)} value={day} onChange={setDay} />
            <Choice label="Start" options={TIMES} value={time} onChange={setTime} />
            <Choice label="How long" options={Object.keys(LENGTHS) as Length[]} value={length} onChange={setLength} />
          </Card>
        </Section>
        {team.length > 1 && (
          <Section title="Who's going">
            <Card><Choice options={team} value={tech} onChange={(t) => setTech(t === tech ? "" : t)} /></Card>
          </Section>
        )}
        {clash && <T size={13} style={{ textAlign: "center" }} tone="muted">Heads up: overlaps {clash.customer} ({when(clash.start)}).</T>}
        <Button title={`Book ${day.toLowerCase().startsWith("to") ? day.toLowerCase() : day}, ${time}`} icon="calendar" loading={busy} disabled={busy} onPress={save} />
      </Page>
    </KeyboardAvoidingView>
  );
}
