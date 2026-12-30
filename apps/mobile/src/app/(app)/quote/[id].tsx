import { useLocalSearchParams } from "expo-router";
import { DocEditor } from "@/components/doc-editor";

/** `/quote/new?jobId=…` makes one for a job; `/quote/<id>` edits a draft. */
export default function QuoteScreen() {
  const { id, jobId } = useLocalSearchParams<{ id: string; jobId?: string }>();
  return <DocEditor key={id} kind="quote" id={id} jobId={jobId} />;
}
