import { BadRequestException, Injectable } from "@nestjs/common";
import { prisma } from "@tradefuel/database";
import { digits, findCustomer, must, nextRef } from "../common/db";
import { notify } from "../common/mail";
import type { IntakeCallDto, IntakeLeadDto } from "../dto/crm.dto";

/** Leads and calls coming in from outside, matched to a business by its secret key. */
@Injectable()
export class IntakeService {
  private company = async (key: string) => must(await prisma.company.findUnique({ where: { intakeKey: key } }), "Business");

  /** A website form: a new lead, plus a conversation when they wrote something and left a phone. */
  async lead(key: string, dto: IntakeLeadDto) {
    const c = await this.company(key);
    if (!dto.phone && !dto.email) throw new BadRequestException("A phone or an email is needed to call them back");
    const known = await findCustomer(c.id, dto);
    const lead = await prisma.$transaction(async (tx) => {
      const l = await tx.lead.create({ data: { ...dto, source: dto.source ?? "Landing page", companyId: c.id, ref: await nextRef(tx, c.id, "lead") } });
      if (dto.phone && dto.message) {
        await tx.thread.create({ data: { companyId: c.id, customerId: known?.id, name: dto.name, phone: dto.phone, kind: "Web form", unread: true, messages: { create: { from: "customer", text: dto.message } } } });
      }
      return l;
    });
    notify(c.id, "newLead", `New lead: ${dto.name}`, [dto.service, dto.city, dto.phone, dto.email, dto.message].filter(Boolean).join("\n"), `/leads?id=${lead.id}`);
    return { success: true };
  }

  async call(key: string, dto: IntakeCallDto) {
    const c = await this.company(key);
    const known = await findCustomer(c.id, dto);
    const earlier = (await prisma.call.findMany({ where: { companyId: c.id }, select: { phone: true } })).some((x) => digits(x.phone) === digits(dto.phone));
    const name = dto.caller || known?.name || "Unknown caller";
    await prisma.call.create({ data: { ...dto, caller: name, source: dto.source ?? "Organic", companyId: c.id, firstTime: !earlier && !known } });
    if (dto.outcome !== "Answered") {
      const text = dto.outcome === "Voicemail" ? "Left a voicemail." : "Missed call.";
      const open = (await prisma.thread.findMany({ where: { companyId: c.id }, orderBy: { createdAt: "desc" } })).find((t) => digits(t.phone) === digits(dto.phone));
      if (open) {
        await prisma.$transaction([prisma.message.create({ data: { threadId: open.id, from: "customer", text } }), prisma.thread.update({ where: { id: open.id }, data: { unread: !open.spam } })]);
      } else {
        await prisma.thread.create({ data: { companyId: c.id, customerId: known?.id, name, phone: dto.phone, kind: "Missed call", unread: true, messages: { create: { from: "customer", text } } } });
      }
      if (!open?.spam) notify(c.id, "missedCall", `Missed call from ${name}`, dto.phone, "/inbox");
    }
    return { success: true };
  }
}
