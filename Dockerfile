ARG BUN_IMAGE=oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d
ARG TYPST_IMAGE=ghcr.io/typst/typst:0.15.1@sha256:032e292249bcd378480cc7c142cfa324b63ef8aadeb88d7e7230320c4c9c422f

FROM ${TYPST_IMAGE} AS typst

FROM ${BUN_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=typst /bin/typst /usr/local/bin/typst
COPY package.json bun.lock bunfig.toml ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile
COPY typst ./typst
RUN grep --no-filename '^#import "@preview/' typst/*.typ \
    | typst compile --package-cache-path typst-packages --format pdf - /dev/null
COPY . .
RUN head=$(cat .git/HEAD 2>/dev/null || true) \
    && commit=$(cat ".git/${head#ref: }" .git/HEAD 2>/dev/null | grep --max-count=1 --extended-regexp '^[0-9a-f]{40}$' | cut -c1-12) \
    && printf 'SENTRY_RELEASE=%s\n' "$(date --utc +%Y%m%d-%H%M%S)${commit:+-$commit}" > .env
ARG SITE_ADDRESS
ARG NEXT_PUBLIC_SENTRY_DSN
ARG SENTRY_ORG
ARG SENTRY_PROJECT
RUN : "${SITE_ADDRESS:?set the public address of the site, such as https://book.example.org}"
RUN --mount=type=cache,id=iran-strategic-development-next,sharing=locked,target=/app/.next/cache \
    --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN \
    BETTER_AUTH_SECRET="$(head -c 32 /dev/urandom | base64)" \
    BETTER_AUTH_URL="$SITE_ADDRESS" \
    DATABASE_URL=postgresql://build@localhost/build \
    bun run build
RUN test -z "$(find .next/static -name '*.map' -print -quit)"
RUN bun build --target=bun --conditions=react-server --outdir=dist/server \
    --entry-naming='[name].js' src/server/db/migrate.ts src/cli/accounts.ts \
    src/cli/content.ts src/cli/email.ts
RUN test -z "$(find .next/standalone/node_modules -name '*.node' -print -quit)"

FROM ${BUN_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    BOOK_OUTPUT_DIRECTORY=/data \
    BOOK_ROOT=/app \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    TYPST_MEMORY_KB=3145728 \
    TYPST_PACKAGE_CACHE_PATH=/app/typst-packages
RUN install --directory --owner=bun --group=bun /data
COPY --link --from=typst /bin/typst /usr/local/libexec/typst
RUN printf '#!/bin/sh\nulimit -v "$TYPST_MEMORY_KB"\nexec /usr/local/libexec/typst "$@"\n' > /usr/local/bin/typst \
    && chmod 755 /usr/local/bin/typst
COPY --link --from=build /app/.next/BUILD_ID ./.next/BUILD_ID
COPY --link --from=build /app/.next/site ./site
COPY --link --from=build /app/drizzle ./drizzle
COPY --link --from=build /app/dist/server ./server
COPY --link --from=build /app/typst ./typst
COPY --link --from=build /app/typst-packages ./typst-packages
COPY --link --from=build /app/fonts ./fonts
USER bun
EXPOSE 3000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/3000 && printf 'GET /icon.svg HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["./site"]
