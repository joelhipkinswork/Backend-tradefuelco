import { Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold, Archivo_800ExtraBold, useFonts } from "@expo-google-fonts/archivo";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Loading } from "@/components/ui";
import { AuthProvider, useAuth } from "@/lib/auth";
import { color, font } from "@/lib/theme";

function Screens() {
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
      <StatusBar style="dark" />
      <AuthProvider>{fontsLoaded ? <Screens /> : <Loading />}</AuthProvider>
    </SafeAreaProvider>
  );
}
