import { useState } from "react";
import { View } from "react-native";
import { ago } from "@/lib/format";
import type { Note } from "@/lib/types";
import { Button, Card, Input, Section, T } from "./ui";

/** Notes list with an add box. `onAdd` should resolve to null when it failed. */
export function Notes({ notes, onAdd }: { notes: Note[]; onAdd: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Section title="Notes">
      <Card>
        {notes.length === 0 && <T tone="muted">No notes yet.</T>}
        {[...notes].sort((a, b) => b.at.localeCompare(a.at)).map((n) => (
          <View key={n.id} style={{ gap: 2, paddingBottom: 6 }}>
            <T>{n.text}</T>
            <T size={12} tone="muted">{ago(n.at)} ago</T>
          </View>
        ))}
        <Input value={text} onChangeText={setText} placeholder="Add a note" multiline accessibilityLabel="New note" />
        <Button
          small
          title="Save note"
          disabled={!text.trim()}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            if ((await onAdd(text.trim())) !== null) setText("");
            setBusy(false);
          }}
        />
      </Card>
    </Section>
  );
}
