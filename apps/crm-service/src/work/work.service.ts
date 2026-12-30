import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { prisma } from "@tradefuel/database";
import type { JobStage } from "@tradefuel/shared-types";
import { isEmail } from "class-validator";
import { digits, findCustomer, moveJob, must, nextRef, token } from "../common/db";
import { deletePhotos, savePhotos } from "../common/files";
import { mailCustomer } from "../common/mail";
import type {
  AppointmentDto, CreateJobDto, CreateLeadDto, CustomerDto, ImportCustomersDto, LeadStatusDto, UpdateCustomerDto, UpdateJobDto, UpdateThreadDto,
} from "../dto/crm.dto";

const MAX_PHOTOS = 60;

/** Leads, customers, jobs, messages and the calendar. `cid` is always the checked company id. */
@Injectable()
export class WorkService {
  customer = async (cid: string, id: string) => must(await prisma.customer.findFirst({ where: { id, companyId: cid } }), "Customer");
  job = async (cid: string, id: string) => must(await prisma.job.findFirst({ where: { id, companyId: cid } }), "Job");
  private thread = async (cid: string, id: string) => must(await prisma.thread.findFirst({ where: { id, companyId: cid } }), "Conversation");
  private lead = async (cid: string, id: string) => must(await prisma.lead.findFirst({ where: { id, companyId: cid }, include: { notes: true } }), "Lead");

  /* ── Leads ── */
  addLead(cid: string, dto: CreateLeadDto) {
    return prisma.$transaction(async (tx) => {
      const l = await tx.lead.create({ data: { ...dto, companyId: cid, ref: await nextRef(tx, cid, "lead") } });
      return { id: l.id };
    });
  }
  async setLeadStatus(cid: string, dto: LeadStatusDto) {
    const { count } = await prisma.lead.updateMany({ where: { id: { in: dto.ids }, companyId: cid }, data: { status: dto.status } });
    return { count };
  }
  async addLeadNote(cid: string, id: string, text: string) {
    await this.lead(cid, id);
    return { id: (await prisma.note.create({ data: { companyId: cid, leadId: id, text } })).id };
  }
  /** Lead → job, reusing the customer if the phone or email is already known. Doing it twice opens the same job. */
  async leadToJob(cid: string, id: string) {
    const lead = await this.lead(cid, id);
    if (lead.jobId) return { id: lead.jobId };
    const known = await findCustomer(cid, lead);
    return prisma.$transaction(async (tx) => {
      const customerId = known?.id ?? (await tx.customer.create({
        data: { companyId: cid, ref: await nextRef(tx, cid, "customer"), unsubscribeToken: token(), name: lead.name, phone: lead.phone, email: lead.email, city: lead.city },
      })).id;
      const job = await tx.job.create({
        data: {
          companyId: cid, ref: await nextRef(tx, cid, "job"), customerId, title: lead.service || "New job", service: lead.service, value: lead.value, source: lead.source,
          stage: "Qualifying", address: known?.address ?? "", city: lead.city || known?.city || "",
          notes: { create: [...(lead.message ? [{ companyId: cid, text: lead.message, createdAt: lead.createdAt }] : []), ...lead.notes.map((n) => ({ companyId: cid, text: n.text, createdAt: n.createdAt }))] },
        },
      });
      const { count } = await tx.lead.updateMany({ where: { id, jobId: null }, data: { jobId: job.id, status: "Qualified" } });
      if (!count) throw new ConflictException("Someone just made a job from this lead. Refresh to see it.");
      return { id: job.id };
    });
  }

  /* ── Customers ── */
  addCustomer(cid: string, dto: CustomerDto) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.customer.create({ data: { ...dto, companyId: cid, ref: await nextRef(tx, cid, "customer"), unsubscribeToken: token() } });
      return { id: c.id };
    });
  }
  async updateCustomer(cid: string, id: string, dto: UpdateCustomerDto) {
    await this.customer(cid, id);
    await prisma.customer.update({ where: { id }, data: dto });
    return { id };
  }
  /** Adds the rows whose phone or email isn't already there. */
  async importCustomers(cid: string, dto: ImportCustomersDto) {
    const known = await prisma.customer.findMany({ where: { companyId: cid }, select: { phone: true, email: true } });
    const phones = new Set(known.map((c) => digits(c.phone)).filter(Boolean));
    const emails = new Set(known.map((c) => c.email.toLowerCase()).filter(Boolean));
    const fresh = dto.rows.filter((r) => {
      const phone = digits(r.phone ?? "");
      r.email = isEmail(r.email) ? r.email : "";
      const email = r.email!.toLowerCase();
      if ((phone && phones.has(phone)) || (email && emails.has(email))) return false;
      if (phone) phones.add(phone);
      if (email) emails.add(email);
      return true;
    });
    await prisma.$transaction(async (tx) => {
      for (const r of fresh) await tx.customer.create({ data: { ...r, companyId: cid, ref: await nextRef(tx, cid, "customer"), unsubscribeToken: token() } });
    }, { timeout: 60_000 });
    return { added: fresh.length };
  }

  /* ── Jobs ── */
  async addJob(cid: string, dto: CreateJobDto) {
    const c = await this.customer(cid, dto.customerId);
    return prisma.$transaction(async (tx) => {
      const j = await tx.job.create({ data: { ...dto, address: dto.address || c.address, city: c.city, companyId: cid, ref: await nextRef(tx, cid, "job") } });
      return { id: j.id };
    });
  }
  async updateJob(cid: string, id: string, { stage, ...dto }: UpdateJobDto) {
    const job = await this.job(cid, id);
    await prisma.$transaction(async (tx) => {
      if (Object.keys(dto).length) await tx.job.update({ where: { id }, data: dto });
      if (stage && stage !== job.stage) await moveJob(tx, job, stage as JobStage);
    });
    return { id };
  }
  async addNote(cid: string, id: string, text: string) {
    await this.job(cid, id);
    return { id: (await prisma.note.create({ data: { companyId: cid, jobId: id, text } })).id };
  }
  async addPhotos(cid: string, id: string, files: Buffer[]) {
    const job = await this.job(cid, id);
    if (!files.length) throw new BadRequestException("Pick at least one photo");
    if ((await prisma.photo.count({ where: { jobId: id } })) + files.length > MAX_PHOTOS) throw new BadRequestException(`A job can have up to ${MAX_PHOTOS} photos`);
    const tag = job.stage === "Done" ? "After" : job.stage === "In progress" ? "Progress" : "Before";
    const saved = await savePhotos(files);
    await prisma.photo.createMany({ data: saved.map((f) => ({ companyId: cid, jobId: id, src: f.src, thumb: f.thumb, tag })) });
    return { added: saved.length };
  }
  private photo = async (cid: string, id: string) => must(await prisma.photo.findFirst({ where: { id, companyId: cid } }), "Photo");
  async tagPhoto(cid: string, id: string, tag: string) {
    await this.photo(cid, id);
    await prisma.photo.update({ where: { id }, data: { tag } });
    return { id };
  }
  async removePhoto(cid: string, id: string) {
    const p = await this.photo(cid, id);
    await prisma.$transaction([
      prisma.photo.delete({ where: { id } }),
      prisma.post.updateMany({ where: { companyId: cid, photo: p.src }, data: { photo: null } }),
    ]);
    await deletePhotos([p.src, p.thumb]);
    return { id };
  }
  /** Asks the customer for a review by email. Works from a finished job. */
  async askReview(cid: string, id: string) {
    const job = must(await prisma.job.findFirst({ where: { id, companyId: cid }, include: { customer: true, company: true } }), "Job");
    if (job.stage !== "Done") throw new BadRequestException("Move the job to Done first");
    if (!job.customer.email) throw new BadRequestException("Add this customer's email first");
    const { count } = await prisma.job.updateMany({ where: { id, reviewAskedAt: null }, data: { reviewAskedAt: new Date() } });
    if (!count) throw new ConflictException("You already asked for a review of this job");
    const { customer, company } = job;
    const result = await mailCustomer(company, {
      to: customer.email, subject: `How did we do, ${customer.name.split(" ")[0]}?`,
      text: `Hi ${customer.name.split(" ")[0]},\n\nThank you for having us do "${job.title}". Would you leave us a short review on Google? It helps other homeowners find us.\n\n${company.name}${company.phone ? `\n${company.phone}` : ""}`,
    });
    if (result.reason === "failed") await prisma.job.update({ where: { id }, data: { reviewAskedAt: null } }); // so it can be tried again
    return { id, ...result };
  }

  /* ── Inbox. Messages are saved here; no text goes out until a phone number is connected. ── */
  async openThread(cid: string, customerId: string) {
    const c = await this.customer(cid, customerId);
    const existing = await prisma.thread.findFirst({ where: { companyId: cid, customerId }, orderBy: { createdAt: "desc" } });
    const t = existing ?? (await prisma.thread.create({ data: { companyId: cid, customerId, name: c.name, phone: c.phone, kind: "Text" } }));
    return { id: t.id };
  }
  async updateThread(cid: string, id: string, dto: UpdateThreadDto) {
    await this.thread(cid, id);
    await prisma.thread.update({ where: { id }, data: dto });
    return { id };
  }
  /** Replying yourself takes over from the assistant. */
  async sendMessage(cid: string, id: string, text: string) {
    await this.thread(cid, id);
    const [m] = await prisma.$transaction([
      prisma.message.create({ data: { threadId: id, from: "you", text } }),
      prisma.thread.update({ where: { id }, data: { unread: false, autoReply: false } }),
    ]);
    return { id: m.id };
  }
  async threadToCustomer(cid: string, id: string) {
    const t = await this.thread(cid, id);
    const customerId = t.customerId ?? (await findCustomer(cid, t))?.id ?? (await this.addCustomer(cid, { name: t.name, phone: t.phone })).id;
    await prisma.thread.update({ where: { id }, data: { customerId } });
    return { id: customerId };
  }

  /* ── Calendar ── */
  async addAppointment(cid: string, dto: AppointmentDto) {
    const c = await this.customer(cid, dto.customerId);
    const a = await prisma.appointment.create({ data: { ...dto, companyId: cid, name: c.name, address: [c.address, c.city].filter(Boolean).join(", ") } });
    return { id: a.id };
  }
  async setAppointment(cid: string, id: string, status: string) {
    const { count } = await prisma.appointment.updateMany({ where: { id, companyId: cid }, data: { status } });
    must(count || null, "Appointment");
    return { id };
  }
  async removeAppointment(cid: string, id: string) {
    const { count } = await prisma.appointment.deleteMany({ where: { id, companyId: cid } });
    must(count || null, "Appointment");
    return { id };
  }
}
