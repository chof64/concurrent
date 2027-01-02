<!-- Modified in 2027 for Concurrent (@chof64/concurrent) -->

# Concurrent

An opinionated fork of [Paseo](https://github.com/getpaseo/paseo) for running and orchestrating local and remote AI coding agents, focused on simpler workflows and a leaner codebase.

## Installation

### Desktop app (macOS, Homebrew)

```bash
brew tap chof64/concurrent
brew trust chof64/concurrent
brew install --cask concurrent
```

The cask installs the desktop app (Apple Silicon, macOS Ventura or later) plus the `concurrent` CLI. The `trust` step is required once: Homebrew only loads casks from explicitly trusted third-party taps. The app bundles its own daemon and starts it automatically, so no separate daemon setup is needed. Linux, Windows, and Intel Mac builds are on the [releases page](https://github.com/chof64/concurrent/releases).

### Headless daemon (servers and remote boxes)

On machines without the desktop UI, install the CLI and run the daemon in managed background mode:

```bash
npm install -g @chof64/concurrent-cli
concurrent daemon start
concurrent daemon status
```

This needs Node.js `>= 22.16.0` and at least one installed and authenticated coding agent CLI (e.g. Claude Code, Codex). The daemon listens on `127.0.0.1:6777` and keeps state in `~/.concurrent`.

For production servers, run the daemon in the foreground under systemd (`concurrent daemon run`) or use the Docker image — see [Installation](public-docs/installation.md) and [Running the daemon](public-docs/server/running-the-daemon.md) for the systemd unit, Docker, remote access, and configuration.

## Direction

Concurrent builds on Paseo's core daemon, worktree isolation, and multi-provider agent runtime while steering the product toward a tighter set of opinionated workflows:

- **Simplified UI and frontends:** Cleaner, less cluttered surfaces focused on day-to-day agent orchestration, diffs, terminals, and review.
- **Seamless sandbox orchestration:** First-class integration with remote and cloud sandboxes—supporting **Instabox** via SDK first, with additional sandbox providers to follow.
- **Centralized MCP and Skills:** Configure and share MCP servers and agent skills from one place across agents, workspaces, and hosts.

## Keeping It Lean

To stay fast, focused, and maintainable, Concurrent intentionally trims features that add complexity outside its core workflow:

- **English-only for now:** No multi-language UI, docs, or changelog translations while the product and UI surface are actively evolving. The `i18next` key layer stays in place so localization can be re-enabled later without rewriting components.
- **No plugin platform:** Removing the third-party plugin runtime and gallery in favor of cohesive, built-in capabilities.
- **Unified tech stack (in progress):** Consolidating toward a smaller, focused frontend and runtime stack (final stack decisions TBD).

## Tracking Upstream Paseo

Concurrent selectively cherry-picks bug fixes and core improvements from [`getpaseo/paseo`](https://github.com/getpaseo/paseo) rather than merging upstream wholesale. All cherry-picked upstream changes are attributed to Mohamed Boudra and the Paseo contributors who authored them.

To keep selective upstream merges low-friction:

- User-facing branding, desktop/mobile app identifiers (`com.madebydev.concurrent`), and the `concurrent` CLI live in a thin branding layer.
- Runtime identity is deliberately independent from upstream so both can run side-by-side: `~/.concurrent`, port `6777`, and `CONCURRENT_*` environment variables (with `CONCURRENT_*` spellings kept as legacy fallbacks).
- Internal workspace package names (`@getpaseo/*`), protocol internals, and repository project files (`concurrent.json`, `.paseo/`) are kept aligned with upstream.

## CLI

Run, monitor, and steer coding agents from the terminal (the published package ships only the `concurrent` command, so it installs alongside Paseo's `paseo` without conflict; this source tree also builds a `paseo` alias for development):

```bash
concurrent run --provider claude "implement user authentication"

# Work in an isolated git worktree on a new branch
concurrent run --provider codex --new-workspace worktree --new-branch feature-x "implement feature X"

concurrent ls                           # list running agents
concurrent attach <agent-id>            # stream live output
concurrent send <agent-id> "add tests"  # send a follow-up prompt
```

## Development

### Prerequisites

- Node.js `>= 22.16.0` (managed via `mise` / `.mise.toml`)
- At least one coding agent CLI installed and authenticated (e.g. Claude Code, Codex, OpenCode, Copilot CLI, Gemini CLI, Cursor)

### Monorepo Layout

- `packages/server` — Daemon (agent orchestration, WebSocket API, MCP server, terminal workers)
- `packages/app` — Client app (web, iOS, Android)
- `packages/desktop` — Electron desktop wrapper
- `packages/cli` — `concurrent` CLI (`@getpaseo/cli`)
- `packages/client` & `packages/protocol` — Shared TypeScript SDK and wire protocol
- `packages/relay` — End-to-end encrypted relay transport
- `packages/website` — Site and docs

### Common Commands

```bash
# Install dependencies
npm install

# Run local dev services
npm run dev              # daemon (127.0.0.1:6778)
npm run dev:app          # client app
npm run dev:desktop      # Electron desktop app
npm run dev:website      # website

# Build server & CLI stack
npm run build:server

# Typecheck & lint
npm run typecheck
npm run lint
```

## Attribution & License

Concurrent work and modifications are Copyright (c) 2026-present Chad Fernandez. Concurrent is forked from [Paseo](https://github.com/getpaseo/paseo); pre-fork Paseo work and any selectively cherry-picked upstream updates are Copyright (c) 2025-present Mohamed Boudra and attributed to Mohamed Boudra and the Paseo contributors who authored them.

Licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE) for full attribution, selective upstream cherry-pick policy, modification notice conventions, and modified files that do not support inline header comments.
