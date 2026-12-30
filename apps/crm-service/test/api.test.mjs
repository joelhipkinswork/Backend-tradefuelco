// End-to-end check of crm-service through the gateway. Start the stack first (`pnpm dev`),
// then: pnpm --filter @tradefuel/crm-service test
// Makes its own accounts and businesses in the local database and removes them at the end.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { config } from "@tradefuel/shared-config";
import { prisma } from "@tradefuel/database";
import sharp from "sharp";

const API = process.env.API_URL ?? "http://localhost:4400";
if (!/localhost|127\.0\.0\.1/.test(API) || config.isProd) throw new Error("Only run this against a local stack");
const run = Date.now();
const mails = [];

async function call(who, method, path, body, status = [200, 201]) {
  const form = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(who?.token && { Authorization: `Bearer ${who.token}` }), ...(who?.company && { "X-Company-Id": who.company }), ...(body && !form && { "Content-Type": "application/json" }) },
    body: body && (form ? body : JSON.stringify(body)),
  });
  const data = await res.json().catch(() => null);
  const ok = [status].flat();
  assert.ok(ok.includes(res.status), `${method} ${path} → ${res.status} ${JSON.stringify(data)}, expected ${ok}`);
  return data;
}
async function person(name) {
  const email = `crmtest-${run}-${name}@example.com`;
  mails.push(email);
  const { user, tokens } = await call(null, "POST", "/auth/register", { email, password: "Testing123!", name });
  return { id: user.id, email, token: tokens.accessToken };
}
const ws = (who) => call(who, "GET", "/crm/workspace");

let ann, bob, staff;
before(async () => {
  [ann, bob, staff] = [await person("ann"), await person("bob"), await person("staff")];
  await prisma.user.update({ where: { id: staff.id }, data: { role: "STAFF" } });
  staff.token = (await call(null, "POST", "/auth/login", { email: staff.email, password: "Testing123!" })).tokens.accessToken;
  ann.company = (await call(ann, "POST", "/crm/companies", { name: `Test A ${run}`, trade: "Painting" })).id;
  bob.company = (await call(bob, "POST", "/crm/companies", { name: `Test B ${run}` })).id;
});
after(async () => {
  await prisma.company.deleteMany({ where: { name: { contains: String(run) } } });
  await prisma.user.deleteMany({ where: { email: { in: mails } } });
  await prisma.$disconnect();
});

const LINES = [{ id: "1", description: "Paint two rooms", qty: 2, price: 650.5 }];

test("needs a sign-in and a business", async () => {
  await call(null, "GET", "/crm/workspace", null, 401);
  const nobody = await person("nobody");
  await call(nobody, "GET", "/crm/workspace", null, 404);
  await call({ ...ann, company: bob.company }, "GET", "/crm/workspace", null, 404);
  await call(ann, "POST", "/crm/companies", { name: "Second" }, 409);
});

test("website lead → job → quote → signed → invoice → paid", async () => {
  const { company } = await ws(ann);
  await call(null, "POST", `/intake/${company.intakeKey}/leads`, { name: "Hana Ortiz", phone: "(914) 555-0101", email: "hana@example.com", city: "Rye", service: "Interior painting", message: "Two rooms" });
  await call(null, "POST", `/intake/${company.intakeKey}/leads`, { name: "No contact" }, 400);
  await call(null, "POST", `/intake/wrong/leads`, { name: "X", phone: "1" }, 404);
  let s = await ws(ann);
  assert.equal(s.leads[0].source, "Landing page");
  assert.equal(s.threads[0].unread, true);

  const job = (await call(ann, "POST", `/crm/leads/${s.leads[0].id}/job`)).id;
  assert.equal((await call(ann, "POST", `/crm/leads/${s.leads[0].id}/job`)).id, job, "converting twice opens the same job");
  s = await ws(ann);
  assert.equal(s.jobs.length, 1);
  assert.equal(s.jobs[0].stage, "Qualifying");
  assert.equal(s.jobs[0].notes[0].text, "Two rooms");
  const customerId = s.jobs[0].customerId;

  const doc = { customerId, jobId: job, items: LINES, taxPct: 8.375 };
  const quote = (await call(ann, "POST", "/crm/quotes", doc)).id;
  let q = (await ws(ann)).quotes[0];
  assert.equal(q.ref, "Q-1001");
  await call(null, "GET", `/public/quotes/${q.token}`, null, 404); // drafts are hidden
  await call(ann, "POST", `/crm/quotes/${quote}/invoice`, null, 400);
  const sent = await call(ann, "POST", `/crm/quotes/${quote}/send`);
  assert.equal(sent.emailed, false);
  assert.equal(sent.reason, "not-set-up");
  await call(ann, "POST", `/crm/quotes/${quote}/send`, null, 409);
  await call(ann, "PUT", `/crm/quotes/${quote}`, doc, 409); // can't change what was sent
  await call(ann, "DELETE", `/crm/quotes/${quote}`, null, 409);
  s = await ws(ann);
  assert.equal(s.jobs[0].stage, "Quoted");
  assert.equal(s.jobs[0].value, 1409.96);

  await call(null, "POST", `/public/quotes/${q.token}/view`);
  assert.equal((await ws(ann)).quotes[0].status, "Viewed");
  await call(null, "POST", `/public/quotes/${q.token}/accept`, { name: "x" }, 400);
  const answers = await Promise.all([1, 2, 3].map(() => fetch(`${API}/public/quotes/${q.token}/accept`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"name":"Hana Ortiz"}' }).then((r) => r.status)));
  assert.deepEqual(answers.sort(), [200, 409, 409], "only one signature counts");
  s = await ws(ann);
  assert.equal(s.quotes[0].signedName, "Hana Ortiz");
  assert.equal(s.jobs[0].stage, "Approved");
  assert.ok(s.jobs[0].bookedAt);

  const inv = (await call(ann, "POST", `/crm/quotes/${quote}/invoice`)).id;
  assert.equal((await call(ann, "POST", `/crm/quotes/${quote}/invoice`)).id, inv);
  await call(ann, "POST", `/crm/invoices/${inv}/paid`, { method: "Cash" }, 409); // still a draft
  await call(ann, "POST", `/crm/invoices/${inv}/send`);
  const { token } = (await ws(ann)).invoices[0];
  const reminder = await call(ann, "POST", `/crm/invoices/${inv}/remind`);
  assert.equal(reminder.emailed, false);
  assert.equal((await ws(ann)).invoices[0].reminders, 0, "a reminder that didn't go out isn't counted");
  assert.equal((await call(null, "POST", `/public/invoices/${token}/test-pay`, { method: "Card" })).status, "Paid");
  await call(null, "POST", `/public/invoices/${token}/test-pay`, { method: "Card" }, 409);
});

test("one business can't see or touch another's records", async () => {
  const a = await ws(ann);
  const [customer, job, quote, invoice, thread, lead] = [a.customers[0], a.jobs[0], a.quotes[0], a.invoices[0], a.threads[0], a.leads[0]];
  assert.equal((await ws(bob)).customers.length, 0);
  const no = (method, path, body) => call(bob, method, path, body, 404);
  await no("PATCH", `/crm/customers/${customer.id}`, { name: "hacked" });
  await no("PATCH", `/crm/jobs/${job.id}`, { stage: "Lost" });
  await no("POST", `/crm/jobs/${job.id}/notes`, { text: "hi" });
  await no("POST", `/crm/quotes/${quote.id}/send`);
  await no("PUT", `/crm/quotes/${quote.id}`, { customerId: customer.id, jobId: job.id, items: LINES, taxPct: 0 });
  await no("DELETE", `/crm/invoices/${invoice.id}`);
  await no("POST", `/crm/invoices/${invoice.id}/paid`, { method: "Cash" });
  await no("PATCH", `/crm/threads/${thread.id}`, { spam: true });
  await no("POST", `/crm/leads/${lead.id}/job`);
  await no("POST", "/crm/quotes", { customerId: customer.id, jobId: job.id, items: LINES, taxPct: 0 });
  await no("POST", "/crm/appointments", { customerId: customer.id, service: "Estimate", start: new Date().toISOString(), durationMin: 60 });
  await call(bob, "POST", "/crm/emails", { subject: "x", body: "y", customerIds: [customer.id] }, 400);
  assert.equal((await call(bob, "PATCH", "/crm/leads/status", { ids: [lead.id], status: "Lost" })).count, 0);
  await call(bob, "GET", "/crm/clients", null, 403);
  await call(ann, "POST", "/crm/campaigns", { name: "x", channel: "Google Ads", status: "Active", budget: 1 }, 403);
  await call(ann, "PATCH", "/crm/company/plan", { plan: "Homeowner leads" }, 403);
  await call(ann, "POST", "/crm/sample/reset", null, 403);
});

test("photos: real images only, shown to anyone with the address, gone when removed", async () => {
  const job = (await ws(ann)).jobs[0].id;
  const form = (bytes, name) => { const f = new FormData(); f.append("photos", new Blob([bytes]), name); return f; };
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await call(ann, "POST", `/crm/jobs/${job}/photos`, form("<script>alert(1)</script>", "a.png"), 400);
  await call(bob, "POST", `/crm/jobs/${job}/photos`, form(png, "a.png"), 404);
  // A big phone photo with a GPS location: saved as a 2048px WebP plus a 480px thumbnail, location gone.
  const gps = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#c96" } }).jpeg()
    .withExif({ IFD0: { Make: "TestCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "40/1 45/1 0/1" } }).toBuffer();
  assert.ok((await sharp(gps).metadata()).exif);
  await call(ann, "POST", `/crm/jobs/${job}/photos`, form(gps, "a.jpg"));
  const photo = (await ws(ann)).jobs[0].photos[0];
  const res = await fetch(API + photo.src);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cross-origin-resource-policy"), "cross-origin");
  const full = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.deepEqual([full.format, full.width, full.height, full.exif], ["webp", 2048, 1536, undefined]);
  const thumb = await sharp(Buffer.from(await (await fetch(API + photo.thumb)).arrayBuffer())).metadata();
  assert.deepEqual([thumb.width, thumb.exif], [480, undefined]);
  await call(ann, "POST", `/crm/jobs/${job}/photos`, form(png, "b.png")); // tiny ones aren't blown up
  await call(null, "GET", "/files/..%2f..%2f.env", null, 404);
  await call(bob, "DELETE", `/crm/photos/${photo.id}`, null, 404);
  await call(ann, "DELETE", `/crm/photos/${photo.id}`);
  await call(ann, "DELETE", `/crm/photos/${(await ws(ann)).jobs[0].photos[0].id}`);
  assert.equal((await fetch(API + photo.src)).status, 404);
  assert.equal((await fetch(API + photo.thumb)).status, 404);
});

test("team: invite, join once, roles", async () => {
  const helper = await person("helper");
  const { link } = await call(ann, "POST", "/crm/members", { email: helper.email, role: "Technician" });
  const token = link.split("/").pop();
  assert.equal((await call(null, "GET", `/public/invites/${token}`)).role, "Technician");
  await call(helper, "POST", "/crm/invites/accept", { token });
  await call(bob, "POST", "/crm/invites/accept", { token }, 404);
  helper.company = ann.company;
  assert.equal((await ws(helper)).role, "Technician");
  await call(helper, "PATCH", "/crm/company", { name: "x" }, 403);
  await call(helper, "POST", "/crm/members", { email: "z@example.com", role: "Owner" }, 403);
  const { members } = await ws(ann);
  await call(ann, "PATCH", `/crm/members/${members.find((m) => m.you).id}`, { role: "Office" }, 400); // last owner
  await call(ann, "PATCH", `/crm/members/${members.find((m) => !m.you).id}`, { role: "Manager" });
  await call(helper, "DELETE", `/crm/members/${members.find((m) => m.you).id}`, null, 403);
  await call(ann, "DELETE", `/crm/members/${members.find((m) => !m.you).id}`);
  await call(helper, "GET", "/crm/workspace", null, 404);
});

test("customers: import skips known people; numbers stay unique under load", async () => {
  const rows = [{ name: "Hana again", phone: "914-555-0101" }, { name: "Ada Lo", phone: "9145550177", email: "not-an-email" }, { name: "Ada twice", phone: "(914) 555-0177" }];
  assert.equal((await call(ann, "POST", "/crm/customers/import", { rows })).added, 1);
  await Promise.all(Array.from({ length: 12 }, (_, i) => call(ann, "POST", "/crm/customers", { name: `Person ${i}` })));
  const refs = (await ws(ann)).customers.map((c) => c.ref);
  assert.equal(new Set(refs).size, 14);
});

test("marketing: honest sends, unsubscribe", async () => {
  const s = await ws(ann);
  const hana = s.customers.find((c) => c.name === "Hana Ortiz");
  const { id } = await call(ann, "POST", "/crm/emails", { subject: "Spring", body: "Hi {first name}", customerIds: [hana.id] });
  await call(ann, "POST", `/crm/emails/${id}/send`, null, 400); // no postal address
  await call(ann, "PATCH", "/crm/company", { address: "1 Test St" });
  await call(ann, "POST", `/crm/emails/${id}/send`, null, 400); // email not set up: refuses rather than pretend
  assert.equal((await ws(ann)).emails[0].status, "Draft");
  const { unsubscribeToken } = await prisma.customer.findUniqueOrThrow({ where: { id: hana.id } });
  await call(null, "POST", `/public/unsubscribe/${unsubscribeToken}`);
  assert.equal((await ws(ann)).customers.find((c) => c.id === hana.id).unsubscribed, true);
  await call(ann, "POST", "/crm/posts", { text: "Hi", channels: ["Instagram"], date: new Date().toISOString(), status: "Scheduled" }, 400);
  await call(ann, "POST", "/crm/posts", { text: "Hi", photo: "/files/someone-elses.jpg", channels: ["Facebook"], date: new Date().toISOString(), status: "Scheduled" }, 404);
});

test("missed calls land in the inbox once per person", async () => {
  const { company } = await ws(bob);
  for (const outcome of ["Missed", "Voicemail", "Answered"]) await call(null, "POST", `/intake/${company.intakeKey}/calls`, { phone: "914 555 0160", outcome });
  const s = await ws(bob);
  assert.deepEqual([s.calls.length, s.threads.length, s.threads[0].messages.length], [3, 1, 2]);
  assert.equal(s.calls.filter((c) => c.firstTime).length, 1);
});

test("Trade Fuel team: opens any client, keeps the numbers, adds clients", async () => {
  staff.company = bob.company;
  const { id } = await call(staff, "POST", "/crm/campaigns", { name: "Search", channel: "Google Ads", status: "Active", budget: 500 });
  const stat = { date: "2026-12-01", spend: 20.5, impressions: 300, clicks: 9, leads: 1 };
  await call(staff, "PUT", `/crm/campaigns/${id}/stats`, stat);
  await call(staff, "PUT", `/crm/campaigns/${id}/stats`, { ...stat, spend: 25 });
  assert.deepEqual((await ws(bob)).adStats.map((x) => x.spend), [25]);
  const made = await call(staff, "POST", "/crm/clients", { name: `Test C ${run}`, ownerEmail: `crmtest-${run}-c@example.com`, plan: "Ads management" });
  assert.match(made.invite.link, /\/invite\//);
  assert.ok((await call(staff, "GET", "/crm/clients")).some((c) => c.id === made.id));
  await call(staff, "POST", "/crm/bills", { description: "Setup", amount: 200 });
  assert.equal((await ws(bob)).bills[0].ref, "TF-1001");
});
