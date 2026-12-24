import type { Prisma } from "@tradefuel/database";
import { CHANNELS, LEAD_STATUSES, type LineItem, type PhotoTag, SOURCES } from "@tradefuel/shared-types";
import { DAY, nextRef, token, type Tx } from "../common/db";
import { servicesFor } from "../company/defaults";

// A made-up painting company so every screen has something to show. All phones are
// 555 numbers and emails @example.com; the sample business never sends anything.

export const SAMPLE_COMPANY = {
  name: "Sound Shore Painting", trade: "Painting", phone: "(914) 555-0142", email: "office@soundshorepainting.example", website: "soundshorepainting.example",
  address: "10 Example St, Larchmont, NY", serviceArea: "Larchmont, Rye, Mamaroneck, Bronxville", hours: "Mon to Fri 7am to 6pm, Sat 8am to 12pm", plan: "Ads + landing pages", status: "Active",
};

const FIRST = ["James", "Maria", "Robert", "Linda", "Michael", "Sarah", "David", "Karen", "Chris", "Emily", "Daniel", "Jessica", "Mark", "Ashley", "Paul", "Amanda"];
const LAST = ["Johnson", "Garcia", "Miller", "Davis", "Wilson", "Moore", "Taylor", "Anderson", "Thomas", "Martin", "Lee", "Clark", "Lewis", "Walker"];
const CITIES = ["Larchmont", "Rye", "Bronxville", "Scarsdale", "Mamaroneck", "White Plains", "Yonkers", "New Rochelle"];

export async function seedSample(tx: Tx, companyId: string) {
  // Seeded, so the sample looks the same every time it is reset.
  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)]!;
  const between = (min: number, max: number) => Math.round(min + rand() * (max - min));
  const at = (days: number) => new Date(Date.now() + days * DAY);
  const money = (n: number) => Math.round(n * 100) / 100;
  const services = servicesFor("Painting");

  /* Customers, jobs, quotes, invoices */
  const customer = async (name: string, last2: string, address: string, city: string, age: number, notes = "") =>
    tx.customer.create({ data: { companyId, ref: await nextRef(tx, companyId, "customer"), unsubscribeToken: token(), name, phone: `(914) 555-01${last2}`, email: `${name.toLowerCase().replace(" ", ".")}@example.com`, address, city, notes, createdAt: at(-age) } });
  const ellen = await customer("Ellen Marsh", "11", "24 Chatsworth Ave", "Larchmont", 210, "Has a dog. Use the side door.");
  const greg = await customer("Greg Donnelly", "23", "8 Forest Ave", "Rye", 160);
  const priya = await customer("Priya Shah", "37", "112 Palmer Rd", "Bronxville", 45, "Prefers text.");
  const marcus = await customer("Marcus Bell", "48", "61 Cedar St", "Mamaroneck", 12);
  const joan = await customer("Joan Kessler", "52", "300 Main St", "Scarsdale", 330, "Repaints a room most springs.");
  const tony = await customer("Tony Ruiz", "69", "19 Oak Dr", "White Plains", 3);

  const job = async (c: typeof ellen, title: string, service: string, stage: string, value: number, age: number, source: string, photos: [string, PhotoTag][] = [], extra: Partial<Prisma.JobUncheckedCreateInput> = {}) =>
    tx.job.create({
      data: {
        companyId, ref: await nextRef(tx, companyId, "job"), customerId: c.id, title, service, stage, value, source, address: c.address, city: c.city, createdAt: at(-age),
        bookedAt: ["Approved", "In progress", "Done"].includes(stage) ? at(-age + 2) : null,
        photos: { create: photos.map(([file, tag]) => ({ companyId, src: `/sample/${file}.webp`, tag })) }, ...extra,
      },
    });
  const cabinets = await job(joan, "Upper and lower cabinets", "Cabinet refinishing", "Done", 4950, 120, "Organic", [["painted-kitchen-cabinets-two-tone", "After"]], { reviewAskedAt: at(-60) });
  const living = await job(ellen, "Living room and hallway", "Interior painting", "Done", 3850, 40, "Google Ads", [["man-rolling-gray-wall", "Progress"], ["woman-ladder-painting-wall", "After"]]);
  const porch = await job(greg, "Front porch repaint", "Exterior painting", "In progress", 5200, 21, "Referral", [["pink-house-white-porch", "Before"]], { notes: { create: [{ companyId, text: "Porch ceiling needs scraping first.", createdAt: at(-6) }] } });
  const floor = await job(joan, "Porch floor and railings", "Deck staining", "Approved", 2400, 14, "Referral", [["covered-porch-gray-deck-boards", "Before"]]);
  const kitchen = await job(priya, "Kitchen cabinets, two colors", "Cabinet refinishing", "Quoted", 4598, 9, "Meta Ads", [["kitchen-under-renovation-worker", "Before"]]);
  const trim = await job(marcus, "Trim and six doors", "Trim and doors", "Qualifying", 1800, 4, "Landing page", [], { urgent: true });
  await job(tony, "Two bedrooms", "Interior painting", "Request", 2200, 1, "Google Ads");

  const lines = (...rows: [string, number, number][]) => rows.map(([description, qty, price], i): LineItem => ({ id: String(i + 1), description, qty, price })) as unknown as Prisma.InputJsonArray;
  const terms = "Price includes paint, materials and cleanup. Quote is good for 30 days.";
  const quote = async (j: typeof porch, items: Prisma.InputJsonArray, age: number, extra: Partial<Prisma.QuoteUncheckedCreateInput>) =>
    tx.quote.create({ data: { companyId, ref: await nextRef(tx, companyId, "quote"), token: token(), customerId: j.customerId, jobId: j.id, items, terms, createdAt: at(-age), ...extra } });
  const invoice = async (j: typeof porch, items: Prisma.InputJsonArray, age: number, due: number, extra: Partial<Prisma.InvoiceUncheckedCreateInput>) =>
    tx.invoice.create({ data: { companyId, ref: await nextRef(tx, companyId, "invoice"), token: token(), customerId: j.customerId, jobId: j.id, items, terms: "Payment is due by the date above. Thank you for your business.", createdAt: at(-age), due: at(due), ...extra } });

  const livingLines = lines(["Paint living room walls and ceiling", 1, 2450], ["Paint hallway, two coats", 1, 1400]);
  const q1 = await quote(living, livingLines, 39, { status: "Accepted", sentAt: at(-39), signedName: "Ellen Marsh", signedAt: at(-38) });
  const q2 = await quote(floor, lines(["Sand and stain porch floor", 1, 1500], ["Paint railings", 1, 900]), 13, { status: "Accepted", sentAt: at(-13), signedName: "Joan Kessler", signedAt: at(-12) });
  await quote(kitchen, lines(["Degrease, sand and prime cabinets", 22, 85], ["Spray two finish coats", 22, 124]), 6, { status: "Viewed", sentAt: at(-5) });
  await quote(trim, lines(["Paint baseboards and casings", 1, 1080], ["Paint interior door, both sides", 6, 120]), 1, {});
  await invoice(cabinets, lines(["Cabinet refinishing, upper and lower", 1, 4950]), 24, -10, { status: "Paid", sentAt: at(-24), paidAt: at(-20), method: "Bank transfer" });
  await invoice(living, livingLines, 19, -5, { status: "Sent", sentAt: at(-19), reminders: 1, lastReminderAt: at(-3), quoteId: q1.id });
  await invoice(porch, lines(["Front porch repaint, first half", 1, 2600]), 7, 7, { status: "Sent", sentAt: at(-7) });
  await invoice(floor, lines(["Porch floor and railings, deposit", 1, 800]), 1, 13, { quoteId: q2.id });

  /* Inbox */
  const thread = (c: { id?: string; name: string; phone: string }, kind: string, flags: { autoReply?: boolean; unread?: boolean; spam?: boolean }, messages: [string, string, number][]) =>
    tx.thread.create({ data: { companyId, customerId: c.id, name: c.name, phone: c.phone, kind, ...flags, messages: { create: messages.map(([from, text, hours]) => ({ from, text, createdAt: at(-hours / 24) })) } } });
  await thread(tony, "Missed call", { autoReply: true, unread: true }, [
    ["assistant", "Sorry we missed your call. This is Sound Shore Painting's assistant. What do you need painted?", 3], ["customer", "Two bedrooms, about 12x14 each. Walls only.", 2.9],
    ["assistant", "Got it, two bedrooms, walls only. What town are you in, and when would you like it done?", 2.8], ["customer", "White Plains. Before the end of the month if possible.", 2.5],
  ]);
  await thread(priya, "Text", { unread: true }, [["you", "Hi Priya, your cabinet quote is ready. Let me know if you have questions.", 120], ["customer", "Thanks! Does that include the island?", 5]]);
  await thread(marcus, "Web form", { autoReply: true }, [["customer", "Need trim and 6 doors painted before we move in.", 96], ["assistant", "Thanks Marcus. What is your move-in date?", 95.9], ["customer", "In about three weeks", 95]]);
  await thread({ name: "Unknown caller", phone: "(914) 555-0199" }, "Missed call", { spam: true }, [["customer", "We can get your business to the top of search, guaranteed…", 30]]);

  /* Marketing */
  await tx.post.createMany({
    data: [
      { companyId, text: "Rolling on the second coat today.", photo: "/sample/man-rolling-gray-wall.webp", channels: [CHANNELS[1]], date: at(-4), status: "Posted" },
      { companyId, text: "Fresh walls in Larchmont. Interior jobs are a good fit for winter, and we clean up every day.", photo: "/sample/woman-ladder-painting-wall.webp", channels: ["Facebook", "Google"], date: at(5), status: "Scheduled" },
      { companyId, text: "Thinking about your cabinets? This two-tone kitchen in Scarsdale took us one week, start to finish.", photo: "/sample/painted-kitchen-cabinets-two-tone.webp", channels: ["Facebook", "Instagram"], date: at(2), status: "Needs approval" },
    ],
  });
  await tx.showcase.create({ data: { companyId, jobId: cabinets.id, title: "Two-tone kitchen cabinets in Scarsdale", text: "Upper and lower cabinets cleaned, sanded, primed and finished in two colors.", status: "Published" } });
  await tx.emailCampaign.create({ data: { companyId, subject: "Booking spring exterior work", body: "Hi {first name},\n\nWe are filling our spring calendar for exterior painting. Reply to this email if you would like a quote.\n\nSound Shore Painting", customerIds: [ellen.id, joan.id], createdAt: at(-2) } });
  const prices: [string, string, number, string][] = [
    ["Interior painting", "Paint room walls, two coats", 650, "room"], ["Interior painting", "Paint ceiling", 220, "room"], ["Exterior painting", "Scrape, prime and paint exterior", 3800, "job"],
    ["Cabinet refinishing", "Prep, prime and spray cabinet door", 165, "door"], ["Trim and doors", "Paint interior door, both sides", 120, "door"], ["Deck staining", "Sand and stain deck", 1500, "job"], ["Drywall repair", "Patch, sand and prime", 180, "patch"],
  ];
  await tx.priceItem.createMany({ data: prices.map(([service, description, price, unit], i) => ({ companyId, service, description, price, unit, createdAt: at(-300 + i / 1000) })) });

  /* A year of leads, calls and ad numbers, growing a little each month */
  const leads: Prisma.LeadCreateManyInput[] = [];
  const calls: Prisma.CallCreateManyInput[] = [];
  const DAYS = 360;
  const times: number[] = [];
  for (let d = DAYS; d >= 0; d--) if (rand() < 0.35 + (0.45 * (DAYS - d)) / DAYS) times.push(d + rand() * 0.9);
  times.sort((a, b) => b - a);
  for (const [i, age] of times.entries()) {
    const first = pick(FIRST), last = pick(LAST);
    leads.push({
      companyId, ref: `L-${1001 + i}`, name: `${first} ${last}`, phone: `(914) 555-01${between(10, 99)}`, email: `${first}.${last}@example.com`.toLowerCase(), city: pick(CITIES), service: pick(services), source: pick(SOURCES),
      status: i >= times.length - 5 ? "New" : age < 20 ? pick(LEAD_STATUSES.slice(1)) : pick(["Won", "Lost", "Booked"]), value: between(8, 60) * 100, createdAt: at(-age),
      message: pick(["Wants a quote this week.", "Water stain on the ceiling to cover.", "Asked about financing.", "Prefers text over calls.", "Comparing 3 contractors."]),
    });
    if (rand() < 0.8) {
      const outcome = pick(["Answered", "Answered", "Answered", "Missed", "Voicemail"]);
      calls.push({ companyId, caller: `${first} ${last}`, phone: leads.at(-1)!.phone!, source: leads.at(-1)!.source, outcome, durationSec: outcome === "Answered" ? between(40, 620) : outcome === "Voicemail" ? between(8, 40) : 0, firstTime: rand() > 0.35, at: at(-age + 0.01) });
    }
  }
  await tx.lead.createMany({ data: leads });
  await tx.counter.create({ data: { companyId, kind: "lead", value: 1000 + leads.length } });
  await tx.call.createMany({ data: calls });

  const campaigns: [string, string, string, number, number][] = [
    ["Interior Painting Search", "Google Ads", "Active", 900, 25], ["Exterior Painting Search", "Google Ads", "Active", 500, 14], ["Local Services Ads", "Google LSA", "Active", 400, 11],
    ["Westchester Homeowners Lead Form", "Meta Ads", "Learning", 360, 9], ["Cabinet Refinishing Search", "Google Ads", "Paused", 160, 0],
  ];
  const stats: Prisma.AdStatCreateManyInput[] = [];
  for (const [i, [name, channel, status, budget, perDay]] of campaigns.entries()) {
    const c = await tx.campaign.create({ data: { companyId, name, channel, status, budget, createdAt: at(-DAYS + i / 1000) } });
    for (let d = DAYS; d >= 0 && perDay; d--) {
      const spend = money(perDay * (0.6 + rand() * 0.8));
      const clicks = Math.round(spend / 3.5);
      stats.push({ companyId, campaignId: c.id, date: new Date(at(-d).toISOString().slice(0, 10)), spend, clicks, impressions: clicks * between(22, 40), leads: rand() < perDay / 110 ? 1 : 0 });
    }
  }
  await tx.adStat.createMany({ data: stats });

  await tx.site.createMany({
    data: [
      { companyId, name: "Main website", url: "soundshorepainting.example", type: "Website", status: "Live", visitors: 640, conversion: 4.8, speed: 94, createdAt: at(-300) },
      { companyId, name: "Interior painting landing page", url: "go.soundshorepainting.example/interior", type: "Landing page", status: "Live", visitors: 281, conversion: 9.2, speed: 98, createdAt: at(-200) },
      { companyId, name: "Cabinet refinishing page", url: "go.soundshorepainting.example/cabinets", type: "Landing page", status: "Draft", createdAt: at(-9) },
    ],
  });

  const texts: [number, string][] = [
    [5, "Crew showed up on time, painted the whole first floor in two days and cleaned up everything."], [5, "Great communication from the first call to the final walkthrough. Fair price too."],
    [4, "Good work overall, scheduling took a bit longer than expected."], [5, "Very professional. They helped us pick the colors too."], [3, "Needed a second visit for touch-ups, but they stood behind their work."],
    [5, "Needed a room done before guests arrived and they fit us in that week."],
  ];
  await tx.review.createMany({ data: texts.map(([rating, text], i) => ({ companyId, rating, text, author: `${pick(FIRST)} ${pick(LAST)[0]}.`, platform: i % 3 === 1 ? "Facebook" : "Google", at: at(-3 - i * 11), reply: i > 2 ? "Thank you for having us!" : null })) });

  /* This week's calendar, on weekdays at local (New York) working hours */
  const people = [tony, marcus, priya, joan, greg, ellen];
  const kinds = ["Walkthrough", "Estimate", "Color consult", "Paint job", "Follow-up"];
  for (let d = -1, n = 0; n < 8 && d < 10; d++) {
    const base = at(d);
    if ([0, 6].includes(base.getUTCDay())) continue;
    for (const hour of [13, 18]) {
      const c = people[n % people.length]!;
      base.setUTCHours(hour, 0, 0, 0);
      await tx.appointment.create({ data: { companyId, customerId: c.id, name: c.name, service: kinds[n % kinds.length]!, address: `${c.address}, ${c.city}`, start: base, durationMin: pick([60, 90, 120]), tech: pick(["Mike R.", "Jordan T.", "Alex P."]), status: d < 0 ? "Completed" : n % 4 === 3 ? "Pending" : "Confirmed" } });
      n++;
    }
  }
  for (let m = 5; m >= 0; m--) {
    await tx.bill.create({ data: { companyId, ref: await nextRef(tx, companyId, "bill"), description: "Ads + landing pages, 4 weeks", amount: 800, status: m ? "Paid" : "Due", date: at(-m * 28 - 2) } });
  }
}
