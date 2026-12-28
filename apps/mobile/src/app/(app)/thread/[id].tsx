import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ContactButtons } from "@/components/contact";
import { Empty, T } from "@/components/ui";
import { crm } from "@/lib/api";
import { ago } from "@/lib/format";
import { useColors } from "@/lib/appearance";
import { font, radius } from "@/lib/theme";
import { useWorkspace, useWs } from "@/lib/workspace";

export default function ThreadScreen() {
  const color = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const thread = ws.threads.find((t) => t.id === id);

  // Opening a conversation marks it read.
  useEffect(() => {
    if (thread?.unread) run(() => crm("PATCH", `threads/${thread.id}`, { unread: false }));
  }, [thread?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!thread) return <Empty icon="chatbubbles-outline" title="Conversation not found" />;

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    if ((await run(() => crm("POST", `threads/${thread!.id}/messages`, { text: body }))) !== null) setText("");
    setSending(false);
  }

  return (
    <>
      <Stack.Screen options={{ title: thread.name || thread.phone }} />
      <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: color.cream }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100} style={{ flex: 1 }}>
          <View style={{ padding: 16, paddingBottom: 8, gap: 6 }}>
            <T size={13} tone="muted">{thread.kind} · {thread.phone}</T>
            <ContactButtons phone={thread.phone} />
          </View>
          <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 8 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            {thread.messages.map((m) => {
              const mine = m.from !== "customer";
              return (
                <View key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%", gap: 2 }}>
                  <View style={{ backgroundColor: mine ? (m.from === "assistant" ? "#3A3F47" : color.strong) : color.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, borderWidth: mine ? 0 : 1, borderColor: color.line }}>
                    <T style={{ color: !mine ? color.ink : m.from === "assistant" ? "#FFFFFF" : color.strongFg }}>{m.text}</T>
                  </View>
                  <T size={11} tone="muted" style={{ alignSelf: mine ? "flex-end" : "flex-start" }}>
                    {m.from === "assistant" ? "Auto-reply · " : ""}{ago(m.at)}
                  </T>
                </View>
              );
            })}
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.card, alignItems: "flex-end" }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Write a reply"
              placeholderTextColor={color.muted}
              multiline
              accessibilityLabel="Reply"
              style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.md, backgroundColor: color.cream, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, fontFamily: font.regular, fontSize: 16, color: color.ink }}
            />
            <Pressable onPress={send} disabled={!text.trim() || sending} accessibilityRole="button" accessibilityLabel="Send"
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color.fuel, alignItems: "center", justifyContent: "center", opacity: !text.trim() || sending ? 0.45 : 1 }}>
              <Ionicons name="arrow-up" size={22} color={color.onFuel} />
            </Pressable>
          </View>
          <T size={11} tone="muted" style={{ textAlign: "center", paddingBottom: 6, backgroundColor: color.card }}>
            Replies are saved here. Texting customers starts once a phone number is connected.
          </T>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}
