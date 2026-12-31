---
# Modified in 2026 for Concurrent (@chof64/concurrent)
title: Docker
description: Run the Concurrent daemon and bundled web UI with the official Docker image.
nav: Docker
order: 61
category: Server
---

# Docker

The official Concurrent Docker image runs the daemon and serves the bundled browser UI from the same HTTP origin. Use it on servers, dev boxes, NAS devices, and homelab hosts where you want Concurrent running without the desktop app.

Docker images follow the stable Concurrent release cadence. `ghcr.io/chof64/concurrent:latest` points at the latest stable release, not an arbitrary `main` build.

```bash
docker run -d --name concurrent \
  -p 6777:6777 \
  -e CONCURRENT_PASSWORD=change-me \
  -v "$PWD/concurrent-home:/home/concurrent" \
  -v "$PWD:/workspace" \
  ghcr.io/chof64/concurrent:latest
```

Then open:

```text
http://localhost:6777
```

If you set `CONCURRENT_PASSWORD`, enter that same password when adding the direct daemon connection in the web UI, mobile app, or CLI.

## What the image includes

The official image:

- Installs the Concurrent daemon and CLI
- Serves the bundled web UI with `CONCURRENT_WEB_UI_ENABLED=true`
- Listens on `0.0.0.0:6777` inside the container
- Stores daemon state under `/home/concurrent/.concurrent`
- Runs the daemon and launched agents as the non-root `concurrent` user (uid/gid `1000:1000`)

The base image does not bundle agent CLIs such as Claude Code, Codex, OpenCode, GitHub Copilot, Pi, or Muse Code. Add the agents you use in a child image.

Host-side CLI commands must target the container explicitly over TCP and pass `CONCURRENT_PASSWORD` when a password is set, for example `CONCURRENT_PASSWORD=change-me concurrent --host 127.0.0.1:6777 project ls`. Without an endpoint selector, the CLI looks for a local home supervisor. Container environment variables act as deployment overrides that worker restarts preserve; your container manager owns full supervisor replacement.

## Docker Compose

```yaml
services:
  concurrent:
    image: ghcr.io/chof64/concurrent:latest
    container_name: concurrent
    restart: unless-stopped
    ports:
      - "6777:6777"
    environment:
      CONCURRENT_PASSWORD: "change-me"
      # CONCURRENT_HOSTNAMES: "concurrent.example.com,.lan"
    volumes:
      - ./concurrent-home:/home/concurrent
      - ./workspace:/workspace
```

Start the service:

```bash
docker compose up -d
```

## Install agent CLIs

Create a child image for the providers you want available:

```Dockerfile
FROM ghcr.io/chof64/concurrent:latest

USER root
RUN npm install -g @openai/codex @anthropic-ai/claude-code opencode-ai
```

Build the image:

```bash
docker build -t concurrent-with-agents .
```

Then set `image: concurrent-with-agents` in your Compose file.

Leave the child image user as `root`. The base entrypoint uses `root` only for first-run mounted-volume setup, then drops the daemon and launched agents to the non-root `concurrent` user.

Authenticate agents either by passing provider environment variables (such as `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`) or by running each provider login flow inside the container:

```bash
docker exec -it --user concurrent concurrent codex
docker exec -it --user concurrent concurrent claude
```

Agent credentials persist in `/home/concurrent`.

## Volumes

Mount two paths for most deployments:

| Mount              | Purpose                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| `/home/concurrent` | Concurrent state under `.concurrent` plus agent configuration and credentials (`.codex`, `.claude`) |
| `/workspace`       | Repositories and files that Concurrent and launched agents can read and write                       |

On Linux, the built-in `concurrent` user runs as uid/gid `1000:1000`. Make mounted directories writable by `1000:1000`, or run the container with Docker's `--user` flag or Compose `user:` option to match your host uid/gid.

## Reverse proxy

Forward normal HTTP traffic and WebSocket upgrades to the container.

### Caddy

```caddy
concurrent.example.com {
  reverse_proxy 127.0.0.1:6777
}
```

### Nginx

```nginx
server {
    listen 443 ssl;
    server_name concurrent.example.com;

    ssl_certificate     /etc/letsencrypt/live/concurrent.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/concurrent.example.com/privkey.pem;

    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:6777;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

If you reach Concurrent by DNS name, add that host to `CONCURRENT_HOSTNAMES`:

```yaml
environment:
  CONCURRENT_HOSTNAMES: "concurrent.example.com,.lan"
```

IP addresses and `localhost` are allowed by default. If your reverse proxy runs in another container rather than on loopback, also set `CONCURRENT_TRUSTED_PROXIES` so the daemon trusts `X-Forwarded-Proto`. See [Self-hosted web UI](/docs/server/web-ui#https-and-tls).

## Security

Set `CONCURRENT_PASSWORD` for any published port or network-reachable deployment. Terminate HTTPS at your reverse proxy for browser access outside localhost.

The static web UI files load without daemon authentication so the login screen can render. The daemon API and WebSocket require the configured password before returning data or accepting commands.

The container is the isolation boundary. Launched agents can read and write whatever you mount into `/workspace` and any credentials you store in `/home/concurrent`. Scope both mounts to what the agents should access.

See [Security overview](/docs/security) for the full daemon trust model and [Access & permissions](/docs/server/access-and-permissions) for password and device access controls.

## Troubleshooting

- **The UI loads but cannot connect**: If `CONCURRENT_PASSWORD` is set, enter the same password when adding the direct connection.
- **403 Host not allowed**: Set `CONCURRENT_HOSTNAMES` to the DNS names you use. See [DNS rebinding protection](/docs/security#dns-rebinding-protection).
- **Provider not available**: Install that agent CLI in a child image or make sure its binary is on `PATH`.
- **Permission errors in `/workspace`**: Make the mounted directory writable by uid/gid `1000:1000`, or run the container with your host uid/gid.
- **Logs**: Run `docker logs concurrent`, or inspect `/home/concurrent/.concurrent/daemon.log` inside the container.
