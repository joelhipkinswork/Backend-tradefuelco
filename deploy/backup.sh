#!/bin/sh
# Nightly backup of the Trade Fuel database and uploaded photos. Run from cron on the VPS:
#   15 3 * * * /opt/tradefuel/deploy/backup.sh >> /var/log/tradefuel-backup.log 2>&1
# Keeps the last 14 days in /var/backups/tradefuel. Restore:
#   gunzip -c db-<stamp>.sql.gz | docker compose -f deploy/docker-compose.prod.yml exec -T postgres psql -U tradefuel -d tradefuel
set -eu
DIR=/var/backups/tradefuel
KEEP_DAYS=14
STAMP=$(date -u +%Y%m%d-%H%M)
cd "$(dirname "$0")/.."
mkdir -p "$DIR" && chmod 700 "$DIR"

docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.production exec -T postgres \
  pg_dump -U tradefuel -d tradefuel --no-owner | gzip > "$DIR/db-$STAMP.sql.gz.part"
mv "$DIR/db-$STAMP.sql.gz.part" "$DIR/db-$STAMP.sql.gz"

docker run --rm -v tradefuel_uploads:/data:ro -v "$DIR":/out alpine \
  tar czf "/out/uploads-$STAMP.tar.gz" -C /data .

find "$DIR" -name '*.gz' -mtime +$KEEP_DAYS -delete
echo "$(date -u +%FT%TZ) ok $(du -h "$DIR/db-$STAMP.sql.gz" | cut -f1) db, $(du -h "$DIR/uploads-$STAMP.tar.gz" | cut -f1) uploads"
