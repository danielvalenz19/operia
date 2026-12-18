#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
project="operia-qa-$(openssl rand -hex 5)"
export OPERIA_API_IMAGE="${OPERIA_QA_API_IMAGE:-operia-api:qa-tandas-08-10}"
export OPERIA_WEB_IMAGE="${OPERIA_QA_WEB_IMAGE:-operia-web:qa-tandas-08-10}"
export OPERIA_WEB_PORT="${OPERIA_QA_WEB_PORT:-3390}"
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
export OPERIA_APP_PASSWORD=$(openssl rand -hex 24)
export BETTER_AUTH_SECRET=$(openssl rand -hex 32)
export MIGRATION_DATABASE_URL="postgresql://operia_owner:${POSTGRES_PASSWORD}@db:5432/operia"
export RUNTIME_DATABASE_URL="postgresql://operia_app:${OPERIA_APP_PASSWORD}@db:5432/operia"
export BETTER_AUTH_URL="http://localhost:${OPERIA_WEB_PORT}"
export OPERIA_SMTP_HOST=localhost OPERIA_SMTP_USER=qa OPERIA_SMTP_PASSWORD=qa OPERIA_MAIL_FROM=qa@example.test
export OPERIA_LIVE_BILLING=false OPERIA_ENFORCE_LIVE_PLANS=false OPERIA_DISABLE_ARM_WORKER=true
export OPERIA_OPENAI_API_KEY= OPERIA_RECURRENTE_LIVE_KEY= OPERIA_META_APP_SECRET= OPERIA_PROVIDER_MASTER_KEY=
export OPERIA_OPENAI_MODEL= OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET= OPERIA_META_VERIFY_TOKEN= OPERIA_META_GRAPH_VERSION=
compose() { docker compose -p "$project" -f compose.production.yaml "$@"; }
cleanup() { compose down --volumes --remove-orphans >/dev/null 2>&1; }
trap cleanup EXIT
trap 'exit 1' INT TERM
docker image inspect "$OPERIA_API_IMAGE" "$OPERIA_WEB_IMAGE" >/dev/null
compose config --quiet
compose up --no-build --wait --wait-timeout 90
curl -fsS "$BETTER_AUTH_URL/api/v1/health/live"
curl -fsS "$BETTER_AUTH_URL/api/v1/health"
status=$(curl -sS -o /dev/null -w '%{http_code}' "$BETTER_AUTH_URL/api/v1/organizations")
test "$status" = 401
test "$(compose exec -T api id -un)" = node
test "$(compose exec -T web id -un)" = node
migrations=$(compose exec -T db psql -U operia_owner -d operia -Atqc 'SELECT count(*) FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')
case "$migrations" in ''|*[!0-9]*|0) exit 1 ;; esac
printf '\nCompose verificado con una base efímera, API privada y %s migraciones.\n' "$migrations"
