import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { prisma, type User } from "@tradefuel/database";
import { signAccessToken } from "@tradefuel/shared-auth";
import { config } from "@tradefuel/shared-config";
import type { AuthResponse } from "@tradefuel/shared-types";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import type { ClientMeta } from "../common/client-meta";
import { normalizeEmail, randomToken, sha256 } from "../common/crypto";
import { MailService } from "../mail/mail.service";
import { toAuthUser } from "../users/user.presenter";
import type { ChangePasswordDto, RegisterDto } from "./dto/auth.dto";
import { SessionsService } from "./sessions.service";

const BCRYPT_ROUNDS = 12;
const RESET_TTL_MS = 60 * 60 * 1000;
// Compared against when the email is unknown, so a miss takes as long as a hit.
const DUMMY_HASH = bcrypt.hashSync("tradefuel-timing-equalizer", BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly google = new OAuth2Client();

  constructor(
    private readonly sessions: SessionsService,
    private readonly mail: MailService,
  ) {}

  /** What the sign-in screens should offer. */
  options() {
    return { signup: config.publicSignup, google: config.google.clientIds.length > 0 };
  }

  /** With public sign-up off, a new account needs an open invite for that email. */
  private async assertCanSignUp(email: string) {
    if (config.publicSignup) return;
    const invite = await prisma.member.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, userId: null, inviteExpiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (!invite) throw new ForbiddenException("Accounts are by invite only. Ask Trade Fuel or your business owner for an invite.");
  }

  async register(dto: RegisterDto, meta: ClientMeta): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);
    if (await prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException("An account with this email already exists");
    }
    await this.assertCanSignUp(email);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        name: dto.name?.trim() || null,
        lastLoginAt: new Date(),
      },
    });
    return this.issue(user, meta);
  }

  async login(emailInput: string, password: string, meta: ClientMeta): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({ where: { email: normalizeEmail(emailInput) } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.passwordHash || !ok) {
      throw new UnauthorizedException("Invalid email or password");
    }
    return this.signIn(user, meta);
  }

  /**
   * Sign in or sign up with a Google ID token. Works for the web dashboard
   * (Google Identity Services) and the mobile app (native Google Sign-In):
   * each platform's OAuth client ID is listed in GOOGLE_CLIENT_IDS.
   */
  async loginWithGoogle(idToken: string, meta: ClientMeta): Promise<AuthResponse> {
    if (config.google.clientIds.length === 0) {
      throw new ServiceUnavailableException("Google sign-in isn't set up on this server");
    }
    let payload;
    try {
      const ticket = await this.google.verifyIdToken({ idToken, audience: config.google.clientIds });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException("Google sign-in failed, try again");
    }
    if (!payload?.sub || !payload.email) throw new UnauthorizedException("Google sign-in failed, try again");
    if (!payload.email_verified) throw new UnauthorizedException("Your Google account's email isn't verified");

    const email = normalizeEmail(payload.email);
    let user =
      (await prisma.user.findUnique({ where: { googleId: payload.sub } })) ??
      (await prisma.user.findUnique({ where: { email } }));

    if (!user) {
      await this.assertCanSignUp(email);
      user = await prisma.user.create({
        data: {
          email,
          googleId: payload.sub,
          name: payload.name ?? null,
          avatarUrl: payload.picture ?? null,
          emailVerified: true,
        },
      });
    } else if (!user.googleId) {
      // Existing email/password account: Google has verified the same email, so link it.
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId: payload.sub, emailVerified: true, avatarUrl: user.avatarUrl ?? payload.picture ?? null },
      });
    }
    return this.signIn(user, meta);
  }

  async refresh(refreshToken: string, meta: ClientMeta): Promise<AuthResponse> {
    const { user, token, expiresAt } = await this.sessions.rotate(refreshToken, meta);
    return this.respond(user, token, expiresAt);
  }

  async logout(refreshToken: string) {
    await this.sessions.revoke(refreshToken);
    return { success: true };
  }

  async logoutAll(userId: string) {
    await this.sessions.revokeAll(userId);
    return { success: true };
  }

  /** Always answers the same way, so it can't be used to find out who has an account. */
  async forgotPassword(emailInput: string) {
    const user = await prisma.user.findUnique({ where: { email: normalizeEmail(emailInput) } });
    if (user?.isActive) {
      const token = randomToken(32);
      await prisma.$transaction([
        prisma.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
        prisma.passwordReset.create({
          data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
        }),
      ]);
      const link = `${config.dashboardUrl}/reset-password?token=${encodeURIComponent(token)}`;
      await this.mail.sendPasswordReset(user.email, user.name, link).catch((err) => {
        this.logger.error(`Password reset email to ${user.email} failed: ${err}`);
      });
    }
    return { success: true };
  }

  async resetPassword(token: string, password: string) {
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      throw new BadRequestException("This reset link is invalid or has expired");
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await prisma.$transaction([
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      // They proved they own the email, so it counts as verified.
      prisma.user.update({ where: { id: reset.userId }, data: { passwordHash, emailVerified: true } }),
      prisma.session.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    return { success: true };
  }

  /** Signs out every other device and returns fresh tokens for this one. */
  async changePassword(userId: string, dto: ChangePasswordDto, meta: ClientMeta): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    if (user.passwordHash) {
      if (!dto.currentPassword || !(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
        throw new BadRequestException("Current password is incorrect");
      }
    }
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS) },
    });
    await this.sessions.revokeAll(userId);
    return this.issue(updated, meta);
  }

  private async signIn(user: User, meta: ClientMeta) {
    if (!user.isActive) throw new ForbiddenException("This account is disabled");
    const updated = await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.issue(updated, meta);
  }

  private async issue(user: User, meta: ClientMeta): Promise<AuthResponse> {
    const session = await this.sessions.create(user.id, meta);
    return this.respond(user, session.token, session.expiresAt);
  }

  private respond(user: User, refreshToken: string, refreshExpiresAt: Date): AuthResponse {
    const access = signAccessToken(user);
    return {
      user: toAuthUser(user),
      tokens: {
        accessToken: access.token,
        accessTokenExpiresIn: access.expiresIn,
        refreshToken,
        refreshTokenExpiresAt: refreshExpiresAt.toISOString(),
      },
    };
  }
}
