# syntax=docker/dockerfile:1.7

# Every build step runs on the native runner (no QEMU). Astro bundles the server and all its
# JavaScript dependencies into dist/server (vite.ssr.noExternal). The one exception is sharp, which
# Astro's image service imports at runtime: a standalone install for the target architecture.

# Stage 1: build (glibc needed for @solidjs/compiler)
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5-slim AS build
WORKDIR /app

ENV ASTRO_TELEMETRY_DISABLED=1

COPY package.json bun.lock ./
COPY patches ./patches
RUN --mount=type=cache,id=bun-install,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

COPY astro.config.mjs tsconfig.json emdash-env.d.ts ./
COPY public ./public
COPY src ./src

# EmDash opens a throwaway database in ./data while prerendering the landing page; drop it.
RUN bun run build && rm -rf data

# Stage 2: sharp and its native binaries (@img/*) for the target platform, at the version the build used
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5-slim AS sharp
ARG TARGETARCH
WORKDIR /sharp
COPY --from=build /app/node_modules/sharp/package.json /tmp/sharp.json
RUN --mount=type=cache,id=bun-install,target=/root/.bun/install/cache \
    version="$(bun -e 'console.log(require("/tmp/sharp.json").version)')" \
 && cpu="$([ "$TARGETARCH" = amd64 ] && echo x64 || echo "$TARGETARCH")" \
 && echo '{}' > package.json \
 && bun add --cpu="$cpu" --os=linux "sharp@$version" \
 && test -d "node_modules/@img/sharp-linux-$cpu"

# Stage 3: the C++ runtime sharp's libvips links against, which distroless lacks (target arch, copy only)
FROM oven/bun:1.4.5-slim AS libs

# Stage 4: runtime. Bun runs the @astrojs/node build. EmDash only documents Node, but its SQLite is
# node:sqlite, which Bun provides; see docs/blog-cms.md for what was checked and the Node fallback.
FROM oven/bun:1.4.5-distroless
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080

COPY --from=libs /usr/lib/*-linux-gnu/libstdc++.so.6* /usr/lib/*-linux-gnu/libgcc_s.so.1 /usr/lib/
COPY --from=sharp /sharp/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# SQLite database and uploaded media live in /app/data: mount a volume there, owned by 1000:1000.
USER 1000:1000

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:8080/_emdash/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["bun", "./dist/server/entry.mjs"]
