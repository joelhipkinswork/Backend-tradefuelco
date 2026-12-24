import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Alert, Platform } from "react-native";
import { crm } from "./api";

const MAX_SIDE = 1600;

/** Lets the person take or pick photos. Returns local URIs, or [] when they cancelled. */
export async function pickPhotos(source: "camera" | "library"): Promise<string[]> {
  if (source === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera is off", "Allow camera access for Trade Fuel in Settings to take job photos.");
      return [];
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsMultipleSelection: source === "library", selectionLimit: 10 };
  const res = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return res.canceled ? [] : res.assets.map((a) => a.uri);
}

/** Shrinks to 1600px and re-saves as JPEG (iPhone photos are HEIC, which the server doesn't take). */
async function toJpeg(uri: string) {
  const image = await ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE }).renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  return out.uri;
}

/** Uploads photos to a job. Resolves to how many were added. */
export async function uploadJobPhotos(jobId: string, uris: string[]) {
  const form = new FormData();
  for (const [i, uri] of uris.entries()) {
    const jpeg = await toJpeg(uri);
    const name = `photo-${i}.jpg`;
    if (Platform.OS === "web") form.append("photos", await (await fetch(jpeg)).blob(), name);
    // React Native's FormData takes a file description instead of a Blob.
    else form.append("photos", { uri: jpeg, name, type: "image/jpeg" } as unknown as Blob);
  }
  return (await crm<{ added: number }>("POST", `jobs/${jobId}/photos`, form)).added;
}
