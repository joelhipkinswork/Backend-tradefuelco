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

## Photos

Uploads are turned into WebP (2048px + 480px thumbnail, no GPS/camera data) and kept in the `uploads` volume by default
(`STORAGE_DRIVER=local`, covered by the nightly backup). To move them to a Cloudflare R2 bucket instead, make the bucket,
give it a public domain (e.g. files.tradefuelco.com) and an API token with Object Read & Write, then set in .env.production:
`STORAGE_DRIVER=s3`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`, `S3_BUCKET`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL=https://files.tradefuelco.com`. New uploads go to the bucket;
photos already in the volume keep working from /files. The crm service refuses to start if an S3 setting is missing.
Photos served at /files tell Cloudflare not to keep a copy (`Cloudflare-CDN-Cache-Control: no-store`) so a deleted photo is
gone at once. A bucket domain is cached by Cloudflare: add a Cache Rule "bypass cache" for it if that matters.

## Sign-up

`PUBLIC_SIGNUP` in .env.production (default off in production): off means only people with an open invite can create
an account. Add clients from the dashboard's Clients page; the owner gets an invite link.
