import type { User } from "@tradefuel/database";
import type { AuthUser } from "@tradefuel/shared-types";

/** The only shape a user leaves the service in — never the hash or Google id. */
export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    isActive: user.isActive,
    hasPassword: !!user.passwordHash,
    googleLinked: !!user.googleId,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
