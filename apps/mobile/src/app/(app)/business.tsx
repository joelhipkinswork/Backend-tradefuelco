import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Card, Page, Row, Search, T } from "@/components/ui";
import { companyStore } from "@/lib/api";
import { useColors } from "@/lib/appearance";
import { useWorkspace } from "@/lib/workspace";

export default function Business() {
  const color = useColors();
  const { companies, openCompany } = useWorkspace();
  const [q, setQ] = useState("");
  const current = companyStore.get();
  const needle = q.trim().toLowerCase();
  const rows = companies.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.trade.toLowerCase().includes(needle));
  return (
    <Page>
      {companies.length > 8 && <Search value={q} onChangeText={setQ} placeholder="Search businesses" />}
      <Card style={{ paddingVertical: 4 }}>
        {rows.map((c, i) => (
          <View key={c.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: color.line } : undefined}>
            <Row
              title={c.name}
              sub={[c.trade, c.isDemo ? "Sample" : ""].filter(Boolean).join(" · ") || undefined}
              right={c.id === current ? <Ionicons name="checkmark-circle" size={22} color={color.fuel} /> : undefined}
              onPress={async () => {
                router.back();
                if (c.id !== current) await openCompany(c.id);
              }}
            />
          </View>
        ))}
        {rows.length === 0 && <T tone="muted" style={{ paddingVertical: 12 }}>No businesses match.</T>}
      </Card>
    </Page>
  );
}
