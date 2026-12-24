import type { Tone } from "@/components/ui";
import type { Invoice, JobStage, LeadStatus, Quote } from "./types";

export const leadTone: Record<LeadStatus, Tone> = { New: "fuel", Contacted: "blue", Qualified: "blue", Booked: "green", Won: "green", Lost: "gray" };
export const stageTone: Record<JobStage, Tone> = { Request: "fuel", Qualifying: "blue", Quoted: "amber", Approved: "green", "In progress": "blue", Done: "green", Lost: "gray" };
export const quoteTone: Record<Quote["status"], Tone> = { Draft: "gray", Sent: "blue", Viewed: "amber", Accepted: "green", Declined: "red" };
export const invoiceTone = (i: Invoice): Tone => (i.status === "Paid" ? "green" : i.status === "Draft" ? "gray" : new Date(i.due) < new Date() ? "red" : "amber");
export const invoiceLabel = (i: Invoice) => (i.status === "Sent" && new Date(i.due) < new Date() ? "Overdue" : i.status);
