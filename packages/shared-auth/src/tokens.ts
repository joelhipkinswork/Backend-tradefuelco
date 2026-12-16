import jwt from "jsonwebtoken";
import { config } from "@tradefuel/shared-config";
import type { AccessTokenPayload, UserRole } from "@tradefuel/shared-types";

const ISSUER = "tradefuel-identity";

/** Signs a short-lived access token. Returns it with its lifetime in seconds. */
export function signAccessToken(user: { id: string; email: string; role: UserRole }) {
  const payload: Omit<AccessTokenPayload, "sub"> = { typ: "access", email: user.email, role: user.role };
  const token = jwt.sign(payload, config.jwt.accessSecret, {
    subject: user.id,
    issuer: ISSUER,
    expiresIn: config.jwt.accessTtl as jwt.SignOptions["expiresIn"],
  });
  const { exp, iat } = jwt.decode(token) as { exp: number; iat: number };
  return { token, expiresIn: exp - iat };
}

/** Throws if the token is invalid, expired, or not an access token. */
export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = jwt.verify(token, config.jwt.accessSecret, { issuer: ISSUER }) as Partial<AccessTokenPayload>;
  if (payload.typ !== "access" || !payload.sub || !payload.email || !payload.role) {
    throw new Error("Not an access token");
  }
  return { typ: "access", sub: payload.sub, email: payload.email, role: payload.role };
}
