import { createHash, randomBytes } from "crypto";

/** High-entropy opaque token for refresh/reset links. */
export const randomToken = (bytes = 48) => randomBytes(bytes).toString("base64url");

/** Tokens are random, so a fast hash is enough; only the hash is stored. */
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
