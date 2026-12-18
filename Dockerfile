# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS workspace
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --frozen-lockfile
COPY . .

FROM workspace AS api
RUN DATABASE_URL=postgresql://unused:unused@localhost/unused pnpm db:generate
USER node
EXPOSE 4000
CMD ["pnpm", "--filter", "@operia/api", "start"]

FROM workspace AS web
ARG OPERIA_API_URL=http://api:4000
ENV OPERIA_API_URL=${OPERIA_API_URL} NEXT_TELEMETRY_DISABLED=1
RUN pnpm build && chown -R node:node apps/web/.next
USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "@operia/web", "start"]
