import type * as Db from "@tradefuel/database";
import type * as T from "@tradefuel/shared-types";

// Database rows → the shapes in shared-types. Nothing leaves the service except through here.

const iso = (d: Date | null) => d?.toISOString() ?? null;
export const day = (d: Date) => d.toISOString().slice(0, 10);
export const items = (json: unknown) => json as T.LineItem[];

export const company = (c: Db.Company): T.CompanyInfo => ({
  id: c.id, name: c.name, trade: c.trade, phone: c.phone, email: c.email, website: c.website, address: c.address, serviceArea: c.serviceArea,
  hours: c.hours, services: c.services, plan: c.plan, status: c.status as T.CompanyStatus, isDemo: c.isDemo, intakeKey: c.intakeKey,
});
const note = (n: Db.Note): T.Note => ({ id: n.id, text: n.text, at: n.createdAt.toISOString() });
export const lead = (l: Db.Lead & { notes: Db.Note[] }): T.Lead => ({
  id: l.id, ref: l.ref, name: l.name, phone: l.phone, email: l.email, city: l.city, service: l.service, source: l.source as T.Source,
  status: l.status as T.LeadStatus, value: Number(l.value), message: l.message, notes: l.notes.map(note), jobId: l.jobId, createdAt: l.createdAt.toISOString(),
});
export const customer = (c: Db.Customer): T.Customer => ({
  id: c.id, ref: c.ref, name: c.name, phone: c.phone, email: c.email, address: c.address, city: c.city, notes: c.notes,
  unsubscribed: !!c.unsubscribedAt, createdAt: c.createdAt.toISOString(),
});
export const job = (j: Db.Job & { photos: Db.Photo[]; notes: Db.Note[] }): T.Job => ({
  id: j.id, ref: j.ref, customerId: j.customerId, title: j.title, service: j.service, address: j.address, city: j.city, stage: j.stage as T.JobStage,
  source: j.source, value: Number(j.value), urgent: j.urgent, photos: j.photos.map((p) => ({ id: p.id, src: p.src, thumb: p.thumb, tag: p.tag as T.PhotoTag })),
  notes: j.notes.map(note), bookedAt: iso(j.bookedAt), reviewAsked: !!j.reviewAskedAt, createdAt: j.createdAt.toISOString(),
});
const doc = (d: Db.Quote | Db.Invoice) => ({
  id: d.id, ref: d.ref, customerId: d.customerId, jobId: d.jobId, items: items(d.items), taxPct: Number(d.taxPct), terms: d.terms, token: d.token,
  createdAt: d.createdAt.toISOString(), sentAt: iso(d.sentAt),
});
export const quote = (q: Db.Quote): T.Quote => ({ ...doc(q), status: q.status as T.Quote["status"], signedName: q.signedName, signedAt: iso(q.signedAt) });
export const invoice = (i: Db.Invoice): T.Invoice => ({
  ...doc(i), status: i.status as T.Invoice["status"], quoteId: i.quoteId, due: i.due.toISOString(), reminders: i.reminders, paidAt: iso(i.paidAt), method: i.method as T.PayMethod | null,
});
export const thread = (t: Db.Thread & { messages: Db.Message[] }): T.Thread => ({
  id: t.id, name: t.name, phone: t.phone, customerId: t.customerId, kind: t.kind as T.Thread["kind"], autoReply: t.autoReply, spam: t.spam, unread: t.unread,
  createdAt: t.createdAt.toISOString(),
  // Read newest first so the limit keeps the latest ones; shown oldest first.
  messages: t.messages.map((m) => ({ id: m.id, from: m.from as T.Message["from"], text: m.text, at: m.createdAt.toISOString() })).reverse(),
});
export const appointment = (a: Db.Appointment): T.Appointment => ({
  id: a.id, customerId: a.customerId, customer: a.name, service: a.service, address: a.address, start: a.start.toISOString(), durationMin: a.durationMin,
  tech: a.tech, status: a.status as T.Appointment["status"],
});
export const post = (p: Db.Post): T.Post => ({ id: p.id, text: p.text, photo: p.photo, channels: p.channels as T.Channel[], date: p.date.toISOString(), status: p.status as T.Post["status"] });
export const showcase = (s: Db.Showcase): T.Showcase => ({ id: s.id, jobId: s.jobId, title: s.title, text: s.text, status: s.status as T.Showcase["status"] });
export const email = (e: Db.EmailCampaign): T.EmailCampaign => ({
  id: e.id, subject: e.subject, body: e.body, customerIds: e.customerIds, status: e.status as T.EmailCampaign["status"], createdAt: e.createdAt.toISOString(),
  sentAt: iso(e.sentAt), delivered: e.delivered, failed: e.failed,
});
export const priceItem = (p: Db.PriceItem): T.PriceItem => ({ id: p.id, service: p.service, description: p.description, price: Number(p.price), unit: p.unit });
export const call = (c: Db.Call): T.Call => ({
  id: c.id, caller: c.caller, phone: c.phone, source: c.source as T.Source, durationSec: c.durationSec, outcome: c.outcome as T.CallOutcome, firstTime: c.firstTime, at: c.at.toISOString(),
});
export const campaign = (c: Db.Campaign): T.Campaign => ({ id: c.id, name: c.name, channel: c.channel as T.CampaignChannel, status: c.status as T.CampaignStatus, budget: Number(c.budget) });
export const adStat = (s: Db.AdStat): T.AdStat => ({ campaignId: s.campaignId, date: day(s.date), spend: Number(s.spend), impressions: s.impressions, clicks: s.clicks, leads: s.leads });
export const review = (r: Db.Review): T.Review => ({ id: r.id, author: r.author, rating: r.rating, platform: r.platform as T.ReviewPlatform, text: r.text, reply: r.reply, at: r.at.toISOString() });
export const site = (s: Db.Site): T.Site => ({
  id: s.id, name: s.name, url: s.url, type: s.type as T.Site["type"], status: s.status as T.Site["status"], visitors: s.visitors, conversion: s.conversion, speed: s.speed,
});
export const request = (r: Db.SupportRequest): T.SupportRequest => ({ id: r.id, text: r.text, status: r.status as T.SupportRequest["status"], createdAt: r.createdAt.toISOString() });
export const bill = (b: Db.Bill): T.Bill => ({ id: b.id, ref: b.ref, description: b.description, amount: Number(b.amount), status: b.status as T.Bill["status"], date: b.date.toISOString() });
export const member = (m: Db.Member & { user: Db.User | null }, me: string): T.Member => ({
  id: m.id, name: m.user?.name ?? null, email: m.user?.email ?? m.email, role: m.role as T.MemberRole, status: m.userId ? "Active" : "Invited", you: m.userId === me,
});
