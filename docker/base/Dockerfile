# syntax=docker/dockerfile:1
# Modified in 2026 for Concurrent (@chof64/concurrent)

ARG NODE_IMAGE=node:22-trixie-slim@sha256:45721e27b64d8e502e2f73c1662ecc4ec1e21da6c750402cbff7b508b4e42298
# Build the workspace packages once, on the build host. The output is plain JS and is
# the same for every target architecture.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build

ARG CONCURRENT_VERSION

ENV ONNXRUNTIME_NODE_INSTALL=skip

WORKDIR /tmp/concurrent-src
COPY . .

RUN set -eux; \
    if [ -n "${CONCURRENT_VERSION:-}" ]; then \
      test "$(node -p "require('./package.json').version")" = "${CONCURRENT_VERSION}"; \
    fi; \
    npm ci

RUN set -eux; \
    npm run build:server; \
    npm run build:daemon-web-ui

# Assemble the daemon's runtime closure on the target platform, from the root
# package-lock.json, root overrides and root patches/.
# Only the daemon workspaces are installed, so native packages (node-pty, the sherpa
# speech runtime) resolve for the architecture the image runs on.
FROM ${NODE_IMAGE} AS closure

ENV ONNXRUNTIME_NODE_INSTALL=skip

WORKDIR /tmp/concurrent-src
COPY . .

RUN set -eux; \
    npm ci --ignore-scripts --include-workspace-root \
      --workspace=@getpaseo/server \
      --workspace=@getpaseo/cli; \
    PATH="$PWD/node_modules/.bin:$PATH" node scripts/postinstall-patches.mjs

COPY --from=build /tmp/concurrent-src/packages/highlight/dist packages/highlight/dist
COPY --from=build /tmp/concurrent-src/packages/relay/dist packages/relay/dist
COPY --from=build /tmp/concurrent-src/packages/protocol/dist packages/protocol/dist
COPY --from=build /tmp/concurrent-src/packages/client/dist packages/client/dist
COPY --from=build /tmp/concurrent-src/packages/plugin/dist packages/plugin/dist
COPY --from=build /tmp/concurrent-src/packages/server/dist packages/server/dist
COPY --from=build /tmp/concurrent-src/packages/cli/dist packages/cli/dist

RUN set -eux; \
    mkdir -p /opt/concurrent; \
    node scripts/trace-daemon.mjs > daemon-files.txt; \
    grep -v '^$' daemon-files.txt | tar --no-recursion -T - -cf - | tar -xf - -C /opt/concurrent; \
    cp package.json LICENSE NOTICE /opt/concurrent/; \
    cp -r packages/server/dist/server/web-ui /opt/concurrent/packages/server/dist/server/

FROM ${NODE_IMAGE}

ENV HOME=/home/concurrent \
    CONCURRENT_HOME=/home/concurrent/.concurrent \
    CONCURRENT_LISTEN=0.0.0.0:6777 \
    CONCURRENT_WEB_UI_ENABLED=true \
    CONCURRENT_LOG_FORMAT=json \
    CONCURRENT_LOG_LEVEL=info \
    CLAUDE_CONFIG_DIR=/home/concurrent/.claude \
    CODEX_HOME=/home/concurrent/.codex \
    XDG_CONFIG_HOME=/home/concurrent/.config \
    XDG_DATA_HOME=/home/concurrent/.local/share \
    XDG_STATE_HOME=/home/concurrent/.local/state \
    XDG_CACHE_HOME=/home/concurrent/.cache \
    ONNXRUNTIME_NODE_INSTALL=skip

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
      bash \
      ca-certificates \
      curl \
      git \
      gosu \
      lbzip2 \
      openssh-client \
      procps \
      tini; \
    rm -rf /var/lib/apt/lists/*

COPY --from=closure /opt/concurrent /opt/concurrent
RUN set -eux; \
    ln -s /opt/concurrent/packages/cli/bin/concurrent /usr/local/bin/concurrent; \
    server_entry=/opt/concurrent/packages/server/dist/scripts/supervisor-entrypoint.js; \
    test -f "$server_entry"; \
    printf '%s\n' "$server_entry" > /etc/concurrent-server-entry; \
    node --check "$server_entry"; \
    concurrent --version

RUN set -eux; \
    existing_group="$(getent group 1000 | cut -d: -f1 || true)"; \
    if [ -n "$existing_group" ] && [ "$existing_group" != "concurrent" ]; then \
      groupmod --new-name concurrent "$existing_group"; \
    elif [ -z "$existing_group" ]; then \
      groupadd --gid 1000 concurrent; \
    fi; \
    existing_user="$(getent passwd 1000 | cut -d: -f1 || true)"; \
    if [ -n "$existing_user" ] && [ "$existing_user" != "concurrent" ]; then \
      usermod --login concurrent --gid concurrent --home /home/concurrent --shell /bin/bash "$existing_user"; \
    elif [ -z "$existing_user" ]; then \
      useradd --uid 1000 --gid concurrent --create-home --home-dir /home/concurrent --shell /bin/bash concurrent; \
    fi; \
    mkdir -p \
      /workspace \
      "$CONCURRENT_HOME" \
      "$CLAUDE_CONFIG_DIR" \
      "$CODEX_HOME" \
      "$XDG_CONFIG_HOME" \
      "$XDG_DATA_HOME" \
      "$XDG_STATE_HOME" \
      "$XDG_CACHE_HOME"; \
    chown -R concurrent:concurrent /home/concurrent /workspace

COPY docker/base/rootfs/ /
RUN chmod +x /usr/local/bin/concurrent-docker-entrypoint

WORKDIR /workspace

EXPOSE 6777
VOLUME ["/home/concurrent"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "const listen=process.env.CONCURRENT_LISTEN||process.env.PASEO_LISTEN||'0.0.0.0:6777'; const m=listen.match(/:(\\d+)$/); const port=m?Number(m[1]):6777; require('http').get({hostname:'127.0.0.1',port,path:'/api/health'},r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/concurrent-docker-entrypoint"]
