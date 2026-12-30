import { existsSync, readFileSync } from "fs";
import { dirname, join, resolve } from "path";

/**
 * Loads the repo-root .env into process.env on import, without overriding
 * anything the shell/CI already set. Services run from apps/<service>, so we
 * walk up from cwd until we find it. Import this package before anything that
 * reads env (Prisma reads DATABASE_URL straight from process.env).
 */
function loadRootEnv(): string | undefined {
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
      return dir;
    }
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

const rootDir = loadRootEnv();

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
    crm: Number(process.env.CRM_SERVICE_PORT ?? 4402),
  },

  /** Internal URLs the gateway proxies to. Only the gateway is public. */
  services: {
    identity: stripSlash(process.env.IDENTITY_SERVICE_URL ?? "http://localhost:4401"),
    crm: stripSlash(process.env.CRM_SERVICE_URL ?? "http://localhost:4402"),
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

  /** Where uploaded job photos are kept. Put it on a persistent volume in production. */
  uploadDir: resolve(rootDir ?? process.cwd(), process.env.UPLOAD_DIR || "uploads"),
  /**
   * Where photos are kept. "local" = uploadDir, served by the API at /files/<name>.
   * "s3" = an S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2), served from S3_PUBLIC_URL.
   */
  storage: {
    driver: (process.env.STORAGE_DRIVER === "s3" ? "s3" : "local") as "local" | "s3",
    endpoint: process.env.S3_ENDPOINT ?? "",
    region: process.env.S3_REGION || "auto",
    bucket: process.env.S3_BUCKET ?? "",
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    /** Public address of the bucket, e.g. https://files.tradefuelco.com (no trailing slash). */
    publicUrl: stripSlash(process.env.S3_PUBLIC_URL ?? ""),
  },
  /** "Test payment" on homeowner invoices marks them paid with no money moving, so it is off in production. */
  testPayments: process.env.TEST_PAYMENTS ? process.env.TEST_PAYMENTS === "true" : !isProd,
  /** Gets client requests (new page, plan questions). Empty = only saved in the dashboard. */
  supportEmail: process.env.SUPPORT_EMAIL ?? "",
  /** Anyone can create an account. Off: only people with an open invite (or an existing account) get in. Default on in dev, off in production. */
  publicSignup: process.env.PUBLIC_SIGNUP ? process.env.PUBLIC_SIGNUP === "true" : !isProd,

  mail: {
    smtpHost: process.env.SMTP_HOST ?? "",
    smtpPort: Number(process.env.SMTP_PORT ?? 587),
    smtpUser: process.env.SMTP_USER ?? "",
    smtpPass: process.env.SMTP_PASS ?? "",
    from: process.env.MAIL_FROM ?? "Trade Fuel <no-reply@tradefuelco.com>",
  },
};

export type AppConfig = typeof config;
