import {
  CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, NotFoundException, SetMetadata,
} from "@nestjs/common";
import { prisma } from "@tradefuel/database";
import type { MemberRole, RequestUser } from "@tradefuel/shared-types";

/** The business a request is about, checked against who is asking. */
export interface CompanyCtx {
  id: string;
  role: MemberRole;
  /** Trade Fuel staff, who can open any client. */
  team: boolean;
}

export const isTeam = (u: RequestUser) => u.role === "ADMIN" || u.role === "STAFF";
const UUID = /^[0-9a-f-]{36}$/i;

const LEVEL = "tradefuel:level";
/** Owners and managers (and the Trade Fuel team): settings, team, payment options. */
export const ManagersOnly = () => SetMetadata(LEVEL, "manager");
/** The Trade Fuel team: campaign numbers, websites, plan, bills. */
export const TeamOnly = () => SetMetadata(LEVEL, "team");

export const Company = createParamDecorator((_: unknown, ctx: ExecutionContext): CompanyCtx => ctx.switchToHttp().getRequest().company);

/**
 * Runs after JwtAuthGuard. Picks the business from X-Company-Id, or the person's
 * first one, and refuses if they don't belong to it. Every query in this service
 * filters by the id it attaches.
 */
@Injectable()
export class CompanyGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const user: RequestUser = req.user;
    const wanted: unknown = req.headers["x-company-id"];
    const id = typeof wanted === "string" && UUID.test(wanted) ? wanted : undefined;
    const team = isTeam(user);

    const member = await prisma.member.findFirst({
      where: { userId: user.id, ...(id && { companyId: id }) },
      orderBy: { createdAt: "asc" },
    });
    let companyId = member?.companyId;
    if (!companyId && team) {
      companyId = (await prisma.company.findFirst({ where: id ? { id } : {}, orderBy: [{ isDemo: "desc" }, { createdAt: "asc" }], select: { id: true } }))?.id;
    }
    // Same answer for "doesn't exist" and "not yours".
    if (!companyId) throw new NotFoundException("No business found for this account");

    const company: CompanyCtx = { id: companyId, role: team ? "Owner" : (member!.role as MemberRole), team };
    const level = Reflect.getMetadata(LEVEL, ctx.getHandler()) ?? Reflect.getMetadata(LEVEL, ctx.getClass());
    if (level === "team" && !team) throw new ForbiddenException("Only the Trade Fuel team can change this");
    if (level === "manager" && company.role !== "Owner" && company.role !== "Manager") {
      throw new ForbiddenException("Only an owner or manager can change this");
    }
    req.company = company;
    return true;
  }
}
