# Trade Fuel — platform backend

Backend for the Trade Fuel client dashboard (Next.js, next) and mobile app (later).
NestJS microservices in a pnpm + Turborepo monorepo, same layout as Suuper.

```
apps/
  api-gateway/        :4400  the only public entry point: proxies, CORS, helmet, rate limits
  identity-service/   :4401  auth (email/password, Google), sessions, users
  # dashboard/        :4300  Next.js (next)
  # mobile/                  Expo / React Native (later)
packages/
  database/       Prisma schema + client (@tradefuel/database)
  shared-auth/    JWT sign/verify, JwtAuthGuard, RolesGuard, @Roles, @CurrentUser
  shared-config/  loads root .env, typed config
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

## Adding a service (e.g. leads-service)

1. `apps/leads-service` — copy identity-service's `package.json`, `nest-cli.json`,
   `tsconfig.json`, `main.ts`; pick the next port (4402).
2. Add its port + URL to `packages/shared-config`, and a line to
   `apps/api-gateway/src/routes.ts` (`paths: ["/leads", "/calls"]`).
3. Protect routes with `@UseGuards(JwtAuthGuard, RolesGuard)` from `@tradefuel/shared-auth` —
   services verify the JWT themselves; no call back to identity-service needed.
4. Its tables go in `packages/database/prisma/schema.prisma` under its own section.
