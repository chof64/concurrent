---
# Modified in 2026 for Concurrent (@chof64/concurrent)
title: Installation
description: Install Concurrent on desktop, mobile, headless servers, or Docker, and manage Stable and Nightly release channels.
nav: Installation
order: 2
---

# Installation

Choose the Concurrent installation that matches how you run your development environment. Most users start with the desktop app, which bundles a local daemon. Headless servers and containers run the CLI or Docker image instead.

Concurrent is an independent install: it uses its own command (`concurrent`), daemon home (`~/.concurrent`), port (`6777`), and services, so it runs side-by-side with Concurrent without sharing state. See [running alongside Concurrent](#running-alongside-paseo).

## Desktop app

Download the desktop app for macOS, Windows, or Linux from the [GitHub releases page](https://github.com/chof64/concurrent/releases).

The desktop app bundles its own Concurrent daemon and starts it automatically, so no separate daemon install is required. On first launch, a brief startup screen appears while the daemon initializes.

To connect a phone or another device to your desktop daemon, open **Settings → your host → Pair Device**, or configure direct TCP, SSH, Tailscale, or relay connections under [remote access](/docs/server/remote-access).

## Mobile app

The mobile apps speak the same protocol as any daemon, so the Concurrent mobile apps from [github.com/chof64/concurrent](https://github.com/chof64/concurrent (Apple App Store, Google Play) connect to a Concurrent daemon. Pair through **Settings → your host → Pair Device**, or enter your daemon address manually over Tailscale or another private network.

Android users can also side-load the fork's APK from the [GitHub releases page](https://github.com/chof64/concurrent/releases): Stable installs as **Concurrent** (`com.madebydev.concurrent`), Nightly side-loads separately as **Concurrent Nightly** (`com.madebydev.concurrent.nightly`).

Because App Store and Google Play submissions go through store review, mobile releases can arrive after desktop and CLI releases.

## Server and CLI

Use the npm package on headless machines, remote dev boxes, or any setup where you want the daemon and CLI without the desktop UI:

```bash
npm install -g @chof64/concurrent-cli
concurrent
```

Running `concurrent` starts the daemon locally and asks whether to enable the end-to-end encrypted relay and print a pairing QR code. For background services and lifecycle commands, use [running the daemon](/docs/server/running-the-daemon). You can also expose the daemon over [remote access](/docs/server/remote-access) or serve the [self-hosted web UI](/docs/server/web-ui) directly from the daemon.

## Docker

Run the official container image on servers, dev boxes, NAS devices, or homelab hosts:

```bash
docker run -d --name concurrent \
  -p 6777:6777 \
  -e CONCURRENT_PASSWORD=change-me \
  -v "$PWD/concurrent-home:/home/concurrent" \
  -v "$PWD:/workspace" \
  ghcr.io/chof64/concurrent:latest
```

Open `http://localhost:6777` in your browser.

The image runs the daemon and serves the bundled web UI. Because it does not bundle coding agent CLIs, extend the image with the agents you use following the Compose, reverse proxy, and agent examples in the [Docker guide](/docs/server/docker).

## Prerequisites

Concurrent manages coding agents that you install yourself and does not ship an agent. Before starting sessions, install and authenticate at least one supported CLI from [Providers](/docs/providers) on the daemon host.

Install and authenticate the [GitHub CLI](https://cli.github.com/) (`gh`) on the daemon host if you want pull-request worktrees and GitHub-aware orchestration features.

## Running alongside Paseo

Concurrent and Concurrent are fully independent installs with separate defaults, so both can run on the same machine at the same time:

| Concern           | Concurrent                         | Concurrent               |
| ----------------- | ---------------------------------- | ------------------------ |
| CLI command       | `concurrent`                       | `paseo`                  |
| npm package       | `@chof64/concurrent-cli`           | `@getpaseo/cli`          |
| Daemon home       | `~/.concurrent`                    | `~/.paseo`               |
| Default listen    | `127.0.0.1:6777`                   | `127.0.0.1:6767`         |
| Settings env vars | `CONCURRENT_*`                     | `CONCURRENT_*`           |
| systemd service   | `concurrent`                       | `paseo`                  |
| Docker image      | `ghcr.io/chof64/concurrent`        | `ghcr.io/getpaseo/paseo` |
| IPC sockets       | `concurrent-<uid>`, `concurrent-*` | `paseo-<uid>`, `paseo-*` |
| Lock file         | `concurrent.pid`                   | `paseo.pid`              |
| Agent database    | `concurrent.db`                    | `paseo.db`               |

Each daemon keeps its own `config.json`, agent database, credentials, worktrees, and logs under its own home. Repository-level project files (`concurrent.json`, `.paseo/` workflows and triggers) are intentionally shared: they describe the project, like `.git`, not the daemon.

Three notes for running both:

- Every `CONCURRENT_*` setting also accepts its legacy `CONCURRENT_*` spelling as a fallback, so installs created before the rename keep working. `CONCURRENT_*` always wins when both are set; an empty `CONCURRENT_*` value counts as unset and falls back. Concurrent never adopts a Concurrent home: it always opens its own `concurrent.db`, leaving agents, workspaces, and timelines behind in the Concurrent home. To carry history over by hand, stop both daemons and copy `paseo.db` to `concurrent.db` (plus `paseo.db-wal` and `paseo.db-shm`, renamed to match, if Concurrent didn't shut down cleanly) in the Concurrent home before the first start.
- Do not export `CONCURRENT_HOME` (or other `CONCURRENT_*` settings) globally in your shell profile when running both: through the legacy fallback, Concurrent would follow it too. Scope per-service settings with systemd `Environment=` lines or per-invocation `--home` flags instead.
- Never run both daemons against the same home directory: they would share one `config.json`, server identity, and workspace tree. Keep one home per product.

## Updates and release channels

Concurrent ships on two release channels: **Stable** (the default) and **Nightly**. Both follow [Semantic Versioning](https://semver.org). A Stable version looks like `v0.21.3`. A Nightly version uses the next stable patch number, the UTC build date, and a daily build counter, such as `0.21.4-nightly.20261214.1`.

Stable desktop releases roll out gradually over 18 hours so regressions do not reach every install at once. After updating, the desktop app waits 24 hours before taking the next regular release so frequent releases do not cause frequent restarts. Urgent fixes skip the wait, and clicking **Check** in **Settings → About** skips both the staged rollout and the wait to install immediately.

Nightly builds are published on days when `main` changes. Nightly builds skip both the staged rollout and the 24-hour wait, and things may break. Choose Stable if you rely on Concurrent for everyday work.

| Platform | How to get Nightly                                                                                                                                                                                                                                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop  | Open **Settings → About**, select **Nightly** under **Release channel**, and confirm.                                                                                                                                                                                                                                             |
| CLI      | Run `npm install -g @chof64/concurrent-cli@nightly`. Plain `npm install -g @chof64/concurrent-cli` stays on Stable.                                                                                                                                                                                                               |
| Android  | Download the Nightly APK from the [GitHub releases page](https://github.com/chof64/concurrent/releases). It installs side-by-side as **Concurrent Nightly** (`com.madebydev.concurrent.nightly`) alongside Stable **Concurrent** (`com.madebydev.concurrent`).                                                                    |
| iOS      | Join the [Concurrent Beta TestFlight group](https://testflight.apple.com/join/Y5HpSQjJ). TestFlight builds replace App Store Concurrent in place and appear under version `0.999.0` with a daily build number (such as `2026121501`). Check **Settings → About** or **What to Test** in TestFlight for the exact Nightly version. |

The App Store and Google Play carry Stable builds only. The TestFlight group receives both Nightly builds and Stable releases.

Your **Automatic updates** setting applies on both channels:

| Setting | What happens when a new build is published                                                      |
| ------- | ----------------------------------------------------------------------------------------------- |
| Auto    | The desktop app downloads the update in the background and installs it when you restart.        |
| Notify  | The desktop app notifies you that an update is available and downloads it only when you choose. |
| Off     | Nothing happens until you click **Check**.                                                      |

When you update a remote daemon from the app, a Nightly CLI updates from the `nightly` tag and a Stable CLI updates from `latest`.

If a build breaks, report it through **Settings → About → Report an issue** or **Help → Create GitHub issue** in the sidebar. Concurrent fills in your running version, including the Nightly build identifier.

### Going back to Stable

- **Desktop:** Select **Stable** under **Release channel** in **Settings → About**. No more Nightly builds arrive. Automatic updates never downgrade, so the installed Nightly stays in place until a newer Stable ships. To switch immediately, install Stable from the [GitHub releases page](https://github.com/chof64/concurrent/releases).
- **CLI:** Run `npm install -g @chof64/concurrent-cli@latest`. npm installs Stable even when it is older than your Nightly build.
- **Android:** Keep using Stable **Concurrent** or uninstall **Concurrent Nightly** at any time, because the two apps install separately.
- **iOS:** Reinstall **Concurrent** from the App Store to replace the TestFlight build with Stable immediately.
