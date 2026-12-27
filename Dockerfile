ARG BUN_IMAGE=oven/bun:1.5.0-slim
ARG NODE_IMAGE=node:26.15.1-trixie-slim
ARG TYPST_IMAGE=ghcr.io/typst/typst:0.15.1

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS bun

FROM --platform=$BUILDPLATFORM ${TYPST_IMAGE} AS build-typst

FROM ${TYPST_IMAGE} AS typst

FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
WORKDIR /app
ARG SITE_ADDRESS=http://localhost:3000
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --from=build-typst /bin/typst /usr/local/bin/typst
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts
COPY . .
RUN grep --no-filename '^#import "@preview/' typst/*.typ \
    | typst compile --package-cache-path typst-packages --format pdf - /dev/null
RUN --mount=type=cache,target=/app/.next/cache \
    BETTER_AUTH_SECRET="$(head -c 32 /dev/urandom | base64)" \
    BETTER_AUTH_URL="$SITE_ADDRESS" \
    DATABASE_URL=postgresql://build@localhost/build \
    NEXT_STANDALONE=1 \
    bun run build
RUN bun build --target=node --conditions=react-server --outdir=dist/server \
    --entry-naming='[name].js' src/server/db/migrate.ts src/cli/accounts.ts \
    src/cli/content.ts
RUN test -z "$(find .next/standalone/node_modules -name '*.node' -print -quit)"

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    BOOK_OUTPUT_DIRECTORY=/data \
    BOOK_ROOT=/app \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    TYPST_MEMORY_KB=3145728 \
    TYPST_PACKAGE_CACHE_PATH=/app/typst-packages
RUN install --directory --owner=node --group=node /data
COPY --link --from=typst /bin/typst /usr/local/libexec/typst
RUN printf '#!/bin/sh\nulimit -v "$TYPST_MEMORY_KB"\nexec /usr/local/libexec/typst "$@"\n' > /usr/local/bin/typst \
    && chmod 755 /usr/local/bin/typst
COPY --link --from=build /app/.next/standalone/node_modules ./node_modules
COPY --link --from=build /app/.next/standalone/package.json /app/.next/standalone/server.js ./
COPY --link --from=build /app/.next/standalone/.next ./.next
COPY --link --from=build /app/.next/static ./.next/static
COPY --link --from=build /app/public ./public
COPY --link --from=build /app/drizzle ./drizzle
COPY --link --from=build /app/dist/server ./server
COPY --link --from=build /app/typst ./typst
COPY --link --from=build /app/typst-packages ./typst-packages
COPY --link --from=build /app/fonts ./fonts
USER node
EXPOSE 3000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/3000 && printf 'GET /icon.svg HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["node", "server.js"]
