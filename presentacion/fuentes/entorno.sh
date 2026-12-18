#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
D=$PWD/presentacion/trabajo
mkdir -p "$D/web"
# Los nombres internos se obtienen del manifiesto del repositorio.
pkg=$(node -p "require('./package.json').name")
prefix=$(echo "$pkg" | tr '[:lower:]' '[:upper:]')
role="${pkg}_owner"
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
appkey=$(openssl rand -hex 24)
export "${prefix}_APP_PASSWORD=$appkey"
export DATABASE_URL="postgresql://$role:$POSTGRES_PASSWORD@127.0.0.1:55486/$pkg" APP_DATABASE_URL="postgresql://${pkg}_app:$appkey@127.0.0.1:55486/$pkg"
export BETTER_AUTH_SECRET=$(openssl rand -hex 32) BETTER_AUTH_URL=http://localhost:3086 API_PORT=4086 "${prefix}_API_URL=http://127.0.0.1:4086" "${prefix}_SMTP_HOST=127.0.0.1" "${prefix}_SMTP_PORT=11086" NEXT_TELEMETRY_DISABLED=1
db=$(docker run --rm -d -p 127.0.0.1:55486:5432 -e POSTGRES_DB=$pkg -e POSTGRES_USER=$role -e POSTGRES_PASSWORD -e "${prefix}_APP_PASSWORD" -v "$PWD/infra/postgres/init.sh:/docker-entrypoint-initdb.d/01-app-role.sh:ro" postgres:17-alpine)
trap 'kill ${web:-} ${api:-} 2>/dev/null || true; docker stop "$db" ${mail:-} >/dev/null' EXIT
mail=$(docker run --rm -d -p 127.0.0.1:11086:1025 axllent/mailpit:v1.27.4)
until docker exec "$db" pg_isready -h 127.0.0.1 -U $role -d $pkg >/dev/null; do sleep 1; done
(cd packages/database && node_modules/.bin/prisma migrate deploy) > "$D/migraciones.log"
(cd apps/api && exec node --import tsx src/server.ts) > "$D/api.log" 2>&1 &
api=$!
cp -R apps/web/{app,components,lib,public,package.json,next.config.ts,tsconfig.json} "$D/web/"
sed -i "" "s|../../tsconfig.base.json|../../../tsconfig.base.json|" "$D/web/tsconfig.json"
ln -sfn "$PWD/apps/web/node_modules" "$D/web/node_modules"
(cd "$D/web" && exec node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 -p 3086) > "$D/web.log" 2>&1 &
web=$!
echo "$$" > "$D/entorno.pid"
wait "$web"
