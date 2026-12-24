# One build of the whole monorepo.
#   target "backend":   gateway, identity-service, crm-service and migrations (command picks which)
#   target "dashboard": the Next.js dashboard (NEXT_PUBLIC_* are baked in at build time)
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS build
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build

FROM base AS backend
ENV NODE_ENV=production
COPY --from=build /app /app
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node

FROM base AS dashboard
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app /app
USER node
WORKDIR /app/apps/dashboard
EXPOSE 4300
CMD ["node_modules/.bin/next", "start", "-p", "4300", "-H", "0.0.0.0"]
