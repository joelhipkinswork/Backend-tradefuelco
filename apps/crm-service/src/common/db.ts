import { NotFoundException } from "@nestjs/common";
import { prisma, type Prisma } from "@tradefuel/database";
import type { JobStage } from "@tradefuel/shared-types";
import { randomBytes } from "crypto";

export type Tx = Prisma.TransactionClient;

export const token = () => randomBytes(24).toString("base64url");
export const DAY = 86_400_000;

const PREFIX = { lead: "L", customer: "C", job: "J", quote: "Q", invoice: "INV", bill: "TF" } as const;

/** Next number people see, e.g. Q-1001. One atomic statement, so two saves never share one. */
export async function nextRef(db: Tx, companyId: string, kind: keyof typeof PREFIX) {
  const { value } = await db.counter.upsert({
    where: { companyId_kind: { companyId, kind } },
    create: { companyId, kind, value: 1001 },
    update: { value: { increment: 1 } },
  });
  return `${PREFIX[kind]}-${value}`;
}

/** Throws a 404 when a lookup came back empty. Lookups always include companyId, so other companies' ids are "not found" too. */
export function must<T>(row: T | null | undefined, what: string): T {
  if (!row) throw new NotFoundException(`${what} not found`);
  return row;
}

const BOOKED: JobStage[] = ["Approved", "In progress", "Done"];

/** Moves a job and remembers when it was first booked. */
export async function moveJob(db: Tx, job: { id: string; bookedAt: Date | null }, stage: JobStage, value?: number) {
  await db.job.update({
    where: { id: job.id },
    data: { stage, ...(value !== undefined && { value }), ...(BOOKED.includes(stage) && !job.bookedAt && { bookedAt: new Date() }) },
  });
}

export const digits = (phone: string) => phone.replace(/\D/g, "").slice(-10);

/** An existing customer with the same phone or email. */
export async function findCustomer(companyId: string, who: { phone?: string; email?: string }) {
  const phone = digits(who.phone ?? "");
  const email = who.email?.trim().toLowerCase();
  if (!phone && !email) return null;
  const all = await prisma.customer.findMany({ where: { companyId } });
  return all.find((c) => (phone.length === 10 && digits(c.phone) === phone) || (email && c.email.toLowerCase() === email)) ?? null;
}
