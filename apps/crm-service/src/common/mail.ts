import { Logger } from "@nestjs/common";
import { prisma, type Company } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import { mailConfigured, sendMail, type Mail } from "@tradefuel/shared-mail";
import type { NotifySettings, SendResult } from "@tradefuel/shared-types";

type Sender = Pick<Company, "name" | "email" | "isDemo">;

export const canEmail = (c: Pick<Company, "isDemo">) => mailConfigured && !c.isDemo;

/** Emails a homeowner in the contractor's name. Says whether it really went out; never throws. */
export async function mailCustomer(company: Sender, mail: Mail): Promise<Omit<SendResult, "id">> {
  if (!mail.to) return { emailed: false, reason: "no-email" };
  if (company.isDemo) return { emailed: false, reason: "sample" };
  try {
    const emailed = await sendMail({ ...mail, fromName: company.name, ...(company.email && { replyTo: company.email }) });
    return emailed ? { emailed } : { emailed, reason: "not-set-up" };
  } catch (e) {
    Logger.error(`Email failed: ${(e as Error).message}`, "mail");
    return { emailed: false, reason: "failed" };
  }
}

/** Tells the owners and managers, if they left that notification on. Runs in the background. */
export function notify(companyId: string, kind: keyof NotifySettings, subject: string, text: string, path: string) {
  void (async () => {
    const company = await prisma.company.findUnique({ where: { id: companyId }, include: { members: { where: { role: { in: ["Owner", "Manager"] }, userId: { not: null } } } } });
    if (!company || company.isDemo || !(company.notify as unknown as NotifySettings)[kind]) return;
    for (const m of company.members) {
      await sendMail({ to: m.email, subject, text: `${text}\n\n${config.dashboardUrl}${path}` });
    }
  })().catch((e) => Logger.error(`Notification failed: ${(e as Error).message}`, "mail"));
}
