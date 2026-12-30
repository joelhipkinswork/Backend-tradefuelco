# Trade Fuel — platform backend

Backend for Trade Fuel (API gateway, identity and CRM services, database, deploy).
The client dashboard and the mobile app are their own repos, checked out inside this one:

```sh
git clone https://github.com/joelhipkinswork/Backend-tradefuelco.git tradefuel && cd tradefuel
git clone https://github.com/joelhipkinswork/Frontend-tradefuelco.git apps/dashboard
git clone <mobile repo> apps/mobile
pnpm install
```
NestJS microservices in a pnpm + Turborepo monorepo, same layout as Suuper.

```
apps/
  api-gateway/        :4400  the only public entry point: proxies, CORS, helmet, rate limits
  identity-service/   :4401  auth (email/password, Google), sessions, users
  crm-service/        :4402  leads, jobs, quotes, invoices, inbox, marketing, clients, team
  dashboard/          :4300  Next.js 16 client dashboard (App Router, Tailwind 4)
  # mobile/                  Expo / React Native (later)
packages/
  database/       Prisma schema + client (@tradefuel/database)
  shared-auth/    JWT sign/verify, JwtAuthGuard, RolesGuard, @Roles, @CurrentUser
  shared-config/  loads root .env, typed config
  shared-mail/    sends email over SMTP, or prints it when SMTP isn't set
  shared-types/   AuthUser, AuthResponse, UserRole… (shared with the frontends)
```

## Setup

```bash
pnpm install
cp .env.example .env          # set JWT_ACCESS_SECRET (openssl rand -base64 48)
createdb -h localhost -U postgres tradefuel   # or: docker compose up -d (then use port 5450)
pnpm db:migrate               # apply migrations
pnpm db:seed                  # first ADMIN from SEED_ADMIN_* in .env
pnpm dev                      # all packages + services in watch mode
```

- Gateway: http://localhost:4400 (`/health` checks every service)
- API docs (dev only): http://localhost:4401/docs
- Dashboard: http://localhost:4300 (`apps/dashboard/.env.local` from its `.env.example`)

## Dashboard (apps/dashboard)

Next.js 16 + React 19 + Tailwind 4, Recharts, cmdk, next-themes, sonner. No UI kit:
the components live in `src/components/ui`.

- Every screen runs on the API. `src/lib/store.ts` loads `GET /crm/workspace` and holds every change as a function.
- Pages without sign-in: `/q/[token]` (accept a quote), `/pay/[token]` (see an invoice), `/invite/[token]`, `/unsubscribe/[token]`.
- First sign-in: a contractor names their business; the Trade Fuel team can open a sample business or add clients.
- Shell: collapsible sidebar (remembered), mobile drawer, ⌘K command menu, date range,
  light/dark/system theme, notifications, account menu. Nav + role filters in `src/lib/nav.ts`.
- Auth: access token in memory, refresh token in localStorage (same JSON API as mobile);
  `src/lib/api.ts` refreshes once on a 401 and dedupes parallel refreshes.
- Google button shows only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set (and is in `GOOGLE_CLIENT_IDS`).

## Auth

Clients only talk to the gateway. Tokens come back in the JSON body so the web
dashboard and the mobile app use the same API.

| Method | Path | Auth | |
|---|---|---|---|
| POST | /auth/register | – | `{ email, password, name? }` → `{ user, tokens }` |
| POST | /auth/login | – | `{ email, password }` |
| POST | /auth/google | – | `{ idToken }` — Google ID token from web (GIS) or native sign-in |
| POST | /auth/refresh | – | `{ refreshToken }` → new pair; old refresh token stops working |
| POST | /auth/logout | – | `{ refreshToken }` |
| POST | /auth/logout-all | Bearer | signs out every device |
| POST | /auth/password/forgot | – | emails a reset link (`DASHBOARD_URL/reset-password?token=`) |
| POST | /auth/password/reset | – | `{ token, password }` |
| POST | /auth/password/change | Bearer | `{ currentPassword?, newPassword }` |
| GET/PATCH | /users/me | Bearer | profile |
| GET | /users, /users/:id | ADMIN, STAFF | list (`page, pageSize, search, role`) |
| PATCH | /users/:id | ADMIN | `{ name?, role?, isActive? }` |

- **Access token**: JWT (HS256), 15 min, `Authorization: Bearer …`. Claims: `sub, email, role`.
- **Refresh token**: opaque, 30 days, stored hashed in `Session`, rotated on every
  refresh. Replaying a rotated token (after a 30 s grace for parallel tabs) revokes
  all of that user's sessions.
- **Roles**: `ADMIN`, `STAFF` (Trade Fuel team), `CLIENT` (contractor). Sign-ups are `CLIENT`.
- **Google**: put every OAuth client ID (web, iOS, Android) in `GOOGLE_CLIENT_IDS`.
  A Google sign-in with an email that already has a password account links the two.
- Rate limit: 20/min per IP on login, register, google, forgot and reset.
- Without `SMTP_HOST`, emails are printed in the identity-service console.

## Business data (crm-service)

Swagger with every route: http://localhost:4402/docs (dev only). All `/crm/*` routes need a Bearer token and work on one
business: the `X-Company-Id` header, or the person's own. `/public/*` and `/files/*` work by unguessable link.

- **Website forms**: `POST /intake/<key>/leads` `{ name, phone | email, city?, service?, message?, source? }`.
  The address with the key is in Settings, Business.
- **Calls**: `POST /intake/<key>/calls` `{ phone, outcome, durationSec, caller?, source? }`.
- **Photos** are stored in `UPLOAD_DIR` (default `./uploads`). Back it up with the database.
- **Tests**: `pnpm --filter @tradefuel/crm-service test` with the dev stack running.

### Before going live

- Set `SMTP_*` and `MAIL_FROM` (quotes, invoices, reminders, invites and password resets all need it), `DASHBOARD_URL`,
  `CORS_ORIGINS`, `SUPPORT_EMAIL`, and a persistent `UPLOAD_DIR`. Build the dashboard with the public `NEXT_PUBLIC_API_URL`.
- Leave `TEST_PAYMENTS` unset: production turns the fake payment button off.
- Not connected yet: Stripe, texting and call tracking, Google and Facebook, ad accounts, real AI.

## Adding a service (e.g. reports-service)

1. `apps/reports-service` — copy identity-service's `package.json`, `nest-cli.json`,
   `tsconfig.json`, `main.ts`; pick the next port (4403).
2. Add its port + URL to `packages/shared-config`, and a line to
   `apps/api-gateway/src/routes.ts` (`paths: ["/reports"]`).
3. Protect routes with `@UseGuards(JwtAuthGuard, RolesGuard)` from `@tradefuel/shared-auth` —
   services verify the JWT themselves; no call back to identity-service needed.
4. Its tables go in `packages/database/prisma/schema.prisma` under its own section.
