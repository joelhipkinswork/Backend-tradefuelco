import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { ApiError, companyStore, crm } from "./api";
import type { Workspace } from "./types";

export interface CompanySummary { id: string; name: string; trade: string; isDemo: boolean }

type Status = "loading" | "ready" | "no-company" | "error";

interface WorkspaceState {
  ws: Workspace | null;
  status: Status;
  error: string | null;
  companies: CompanySummary[];
  reload(): Promise<void>;
  openCompany(id: string): Promise<void>;
  /** Runs a change, reloads, and shows an alert on failure. Returns null after an error. */
  run<T>(fn: () => Promise<T>): Promise<T | null>;
}

const Ctx = createContext<WorkspaceState | null>(null);
const POLL_MS = 30_000;

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const last = useRef("");

  const reload = useCallback(async () => {
    try {
      const list = await crm<CompanySummary[]>("GET", "companies");
      setCompanies(list);
      if (list.length === 0) {
        setStatus("no-company");
        return;
      }
      const cur = companyStore.get();
      if (!cur || !list.some((c) => c.id === cur)) await companyStore.set((list.find((c) => !c.isDemo) ?? list[0]).id);
      const text = JSON.stringify(await crm<Workspace>("GET", "workspace"));
      if (text !== last.current) {
        last.current = text;
        setWs(JSON.parse(text));
      }
      setError(null);
      setStatus("ready");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setStatus("no-company");
      else {
        setError((e as Error).message);
        setStatus((s) => (s === "ready" ? s : "error"));
      }
    }
  }, []);

  const openCompany = useCallback(
    async (id: string) => {
      await companyStore.set(id);
      last.current = "";
      setWs(null);
      setStatus("loading");
      await reload();
    },
    [reload],
  );

  const run = useCallback(
    async <T,>(fn: () => Promise<T>) => {
      try {
        const out = await fn();
        await reload();
        return out;
      } catch (e) {
        Alert.alert("That didn't work", (e as Error).message);
        await reload();
        return null;
      }
    },
    [reload],
  );

  useEffect(() => {
    // reload is async: its state updates land after the fetch, not during this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
    let timer = setInterval(reload, POLL_MS);
    const sub = AppState.addEventListener("change", (s) => {
      clearInterval(timer);
      if (s === "active") {
        reload();
        timer = setInterval(reload, POLL_MS);
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [reload]);

  const value = useMemo(() => ({ ws, status, error, companies, reload, openCompany, run }), [ws, status, error, companies, reload, openCompany, run]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWorkspace outside WorkspaceProvider");
  return ctx;
}

/** The loaded workspace; only use under screens that render after status is "ready". */
export function useWs() {
  const { ws } = useWorkspace();
  return ws!;
}
