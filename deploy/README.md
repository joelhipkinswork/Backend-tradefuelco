# Production (Trade Fuel VPS)

- Server: the Trade Fuel VPS (Hostinger, Ubuntu 24.04; address in the private credentials file). `ssh tradefuel-vps`. Code lives in /opt/tradefuel.
- Sites: https://app.tradefuelco.com (dashboard) and https://api.tradefuelco.com (gateway). Cloudflare proxied; Caddy gets the certificates.
- Secrets: /opt/tradefuel/deploy/.env.production on the server only (template: .env.production.example).
- Only Caddy (80/443) is public. Postgres, services and dashboard stay on the Docker network.

## Redeploy (from the repo root on the Mac)

```sh
rsync -az --delete --exclude-from=.dockerignore --include='deploy/***' --exclude='deploy/.env.production' ./ tradefuel-vps:/opt/tradefuel/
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
