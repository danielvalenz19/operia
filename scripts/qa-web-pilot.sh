#!/usr/bin/env bash
set -euo pipefail
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
umask 077

fixtures=$(mktemp -d "${TMPDIR:-/tmp}/operia-pilot.XXXXXXXX")
source_project="operia-pilot-$(openssl rand -hex 5)"
recovery_project="${source_project}-recovery"
export OPERIA_API_IMAGE="${OPERIA_PILOT_QA_API_IMAGE:-operia-api:qa-web-pilot}"
export OPERIA_WEB_IMAGE="${OPERIA_PILOT_QA_WEB_IMAGE:-operia-web:qa-web-pilot}"
export OPERIA_WEB_PORT="${OPERIA_PILOT_QA_WEB_PORT:-3390}"
export QA_HTTPS_PORT="${OPERIA_PILOT_QA_HTTPS_PORT:-3443}"
export QA_MAIL_PORT="${OPERIA_PILOT_QA_MAIL_PORT:-38025}"
export QA_FIXTURES="$fixtures"
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
export OPERIA_APP_PASSWORD=$(openssl rand -hex 24)
export BETTER_AUTH_SECRET=$(openssl rand -hex 32)
export MIGRATION_DATABASE_URL="postgresql://operia_owner:${POSTGRES_PASSWORD}@db:5432/operia"
export RUNTIME_DATABASE_URL="postgresql://operia_app:${OPERIA_APP_PASSWORD}@db:5432/operia"
export BETTER_AUTH_URL="https://127.0.0.1:$QA_HTTPS_PORT"
export OPERIA_WEB_PILOT=true
export OPERIA_WEB_PILOT_EMAILS=propietario@example.test,caja@example.test,otra-empresa@example.test
export OPERIA_SMTP_HOST=mail OPERIA_SMTP_PORT=1025 OPERIA_SMTP_SECURE=false
export OPERIA_SMTP_USER=operia-fixture OPERIA_SMTP_PASSWORD=$(openssl rand -hex 16) OPERIA_MAIL_FROM=operia@example.test
export OPERIA_LIVE_BILLING=false OPERIA_ENFORCE_LIVE_PLANS=false OPERIA_DISABLE_ARM_WORKER=true
export OPERIA_OPENAI_API_KEY= OPERIA_OPENAI_MODEL= OPERIA_PROVIDER_MASTER_KEY=
export OPERIA_RECURRENTE_LIVE_KEY= OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET=
export OPERIA_META_APP_SECRET= OPERIA_META_VERIFY_TOKEN= OPERIA_META_GRAPH_VERSION= OPERIA_SUPPORT_USER_IDS=
export OPERIA_QA_MAIL_URL="http://127.0.0.1:$QA_MAIL_PORT"
export NODE_EXTRA_CA_CERTS="$fixtures/ca.crt"

source_stack() { docker compose -p "$source_project" -f compose.production.yaml -f "$fixtures/qa.yaml" "$@"; }
recovery_stack() { docker compose -p "$recovery_project" -f compose.production.yaml "$@"; }
source_started=false
recovery_started=false
cleanup() {
  local status=$?
  if (( status != 0 )) && [[ $source_started == true ]]; then
    source_stack logs --tail=20 api db mail >&2 || true
  fi
  if [[ $source_started == true ]]; then source_stack down --volumes --remove-orphans >/dev/null 2>&1 || true; fi
  if [[ $recovery_started == true ]]; then recovery_stack down --volumes --remove-orphans >/dev/null 2>&1 || true; fi
  python3 - "$fixtures" <<'PY'
from pathlib import Path
import shutil
import sys
work=Path(sys.argv[1])
assert work.name.startswith('operia-pilot.') and work.is_dir()
shutil.rmtree(work)
PY
}
trap cleanup EXIT
trap 'exit 1' INT TERM

docker image inspect "$OPERIA_API_IMAGE" "$OPERIA_WEB_IMAGE" >/dev/null
openssl req -x509 -nodes -newkey rsa:2048 -subj /CN=Operia-Piloto-QA -days 1 \
  -addext basicConstraints=critical,CA:TRUE -keyout "$fixtures/ca.key" -out "$fixtures/ca.crt" 2> "$fixtures/openssl.log"
openssl req -nodes -newkey rsa:2048 -subj /CN=localhost -keyout "$fixtures/site.key" -out "$fixtures/site.csr" 2>> "$fixtures/openssl.log"
printf '%s\n' 'subjectAltName=DNS:localhost,IP:127.0.0.1,DNS:mail' 'extendedKeyUsage=serverAuth' > "$fixtures/site.ext"
openssl x509 -req -in "$fixtures/site.csr" -CA "$fixtures/ca.crt" -CAkey "$fixtures/ca.key" -CAcreateserial \
  -days 1 -extfile "$fixtures/site.ext" -out "$fixtures/site.crt" >/dev/null 2>&1
openssl req -x509 -nodes -newkey rsa:2048 -subj /CN=Operia-QA-Backup -days 1 \
  -keyout "$fixtures/backup.key" -out "$fixtures/backup.crt" 2>> "$fixtures/openssl.log"
chmod 644 "$fixtures/ca.crt"
sed -e 's/operia\.example\.test/localhost/g' -e 's|http://127\.0\.0\.1:3000|http://web:3000|g' \
  -e 's|/etc/letsencrypt/live/localhost/fullchain.pem|/run/pilot-site.crt|g' \
  -e 's|/etc/letsencrypt/live/localhost/privkey.pem|/run/pilot-site.key|g' \
  infra/nginx/operia.conf.example > "$fixtures/nginx.conf"

cat > "$fixtures/qa.yaml" <<'YAML'
services:
  db:
    healthcheck:
      interval: 2s
  api:
    healthcheck:
      interval: 2s
    environment:
      NODE_EXTRA_CA_CERTS: /run/pilot-ca.crt
    volumes:
      - "${QA_FIXTURES}/ca.crt:/run/pilot-ca.crt:ro"
    depends_on:
      mail:
        condition: service_started
  web:
    healthcheck:
      interval: 2s
  nginx:
    image: nginx:stable-alpine@sha256:f0727776f9401cbf050049551a438f4a5343b007220b14c9432af54a0bb9a849
    depends_on:
      web:
        condition: service_healthy
    ports:
      - "127.0.0.1:${QA_HTTPS_PORT}:443"
    volumes:
      - "${QA_FIXTURES}/nginx.conf:/etc/nginx/conf.d/default.conf:ro"
      - "${QA_FIXTURES}/site.crt:/run/pilot-site.crt:ro"
      - "${QA_FIXTURES}/site.key:/run/pilot-site.key:ro"
  mail:
    image: axllent/mailpit:v1.27.4
    user: "0:0"
    environment:
      MP_SMTP_TLS_CERT: /run/pilot-site.crt
      MP_SMTP_TLS_KEY: /run/pilot-site.key
      MP_SMTP_REQUIRE_STARTTLS: "true"
      MP_SMTP_AUTH_ACCEPT_ANY: "true"
    ports:
      - "127.0.0.1:${QA_MAIL_PORT}:8025"
    volumes:
      - "${QA_FIXTURES}/site.crt:/run/pilot-site.crt:ro"
      - "${QA_FIXTURES}/site.key:/run/pilot-site.key:ro"
YAML
source_started=true
source_stack up -d --no-build --wait --wait-timeout 95 >&2
curl --cacert "$fixtures/ca.crt" -fsS --retry 5 --retry-connrefused --retry-delay 1 "$BETTER_AUTH_URL/api/v1/health" >/dev/null
node scripts/qa-pilot-web.mjs > "$fixtures/web.json"

mkdir "$fixtures/source-copy" "$fixtures/offsite-copy" "$fixtures/expired-copy"
artifact=$(bash scripts/pilot-backup.sh "$source_project" "$fixtures/backup.crt" "$fixtures/source-copy")
recovered_copy="$fixtures/offsite-copy/${artifact##*/}"
cp "$artifact" "$recovered_copy"
cmp "$artifact" "$recovered_copy"
recovery_started=true
recovery_stack up -d --no-build --wait db >&2
export OPERIA_RESTORE_ASSERTIONS="$root/scripts/qa-pilot-restored.sql"
bash scripts/pilot-restore.sh "$recovery_project" "$recovered_copy" "$fixtures/backup.crt" "$fixtures/backup.key" >&2
unset OPERIA_RESTORE_ASSERTIONS
python3 - "$recovered_copy" "$fixtures/tampered.cms" <<'PY'
from pathlib import Path
import sys
original=Path(sys.argv[1]).read_bytes()
data=bytearray(original)
data[len(data)//2] ^= 1
Path(sys.argv[2]).write_bytes(data)
PY
if bash scripts/pilot-restore.sh "$recovery_project" "$fixtures/tampered.cms" "$fixtures/backup.crt" "$fixtures/backup.key" >"$fixtures/tampered.log" 2>&1; then
  printf 'La copia alterada no debió restaurarse.\n' >&2
  exit 1
fi
if ! grep -qi 'error decrypting\|bad decrypt\|authentication' "$fixtures/tampered.log"; then
  cat "$fixtures/tampered.log" >&2
  printf 'La copia alterada debe fallar durante la autenticación.\n' >&2
  exit 1
fi

export OPERIA_MONITOR_URL="$BETTER_AUTH_URL" OPERIA_MONITOR_BACKUPS="$fixtures/offsite-copy"
node scripts/pilot-monitor.mjs > "$fixtures/healthy.json"
cp "$recovered_copy" "$fixtures/expired-copy/operia-20000101T000000Z.dump.cms"
if OPERIA_MONITOR_BACKUPS="$fixtures/expired-copy" node scripts/pilot-monitor.mjs > "$fixtures/stale.json"; then
  printf 'El monitor debe detectar el respaldo vencido.\n' >&2
  exit 1
fi
api_container=$(source_stack ps -q api)
api_started_at=$(docker inspect --format '{{.State.StartedAt}}' "$api_container")
source_stack stop db >&2
if node scripts/pilot-monitor.mjs > "$fixtures/outage.json"; then
  printf 'El monitor debe distinguir la caída de PostgreSQL.\n' >&2
  exit 1
fi
source_stack up -d --no-build --wait db >&2
recovered=false
for attempt in 1 2 3 4 5; do
  if node scripts/pilot-monitor.mjs > "$fixtures/recovered.json"; then
    recovered=true
    break
  fi
  sleep 1
done
if [[ $recovered != true || $(docker inspect --format '{{.State.StartedAt}}' "$api_container") != "$api_started_at" ]]; then
  printf 'El API debe volver a estar disponible sin reiniciar el proceso.\n' >&2
  exit 1
fi
node --input-type=module - "$fixtures" "$recovered_copy" <<'JS'
import { readFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";
const fixtures = process.argv[2];
const read = (name) => JSON.parse(readFileSync(fixtures + "/" + name + ".json"));
const stale = read("stale");
const outage = read("outage");
assert.ok(stale.checks.some((c) => c.name === "backupFreshness" && c.reason === "STALE"));
assert.ok(outage.checks.some((c) => c.name === "liveness" && c.ok));
assert.ok(outage.checks.some((c) => c.name === "readiness" && !c.ok));
console.log(JSON.stringify({
  web: read("web"),
  backup: { encryptedBytes: statSync(process.argv[3]).size, isolatedRecovery: true, reconciledFixtures: true, tamperedRejected: true },
  monitor: { healthy: read("healthy"), stale, outage, recovered: read("recovered"), apiStayedRunning: true },
}, null, 2));
JS
