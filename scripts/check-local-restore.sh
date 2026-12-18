#!/usr/bin/env sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
umask 077
archive=$(mktemp)
restore_database="operia_restore_$(openssl rand -hex 6)"
database_created=false
started=$(date +%s)
cleanup() {
  if [ "$database_created" = true ]; then
    docker compose exec -T db sh -ec 'dropdb --if-exists -U "$POSTGRES_USER" "$1"' sh "$restore_database"
  fi
  rm -f "$archive"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

docker compose exec -T db sh -ec 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$archive"
docker compose exec -T db sh -ec 'createdb -U "$POSTGRES_USER" "$1"' sh "$restore_database"
database_created=true
docker compose exec -T db sh -ec 'pg_restore -U "$POSTGRES_USER" --exit-on-error -d "$1"' sh "$restore_database" < "$archive"
docker compose exec -T db sh -ec 'psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -q' sh "$restore_database" < "$root/scripts/check-restored-database.sql"
elapsed=$(($(date +%s) - started))
bytes=$(wc -c < "$archive" | tr -d ' ')
printf 'Restauración aislada verificada (%s segundos, %s bytes).\n' "$elapsed" "$bytes"
