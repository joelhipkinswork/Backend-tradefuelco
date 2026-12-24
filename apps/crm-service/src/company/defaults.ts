import type { AiSettings, NotifySettings, PaymentSettings } from "@tradefuel/shared-types";

export const defaultAi = (name: string): AiSettings => ({
  answerCalls: true, textBack: true, blockSpam: true, ringSeconds: 15, from: "07:00", to: "20:00",
  greeting: `Hi, you've reached ${name}. I'm the assistant. What can we help you with?`,
});
export const defaultPayments: PaymentSettings = { card: true, bank: true, reminders: false, feePaidBy: "business" };
export const defaultNotify: NotifySettings = { newLead: true, missedCall: true, quoteAnswered: true, invoicePaid: true };

const PAINTING = ["Interior painting", "Exterior painting", "Cabinet refinishing", "Drywall repair", "Deck staining", "Trim and doors", "Wallpaper removal", "Siding painting"];
/** A starting list of services; the business edits it in Settings. */
export const servicesFor = (trade: string) => (trade === "Painting" ? PAINTING : [trade || "General work", "Estimate", "Repair", "Maintenance"]);
