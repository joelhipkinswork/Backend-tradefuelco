import { Alert, Linking, View } from "react-native";
import { digits } from "@/lib/format";
import { Button } from "./ui";

function open(url: string) {
  Linking.openURL(url).catch(() => Alert.alert("Can't open that", "This phone can't open that link."));
}

/** Call / text / email buttons; each shows only when there's something to use. */
export function ContactButtons({ phone, email }: { phone?: string; email?: string }) {
  if (!phone && !email) return null;
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {!!phone && <Button small variant="brand" title="Call" icon="call" onPress={() => open(`tel:${digits(phone)}`)} style={{ flex: 1 }} />}
      {!!phone && <Button small title="Text" icon="chatbubble" variant="dark" onPress={() => open(`sms:${digits(phone)}`)} style={{ flex: 1 }} />}
      {!!email && <Button small title="Email" icon="mail" variant="outline" onPress={() => open(`mailto:${email}`)} style={{ flex: 1 }} />}
    </View>
  );
}

export function openMaps(address: string) {
  open(`https://maps.apple.com/?q=${encodeURIComponent(address)}`);
}
