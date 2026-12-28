import type { SendResult } from "./types";

/** What to tell the person after a save-and-send. Never says "emailed" unless the API did. */
export function sentMessage(r: SendResult, what: string) {
  if (r.emailed) return `${what} emailed.`;
  if (r.reason === "no-email") return "Saved, but there's no email for this customer, so nothing was sent.";
  if (r.reason === "sample") return "Saved. The sample business never sends real emails.";
  if (r.reason === "not-set-up") return "Saved, but email isn't set up on Trade Fuel yet, so nothing was sent.";
  return "Saved, but the email didn't go out.";
}
