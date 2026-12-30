import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image } from "expo-image";
import { ActivityIndicator, Alert, Pressable, View, useWindowDimensions } from "react-native";
import { ContactButtons, openMaps } from "@/components/contact";
import { Notes } from "@/components/notes";
import { PhotoViewer } from "@/components/photo-viewer";
import { Button, Card, Chip, Empty, Page, Row, Section, Segments, T } from "@/components/ui";
import { crm, fileUrl } from "@/lib/api";
import { docTotal, money } from "@/lib/format";
import { pickPhotos, uploadJobPhotos } from "@/lib/photos";
import { sentMessage } from "@/lib/sent";
import { useColors } from "@/lib/appearance";
import { invoiceLabel, invoiceTone, quoteTone, stageTone } from "@/lib/tones";
import { JOB_STAGES, type Photo, type PhotoTag, type SendResult } from "@/lib/types";
import { useWorkspace, useWs } from "@/lib/workspace";

export default function JobScreen() {
  const color = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ws = useWs();
  const { run } = useWorkspace();
  const { width } = useWindowDimensions();
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const job = ws.jobs.find((j) => j.id === id);
  if (!job) return <Empty icon="hammer-outline" title="Job not found" text="It may have been removed." />;

  const customer = ws.customers.find((c) => c.id === job.customerId);
  const quotes = ws.quotes.filter((q) => q.jobId === job.id);
  const invoices = ws.invoices.filter((i) => i.jobId === job.id);
  const address = [job.address, job.city].filter(Boolean).join(", ");
  const tile = Math.floor((Math.min(width, 640) - 32 - 34 - 16) / 3);

  async function addPhotos(source: "camera" | "library") {
    const uris = await pickPhotos(source);
    if (!uris.length) return;
    setUploading(true);
    const added = await run(() => uploadJobPhotos(job!.id, uris));
    setUploading(false);
    if (added) Alert.alert("Photos added", `${added} photo${added === 1 ? "" : "s"} saved to this job.`);
  }

  const tagPhoto = (p: Photo, tag: PhotoTag) => run(() => crm("PATCH", `photos/${p.id}`, { tag }));
  const deletePhoto = (p: Photo) => run(() => crm("DELETE", `photos/${p.id}`));

  async function askReview() {
    const r = await run(() => crm<SendResult>("POST", `jobs/${job!.id}/review-request`));
    if (r) Alert.alert("Review request", sentMessage(r, "Review request"));
  }

  return (
    <>
      <Stack.Screen options={{ title: job.ref }} />
      <Page>
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <T weight="wideBlack" size={21} style={{ flex: 1, letterSpacing: -0.4 }}>{job.title}</T>
            <Chip label={job.stage} tone={stageTone[job.stage]} />
          </View>
          <T tone="muted">{job.service}{job.value ? ` · ${money(job.value)}` : ""}{job.urgent ? " · Urgent" : ""}</T>
          {customer && <T weight="semibold">{customer.name}</T>}
          {!!address && (
            <Pressable onPress={() => openMaps(address)} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="navigate" size={15} color={color.fuelText} />
              <T size={14} tone="fuel" weight="semibold">{address}</T>
            </Pressable>
          )}
          <ContactButtons phone={customer?.phone} email={customer?.email} />
        </Card>

        <Section title="Stage">
          <Segments options={JOB_STAGES} value={job.stage} onChange={(stage) => stage !== job.stage && run(() => crm("PATCH", `jobs/${job.id}`, { stage }))} />
        </Section>

        <Section title={`Photos · ${job.photos.length}`}>
          <Card>
            {job.photos.length === 0 && <T tone="muted">No photos yet. Before and after shots help you win reviews and show off your work.</T>}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {job.photos.map((p, i) => (
                <Pressable key={p.id} onPress={() => setViewing(i)} accessibilityLabel={`${p.tag} photo, open full screen`} accessibilityRole="button">
                  <Image source={{ uri: fileUrl(p.thumb ?? p.src) }} recyclingKey={p.id} transition={120} style={{ width: tile, height: tile, borderRadius: 8, backgroundColor: color.line }} />
                  <View style={{ position: "absolute", left: 4, bottom: 4, backgroundColor: "rgba(21,24,29,.75)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <T size={11} weight="semibold" tone="white">{p.tag}</T>
                  </View>
                </Pressable>
              ))}
              {uploading && (
                <View style={{ width: tile, height: tile, borderRadius: 8, backgroundColor: color.cream, alignItems: "center", justifyContent: "center" }}>
                  <ActivityIndicator color={color.fuel} />
                </View>
              )}
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button small variant="brand" title="Take photo" icon="camera" onPress={() => addPhotos("camera")} disabled={uploading} style={{ flex: 1 }} />
              <Button small title="From library" icon="images" variant="outline" onPress={() => addPhotos("library")} disabled={uploading} style={{ flex: 1 }} />
            </View>
          </Card>
        </Section>

        <Section
          title="Quotes & invoices"
          action={
            <View style={{ flexDirection: "row" }}>
              <Button small variant="ghost" icon="add" title="Quote" accessibilityLabel="New quote" onPress={() => router.push({ pathname: "/quote/[id]", params: { id: "new", jobId: job.id } })} />
              <Button small variant="ghost" icon="add" title="Invoice" accessibilityLabel="New invoice" onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: "new", jobId: job.id } })} />
            </View>
          }
        >
          {quotes.length > 0 || invoices.length > 0 ? (
            <Card style={{ paddingVertical: 4 }}>
              {quotes.map((q) => (
                <Row
                  key={q.id}
                  icon="document-text-outline"
                  title={`Quote ${q.ref}`}
                  sub={q.status === "Draft" ? `${money(docTotal(q))} · tap to edit` : money(docTotal(q))}
                  right={<Chip label={q.status} tone={quoteTone[q.status]} />}
                  onPress={q.status === "Draft" ? () => router.push({ pathname: "/quote/[id]", params: { id: q.id } }) : undefined}
                />
              ))}
              {invoices.map((i) => (
                <Row
                  key={i.id}
                  icon="receipt-outline"
                  title={`Invoice ${i.ref}`}
                  sub={i.status === "Draft" ? `${money(docTotal(i))} · tap to edit` : money(docTotal(i))}
                  right={<Chip label={invoiceLabel(i)} tone={invoiceTone(i)} />}
                  onPress={i.status === "Draft" ? () => router.push({ pathname: "/invoice/[id]", params: { id: i.id } }) : undefined}
                />
              ))}
            </Card>
          ) : (
            <T tone="muted" size={14}>No quote or invoice yet. Make one here and send it from the job.</T>
          )}
        </Section>

        {job.stage === "Done" && (
          <Button title={job.reviewAsked ? "Review requested" : "Ask for a Google review"} icon="star" variant="dark" disabled={job.reviewAsked} onPress={askReview} />
        )}

        <Notes notes={job.notes} onAdd={(text) => run(() => crm("POST", `jobs/${job.id}/notes`, { text }))} />
      </Page>
      <PhotoViewer photos={job.photos} start={viewing} onClose={() => setViewing(null)} onTag={tagPhoto} onDelete={deletePhoto} />
    </>
  );
}
