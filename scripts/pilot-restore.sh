#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 4 || ! -r "$2" || ! -r "$3" || ! -r "$4" ]]; then
  printf 'Uso: bash scripts/pilot-restore.sh PROYECTO_DE_RECUPERACION ARCHIVO_CMS CERTIFICADO_PEM CLAVE_PEM\n' >&2
  exit 2
fi

project=$1
archive=$2
recipient=$3
private_key=$4
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
umask 077
temp_dump=$(mktemp "${TMPDIR:-/tmp}/operia-restore.XXXXXXXX")
recovery_db="operia_restore_$(openssl rand -hex 8)"
created=false
compose_db() { docker compose -f "$root/compose.production.yaml" -p "$project" exec -T db "$@"; }
cleanup() {
  local status=$?
  local cleanup_failed=0
  if [[ $created == true ]]; then
    compose_db sh -ec 'dropdb -U "$POSTGRES_USER" -- "$1"' sh "$recovery_db" || cleanup_failed=1
  fi
  unlink "$temp_dump" || cleanup_failed=1
  if (( status != 0 )); then return "$status"; fi
  return "$cleanup_failed"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

# Authenticate the complete archive before sending any bytes to PostgreSQL.
header=$(od -An -tx1 -N15 "$archive" | tr -d '[:space:]')
if [[ $header != 3080060b2a864886f70d0109100117 ]]; then
  printf 'El archivo no es un respaldo CMS autenticado del piloto.\n' >&2
  exit 1
fi
openssl cms -decrypt -binary -inform DER -in "$archive" -recip "$recipient" -inkey "$private_key" -out "$temp_dump"
compose_db pg_restore --list < "$temp_dump" >/dev/null
compose_db sh -ec 'createdb -U "$POSTGRES_USER" -- "$1"' sh "$recovery_db"
created=true
compose_db sh -ec 'pg_restore --single-transaction --exit-on-error -U "$POSTGRES_USER" -d "$1"' sh "$recovery_db" < "$temp_dump"
compose_db sh -ec 'psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -q' sh "$recovery_db" < "$root/scripts/check-restored-database.sql"
if [[ -n ${OPERIA_RESTORE_ASSERTIONS:-} ]]; then
  compose_db sh -ec 'psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -q' sh "$recovery_db" < "$OPERIA_RESTORE_ASSERTIONS"
fi
printf 'Respaldo autenticado y restaurado en una base desechable.\n'
