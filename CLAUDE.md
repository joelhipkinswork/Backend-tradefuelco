# Trade Fuel platform — notes for Claude

Trade Fuel (tradefuelco.com) is Joel's marketing agency for local contractors
(Google/Meta ads, landing pages, homeowner leads, websites), part of WolfxTech.
This repo is the backend for its client dashboard + mobile app. Areeb builds it.

- Layout copied from Suuper (`~/Documents/projects/Suuper/ai-automation-platform`): pnpm + turbo,
  gateway proxies to services, shared packages. Packages build to `dist/` (turbo `dev` builds them first).
- Pinned majors on purpose: Nest 11, Prisma 6, TypeScript 5.9 (Nest 12 / Prisma 7 / TS 7 exist; not adopted yet).
- Ports: gateway 4400, identity 4401, crm 4402, dashboard 4300 (`apps/dashboard`, Next 16, see README). Local DB is native Homebrew Postgres
  `postgresql://postgres@localhost:5432/tradefuel`; docker-compose (5450/6390) is optional.
- Gateway never parses bodies (`bodyParser: false`); routing table in `apps/api-gateway/src/routes.ts`.
- Each service verifies JWTs itself via `@tradefuel/shared-auth`. Only the gateway is public in prod.
- Prisma CLI needs the root .env: use the root `pnpm db:*` scripts (they wrap dotenv).
- crm-service (:4402) holds everything a contractor business has: leads, jobs, customers, quotes, invoices, inbox,
  appointments, marketing, calls, ad numbers, reviews, sites, team, Trade Fuel bills. Every row has a `companyId`;
  `common/company.guard.ts` picks the company (`X-Company-Id` header, else the person's own) and every query filters by it.
  Trade Fuel team (ADMIN/STAFF) can open any company and count as Owner there.
- `id` is a uuid for URLs/API, `ref` is the number people see (Q-1001). Homeowner links (`/q`, `/pay`) use the random `token`.
- Dashboard loads one `GET /crm/workspace` into `apps/dashboard/src/lib/store.ts`. Every change is an exported async function
  there: calls the API, reloads the workspace, returns null after an error toast. Polls every 15 s while visible.
  Charts are counted in `src/lib/stats.ts`. Types are copied: run `pnpm types:sync` in apps/dashboard after changing shared-types.
- The sample business (`Company.isDemo`, Sound Shore Painting) saves everything but never sends email.
  "Start over with fresh samples" is in the top-bar business menu.
- Never claim something went out when it didn't: sends return `{ emailed, reason }` and the UI says which. Not connected yet
  (needs accounts): SMTP, Stripe (`/pay` has a test button, off in production), texts/phone number, Google/Facebook, ad accounts, AI.
- `/assistant` is keyword rules in `src/lib/assistant.ts`, not AI yet. It only makes drafts.
- Prospect Feed (Topline Pro feature) left out on purpose until the rules of Nextdoor-type sites are checked.
- Photos (`crm-service/src/common/files.ts`): sharp turns every upload into a 2048px WebP + 480px thumbnail (`Photo.thumb`),
  upright, with all metadata (GPS) dropped, one at a time (512 MB container). `STORAGE_DRIVER=local` (UPLOAD_DIR, served at /files)
  or `s3` (Cloudflare R2 etc., S3_* vars, saved as full public URLs). Older uploads get thumbnails at start-up.
- Three repos, one folder: this one is Backend-tradefuelco; `apps/dashboard` (Frontend-tradefuelco) and `apps/mobile` (own repo)
  are separate git repos checked out inside it and ignored here. Commit and push each in its own folder.
  The deploy (rsync + Docker) still builds from this whole folder.
- Mobile app: `apps/mobile` (Expo SDK 58, Expo Router). Today / Leads / Jobs (photos) / Inbox / More, same workspace API. See its README.
- Sign-up: `PUBLIC_SIGNUP` (off in production) = only people with an open invite can create accounts.
- Production: app/api.tradefuelco.com on the Trade Fuel VPS, steps in deploy/README.md (nightly backups via deploy/backup.sh).
- Local demo login (dev DB only): dashboard.demo@example.com / DemoPass123! (ADMIN).
- Branding follows tradefuelco.com: Archivo (wide cut for headings), ink #15181D, fuel #FF5000
  (text orange #BC3B00), cream #F4F3F0, pill buttons, wrench-flame mark (`components/shell/logo.tsx`).
  Tokens in `apps/dashboard/src/app/globals.css`. Billing packages mirror tradefuelco.com/packages.
- Product inspiration: toplinepro.com (features and flow only; own design and copy).
- Later: add a Login link on tradefuelco.com that points to this dashboard (site source isn't in this repo).
