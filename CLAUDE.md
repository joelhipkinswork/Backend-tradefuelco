# Trade Fuel platform — notes for Claude

Trade Fuel (tradefuelco.com) is Joel's marketing agency for local contractors
(Google/Meta ads, landing pages, homeowner leads, websites), part of WolfxTech.
This repo is the backend for its client dashboard + mobile app. Areeb builds it.

- Layout copied from Suuper (`~/Documents/projects/Suuper/ai-automation-platform`): pnpm + turbo,
  gateway proxies to services, shared packages. Packages build to `dist/` (turbo `dev` builds them first).
- Pinned majors on purpose: Nest 11, Prisma 6, TypeScript 5.9 (Nest 12 / Prisma 7 / TS 7 exist; not adopted yet).
- Ports: gateway 4400, identity 4401, dashboard (planned) 4300. Local DB is native Homebrew Postgres
  `postgresql://postgres@localhost:5432/tradefuel`; docker-compose (5450/6390) is optional.
- Gateway never parses bodies (`bodyParser: false`); routing table in `apps/api-gateway/src/routes.ts`.
- Each service verifies JWTs itself via `@tradefuel/shared-auth`. Only the gateway is public in prod.
- Prisma CLI needs the root .env: use the root `pnpm db:*` scripts (they wrap dotenv).
- Likely next domain: client companies (one contractor business, many users), leads, calls,
  ad spend, monthly reports — mirroring what tradefuelco.com sells.
