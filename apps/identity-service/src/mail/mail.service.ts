import { Injectable, Logger } from "@nestjs/common";
import { config } from "@tradefuel/shared-config";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends transactional email over SMTP. With SMTP_HOST unset (local dev) it
 * prints the email to the console instead, so flows like password reset can
 * be tested without a mail account.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null = config.mail.smtpHost
    ? nodemailer.createTransport({
        host: config.mail.smtpHost,
        port: config.mail.smtpPort,
        secure: config.mail.smtpPort === 465,
        auth: config.mail.smtpUser ? { user: config.mail.smtpUser, pass: config.mail.smtpPass } : undefined,
      })
    : null;

  async send(to: string, subject: string, text: string, html?: string) {
    if (!this.transporter) {
      this.logger.log(`\n── email (SMTP not configured) ──\nTo: ${to}\nSubject: ${subject}\n\n${text}\n────`);
      return;
    }
    await this.transporter.sendMail({ from: config.mail.from, to, subject, text, html });
  }

  sendPasswordReset(to: string, name: string | null, link: string) {
    const hi = name ? `Hi ${name},` : "Hi,";
    const text = `${hi}\n\nSomeone asked to reset the password for your Trade Fuel account. Open this link to choose a new one (it works for 1 hour):\n\n${link}\n\nIf this wasn't you, ignore this email and your password stays the same.`;
    const html = `<p>${hi}</p><p>Someone asked to reset the password for your Trade Fuel account. The link below works for 1 hour.</p><p><a href="${link}">Choose a new password</a></p><p>If this wasn't you, ignore this email and your password stays the same.</p>`;
    return this.send(to, "Reset your Trade Fuel password", text, html);
  }
}
