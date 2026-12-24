import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { mailConfigured } from "@tradefuel/shared-mail";
import { DocsService } from "./docs.service";

/** Checks once an hour for overdue invoices that need a reminder. Does nothing until email is set up. */
@Injectable()
export class Reminders implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(Reminders.name);
  private timer?: NodeJS.Timeout;
  constructor(private readonly docs: DocsService) {}

  onApplicationBootstrap() {
    if (mailConfigured) this.timer = setInterval(() => void this.run(), 3_600_000);
  }
  onApplicationShutdown() {
    clearInterval(this.timer);
  }
  private async run() {
    try {
      const sent = await this.docs.remindOverdue();
      if (sent) this.logger.log(`Sent ${sent} invoice reminder(s)`);
    } catch (e) {
      this.logger.error(`Reminders failed: ${(e as Error).message}`);
    }
  }
}
