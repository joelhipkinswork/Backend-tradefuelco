import type { Invoice, Quote } from "./types";
import { total } from "./types";

export const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const docTotal = (d: Quote | Invoice) => total(d);

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "Today 2:30 PM", "Tomorrow 9:00 AM", "Mon, Dec 28". */
export function when(iso: string, withTime = true) {
  const d = new Date(iso);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, now)) return withTime ? `Today ${time}` : "Today";
  if (sameDay(d, tomorrow)) return withTime ? `Tomorrow ${time}` : "Tomorrow";
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return withTime ? `${day}, ${time}` : day;
}

/** "5m", "3h", "2d" ago. */
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const isToday = (iso: string) => sameDay(new Date(iso), new Date());
export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] || "there";
export const digits = (phone: string) => phone.replace(/[^\d+]/g, "");
