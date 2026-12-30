import { useLocalSearchParams } from "expo-router";
import { DocEditor } from "@/components/doc-editor";

/** `/invoice/new?jobId=…` makes one for a job; `/invoice/<id>` edits a draft. */
export default function InvoiceScreen() {
  const { id, jobId } = useLocalSearchParams<{ id: string; jobId?: string }>();
  return <DocEditor key={id} kind="invoice" id={id} jobId={jobId} />;
}
