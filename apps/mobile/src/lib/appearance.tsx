import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";
import { palettes, type Palette } from "./theme";

/** What the person picked in More → Appearance. "system" follows the phone's setting. */
export type AppearanceMode = "system" | "light" | "dark";
export const APPEARANCE_MODES: readonly AppearanceMode[] = ["system", "light", "dark"];

const KEY = "tf.appearance";
const store = {
  get: () => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null) : SecureStore.getItemAsync(KEY)),
  set: (v: string) => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.setItem(KEY, v)) : SecureStore.setItemAsync(KEY, v)),
};
const isMode = (v: unknown): v is AppearanceMode => APPEARANCE_MODES.includes(v as AppearanceMode);

interface Ctx { mode: AppearanceMode; scheme: "light" | "dark"; colors: Palette; setMode: (m: AppearanceMode) => void; ready: boolean }
const AppearanceCtx = createContext<Ctx | null>(null);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<AppearanceMode>("system");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    store.get().then((v) => {
      if (isMode(v)) setModeState(v);
      setReady(true);
    }, () => setReady(true));
  }, []);

  // Native alerts, the keyboard and pickers follow the choice too. "unspecified" hands control back to the phone.
  useEffect(() => {
    if (Platform.OS !== "web" && ready) Appearance.setColorScheme?.(mode === "system" ? "unspecified" : mode);
  }, [mode, ready]);

  const setMode = useCallback((m: AppearanceMode) => {
    setModeState(m);
    store.set(m).catch(() => {});
  }, []);

  // While an override is set, useColorScheme reports the override, so "system" must read it only when no override is set.
  const scheme: "light" | "dark" = mode === "system" ? (system === "dark" ? "dark" : "light") : mode;
  const value = useMemo(() => ({ mode, scheme, colors: palettes[scheme], setMode, ready }), [mode, scheme, setMode, ready]);
  return <AppearanceCtx.Provider value={value}>{children}</AppearanceCtx.Provider>;
}

export function useAppearance() {
  const ctx = useContext(AppearanceCtx);
  if (!ctx) throw new Error("useAppearance outside AppearanceProvider");
  return ctx;
}

/** The current palette (light or dark). */
export const useColors = () => useAppearance().colors;
