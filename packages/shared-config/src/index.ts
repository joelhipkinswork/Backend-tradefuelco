import { existsSync, readFileSync } from "fs";
import { dirname, join } from "path";

/**
 * Loads the repo-root .env into process.env on import, without overriding
 * anything the shell/CI already set. Services run from apps/<service>, so we
 * walk up from cwd until we find it. Import this package before anything that
 * reads env (Prisma reads DATABASE_URL straight from process.env).
 */
function loadRootEnv() {
  let dir = process.cwd();
  for (;;) {
    const file = join(dir, ".env");
    if (existsSync(file) && existsSync(join(dir, "pnpm-workspace.yaml"))) {
      for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
        const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
        if (!match) continue;
        const [, key, raw] = match;
        if (process.env[key] !== undefined) continue;
        process.env[key] = raw.trim().replace(/^(['"])(.*)\1$/, "$2");
      }
      return;
    }
    const parent = dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}

loadRootEnv();

const isProd = process.env.NODE_ENV === "production";

function required(name: string, devFallback?: string): string {
  const value = process.env[name] || (isProd ? undefined : devFallback);
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function list(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

const stripSlash = (url: string) => url.replace(/\/+$/, "");

export const config = {
  isProd,
  nodeEnv: process.env.NODE_ENV ?? "development",

  ports: {
    gateway: Number(process.env.GATEWAY_PORT ?? 4400),
    identity: Number(process.env.IDENTITY_SERVICE_PORT ?? 4401),
  },

  /** Internal URLs the gateway proxies to. Only the gateway is public. */
  services: {
    identity: stripSlash(process.env.IDENTITY_SERVICE_URL ?? "http://localhost:4401"),
  },

  jwt: {
    accessSecret: required("JWT_ACCESS_SECRET", "dev-only-access-secret-change-me"),
    accessTtl: process.env.JWT_ACCESS_TTL ?? "15m",
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
  },

  google: {
    /** Web + iOS + Android OAuth client IDs; an ID token for any of them is accepted. */
    clientIds: list("GOOGLE_CLIENT_IDS"),
  },

  corsOrigins: list("CORS_ORIGINS"),
  dashboardUrl: stripSlash(process.env.DASHBOARD_URL ?? "http://localhost:4300"),

  mail: {
    smtpHost: process.env.SMTP_HOST ?? "",
    smtpPort: Number(process.env.SMTP_PORT ?? 587),
    smtpUser: process.env.SMTP_USER ?? "",
    smtpPass: process.env.SMTP_PASS ?? "",
    from: process.env.MAIL_FROM ?? "Trade Fuel <no-reply@tradefuelco.com>",
  },
};

export type AppConfig = typeof config;
