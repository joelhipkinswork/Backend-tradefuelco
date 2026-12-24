# Production (Trade Fuel VPS)

- Server: the Trade Fuel VPS (Hostinger, Ubuntu 24.04; address in the private credentials file). `ssh tradefuel-vps`. Code lives in /opt/tradefuel.
- Sites: https://app.tradefuelco.com (dashboard) and https://api.tradefuelco.com (gateway). Cloudflare proxied; Caddy gets the certificates.
- Secrets: /opt/tradefuel/deploy/.env.production on the server only (template: .env.production.example).
- Only Caddy (80/443) is public. Postgres, services and dashboard stay on the Docker network.

## Redeploy (from the repo root on the Mac)

```sh
rsync -az --delete --exclude-from=.dockerignore ./ tradefuel-vps:/opt/tradefuel/   # code (.dockerignore skips deploy/)
rsync -az --exclude='.env.production' deploy/ tradefuel-vps:/opt/tradefuel/deploy/
ssh tradefuel-vps 'cd /opt/tradefuel && docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.production up -d --build'
```

Migrations run automatically (the `migrate` service) before identity and crm start.
NEXT_PUBLIC_* values are baked into the dashboard at build time: change them, then rebuild.

## Useful

```sh
C="docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.production"
$C ps; $C logs -f gateway crm identity
$C run --rm --no-deps -w /app/packages/database migrate node_modules/.bin/tsx prisma/seed.ts   # create/promote SEED_ADMIN_*
$C exec postgres pg_dump -U tradefuel tradefuel > backup.sql
```

## Backups

`deploy/backup.sh` runs from root's cron at 03:15 UTC: database dump + uploaded photos into /var/backups/tradefuel,
14 days kept, log in /var/log/tradefuel-backup.log. These stay on the same server, so also copy them off it now and then.
Restore steps are at the top of the script.

## Sign-up

`PUBLIC_SIGNUP` in .env.production (default off in production): off means only people with an open invite can create
an account. Add clients from the dashboard's Clients page; the owner gets an invite link.
