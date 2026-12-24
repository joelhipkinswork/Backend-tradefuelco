import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, authApi, companyStore, refresh, tokenStore } from "./api";
import type { AuthResponse, AuthUser } from "./types";

interface AuthState {
  user: AuthUser | null;
  /** True until the stored session has been checked. */
  loading: boolean;
  signIn(res: AuthResponse): Promise<void>;
  signOut(): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tokenStore.onSignedOut(() => setUser(null));
    (async () => {
      await companyStore.load();
      if (await refresh()) {
        try {
          setUser(await api<AuthUser>("/users/me"));
        } catch {}
      }
      setLoading(false);
    })();
  }, []);

  const signIn = useCallback(async (res: AuthResponse) => {
    await tokenStore.set(res.tokens);
    setUser(res.user);
  }, []);

  const signOut = useCallback(async () => {
    const rt = await tokenStore.refreshToken();
    if (rt) authApi.logout(rt).catch(() => {});
    await tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, signIn, signOut }), [user, loading, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

export const isTeam = (u: AuthUser | null) => u?.role === "ADMIN" || u?.role === "STAFF";
