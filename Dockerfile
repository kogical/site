# syntax=docker/dockerfile:1.7

# Stage 1: build static site once on the native runner (no QEMU needed for multi-arch)
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5-alpine AS build
WORKDIR /app

RUN apk add --no-cache brotli zstd gzip

COPY package.json bun.lock ./
COPY patches ./patches
RUN --mount=type=cache,id=bun-install,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

COPY astro.config.mjs tsconfig.json ./
COPY public ./public
COPY src ./src

RUN bun run build \
 && rm -rf dist/.vite \
 && find dist -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.json' -o -name '*.xml' -o -name '*.txt' \) -print0 \
    | xargs -0 -P "$(nproc)" -I {} sh -c 'brotli -f -k -q 11 "$1" && zstd -f -k -19 --quiet "$1" && gzip -f -k -9 "$1"' _ {}

# Stage 2: ~4.5 MB scratch Rust static server (native linux/amd64 + linux/arm64)
FROM joseluisq/static-web-server:2
COPY sws.toml /etc/sws.toml
COPY --from=build /app/dist /public

ENV SERVER_CONFIG_FILE=/etc/sws.toml
EXPOSE 8080
