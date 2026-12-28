import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import type { IconName } from "@/components/ui";
import { useColors } from "@/lib/appearance";
import { font } from "@/lib/theme";
import { useWs } from "@/lib/workspace";

const icon = (name: IconName, active: IconName) =>
  function TabIcon({ focused, color: c, size }: { focused: boolean; color: ColorValue; size: number }) {
    return <Ionicons name={focused ? active : name} size={size} color={typeof c === "string" ? c : undefined} />;
  };

export default function TabsLayout() {
  const color = useColors();
  const ws = useWs();
  const newLeads = ws.leads.filter((l) => l.status === "New").length;
  const unread = ws.threads.filter((t) => t.unread && !t.spam).length;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Dark bar like the dashboard sidebar: orange for the open tab, orange badges with ink numbers.
        tabBarActiveTintColor: color.fuel,
        tabBarInactiveTintColor: color.chromeMuted,
        tabBarStyle: { backgroundColor: color.chrome, borderTopColor: color.chromeLine },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11 },
        tabBarBadgeStyle: { backgroundColor: color.fuel, color: color.onFuel, fontFamily: font.semibold, fontSize: 11 },
        sceneStyle: { backgroundColor: color.cream },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: icon("sunny-outline", "sunny") }} />
      <Tabs.Screen name="leads" options={{ title: "Leads", tabBarIcon: icon("flash-outline", "flash"), tabBarBadge: newLeads || undefined }} />
      <Tabs.Screen name="jobs" options={{ title: "Jobs", tabBarIcon: icon("hammer-outline", "hammer") }} />
      <Tabs.Screen name="inbox" options={{ title: "Inbox", tabBarIcon: icon("chatbubbles-outline", "chatbubbles"), tabBarBadge: unread || undefined }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon("menu-outline", "menu") }} />
    </Tabs>
  );
}
