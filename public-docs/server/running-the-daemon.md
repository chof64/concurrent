---
# Modified in 2026 for Concurrent (@chof64/concurrent)
title: Running the daemon
description: Start, stop, reload, and supervise the Concurrent daemon on a workstation or server.
nav: Running the daemon
order: 60
category: Server
---

# Running the daemon

The Concurrent daemon runs on the machine where your repositories and coding agents live. Clients connect to it from Concurrent Desktop, the mobile app, the browser UI, or the CLI.

On a personal computer, start the daemon in managed background mode so `config.json` controls its settings. On a server, VM, or container managed by systemd or [Docker](/docs/server/docker), run it in the foreground so the supervisor owns the process lifecycle and environment variables.

## Background mode and foreground mode

Concurrent provides two launch commands that differ in process ownership and how environment variables apply.

| Mode       | Command                             | Process model                  | Daemon `CONCURRENT_*` env overrides        |
| ---------- | ----------------------------------- | ------------------------------ | ------------------------------------------ |
| Background | `concurrent daemon start` (`start`) | Managed background supervisor  | Stripped so `config.json` is authoritative |
| Foreground | `concurrent daemon run`             | Attached to calling supervisor | Applied as deployment overrides            |

### Managed background mode

Use `concurrent daemon start` (or the shorthand `concurrent start`) on workstations and long-lived hosts where Concurrent manages its own background process:

```bash
concurrent daemon start
```

Background mode strips inherited `CONCURRENT_*` daemon setting overrides (and their legacy `CONCURRENT_*` spellings) from the launch environment so `config.json` stays the single source of truth. Update [daemon configuration](/docs/configuration) with `concurrent daemon config set` or by editing `$CONCURRENT_HOME/config.json`.

### Foreground deployment mode

Use `concurrent daemon run` when systemd, Docker, or another process supervisor owns the daemon:

```bash
CONCURRENT_LISTEN=0.0.0.0:6777 \
CONCURRENT_PASSWORD=change-me \
CONCURRENT_WEB_UI_ENABLED=true \
concurrent daemon run
```

Foreground mode keeps deployment environment variables active for the supervisor lifetime, including `CONCURRENT_LISTEN`, `PORT`, `CONCURRENT_PASSWORD`, `CONCURRENT_RELAY_ENABLED`, `CONCURRENT_WEB_UI_ENABLED`, `CONCURRENT_HOSTNAMES`, and `CONCURRENT_TRUSTED_PROXIES`. Worker restarts retain those launch overrides. To change an override, update the supervisor environment and restart the service.

## Managing the daemon lifecycle

Use the [`concurrent daemon`](/docs/reference/cli#paseo-daemon) commands to inspect, stop, restart, and reload a daemon.

### Check status

Inspect the running daemon, its PID, listen address, and provider status:

```bash
concurrent daemon status
```

To inspect a remote daemon over SSH or TCP, pass `--host` before the subcommand:

```bash
concurrent --host ssh://user@server daemon status
```

### Stop the daemon

Stop the running daemon gracefully:

```bash
concurrent daemon stop
```

Available flags:

- `--keep-terminals`: Leave workspace terminals running so the next daemon started for the same home reattaches to them.
- `--force`: Force-kill a local daemon process if graceful shutdown fails. Requires a local home and cannot be combined with `--keep-terminals`.
- `--timeout <seconds>`: Graceful exit deadline (default: `15`).

### Restart the daemon

Restart the daemon worker while retaining its supervisor process and launch environment:

```bash
concurrent daemon restart
```

Running terminals survive a restart by default. Pass `--kill-terminals` to close every terminal during the restart:

```bash
concurrent daemon restart --kill-terminals
```

### Reload configuration without restarting

Apply changes from `config.json` without restarting the daemon or dropping agent sessions:

```bash
concurrent daemon reload
```

The daemon applies live changes for runtime-safe settings such as `daemon.auth.password`, `daemon.tools`, and `agents.metadataGeneration`. Active connections stay open for most live changes; setting, replacing, or removing `daemon.auth.password` disconnects other remote sessions, except devices with a saved sign-in. The configuration reference lists all [reloadable vs restart-required settings](/docs/reference/configuration#reloadable-settings).

If a changed key requires a restart (such as `daemon.listen`) or is locked by a launch environment override from `concurrent daemon run`, the command reports the affected paths and prints the restart command.

## Running under systemd

On Linux servers, run Concurrent under systemd with `concurrent daemon run` so systemd handles restarts and logging:

```ini
[Unit]
Description=Concurrent Daemon
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=dev
WorkingDirectory=/home/dev
Environment=CONCURRENT_HOME=/home/dev/.concurrent
Environment=CONCURRENT_LISTEN=127.0.0.1:6777
ExecStart=/usr/local/bin/concurrent daemon run
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Save this as `/etc/systemd/system/concurrent.service`, then enable and start the service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now concurrent
```

The `concurrent` service is independent from Paseo's `paseo` service: each has its own unit file, home directory, port, and settings, so both can run on the same machine. See [running alongside Paseo](/docs/installation#running-alongside-paseo).

Keep `CONCURRENT_LISTEN` on `127.0.0.1:6777` unless you need direct network access. If you bind beyond localhost, protect the daemon with a [daemon password](/docs/server/access-and-permissions#daemon-password) or device-based [access & permissions](/docs/server/access-and-permissions), and configure [remote access](/docs/server/remote-access) over SSH, Tailscale, or the Paseo relay.

## State directory and logs

By default, the daemon stores all state in `~/.concurrent`. Override this directory with `CONCURRENT_HOME` or `--home <path>` to run separate isolated daemons on the same machine.

| Path                  | Purpose                                                                      |
| --------------------- | ---------------------------------------------------------------------------- |
| `config.json`         | Persistent daemon configuration                                              |
| `concurrent.db`       | SQLite database for workspaces, agent state, access accounts, and MCP tokens |
| `concurrent.pid`      | Supervisor lock and live instance record                                     |
| `daemon.log`          | Daemon runtime log file                                                      |
| `daemon-keypair.json` | Persistent X25519 keypair for relay encryption (mode `0600`)                 |
| `hosts.json`          | Saved connected host registrations and credentials (mode `0600`)             |
| `worktrees/`          | Concurrent-managed git worktrees                                             |

Treat `$CONCURRENT_HOME` as sensitive local state and keep private key and credential files out of backups and support bundles.

There is no `concurrent daemon logs` command. Read `$CONCURRENT_HOME/daemon.log` directly:

```bash
tail -f ~/.concurrent/daemon.log
```
