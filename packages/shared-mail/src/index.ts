import { config } from "@tradefuel/shared-config";
import nodemailer, { type Transporter } from "nodemailer";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Shown as the sender's name; the address stays MAIL_FROM. */
  fromName?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

const transporter: Transporter | null = config.mail.smtpHost
  ? nodemailer.createTransport({
      host: config.mail.smtpHost,
      port: config.mail.smtpPort,
      secure: config.mail.smtpPort === 465,
      auth: config.mail.smtpUser ? { user: config.mail.smtpUser, pass: config.mail.smtpPass } : undefined,
    })
  : null;

export const mailConfigured = !!transporter;

const fromAddress = config.mail.from.match(/<([^>]+)>/)?.[1] ?? config.mail.from;

/**
 * Sends an email over SMTP. With SMTP_HOST unset (local dev) it prints the
 * email to the console and returns false, so callers can say it didn't go out.
 */
export async function sendMail({ fromName, ...mail }: Mail): Promise<boolean> {
  if (!transporter) {
    console.log(`\n── email (SMTP not configured) ──\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n────`);
    return false;
  }
  await transporter.sendMail({ ...mail, from: fromName ? { name: fromName, address: fromAddress } : config.mail.from });
  return true;
}
