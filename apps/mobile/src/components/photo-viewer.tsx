import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useState } from "react";
import { Alert, FlatList, Modal, Pressable, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { T } from "@/components/ui";
import { fileUrl } from "@/lib/api";
import { PHOTO_TAGS, type Photo, type PhotoTag } from "@/lib/types";

/** Full-screen photos of one job: swipe between them, change the tag or delete. Opens at `start`. */
export function PhotoViewer({ photos, start, onClose, onTag, onDelete }: {
  photos: Photo[];
  start: number | null;
  onClose: () => void;
  onTag: (p: Photo, tag: PhotoTag) => void;
  onDelete: (p: Photo) => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const open = start !== null && photos.length > 0;
  const current = photos[Math.min(index, photos.length - 1)];

  function remove() {
    Alert.alert("Delete this photo?", "It's removed from the job for everyone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { onDelete(current); if (photos.length === 1) onClose(); } },
    ]);
  }

  return (
    <Modal visible={open} animationType="fade" onRequestClose={onClose} onShow={() => setIndex(start ?? 0)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#0B0C0E" }}>
        {open && (
          <FlatList
            data={photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
            initialScrollIndex={Math.min(start, photos.length - 1)}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <Image
                source={{ uri: fileUrl(item.src) }}
                placeholder={item.thumb ? { uri: fileUrl(item.thumb) } : undefined}
                contentFit="contain"
                transition={150}
                style={{ width, height }}
                accessibilityLabel={`${item.tag} photo`}
              />
            )}
          />
        )}

        <View style={{ position: "absolute", top: insets.top + 8, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <T tone="white" weight="semibold">{open ? `${Math.min(index, photos.length - 1) + 1} of ${photos.length}` : ""}</T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Round icon="trash-outline" label="Delete photo" onPress={remove} />
            <Round icon="close" label="Close" onPress={onClose} />
          </View>
        </View>

        {current && (
          <View style={{ position: "absolute", bottom: insets.bottom + 16, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 8 }}>
            {PHOTO_TAGS.map((t) => {
              const on = current.tag === t;
              return (
                <Pressable key={t} onPress={() => !on && onTag(current, t)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? "#FF5000" : "rgba(255,255,255,.14)" }}>
                  <T size={13} weight="semibold" style={{ color: on ? "#15181D" : "#fff" }}>{t}</T>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </Modal>
  );
}

function Round({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,.14)", alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={20} color="#fff" />
    </Pressable>
  );
}
