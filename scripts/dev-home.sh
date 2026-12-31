#!/usr/bin/env bash
# Modified in 2026 for Concurrent (@chof64/concurrent)

# COMPAT(paseoEnvFallback): CONCURRENT_* wins; PASEO_* is the legacy fallback.
: "${CONCURRENT_HOME:=${PASEO_HOME:-}}"
: "${CONCURRENT_LISTEN:=${PASEO_LISTEN:-}}"
: "${CONCURRENT_DEV_SEED_HOME:=${PASEO_DEV_SEED_HOME:-}}"
: "${CONCURRENT_DEV_ROOT:=${PASEO_DEV_ROOT:-}}"
: "${CONCURRENT_DEV_MANAGED_HOME:=${PASEO_DEV_MANAGED_HOME:-}}"
: "${CONCURRENT_DEV_DAEMON_ENDPOINT:=${PASEO_DEV_DAEMON_ENDPOINT:-}}"
: "${CONCURRENT_SERVICE_DAEMON_PORT:=${PASEO_SERVICE_DAEMON_PORT:-}}"

default_dev_concurrent_root() {
  git rev-parse --show-toplevel 2>/dev/null || pwd
}

seed_worktree_concurrent_home() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  node "$script_dir/seed-dev-home.mjs" "${CONCURRENT_DEV_SEED_HOME:-$HOME/.concurrent}" "$1"
}

configure_dev_daemon_config() {
  if [ -z "${CONCURRENT_LISTEN:-}" ]; then
    return
  fi

  mkdir -p "$CONCURRENT_HOME"
  node -e '
const fs = require("fs");
const [path, listen] = [process.argv[1], process.argv[2]];
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path, "utf8")); } catch {}
cfg.version = cfg.version || 1;
cfg.daemon = cfg.daemon || {};
cfg.daemon.listen = listen;
cfg.daemon.cors = cfg.daemon.cors || {};
cfg.daemon.cors.allowedOrigins = ["*"];
fs.writeFileSync(path, JSON.stringify(cfg, null, 2));
' "$CONCURRENT_HOME/config.json" "$CONCURRENT_LISTEN"
}

resolve_dev_daemon_endpoint() {
  if [ -n "${CONCURRENT_DEV_DAEMON_ENDPOINT:-}" ]; then
    echo "$CONCURRENT_DEV_DAEMON_ENDPOINT"
    return
  fi

  case "${CONCURRENT_LISTEN:-127.0.0.1:6778}" in
    0.0.0.0:*) echo "localhost:${CONCURRENT_LISTEN#0.0.0.0:}" ;;
    127.0.0.1:*) echo "localhost:${CONCURRENT_LISTEN#127.0.0.1:}" ;;
    *) echo "$CONCURRENT_LISTEN" ;;
  esac
}

configure_dev_concurrent_home() {
  # A blank value counts as unset, as it does in the daemon's home resolver.
  if [[ "${CONCURRENT_HOME:-}" =~ [^[:space:]] ]]; then
    export CONCURRENT_HOME
    if [ -n "${CONCURRENT_DEV_SEED_HOME:-}" ]; then
      seed_worktree_concurrent_home "$CONCURRENT_HOME"
    fi
    mkdir -p "$CONCURRENT_HOME"
    if [ "${CONCURRENT_DEV_MANAGED_HOME:-0}" = "1" ] || [ -n "${CONCURRENT_DEV_SEED_HOME:-}" ]; then
      configure_dev_daemon_config
    fi
    return
  fi

  export CONCURRENT_HOME
  local dev_root
  dev_root="${CONCURRENT_DEV_ROOT:-$(default_dev_concurrent_root)}"
  CONCURRENT_HOME="$dev_root/.dev/concurrent-home"
  export CONCURRENT_DEV_MANAGED_HOME=1

  if [ -n "${CONCURRENT_DEV_SEED_HOME:-}" ]; then
    seed_worktree_concurrent_home "$CONCURRENT_HOME"
  fi

  mkdir -p "$CONCURRENT_HOME"
  configure_dev_daemon_config
}

configure_dev_command_env() {
  if [ -z "${CONCURRENT_LISTEN:-}" ]; then
    if [ -n "${CONCURRENT_SERVICE_DAEMON_PORT:-}" ]; then
      export CONCURRENT_LISTEN="0.0.0.0:${CONCURRENT_SERVICE_DAEMON_PORT}"
    else
      export CONCURRENT_LISTEN="127.0.0.1:6778"
    fi
  fi

  configure_dev_concurrent_home
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  if [ "$#" -gt 0 ]; then
    configure_dev_command_env
    exec "$@"
  fi

  configure_dev_concurrent_home
fi
