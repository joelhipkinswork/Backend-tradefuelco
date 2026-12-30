import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma, type Prisma } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import { sendMail } from "@tradefuel/shared-mail";
import type { AiSettings, ClientRow, CompanySummary, MemberRole, NotifySettings, PaymentSettings, RequestUser, SendResult, Workspace } from "@tradefuel/shared-types";
import { createHash } from "crypto";
import { type CompanyCtx, isTeam } from "../common/company.guard";
import { DAY, must, nextRef, token } from "../common/db";
import { deletePhotos } from "../common/files";
import { canEmail } from "../common/mail";
import type { BillDto, CreateClientDto, CreateCompanyDto, InviteDto, UpdateCompanyDto, UpdatePlanDto } from "../dto/crm.dto";
import { SAMPLE_COMPANY, seedSample } from "../sample/sample";
import { defaultAi, defaultNotify, defaultPayments, servicesFor } from "./defaults";
import * as present from "./present";

const INVITE_DAYS = 14;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const json = (v: object) => v as Prisma.InputJsonObject;

const settings = (name: string, trade: string) => ({
  services: servicesFor(trade), intakeKey: token(), ai: json(defaultAi(name)), payments: json(defaultPayments), notify: json(defaultNotify),
});

@Injectable()
export class CompanyService {
  /** Businesses this person can open. */
  async mine(user: RequestUser): Promise<CompanySummary[]> {
    return prisma.company.findMany({
      where: isTeam(user) ? {} : { members: { some: { userId: user.id } } },
      orderBy: [{ isDemo: "asc" }, { name: "asc" }],
      select: { id: true, name: true, trade: true, isDemo: true },
    });
  }

  /** A contractor setting up their own business. */
  async create(user: RequestUser, dto: CreateCompanyDto) {
    if (isTeam(user)) throw new BadRequestException("Add clients from the Clients page");
    if (await prisma.member.count({ where: { userId: user.id, role: "Owner" } })) throw new ConflictException("You already have a business set up");
    const trade = dto.trade ?? "";
    const c = await prisma.company.create({
      data: { name: dto.name, trade, email: user.email, ...settings(dto.name, trade), members: { create: { userId: user.id, email: user.email, role: "Owner" } } },
    });
    return { id: c.id };
  }

  /** The Trade Fuel team adding a client; the owner gets an invite. */
  async createClient(dto: CreateClientDto) {
    const trade = dto.trade ?? "";
    const c = await prisma.company.create({ data: { name: dto.name, trade, plan: dto.plan, ...settings(dto.name, trade) } });
    return { id: c.id, invite: await this.invite(c.id, { email: dto.ownerEmail, role: "Owner" }) };
  }

  async createSample() {
    const existing = await prisma.company.findFirst({ where: { isDemo: true } });
    if (existing) return { id: existing.id };
    return prisma.$transaction(async (tx) => {
      const c = await tx.company.create({ data: { ...SAMPLE_COMPANY, ...settings(SAMPLE_COMPANY.name, SAMPLE_COMPANY.trade), isDemo: true } });
      await seedSample(tx, c.id);
      return { id: c.id };
    }, { timeout: 30_000 });
  }

  /** Puts the sample business back to how it started. Refused for real ones. */
  async resetSample(ctx: CompanyCtx) {
    const c = await prisma.company.findUniqueOrThrow({ where: { id: ctx.id } });
    if (!c.isDemo) throw new ForbiddenException("Only the sample business can be reset");
    const photos = await prisma.photo.findMany({ where: { companyId: c.id }, select: { src: true, thumb: true } });
    await prisma.$transaction(async (tx) => {
      const where = { companyId: c.id };
      await tx.lead.deleteMany({ where });
      await tx.customer.deleteMany({ where }); // takes jobs, quotes, invoices, photos, notes, showcases with it
      await tx.thread.deleteMany({ where });
      await tx.appointment.deleteMany({ where });
      await tx.post.deleteMany({ where });
      await tx.emailCampaign.deleteMany({ where });
      await tx.priceItem.deleteMany({ where });
      await tx.call.deleteMany({ where });
      await tx.campaign.deleteMany({ where });
      await tx.review.deleteMany({ where });
      await tx.site.deleteMany({ where });
      await tx.supportRequest.deleteMany({ where });
      await tx.bill.deleteMany({ where });
      await tx.counter.deleteMany({ where });
      const { services, ai, payments, notify } = settings(SAMPLE_COMPANY.name, SAMPLE_COMPANY.trade);
      await tx.company.update({ where: { id: c.id }, data: { ...SAMPLE_COMPANY, services, ai, payments, notify } });
      await seedSample(tx, c.id);
    }, { timeout: 30_000 });
    await deletePhotos(photos.flatMap((p) => [p.src, p.thumb]));
    return { id: c.id };
  }

  async workspace(ctx: CompanyCtx, user: RequestUser): Promise<Workspace> {
    const where = { companyId: ctx.id };
    const newest = { createdAt: "desc" } as const;
    const year = new Date(Date.now() - 400 * DAY); // enough for a 12-month report
    const [c, leads, customers, jobs, quotes, invoices, threads, appointments, posts, showcases, emails, priceList, calls, campaigns, adStats, reviews, sites, requests, bills, members] =
      await Promise.all([
        prisma.company.findUniqueOrThrow({ where: { id: ctx.id } }),
        prisma.lead.findMany({ where: { ...where, createdAt: { gte: year } }, orderBy: newest, include: { notes: { orderBy: newest } } }),
        prisma.customer.findMany({ where, orderBy: newest }),
        prisma.job.findMany({ where, orderBy: newest, include: { photos: { orderBy: { createdAt: "asc" } }, notes: { orderBy: newest } } }),
        prisma.quote.findMany({ where, orderBy: newest }),
        prisma.invoice.findMany({ where, orderBy: newest }),
        prisma.thread.findMany({ where, orderBy: newest, include: { messages: { orderBy: newest, take: 200 } } }),
        prisma.appointment.findMany({ where: { ...where, start: { gte: year } }, orderBy: { start: "asc" } }),
        prisma.post.findMany({ where, orderBy: newest }),
        prisma.showcase.findMany({ where, orderBy: newest }),
        prisma.emailCampaign.findMany({ where, orderBy: newest }),
        prisma.priceItem.findMany({ where, orderBy: { createdAt: "asc" } }),
        prisma.call.findMany({ where: { ...where, at: { gte: year } }, orderBy: { at: "desc" } }),
        prisma.campaign.findMany({ where, orderBy: { createdAt: "asc" } }),
        prisma.adStat.findMany({ where: { ...where, date: { gte: year } }, orderBy: { date: "asc" } }),
        prisma.review.findMany({ where, orderBy: { at: "desc" } }),
        prisma.site.findMany({ where, orderBy: { createdAt: "asc" } }),
        prisma.supportRequest.findMany({ where, orderBy: newest }),
        prisma.bill.findMany({ where, orderBy: { date: "desc" } }),
        prisma.member.findMany({ where, orderBy: { createdAt: "asc" }, include: { user: true } }),
      ]);
    return {
      company: present.company(c), role: ctx.role, canEmail: canEmail(c),
      leads: leads.map(present.lead), customers: customers.map(present.customer), jobs: jobs.map(present.job),
      quotes: quotes.map(present.quote), invoices: invoices.map(present.invoice), threads: threads.map(present.thread),
      appointments: appointments.map(present.appointment), posts: posts.map(present.post), showcases: showcases.map(present.showcase),
      emails: emails.map(present.email), priceList: priceList.map(present.priceItem), calls: calls.map(present.call),
      campaigns: campaigns.map(present.campaign), adStats: adStats.map(present.adStat), reviews: reviews.map(present.review),
      sites: sites.map(present.site), requests: requests.map(present.request), bills: bills.map(present.bill),
      members: members.map((m) => present.member(m, user.id)),
      ai: c.ai as unknown as AiSettings, payments: c.payments as unknown as PaymentSettings, notify: c.notify as unknown as NotifySettings,
    };
  }

  async update(ctx: CompanyCtx, dto: UpdateCompanyDto) {
    const { ai, payments, notify, ...rest } = dto;
    await prisma.company.update({
      where: { id: ctx.id },
      data: { ...rest, ...(ai && { ai: json(ai) }), ...(payments && { payments: json(payments) }), ...(notify && { notify: json(notify) }) },
    });
    return { id: ctx.id };
  }

  /* ── Team ── */

  async invite(companyId: string, dto: InviteDto): Promise<SendResult & { link: string }> {
    const email = dto.email.toLowerCase();
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const existing = await prisma.member.findUnique({ where: { companyId_email: { companyId, email } } });
    if (existing?.userId) throw new ConflictException("This person is already on the team");
    const code = token();
    const data = { role: dto.role, inviteHash: hash(code), inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * DAY) };
    // Inviting the same address again replaces the old link.
    const m = await prisma.member.upsert({ where: { companyId_email: { companyId, email } }, create: { companyId, email, ...data }, update: data });
    const link = `${config.dashboardUrl}/invite/${code}`;
    if (company.isDemo) return { id: m.id, link, emailed: false, reason: "sample" };
    const text = `You have been invited to ${company.name} on Trade Fuel, where the business keeps its leads, jobs, quotes and invoices.\n\nOpen this link to join. It works for ${INVITE_DAYS} days:\n\n${link}`;
    const emailed = await sendMail({ to: email, subject: `Join ${company.name} on Trade Fuel`, text }).catch(() => null);
    return { id: m.id, link, emailed: !!emailed, ...(emailed === null ? { reason: "failed" as const } : !emailed && { reason: "not-set-up" as const }) };
  }

  async readInvite(code: string) {
    const m = await prisma.member.findUnique({ where: { inviteHash: hash(code) }, include: { company: { select: { name: true } } } });
    if (!m || m.userId || !m.inviteExpiresAt || m.inviteExpiresAt < new Date()) throw new NotFoundException("This invite has expired or was already used");
    return { company: m.company.name, email: m.email, role: m.role as MemberRole, companyId: m.companyId, id: m.id };
  }

  /** The link itself is the proof: whoever holds it can join once, with any login. */
  async acceptInvite(user: RequestUser, code: string) {
    const invite = await this.readInvite(code);
    if (await prisma.member.count({ where: { companyId: invite.companyId, userId: user.id } })) throw new ConflictException("You are already on this team");
    const { count } = await prisma.member.updateMany({ where: { id: invite.id, userId: null }, data: { userId: user.id, inviteHash: null, inviteExpiresAt: null } });
    if (!count) throw new NotFoundException("This invite has expired or was already used");
    return { id: invite.companyId };
  }

  private async memberToChange(ctx: CompanyCtx, id: string, newRole?: string) {
    const m = must(await prisma.member.findFirst({ where: { id, companyId: ctx.id } }), "Team member");
    if (ctx.role !== "Owner" && (m.role === "Owner" || newRole === "Owner")) throw new ForbiddenException("Only an owner can change owners");
    if (m.role === "Owner" && m.userId && newRole !== "Owner") {
      const owners = await prisma.member.count({ where: { companyId: ctx.id, role: "Owner", userId: { not: null } } });
      if (owners <= 1) throw new BadRequestException("A business needs at least one owner");
    }
    return m;
  }
  async inviteAs(ctx: CompanyCtx, dto: InviteDto) {
    if (dto.role === "Owner" && ctx.role !== "Owner") throw new ForbiddenException("Only an owner can invite another owner");
    const existing = await prisma.member.findUnique({ where: { companyId_email: { companyId: ctx.id, email: dto.email.toLowerCase() } } });
    if (existing?.role === "Owner" && ctx.role !== "Owner") throw new ForbiddenException("Only an owner can change owners");
    return this.invite(ctx.id, dto);
  }
  async setRole(ctx: CompanyCtx, id: string, role: string) {
    await this.memberToChange(ctx, id, role);
    await prisma.member.update({ where: { id }, data: { role } });
    return { id };
  }
  async removeMember(ctx: CompanyCtx, id: string) {
    await this.memberToChange(ctx, id);
    await prisma.member.delete({ where: { id } });
    return { id };
  }

  /* ── Trade Fuel team ── */

  async clients(): Promise<ClientRow[]> {
    const since = new Date(Date.now() - 30 * DAY);
    const [companies, spend, billed] = await Promise.all([
      prisma.company.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          members: { where: { role: "Owner" }, include: { user: true }, orderBy: { createdAt: "asc" }, take: 1 },
          _count: { select: { leads: { where: { createdAt: { gte: since } } }, requests: { where: { status: "Open" } } } },
        },
      }),
      prisma.adStat.groupBy({ by: ["companyId"], where: { date: { gte: since } }, _sum: { spend: true } }),
      prisma.bill.groupBy({ by: ["companyId"], where: { date: { gte: since } }, _sum: { amount: true } }),
    ]);
    return companies.map((c) => ({
      id: c.id, name: c.name, trade: c.trade, plan: c.plan, status: c.status as ClientRow["status"], isDemo: c.isDemo, createdAt: c.createdAt.toISOString(),
      owner: c.members[0]?.user?.name ?? c.members[0]?.email ?? "", leads30: c._count.leads, openRequests: c._count.requests,
      spend30: Number(spend.find((s) => s.companyId === c.id)?._sum.spend ?? 0), billed: Number(billed.find((b) => b.companyId === c.id)?._sum.amount ?? 0),
    }));
  }
  async setPlan(ctx: CompanyCtx, dto: UpdatePlanDto) {
    await prisma.company.update({ where: { id: ctx.id }, data: dto });
    return { id: ctx.id };
  }
  async addBill(ctx: CompanyCtx, dto: BillDto) {
    return prisma.$transaction(async (tx) => {
      const b = await tx.bill.create({ data: { ...dto, companyId: ctx.id, ref: await nextRef(tx, ctx.id, "bill") } });
      return { id: b.id };
    });
  }
  async setBill(ctx: CompanyCtx, id: string, status: string) {
    const { count } = await prisma.bill.updateMany({ where: { id, companyId: ctx.id }, data: { status } });
    must(count || null, "Bill");
    return { id };
  }
  async ask(ctx: CompanyCtx, user: RequestUser, text: string) {
    const r = await prisma.supportRequest.create({ data: { companyId: ctx.id, text }, include: { company: true } });
    if (config.supportEmail && !r.company.isDemo) {
      void sendMail({ to: config.supportEmail, subject: `Request from ${r.company.name}`, text: `${text}\n\nFrom ${user.email}`, replyTo: user.email }).catch(() => {});
    }
    return { id: r.id };
  }
  async setRequest(ctx: CompanyCtx, id: string, status: string) {
    const { count } = await prisma.supportRequest.updateMany({ where: { id, companyId: ctx.id }, data: { status } });
    must(count || null, "Request");
    return { id };
  }
}
