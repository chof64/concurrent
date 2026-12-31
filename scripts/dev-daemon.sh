#!/usr/bin/env bash
# Modified in 2026 for Concurrent (@chof64/concurrent)
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$SCRIPT_DIR/../node_modules/.bin:$PATH"

source "$SCRIPT_DIR/dev-home.sh"

export CONCURRENT_LISTEN="${CONCURRENT_LISTEN:-127.0.0.1:6778}"
configure_dev_concurrent_home

if [ -z "${CONCURRENT_LOCAL_MODELS_DIR}" ]; then
  export CONCURRENT_LOCAL_MODELS_DIR="$HOME/.concurrent/models/local-speech"
  mkdir -p "$CONCURRENT_LOCAL_MODELS_DIR"
fi

echo "══════════════════════════════════════════════════════"
echo "  Concurrent Dev Daemon"
echo "══════════════════════════════════════════════════════"
echo "  Home:    ${CONCURRENT_HOME}"
echo "  Models:  ${CONCURRENT_LOCAL_MODELS_DIR}"
echo "  Listen:  ${CONCURRENT_LISTEN}"
echo "══════════════════════════════════════════════════════"

export CONCURRENT_CORS_ORIGINS="${CONCURRENT_CORS_ORIGINS:-*}"
export CONCURRENT_NODE_INSPECT="${CONCURRENT_NODE_INSPECT:---inspect=0}"

if [ "${CONCURRENT_SKIP_DEV_SERVER_BUILD:-0}" = "1" ]; then
  exec npm run dev:server:watch
fi

exec sh -c 'npm run build:server-deps && npm run dev:server:watch'
