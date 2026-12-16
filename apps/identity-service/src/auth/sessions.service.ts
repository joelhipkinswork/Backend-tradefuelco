import { ForbiddenException, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { prisma, type User } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import type { ClientMeta } from "../common/client-meta";
import { randomToken, sha256 } from "../common/crypto";

/** A refresh token presented again within this window is a concurrent refresh, not theft. */
const REUSE_GRACE_MS = 30_000;

/**
 * Refresh-token sessions. Each refresh rotates the token: the old session is
 * revoked and a new one created. Presenting an already-rotated token (outside
 * a short grace window) means it was stolen, so every session of that user is
 * revoked.
 */
@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  async create(userId: string, meta: ClientMeta) {
    const token = randomToken();
    const expiresAt = new Date(Date.now() + config.jwt.refreshTtlDays * 86_400_000);
    const session = await prisma.session.create({
      data: { userId, tokenHash: sha256(token), expiresAt, ip: meta.ip, userAgent: meta.userAgent },
    });
    return { token, expiresAt, sessionId: session.id };
  }

  async rotate(token: string, meta: ClientMeta): Promise<{ user: User; token: string; expiresAt: Date }> {
    const session = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!session) throw new UnauthorizedException("Invalid refresh token");

    if (session.revokedAt) {
      if (Date.now() - session.revokedAt.getTime() > REUSE_GRACE_MS) {
        this.logger.warn(`Refresh token reuse for user ${session.userId}: revoking all sessions`);
        await this.revokeAll(session.userId);
      }
      throw new UnauthorizedException("Refresh token already used");
    }
    if (session.expiresAt < new Date()) throw new UnauthorizedException("Session expired, sign in again");
    if (!session.user.isActive) {
      await this.revokeAll(session.userId);
      throw new ForbiddenException("This account is disabled");
    }

    const next = await this.create(session.userId, meta);
    // Claim the old token atomically; if another request rotated it first, undo ours.
    const claimed = await prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedById: next.sessionId },
    });
    if (claimed.count === 0) {
      await prisma.session.delete({ where: { id: next.sessionId } });
      throw new UnauthorizedException("Refresh token already used");
    }
    return { user: session.user, token: next.token, expiresAt: next.expiresAt };
  }

  async revoke(token: string) {
    await prisma.session.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string) {
    await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
