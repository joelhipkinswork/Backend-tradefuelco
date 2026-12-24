import { useState } from "react";
import { useWorkspace } from "./workspace";

/** Pull-to-refresh state wired to the workspace reload. */
export function useRefresh() {
  const { reload } = useWorkspace();
  const [refreshing, setRefreshing] = useState(false);
  return {
    refreshing,
    onRefresh: async () => {
      setRefreshing(true);
      await reload();
      setRefreshing(false);
    },
  };
}
