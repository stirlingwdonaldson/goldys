# syntax=docker/dockerfile:1

FROM oven/bun:1.4.2@sha256:9114c058aeae42162ee16dd5084b95fe9473970bb6bcb5b232ab1630f0546895 AS build
WORKDIR /worker
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY tsconfig.json ./
COPY src ./src
COPY test ./test
RUN bun run typecheck && bun test && bun run build

FROM oven/bun:1.4.2@sha256:9114c058aeae42162ee16dd5084b95fe9473970bb6bcb5b232ab1630f0546895 AS dependencies
WORKDIR /worker
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts

FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS libc
RUN apt-get update \
  && apt-get install -y --no-install-recommends --only-upgrade libc6 \
  && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc6)" ge 2.41-12+deb13u6 \
  && mkdir -p /patch/var/lib/dpkg/status.d \
  && dpkg -L libc6 | while read -r path; do \
       if [ -f "$path" ] || [ -L "$path" ]; then \
         target="/patch$(realpath "$(dirname "$path")")"; \
         mkdir -p "$target" && cp -a "$path" "$target/"; \
       fi; \
     done \
  && dpkg-query -s libc6 > /patch/var/lib/dpkg/status.d/libc6

FROM oven/bun:1.4.2-distroless@sha256:1a0c31c7c5f9d193aedf60fe1cebdeb76ac8f6e29f24be8dd8cbd6df72df26ec AS runtime
COPY --from=libc /patch/ /
WORKDIR /worker
COPY --from=dependencies /worker/node_modules ./node_modules
COPY --from=build /worker/dist ./dist
USER 65532:65532

ENTRYPOINT ["bun", "--no-env-file", "/worker/dist/main.js"]


FROM runtime AS runtime-check
COPY --from=build /worker/src ./src
COPY --from=build /worker/test ./test
RUN ["bun", "--no-env-file", "test"]


FROM runtime AS final
COPY --from=runtime-check /worker/dist ./dist
