import { Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold, Archivo_800ExtraBold, useFonts } from "@expo-google-fonts/archivo";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Loading } from "@/components/ui";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppearanceProvider, useAppearance, useColors } from "@/lib/appearance";
import { font } from "@/lib/theme";

function Screens() {
  const color = useColors();
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  const signedIn = !!user;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.cream },
        headerShadowVisible: false,
        headerTintColor: color.ink,
        headerTitleStyle: { fontFamily: font.bold },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: color.cream },
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

/** Dark icons on the light theme, light icons on the dark one. The login screen sets its own. */
function ThemedStatusBar() {
  const { scheme } = useAppearance();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
    ArchivoSemiExpanded_700Bold: require("../../assets/fonts/ArchivoSemiExpanded-Bold.ttf"),
    ArchivoSemiExpanded_800ExtraBold: require("../../assets/fonts/ArchivoSemiExpanded-ExtraBold.ttf"),
  });
  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        <ThemedStatusBar />
        <AuthProvider>{fontsLoaded ? <Screens /> : <Loading />}</AuthProvider>
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}
