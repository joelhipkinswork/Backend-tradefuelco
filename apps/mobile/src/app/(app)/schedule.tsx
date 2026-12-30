import { router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { openMaps } from "@/components/contact";
import { confirm } from "@/components/form";
import { Button, Card, Chip, Empty, Page, Row, Section, Segments } from "@/components/ui";
import { crm } from "@/lib/api";
import { digits, when } from "@/lib/format";
import type { Appointment } from "@/lib/types";
import { useRefresh } from "@/lib/useRefresh";
import { useWorkspace, useWs } from "@/lib/workspace";
import { useColors } from "@/lib/appearance";

const VIEWS = ["Upcoming", "Past"] as const;
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const length = (min: number) => (min < 60 ? `${min} min` : min % 60 ? `${(min / 60).toFixed(1)} h` : `${min / 60} h`);

/** Estimates and work visits, by day. */
export default function Schedule() {
  const color = useColors();
  const ws = useWs();
  const { run } = useWorkspace();
  const refresh = useRefresh();
  const [view, setView] = useState<(typeof VIEWS)[number]>("Upcoming");

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const list = ws.appointments
    .filter((a) => (view === "Upcoming" ? new Date(a.start) >= startOfToday : new Date(a.start) < startOfToday))
    .sort((a, b) => (view === "Upcoming" ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)))
    .slice(0, 100);
  const byDay = new Map<string, Appointment[]>();
  for (const a of list) {
    const k = when(a.start, false);
    byDay.set(k, [...(byDay.get(k) ?? []), a]);
  }

  function menu(a: Appointment) {
    const customer = ws.customers.find((c) => c.id === a.customerId);
    const set = (status: Appointment["status"]) => run(() => crm("PATCH", `appointments/${a.id}`, { status }));
    Alert.alert(`${a.customer} · ${a.service}`, `${when(a.start)} · ${length(a.durationMin)}${a.tech ? ` · ${a.tech}` : ""}`, [
      ...(a.status !== "Completed" ? [{ text: "Mark done", onPress: () => set("Completed") }] : []),
      ...(a.status === "Pending" ? [{ text: "Confirm", onPress: () => set("Confirmed") }] : []),
      ...(customer?.phone ? [{ text: "Call", onPress: () => Linking.openURL(`tel:${digits(customer.phone)}`) }] : []),
      ...(a.address ? [{ text: "Directions", onPress: () => openMaps(a.address) }] : []),
      ...(customer ? [{ text: "Open customer", onPress: () => router.push(`/customer/${customer.id}`) }] : []),
      { text: "Cancel visit", style: "destructive" as const, onPress: () => confirm("Cancel this visit?", "Cancel visit", () => run(() => crm("DELETE", `appointments/${a.id}`))) },
      { text: "Close", style: "cancel" as const },
    ]);
  }

  return (
    <Page {...refresh}>
      <Button icon="add" title="Book a visit" onPress={() => router.push("/visit/new")} />
      <Segments options={VIEWS} value={view} onChange={setView} />
      {list.length === 0 ? (
        <Empty icon="calendar-outline" title={view === "Upcoming" ? "Nothing booked" : "No past visits"} text={view === "Upcoming" ? "Book estimates and work visits here. They show on Today too." : undefined} />
      ) : (
        [...byDay].map(([day, items]) => (
          <Section key={day} title={day}>
            <Card style={{ paddingVertical: 4 }}>
              {items.map((a, i) => (
                <View key={a.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
                  <Row
                    icon="time-outline"
                    title={`${time(a.start)} · ${a.customer}`}
                    sub={[a.service, length(a.durationMin), a.tech].filter(Boolean).join(" · ")}
                    right={<Chip label={a.status === "Completed" ? "Done" : a.status} tone={a.status === "Pending" ? "amber" : a.status === "Completed" ? "gray" : "green"} />}
                    onPress={() => menu(a)}
                  />
                </View>
              ))}
            </Card>
          </Section>
        ))
      )}
    </Page>
  );
}
