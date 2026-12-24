import { Injectable } from "@nestjs/common";
import { sendMail } from "@tradefuel/shared-mail";

/** Account emails. Without SMTP_HOST they are printed to the console (see shared-mail). */
@Injectable()
export class MailService {
  sendPasswordReset(to: string, name: string | null, link: string) {
    const hi = name ? `Hi ${name},` : "Hi,";
    const text = `${hi}\n\nSomeone asked to reset the password for your Trade Fuel account. Open this link to choose a new one (it works for 1 hour):\n\n${link}\n\nIf this wasn't you, ignore this email and your password stays the same.`;
    const html = `<p>${hi}</p><p>Someone asked to reset the password for your Trade Fuel account. The link below works for 1 hour.</p><p><a href="${link}">Choose a new password</a></p><p>If this wasn't you, ignore this email and your password stays the same.</p>`;
    return sendMail({ to, subject: "Reset your Trade Fuel password", text, html });
  }
}
