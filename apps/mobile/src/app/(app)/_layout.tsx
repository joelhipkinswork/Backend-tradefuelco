import { Stack } from "expo-router";
import { View } from "react-native";
import { Button, Empty, Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/appearance";
import { font } from "@/lib/theme";
import { useWorkspace, WorkspaceProvider } from "@/lib/workspace";

function Gate() {
  const color = useColors();
  const { status, error, reload } = useWorkspace();
  const { signOut } = useAuth();
  if (status === "loading") return <Loading />;
  if (status === "error")
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: color.cream, gap: 12 }}>
        <Empty icon="cloud-offline-outline" title="Can't load your business" text={error ?? undefined} />
        <Button title="Try again" onPress={reload} />
        <Button title="Sign out" variant="ghost" onPress={signOut} />
      </View>
    );
  if (status === "no-company")
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: color.cream, gap: 12 }}>
        <Empty icon="briefcase-outline" title="No business yet" text="Your account isn't part of a business. Open the invite link Trade Fuel emailed you, or set up your business at app.tradefuelco.com." />
        <Button title="Check again" onPress={reload} />
        <Button title="Sign out" variant="ghost" onPress={signOut} />
      </View>
    );
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.cream },
        headerShadowVisible: false,
        headerTintColor: color.ink,
        headerTitleStyle: { fontFamily: font.wide, fontSize: 17 },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: color.cream },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="lead/[id]" options={{ title: "Lead" }} />
      <Stack.Screen name="job/[id]" options={{ title: "Job" }} />
      <Stack.Screen name="thread/[id]" options={{ title: "Messages" }} />
      <Stack.Screen name="lead/new" options={{ title: "New lead" }} />
      <Stack.Screen name="job/new" options={{ title: "New job" }} />
      <Stack.Screen name="quote/[id]" options={{ title: "Quote" }} />
      <Stack.Screen name="invoice/[id]" options={{ title: "Invoice" }} />
      <Stack.Screen name="customers" options={{ title: "Customers" }} />
      <Stack.Screen name="customer/[id]" options={{ title: "Customer" }} />
      <Stack.Screen name="customer/edit" options={{ title: "Customer" }} />
      <Stack.Screen name="schedule" options={{ title: "Schedule" }} />
      <Stack.Screen name="visit/new" options={{ title: "Book a visit" }} />
      <Stack.Screen name="money" options={{ title: "Quotes & invoices" }} />
      <Stack.Screen name="business" options={{ title: "Switch business", presentation: "modal" }} />
    </Stack>
  );
}

export default function AppLayout() {
  return (
    <WorkspaceProvider>
      <Gate />
    </WorkspaceProvider>
  );
}
