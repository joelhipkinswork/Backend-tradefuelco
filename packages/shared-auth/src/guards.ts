import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from "@nestjs/common";
import type { RequestUser, UserRole } from "@tradefuel/shared-types";
import { verifyAccessToken } from "./tokens";

export const ROLES_KEY = "tradefuel:roles";

/** Restrict a route or controller to these roles. Use with `@UseGuards(JwtAuthGuard, RolesGuard)`. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** The signed-in user that JwtAuthGuard attached to the request. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestUser => ctx.switchToHttp().getRequest().user,
);

/** Requires `Authorization: Bearer <access token>` and attaches `request.user`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const header: string | undefined = request.headers["authorization"];
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }
    try {
      const payload = verifyAccessToken(header.slice("Bearer ".length));
      const user: RequestUser = { id: payload.sub, email: payload.email, role: payload.role };
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired access token");
    }
  }
}

/**
 * Checks `@Roles(...)` on the handler or controller. Reads the metadata with
 * Reflect directly so it needs no DI (works from this shared package as-is).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const roles: UserRole[] | undefined =
      Reflect.getMetadata(ROLES_KEY, context.getHandler()) ?? Reflect.getMetadata(ROLES_KEY, context.getClass());
    if (!roles?.length) return true;
    const user: RequestUser | undefined = context.switchToHttp().getRequest().user;
    if (!user) throw new UnauthorizedException();
    if (!roles.includes(user.role)) throw new ForbiddenException("You don't have access to this");
    return true;
  }
}
