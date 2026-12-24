import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { prisma, type Prisma } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import { type JobStage, type PublicInvoice, type PublicQuote, type PaymentSettings, type SendResult, total } from "@tradefuel/shared-types";
import { DAY, moveJob, must, nextRef, token } from "../common/db";
import { mailCustomer, notify } from "../common/mail";
import { items } from "../company/present";
import type { InvoiceDto, QuoteDto } from "../dto/crm.dto";

const QUOTE_TERMS = "Quote is good for 30 days.";
const INVOICE_TERMS = "Payment is due by the date above. Thank you for your business.";
const EARLY: string[] = ["Request", "Qualifying"];
const REMIND_EVERY_DAYS = 7;

const usd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const sum = (d: { items: unknown; taxPct: Prisma.Decimal }) => total({ items: items(d.items), taxPct: Number(d.taxPct) });
const first = (name: string) => name.split(" ")[0];
const date = (d: Date) => d.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" });

const withPeople = { customer: true, job: true, company: true } as const;

/**
 * Quotes and invoices. Only drafts can be edited or deleted: once sent, what
 * the homeowner saw and signed never changes. Every status change is a
 * conditional update, so a double click or two tabs can't do it twice.
 */
@Injectable()
export class DocsService {
  private quote = async (cid: string, id: string) => must(await prisma.quote.findFirst({ where: { id, companyId: cid }, include: withPeople }), "Quote");
  private invoice = async (cid: string, id: string) => must(await prisma.invoice.findFirst({ where: { id, companyId: cid }, include: withPeople }), "Invoice");

  /** The job must belong to this customer, and both to this company. */
  private async checkJob(cid: string, dto: QuoteDto) {
    must(await prisma.job.findFirst({ where: { id: dto.jobId, customerId: dto.customerId, companyId: cid } }), "Job for this customer");
  }

  /* ── Quotes ── */
  async addQuote(cid: string, dto: QuoteDto) {
    await this.checkJob(cid, dto);
    return prisma.$transaction(async (tx) => {
      const q = await tx.quote.create({
        data: { ...dto, items: dto.items as unknown as Prisma.InputJsonArray, terms: dto.terms || QUOTE_TERMS, companyId: cid, ref: await nextRef(tx, cid, "quote"), token: token() },
      });
      return { id: q.id };
    });
  }
  async updateQuote(cid: string, id: string, dto: QuoteDto) {
    await this.quote(cid, id);
    await this.checkJob(cid, dto);
    const { count } = await prisma.quote.updateMany({ where: { id, status: "Draft" }, data: { ...dto, items: dto.items as unknown as Prisma.InputJsonArray, terms: dto.terms || QUOTE_TERMS } });
    if (!count) throw new ConflictException("This quote was already sent, so it can't be changed. Make a new one.");
    return { id };
  }
  async removeQuote(cid: string, id: string) {
    await this.quote(cid, id);
    const { count } = await prisma.quote.deleteMany({ where: { id, status: "Draft" } });
    if (!count) throw new ConflictException("Only drafts can be deleted");
    return { id };
  }
  async sendQuote(cid: string, id: string): Promise<SendResult> {
    const q = await this.quote(cid, id);
    const amount = sum(q);
    if (amount <= 0) throw new BadRequestException("The total is $0. Add a price before sending.");
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.quote.updateMany({ where: { id, status: "Draft" }, data: { status: "Sent", sentAt: new Date() } });
      if (!count) throw new ConflictException("This quote was already sent");
      if (EARLY.includes(q.job.stage)) await moveJob(tx, q.job, "Quoted", amount);
    });
    const link = `${config.dashboardUrl}/q/${q.token}`;
    const mail = await mailCustomer(q.company, {
      to: q.customer.email, subject: `Your quote from ${q.company.name}`,
      text: `Hi ${first(q.customer.name)},\n\nHere is your quote for "${q.job.title}": ${usd(amount)}.\n\nYou can read it and accept it here:\n${link}\n\n${q.company.name}${q.company.phone ? `\n${q.company.phone}` : ""}`,
    });
    return { id, ...mail };
  }
  /** Accepted quote → draft invoice. Doing it twice opens the same invoice. */
  async quoteToInvoice(cid: string, id: string) {
    const q = await this.quote(cid, id);
    if (q.status !== "Accepted") throw new BadRequestException("The quote has to be accepted first");
    const existing = await prisma.invoice.findFirst({ where: { quoteId: id } });
    if (existing) return { id: existing.id };
    return this.addInvoice(cid, { customerId: q.customerId, jobId: q.jobId, items: items(q.items), taxPct: Number(q.taxPct) }, q.id);
  }

  /* ── Invoices ── */
  async addInvoice(cid: string, dto: InvoiceDto, quoteId?: string) {
    await this.checkJob(cid, dto);
    return prisma.$transaction(async (tx) => {
      const i = await tx.invoice.create({
        data: {
          ...dto, items: dto.items as unknown as Prisma.InputJsonArray, terms: dto.terms || INVOICE_TERMS, due: dto.due ?? new Date(Date.now() + 14 * DAY),
          companyId: cid, quoteId, ref: await nextRef(tx, cid, "invoice"), token: token(),
        },
      });
      return { id: i.id };
    });
  }
  async updateInvoice(cid: string, id: string, dto: InvoiceDto) {
    await this.invoice(cid, id);
    await this.checkJob(cid, dto);
    const { count } = await prisma.invoice.updateMany({ where: { id, status: "Draft" }, data: { ...dto, items: dto.items as unknown as Prisma.InputJsonArray, terms: dto.terms || INVOICE_TERMS } });
    if (!count) throw new ConflictException("This invoice was already sent, so it can't be changed");
    return { id };
  }
  async removeInvoice(cid: string, id: string) {
    await this.invoice(cid, id);
    const { count } = await prisma.invoice.deleteMany({ where: { id, status: "Draft" } });
    if (!count) throw new ConflictException("Only drafts can be deleted");
    return { id };
  }
  async sendInvoice(cid: string, id: string): Promise<SendResult> {
    const i = await this.invoice(cid, id);
    if (sum(i) <= 0) throw new BadRequestException("The total is $0. Add a price before sending.");
    const { count } = await prisma.invoice.updateMany({ where: { id, status: "Draft" }, data: { status: "Sent", sentAt: new Date() } });
    if (!count) throw new ConflictException("This invoice was already sent");
    return { id, ...(await this.mailInvoice(i, `Invoice from ${i.company.name}`, `Here is your invoice for "${i.job.title}": ${usd(sum(i))}, due ${date(i.due)}.`)) };
  }
  /** A reminder only counts once it has gone out (the sample business just counts it). */
  async remind(cid: string, id: string): Promise<SendResult> {
    const i = await this.invoice(cid, id);
    if (i.status !== "Sent") throw new BadRequestException("Only unpaid invoices need a reminder");
    const late = i.due < new Date();
    const mail = await this.mailInvoice(i, `Reminder: invoice from ${i.company.name}`, `This is a reminder about your invoice for "${i.job.title}": ${usd(sum(i))}, ${late ? "which was due" : "due"} ${date(i.due)}. If you already paid, thank you, and you can ignore this.`);
    if (mail.emailed || mail.reason === "sample") {
      await prisma.invoice.update({ where: { id }, data: { reminders: { increment: 1 }, lastReminderAt: new Date() } });
    }
    return { id, ...mail };
  }
  private mailInvoice(i: Awaited<ReturnType<DocsService["invoice"]>>, subject: string, line: string) {
    return mailCustomer(i.company, {
      to: i.customer.email, subject,
      text: `Hi ${first(i.customer.name)},\n\n${line}\n\nSee it here:\n${config.dashboardUrl}/pay/${i.token}\n\n${i.company.name}${i.company.phone ? `\n${i.company.phone}` : ""}`,
    });
  }
  /** The contractor records a payment they received. */
  async markPaid(cid: string, id: string, method: string) {
    await this.invoice(cid, id);
    const { count } = await prisma.invoice.updateMany({ where: { id, status: "Sent" }, data: { status: "Paid", paidAt: new Date(), method } });
    if (!count) throw new ConflictException("Only a sent, unpaid invoice can be marked as paid");
    return { id };
  }

  /** Overdue invoices of businesses with automatic reminders on: one email a week until paid. */
  async remindOverdue() {
    const now = new Date();
    const again = new Date(now.getTime() - REMIND_EVERY_DAYS * DAY);
    const dueForOne = { status: "Sent", due: { lt: now }, OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: again } }] } satisfies Prisma.InvoiceWhereInput;
    const rows = await prisma.invoice.findMany({
      where: { ...dueForOne, customer: { email: { not: "" } }, company: { isDemo: false, payments: { path: ["reminders"], equals: true } } }, select: { id: true, companyId: true, lastReminderAt: true },
    });
    let sent = 0;
    for (const r of rows) {
      // Claim it first, so two running copies of the service never both email the customer.
      const { count } = await prisma.invoice.updateMany({ where: { id: r.id, ...dueForOne }, data: { lastReminderAt: now } });
      if (count && (await this.remind(r.companyId, r.id)).emailed) sent++;
    }
    return sent;
  }

  /* ── Homeowner pages: no sign-in, reached only by the unguessable token ── */
  private openQuote = async (t: string) => must(await prisma.quote.findFirst({ where: { token: t, status: { not: "Draft" } }, include: withPeople }), "Quote");
  private openInvoice = async (t: string) => must(await prisma.invoice.findFirst({ where: { token: t, status: { not: "Draft" } }, include: withPeople }), "Invoice");

  async publicQuote(t: string): Promise<PublicQuote> {
    const q = await this.openQuote(t);
    return {
      business: { name: q.company.name, phone: q.company.phone }, customer: q.customer.name, title: q.job.title, items: items(q.items), taxPct: Number(q.taxPct), terms: q.terms,
      date: (q.sentAt ?? q.createdAt).toISOString(), status: q.status as PublicQuote["status"], signedName: q.signedName, signedAt: q.signedAt?.toISOString() ?? null,
    };
  }
  async viewQuote(t: string) {
    await prisma.quote.updateMany({ where: { token: t, status: "Sent" }, data: { status: "Viewed" } });
    return { success: true };
  }
  async answerQuote(t: string, signedName: string | null, ip: string | null) {
    const q = await this.openQuote(t);
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.quote.updateMany({
        where: { id: q.id, status: { in: ["Sent", "Viewed"] } },
        data: signedName ? { status: "Accepted", signedName, signedAt: new Date(), signedIp: ip } : { status: "Declined" },
      });
      if (!count) throw new ConflictException("This quote was already answered");
      if (signedName && [...EARLY, "Quoted"].includes(q.job.stage)) await moveJob(tx, q.job, "Approved" as JobStage, sum(q));
    });
    notify(q.companyId, "quoteAnswered", `${q.customer.name} ${signedName ? "accepted" : "declined"} quote ${q.ref}`, `${q.job.title}, ${usd(sum(q))}${signedName ? `. Signed by ${signedName}` : ""}.`, `/quotes?id=${q.id}`);
    return this.publicQuote(t);
  }

  async publicInvoice(t: string): Promise<PublicInvoice> {
    const i = await this.openInvoice(t);
    const { card, bank, feePaidBy } = i.company.payments as unknown as PaymentSettings;
    return {
      business: { name: i.company.name, phone: i.company.phone }, customer: i.customer.name, title: i.job.title, items: items(i.items), taxPct: Number(i.taxPct), terms: i.terms,
      date: (i.sentAt ?? i.createdAt).toISOString(), ref: i.ref, status: i.status as PublicInvoice["status"], due: i.due.toISOString(), paidAt: i.paidAt?.toISOString() ?? null,
      method: i.method as PublicInvoice["method"], options: { card, bank, feePaidBy }, testPayments: config.testPayments,
    };
  }
  /** Marks it paid with no money moving. Off in production; Stripe replaces it. */
  async testPay(t: string, method: string) {
    if (!config.testPayments) throw new BadRequestException("Online payment isn't available yet");
    const i = await this.openInvoice(t);
    const { count } = await prisma.invoice.updateMany({ where: { id: i.id, status: "Sent" }, data: { status: "Paid", paidAt: new Date(), method } });
    if (!count) throw new ConflictException("This invoice is already paid");
    notify(i.companyId, "invoicePaid", `${i.customer.name} paid invoice ${i.ref}`, `${usd(sum(i))} by ${method.toLowerCase()} (test payment).`, `/invoices?id=${i.id}`);
    return this.publicInvoice(t);
  }
}
