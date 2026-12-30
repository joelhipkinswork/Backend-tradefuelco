import { router } from "expo-router";
import { CustomerPicker } from "@/components/form";
import { Page } from "@/components/ui";
import { useRefresh } from "@/lib/useRefresh";
import { useWs } from "@/lib/workspace";

/** Everyone the business has worked with or quoted. */
export default function Customers() {
  const ws = useWs();
  const refresh = useRefresh();
  return (
    <Page {...refresh} keyboardShouldPersistTaps="handled">
      <CustomerPicker customers={ws.customers} onPick={(c) => router.push(`/customer/${c.id}`)} onNew={() => router.push("/customer/edit")} />
    </Page>
  );
}
