import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { AuthResponse, AuthTokens } from "./types";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://api.tradefuelco.com").replace(/\/+$/, "");

const REFRESH_KEY = "tf.refresh";
const COMPANY_KEY = "tf.company";

/** SecureStore on phones; localStorage when running in a browser for testing. */
const vault = {
  get: (k: string) => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};

let accessToken: string | null = null;
let company: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: (() => void) | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** The business being looked at. Null = the person's own; the Trade Fuel team can pick any client. */
export const companyStore = {
  load: async () => (company = await vault.get(COMPANY_KEY)),
  get: () => company,
  set: async (id: string | null) => {
    company = id;
    await (id ? vault.set(COMPANY_KEY, id) : vault.del(COMPANY_KEY));
  },
};

export const tokenStore = {
  async set(tokens: AuthTokens) {
    accessToken = tokens.accessToken;
    await vault.set(REFRESH_KEY, tokens.refreshToken);
  },
  async clear() {
    accessToken = null;
    await companyStore.set(null);
    await vault.del(REFRESH_KEY);
  },
  refreshToken: () => vault.get(REFRESH_KEY),
  onSignedOut(cb: () => void) {
    onSignedOut = cb;
  },
};

async function raw<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (auth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (auth && company) headers.set("X-Company-Id", company);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers }).catch(() => {
    throw new ApiError(0, "Can't reach Trade Fuel. Check your connection and try again.");
  });
  if (!res.ok) {
    let message = res.statusText || "Something went wrong";
    try {
      const body = await res.json();
      message = Array.isArray(body.message) ? body.message.join(", ") : (body.message ?? message);
    } catch {}
    throw new ApiError(res.status, message);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Swaps the stored refresh token for a new pair. Shared by parallel callers. */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const rt = await tokenStore.refreshToken();
    if (!rt) return false;
    try {
      const res = await raw<AuthResponse>("/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken: rt }) }, false);
      await tokenStore.set(res.tokens);
      return true;
    } catch (e) {
      // Only a real "no" from the server signs out; a dropped connection keeps the session for later.
      if (e instanceof ApiError && e.status !== 0) await tokenStore.clear();
      return false;
    }
  })().finally(() => (refreshing = null));
  return refreshing;
}

/** Signed-in request; tries once more after a refresh on 401. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!accessToken) await refresh();
  try {
    return await raw<T>(path, init);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && (await refresh())) return raw<T>(path, init);
    if (e instanceof ApiError && e.status === 401) onSignedOut?.();
    throw e;
  }
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const authApi = {
  login: (email: string, password: string) => raw<AuthResponse>("/auth/login", post({ email, password }), false),
  forgot: (email: string) => raw<void>("/auth/password/forgot", post({ email }), false),
  logout: (refreshToken: string) => raw<void>("/auth/logout", post({ refreshToken }), false),
};

/** crm-service call through the gateway. */
export function crm<T = unknown>(method: string, path: string, body?: unknown) {
  return api<T>(`/crm/${path}`, { method, ...(body !== undefined && { body: body instanceof FormData ? body : JSON.stringify(body) }) });
}

/** Turns a stored photo path (/files/…) into a full URL. */
export const fileUrl = (src: string) => (src.startsWith("/") ? `${API_URL}${src}` : src);
