#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 3 || ! -r "$2" || ! -d "$3" ]]; then
  printf 'Uso: bash scripts/pilot-backup.sh PROYECTO CERTIFICADO_PEM DIRECTORIO_CIFRADO\n' >&2
  exit 2
fi

project=$1
recipient=$2
destination=$3
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
umask 077
partial=$(mktemp "$destination/.operia-backup.XXXXXXXX")
trap 'unlink "$partial"' EXIT
trap 'exit 1' INT TERM

# The intermediate file contains only ciphertext, and the final path is published only on success.
docker compose -f "$root/compose.production.yaml" -p "$project" exec -T db sh -ec \
  'pg_dump --format=custom -U "$POSTGRES_USER" -d "$POSTGRES_DB"' |
  openssl cms -encrypt -binary -stream -aes-256-gcm -outform DER -out "$partial" "$recipient"
test -s "$partial"
archive="$destination/operia-$stamp.dump.cms"
ln "$partial" "$archive"
printf '%s\n' "$archive"
