import { router, type Href } from "expo-router";
import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Switch, View } from "react-native";
import { Card, Row, Search, T } from "@/components/ui";
import { useColors } from "@/lib/appearance";
import type { Customer } from "@/lib/types";

/** Number typed into a text box; "" and junk count as 0. */
export const num = (s: string) => {
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** Back to where the person came from; a screen opened from a link goes to `fallback` instead. */
export const leave = (fallback: Href) => (router.canGoBack() ? router.back() : router.replace(fallback));

/** Asks before something that can't be undone. Browsers (web preview) get the plain confirm box. */
export function confirm(title: string, action: string, go: () => void, text?: string) {
  if (Platform.OS === "web") return window.confirm(text ? `${title}\n\n${text}` : title) && go();
  Alert.alert(title, text, [{ text: "Cancel", style: "cancel" }, { text: action, style: "destructive", onPress: go }]);
}

/** Small label above a group of controls. */
export function Label({ children }: { children: string }) {
  return <T size={13} weight="medium" tone="muted">{children}</T>;
}

/** Wrapping pill buttons to pick one of a few options (services, times). */
export function Choice<V extends string>({ options, value, onChange, label, scroll }: { options: readonly V[]; value: V | ""; onChange: (v: V) => void; label?: string; scroll?: boolean }) {
  const color = useColors();
  const Wrap = scroll ? ScrollView : View;
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Label>{label}</Label>}
      <Wrap {...(scroll ? { horizontal: true, showsHorizontalScrollIndicator: false, contentContainerStyle: { gap: 6 } } : { style: { flexDirection: "row", flexWrap: "wrap", gap: 6 } })}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? color.fuel : color.line, backgroundColor: on ? color.fuelSoft : color.card }}>
              <T size={13} weight={on ? "semibold" : "medium"} style={{ color: on ? color.fuelText : color.ink }}>{o}</T>
            </Pressable>
          );
        })}
      </Wrap>
    </View>
  );
}

/** On/off row with a label. */
export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  const color = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T weight="medium">{label}</T>
        {!!sub && <T size={13} tone="muted">{sub}</T>}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: color.fuel, false: color.surface2 }} thumbColor="#fff" accessibilityLabel={label} />
    </View>
  );
}

/** Searchable customer list for screens that need one picked first. */
export function CustomerPicker({ customers, onPick, onNew }: { customers: Customer[]; onPick: (c: Customer) => void; onNew?: () => void }) {
  const color = useColors();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const rows = customers
    .filter((c) => !needle || [c.name, c.phone, c.email, c.city, c.address].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 60);
  return (
    <View style={{ gap: 12 }}>
      <Search value={q} onChangeText={setQ} placeholder="Search customers" />
      <Card style={{ paddingVertical: 4 }}>
        {onNew && <Row icon="person-add-outline" title="New customer" sub="Add someone who isn't saved yet" onPress={onNew} />}
        {rows.map((c, i) => (
          <View key={c.id} style={i > 0 || onNew ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
            <Row title={c.name} sub={[c.phone, c.city].filter(Boolean).join(" · ") || c.email} onPress={() => onPick(c)} />
          </View>
        ))}
        {rows.length === 0 && <View style={{ padding: 12 }}><T tone="muted">{needle ? "No matches." : "No customers yet."}</T></View>}
      </Card>
    </View>
  );
}
