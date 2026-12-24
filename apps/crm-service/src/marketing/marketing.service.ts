import { BadRequestException, ConflictException, Injectable, Logger } from "@nestjs/common";
import { prisma } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import type { SendResult } from "@tradefuel/shared-types";
import { must } from "../common/db";
import { canEmail, mailCustomer } from "../common/mail";
import type { AdStatDto, CampaignDto, EmailDto, PostDto, PriceItemDto, ReviewDto, SiteDto, UpdateCampaignDto, UpdatePostDto, UpdateShowcaseDto } from "../dto/crm.dto";

@Injectable()
export class MarketingService {
  /* ── Social posts: planned here; nothing is published until accounts are connected ── */
  private async checkPost(cid: string, p: UpdatePostDto) {
    if (p.photo) must(await prisma.photo.findFirst({ where: { companyId: cid, src: p.photo } }), "Photo");
  }
  async addPost(cid: string, dto: PostDto) {
    await this.checkPost(cid, dto);
    if (dto.status === "Scheduled" && dto.channels.includes("Instagram") && !dto.photo) throw new BadRequestException("Instagram posts need a photo");
    return { id: (await prisma.post.create({ data: { ...dto, companyId: cid } })).id };
  }
  async updatePost(cid: string, id: string, dto: UpdatePostDto) {
    const old = must(await prisma.post.findFirst({ where: { id, companyId: cid } }), "Post");
    if (old.status === "Posted") throw new ConflictException("This post is already out");
    await this.checkPost(cid, dto);
    const next = { ...old, ...dto };
    if (next.status === "Scheduled" && next.channels.includes("Instagram") && !next.photo) throw new BadRequestException("Instagram posts need a photo");
    await prisma.post.update({ where: { id }, data: dto });
    return { id };
  }
  async removePost(cid: string, id: string) {
    const { count } = await prisma.post.deleteMany({ where: { id, companyId: cid } });
    must(count || null, "Post");
    return { id };
  }

  /* ── Showcases ── */
  async addShowcase(cid: string, jobId: string) {
    const job = must(await prisma.job.findFirst({ where: { id: jobId, companyId: cid }, include: { showcase: true } }), "Job");
    if (job.showcase) return { id: job.showcase.id };
    const where = job.city ? ` in ${job.city}` : "";
    const s = await prisma.showcase.create({ data: { companyId: cid, jobId, title: `${job.title}${where}`, text: `${job.service || job.title} for a homeowner${where}.` } });
    return { id: s.id };
  }
  async updateShowcase(cid: string, id: string, dto: UpdateShowcaseDto) {
    const { count } = await prisma.showcase.updateMany({ where: { id, companyId: cid }, data: dto });
    must(count || null, "Showcase");
    return { id };
  }
  async removeShowcase(cid: string, id: string) {
    const { count } = await prisma.showcase.deleteMany({ where: { id, companyId: cid } });
    must(count || null, "Showcase");
    return { id };
  }

  /* ── Email to past customers ── */
  private async checkRecipients(cid: string, ids: string[]) {
    if ((await prisma.customer.count({ where: { id: { in: ids }, companyId: cid } })) !== ids.length) throw new BadRequestException("Some of these customers don't exist any more");
  }
  async addEmail(cid: string, dto: EmailDto) {
    await this.checkRecipients(cid, dto.customerIds);
    return { id: (await prisma.emailCampaign.create({ data: { ...dto, companyId: cid } })).id };
  }
  async updateEmail(cid: string, id: string, dto: EmailDto) {
    await this.checkRecipients(cid, dto.customerIds);
    const { count } = await prisma.emailCampaign.updateMany({ where: { id, companyId: cid, status: "Draft" }, data: dto });
    if (!count) throw new ConflictException("This email was already sent");
    return { id };
  }
  /**
   * Sends to everyone picked who still accepts marketing email. US law (CAN-SPAM)
   * asks for a postal address and a working unsubscribe link, so both are required.
   * Refuses, instead of pretending, when the server can't send email.
   */
  async sendEmail(cid: string, id: string): Promise<SendResult> {
    const e = must(await prisma.emailCampaign.findFirst({ where: { id, companyId: cid }, include: { company: true } }), "Email");
    const { company } = e;
    const to = await prisma.customer.findMany({ where: { companyId: cid, id: { in: e.customerIds }, email: { not: "" }, unsubscribedAt: null } });
    if (!to.length) throw new BadRequestException("Pick at least one customer who has an email and hasn't unsubscribed");
    if (!company.isDemo) {
      if (!company.address) throw new BadRequestException("Add your business address in Settings first. Marketing email must show it.");
      if (!canEmail(company)) throw new BadRequestException("Email isn't set up on this server yet, so nothing was sent. Your draft is saved.");
    }
    const { count } = await prisma.emailCampaign.updateMany({ where: { id, status: "Draft" }, data: { status: "Sent", sentAt: new Date() } });
    if (!count) throw new ConflictException("This email was already sent");
    if (company.isDemo) return { id, emailed: false, reason: "sample" };

    // Answer right away; a few hundred emails take longer than a request should.
    void (async () => {
      for (const c of to) {
        const link = `${config.dashboardUrl}/unsubscribe/${c.unsubscribeToken}`;
        const { emailed } = await mailCustomer(company, {
          to: c.email, subject: e.subject, headers: { "List-Unsubscribe": `<${link}>` },
          text: `${e.body.replaceAll("{first name}", c.name.split(" ")[0]!)}\n\n--\n${company.name}, ${company.address}\nDon't want these emails? ${link}`,
        });
        await prisma.emailCampaign.update({ where: { id }, data: emailed ? { delivered: { increment: 1 } } : { failed: { increment: 1 } } });
      }
    })().catch((err) => Logger.error(`Email ${id} stopped: ${(err as Error).message}`, "marketing"));
    return { id, emailed: true };
  }

  /* ── Price list, reviews ── */
  async addPrice(cid: string, dto: PriceItemDto) {
    return { id: (await prisma.priceItem.create({ data: { ...dto, companyId: cid } })).id };
  }
  async removePrice(cid: string, id: string) {
    const { count } = await prisma.priceItem.deleteMany({ where: { id, companyId: cid } });
    must(count || null, "Price");
    return { id };
  }
  /** Copied in by hand until Google and Facebook are connected. */
  async addReview(cid: string, dto: ReviewDto) {
    return { id: (await prisma.review.create({ data: { ...dto, companyId: cid } })).id };
  }
  async replyReview(cid: string, id: string, reply: string) {
    const { count } = await prisma.review.updateMany({ where: { id, companyId: cid }, data: { reply } });
    must(count || null, "Review");
    return { id };
  }

  /* ── Kept by the Trade Fuel team ── */
  private campaign = async (cid: string, id: string) => must(await prisma.campaign.findFirst({ where: { id, companyId: cid } }), "Campaign");
  async addCampaign(cid: string, dto: CampaignDto) {
    return { id: (await prisma.campaign.create({ data: { ...dto, companyId: cid } })).id };
  }
  async updateCampaign(cid: string, id: string, dto: UpdateCampaignDto) {
    await this.campaign(cid, id);
    await prisma.campaign.update({ where: { id }, data: dto });
    return { id };
  }
  /** One day's numbers; saving the same day again corrects it. */
  async setStat(cid: string, campaignId: string, { date, ...numbers }: AdStatDto) {
    await this.campaign(cid, campaignId);
    const day = new Date(`${date}T00:00:00Z`);
    await prisma.adStat.upsert({ where: { campaignId_date: { campaignId, date: day } }, create: { campaignId, companyId: cid, date: day, ...numbers }, update: numbers });
    return { id: campaignId };
  }
  async addSite(cid: string, dto: SiteDto) {
    return { id: (await prisma.site.create({ data: { ...dto, companyId: cid } })).id };
  }
  async updateSite(cid: string, id: string, dto: SiteDto) {
    const { count } = await prisma.site.updateMany({ where: { id, companyId: cid }, data: dto });
    must(count || null, "Website");
    return { id };
  }
}
