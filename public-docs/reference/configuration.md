---
# Modified in 2026 for Concurrent (@chof64/concurrent)
title: Configuration reference
description: Complete schema for config.json, concurrent.json, live-reload behavior, and environment variables.
nav: Configuration
order: 72
category: References
---

# Configuration reference

Complete schema for daemon configuration (`config.json`), per-project configuration (`concurrent.json`), live-reload behavior, and environment variables. For setup workflows and CLI editing commands, see [Configuration](/docs/configuration).

For editor autocompletion and validation in `config.json`, set `$schema` to `https://raw.githubusercontent.com/chof64/concurrent/main/packages/website/public/schemas/concurrent.config.v1.json`.

## config.json {#configjson}

Stored at `$CONCURRENT_HOME/config.json` (`~/.concurrent/config.json` by default). The daemon validates `config.json` strictly on load and rejects unknown keys.

### Top-level fields {#top-level-fields}

| Key                         | Type                                                                                           | Default                            | Description                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `$schema`                   | `string`                                                                                       | —                                  | Optional JSON Schema URL for editor validation.                                                                                     |
| `version`                   | `1`                                                                                            | `1`                                | Schema version marker.                                                                                                              |
| `app.baseUrl`               | `string`                                                                                       | `"https://app.concurrent.invalid"` | Base URL used for pairing links and app redirects.                                                                                  |
| `providers.local.modelsDir` | `string`                                                                                       | `$CONCURRENT_HOME/models`          | Directory where local speech models are stored.                                                                                     |
| `pluginRegistries`          | `Record<string, { authorization: string }>`                                                    | —                                  | Authentication headers keyed by custom plugin registry origin.                                                                      |
| `pluginsEnabled`            | `boolean`                                                                                      | `false`                            | Master switch that enables or disables plugins on the host. Cannot be set to `false` while any enabled plugin has `required: true`. |
| `plugins`                   | `Record<string, { source: "directory", path: string, enabled?: boolean, required?: boolean }>` | `{}`                               | Installed plugin sources keyed by plugin ID (`^[a-z][a-z0-9-]*$`).                                                                  |

### daemon {#daemon}

| Key                                        | Type                 | Default                                      | Description                                                                                                                                                      |
| ------------------------------------------ | -------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `daemon.listen`                            | `string`             | `"127.0.0.1:6777"`                           | Primary listen address, or a comma-separated list of TCP `host:port` addresses. A Unix socket or named pipe path is always a single address.                     |
| `daemon.hostnames`                         | `true \| string[]`   | —                                            | Allowed `Host` header values (`true` allows any host; leading `.` matches subdomains). Replaces the deprecated `daemon.allowedHosts` alias.                      |
| `daemon.trustedProxies`                    | `true \| string[]`   | `["loopback"]`                               | Express `trust proxy` setting for `X-Forwarded-*` headers. Set `true` only when the final trusted proxy overwrites client-supplied forwarded headers.            |
| `daemon.tools.enabled`                     | `boolean`            | `true`                                       | Inject Concurrent built-in tools into launched agents. Replaces deprecated `daemon.mcp.enabled` and `daemon.mcp.injectIntoAgents`.                               |
| `daemon.tools.groups.orchestration`        | `boolean`            | `true`                                       | Enable orchestration tools for agents.                                                                                                                           |
| `daemon.tools.groups.schedules`            | `boolean`            | `true`                                       | Enable schedule and heartbeat tools for agents.                                                                                                                  |
| `daemon.tools.groups.changeRequests`       | `boolean`            | `true`                                       | Enable change-request (PR/MR) tools for agents.                                                                                                                  |
| `daemon.tools.groups.browser`              | `boolean`            | `false`                                      | Enable browser automation tools for agents. Replaces deprecated `daemon.browserTools.enabled`.                                                                   |
| `daemon.usage.enabled`                     | `boolean`            | `true`                                       | Enable host-wide plan usage discovery and vendor checks.                                                                                                         |
| `daemon.git.maxProcessesPerSecond`         | `number`             | `64`                                         | Positive integer limit on Git processes started per second.                                                                                                      |
| `daemon.git.maxProcessConcurrency`         | `number`             | `8`                                          | Positive integer limit on concurrent Git processes.                                                                                                              |
| `daemon.autoArchiveAfterMerge`             | `boolean`            | `false`                                      | Automatically archive safe worktree workspaces after their branch is merged.                                                                                     |
| `daemon.appendSystemPrompt`                | `string`             | `""`                                         | Extra text appended to the system prompt of launched agents.                                                                                                     |
| `daemon.defaultSystemPrompt`               | `boolean`            | `false`                                      | Append Concurrent's built-in prompt, which tells interactive agents they run in Concurrent and which tools are on.                                               |
| `daemon.terminalProfiles`                  | `TerminalProfile[]`  | Built-in defaults                            | Named terminal launch commands. Each item accepts `{ id, name, command, args?, icon? }`. An explicit `[]` removes built-in defaults.                             |
| `daemon.agentProfiles`                     | `AgentProfile[]`     | —                                            | Named agent launch bundles. Each item accepts `{ id, name, provider, icon?, color?, model?, modeId?, thinkingOptionId?, options?, systemPrompt?, notes? }`.      |
| `daemon.cors.allowedOrigins`               | `string[]`           | `["https://app.concurrent.invalid"]`         | Allowed CORS origins for browser requests.                                                                                                                       |
| `daemon.relay.enabled`                     | `boolean`            | `false` (new homes)                          | Enable outbound connection to the Paseo relay. Older homes that omitted this field at startup retain legacy enabled-by-default behavior until set explicitly.    |
| `daemon.relay.requireProtectedSecurity`    | `boolean`            | `true`                                       | Admit only relay clients that negotiate protected endpoint security (replay protection). Set `false` only for legacy relay clients.                              |
| `daemon.relay.endpoint`                    | `string`             | `"relay.concurrent.invalid:443"`             | Relay server the daemon connects to. Accepts `host`, `host:port`, or a `wss://`, `https://`, `ws://`, or `http://` address.                                      |
| `daemon.relay.publicEndpoint`              | `string`             | `daemon.relay.endpoint`                      | Relay address given to clients in pairing data, when they reach the relay at a different address than the daemon does. Accepts the same forms.                   |
| `daemon.relay.useTls`                      | `boolean`            | from the address                             | Use TLS when the daemon connects to `daemon.relay.endpoint`. When unset, the scheme decides; without a scheme, port 443 uses TLS and other ports do not.         |
| `daemon.relay.publicUseTls`                | `boolean`            | from the address, then `daemon.relay.useTls` | Tell clients to use TLS for `daemon.relay.publicEndpoint`.                                                                                                       |
| `daemon.auth.password`                     | `string`             | —                                            | Bcrypt hash (`$2a$`, `$2b$`, or `$2y$`) protecting network HTTP and WebSocket access. Manage with `concurrent daemon set-password`.                              |
| `daemon.mcpServer.enabled`                 | `boolean`            | `false`                                      | Serve Concurrent tools over HTTP at `/mcp` for external MCP clients.                                                                                             |
| `daemon.mcpServer.tunnelProviderId`        | `string \| null`     | `null`                                       | Tunnel provider ID used to expose `/mcp` over HTTPS. Requires `auth.bearerTokens` or `auth.oauth` to stay `true`.                                                |
| `daemon.mcpServer.publicUrl`               | `string \| null`     | `null`                                       | Public URL for a reverse proxy or custom domain in front of `/mcp`.                                                                                              |
| `daemon.mcpServer.auth.bearerTokens`       | `boolean`            | `true`                                       | Accept Bearer tokens created in Concurrent. When both `bearerTokens` and `oauth` are `false`, `/mcp` accepts unauthenticated requests with `defaultPermissions`. |
| `daemon.mcpServer.auth.oauth`              | `boolean`            | `false`                                      | Accept OAuth 2.1 sign-ins approved from a connected device.                                                                                                      |
| `daemon.mcpServer.auth.defaultPermissions` | `DaemonPermission[]` | —                                            | Permissions granted to unauthenticated `/mcp` requests when both `bearerTokens` and `oauth` are `false`.                                                         |

### worktrees {#worktrees}

| Key                                 | Type     | Default                      | Description                                                                                                                                          |
| ----------------------------------- | -------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `worktrees.root`                    | `string` | `$CONCURRENT_HOME/worktrees` | Root directory for newly created Concurrent-managed worktrees. Supports `~`; relative paths resolve against `CONCURRENT_HOME`.                       |
| `worktrees.servicePorts.range`      | `string` | Dynamic OS port              | Inclusive TCP port range `"<start>-<end>"` within `1-65535` for workspace service allocation.                                                        |
| `worktrees.servicePorts.portScript` | `string` | —                            | Executable command that prints one available TCP port on stdout. At least one of `range` or `portScript` is required when `servicePorts` is present. |

### agents {#agents}

| Key                                      | Type                                                                     | Default             | Description                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `agents.providers`                       | `Record<string, ProviderOverride>`                                       | —                   | Built-in provider overrides and custom provider definitions. See [Custom providers](/docs/providers/custom).                              |
| `agents.idleRuntimeCleanup`              | `boolean`                                                                | `true`              | Release resumable idle agent runtimes after one hour of inactivity.                                                                       |
| `agents.resumeOnStartup`                 | `boolean`                                                                | `false`             | Automatically resume interrupted agents when the daemon starts.                                                                           |
| `agents.resumePrompt`                    | `string`                                                                 | `"Resume working."` | Prompt sent to agents resumed by `agents.resumeOnStartup`.                                                                                |
| `agents.catalogRefreshTimeoutMs`         | `number`                                                                 | Provider default    | Positive integer timeout (ms, max `2147483647`) for refreshing provider model catalogs.                                                   |
| `agents.metadataGeneration.providers`    | `Array<{ provider: string, model?: string, thinkingOptionId?: string }>` | `[]` (Automatic)    | Ordered list of models for generating workspace titles, branch names, commit messages, and PR text. Empty or omitted uses Automatic mode. |
| `agents.metadataGeneration.instructions` | `string`                                                                 | —                   | Host-wide instructions applied to all generated metadata. Per-project `concurrent.json` instructions take precedence when they conflict.  |
| `agents.skills.selection`                | `{ mode: "all" } \| { mode: "custom", skills: string[] }`                | `{ mode: "all" }`   | Controls which discovered agent skills are enabled on the host.                                                                           |

### features {#features}

| Key                                         | Type                  | Default                    | Description                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------- | --------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features.dictation.enabled`                | `boolean`             | `false`                    | Enable voice dictation.                                                                                                                                                                                                                                                                                                                 |
| `features.dictation.stt`                    | `SpeechSttConfig`     | —                          | Dictation speech-to-text config. Local: `{ provider: "local", model?, language? }`. OpenAI: `{ provider: "openai", apiKey?, baseUrl?, model?, language?, confidenceThreshold? }`.                                                                                                                                                       |
| `features.voiceMode.enabled`                | `boolean`             | `false`                    | Enable interactive voice mode.                                                                                                                                                                                                                                                                                                          |
| `features.voiceMode.llm.provider`           | `string`              | —                          | Agent provider ID used by voice mode.                                                                                                                                                                                                                                                                                                   |
| `features.voiceMode.llm.model`              | `string`              | —                          | Model ID used by voice mode.                                                                                                                                                                                                                                                                                                            |
| `features.voiceMode.stt`                    | `SpeechSttConfig`     | —                          | Voice-mode speech-to-text config (same shape as `features.dictation.stt`).                                                                                                                                                                                                                                                              |
| `features.voiceMode.turnDetection.provider` | `"local" \| "openai"` | —                          | Turn-detection provider for voice mode.                                                                                                                                                                                                                                                                                                 |
| `features.voiceMode.tts`                    | `SpeechTtsConfig`     | —                          | Voice-mode text-to-speech config. Local: `{ provider: "local", model?, speakerId?, speed? }`. OpenAI-compatible: `{ provider: "openai", apiKey?, baseUrl?, model?, voice? }` (custom non-OpenAI `baseUrl` required here or via `OPENAI_TTS_BASE_URL` / `OPENAI_BASE_URL`; hosted `api.openai.com` TTS was discontinued on Jan 6, 2027). |
| `features.webUi.enabled`                    | `boolean`             | `false` (`true` in Docker) | Serve the bundled browser web client from the daemon HTTP server.                                                                                                                                                                                                                                                                       |
| `features.webUi.distDir`                    | `string`              | Bundled web UI             | Directory containing static web UI assets. Relative paths resolve against `CONCURRENT_HOME`.                                                                                                                                                                                                                                            |

### log {#log}

| Key                        | Type                                                           | Default                         | Description                                                                       |
| -------------------------- | -------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------- |
| `log.console.level`        | `"trace" \| "debug" \| "info" \| "warn" \| "error" \| "fatal"` | `"info"`                        | Minimum log level for console output.                                             |
| `log.console.format`       | `"json" \| "pretty"`                                           | `"json"`                        | Console output format.                                                            |
| `log.file.level`           | `"trace" \| "debug" \| "info" \| "warn" \| "error" \| "fatal"` | `"info"`                        | Minimum log level for file output when `log.file` is configured.                  |
| `log.file.path`            | `string`                                                       | `"$CONCURRENT_HOME/daemon.log"` | Log file path. Relative paths resolve against `CONCURRENT_HOME`.                  |
| `log.file.rotate.maxSize`  | `string`                                                       | `"10m"`                         | Maximum size of a log file before rotation.                                       |
| `log.file.rotate.maxFiles` | `number`                                                       | `3`                             | Positive integer number of rotated log files to retain alongside the active file. |
| `log.level`                | `LogLevel`                                                     | —                               | Legacy global log level fallback for console and file sinks.                      |
| `log.format`               | `"json" \| "pretty"`                                           | —                               | Legacy console format fallback.                                                   |

## Reloadable vs restart-required settings {#reloadable-settings}

Running `concurrent reload` (or `concurrent daemon config set`) validates the entire `config.json` before applying changes. It returns three path lists:

- `appliedPaths`: changes applied immediately to the running daemon.
- `restartRequiredPaths`: persisted changes that take effect after `concurrent daemon restart`.
- `overrideControlledPaths`: persisted changes blocked by deployment environment variables or legacy supervisor flags.

### Applied live by `concurrent reload` {#applied-live-by-paseo-reload}

- `daemon.auth.password` (unless controlled by `CONCURRENT_PASSWORD`)
- `daemon.listen` — adding or removing extra TCP listeners after the first address
- `daemon.tools.enabled` and `daemon.tools.groups.{orchestration,schedules,changeRequests,browser}`
- `daemon.relay.*` — turning the relay off or changing its address disconnects clients connected through it
- `daemon.usage.enabled`
- `daemon.git.maxProcessesPerSecond` and `daemon.git.maxProcessConcurrency`
- `daemon.autoArchiveAfterMerge`
- `daemon.appendSystemPrompt`
- `daemon.defaultSystemPrompt`
- `daemon.hostnames`, `daemon.cors.allowedOrigins`, and `daemon.trustedProxies`
- `daemon.agentProfiles` and `daemon.terminalProfiles`
- `agents.providers`
- `agents.idleRuntimeCleanup`
- `agents.resumeOnStartup` and `agents.resumePrompt`
- `agents.catalogRefreshTimeoutMs`
- `agents.metadataGeneration`
- `agents.skills.selection`
- `features.dictation.*` and `features.voiceMode.*`
- `app.baseUrl`
- `pluginsEnabled`

### Require restart (`concurrent daemon restart`) {#require-restart}

- `daemon.listen` — changing the first (primary) listen address
- `daemon.mcpServer.*` (managed live via MCP Server settings and RPCs; direct `config.json` edits require a restart)
- `worktrees.*` (`worktrees.root`, `worktrees.servicePorts`)
- `features.webUi.*` (`enabled`, `distDir`)
- `log.*`
- `providers.local.modelsDir`
- `pluginRegistries` and `plugins` entries (use plugin CLI commands for live install, enable, disable, or reload)

## concurrent.json {#paseojson}

Project-level configuration stored as `concurrent.json` at the repository root. The file must be a regular file of at most 256 KiB (262,144 bytes). For new worktrees, Concurrent keeps the `concurrent.json` checked out in the worktree if present, and otherwise copies `concurrent.json` from the source working directory.

### Schema {#paseojson-schema}

| Key                                             | Type                                        | Default                         | Description                                                                                                                                                                                                                                                                             |
| ----------------------------------------------- | ------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `worktree.setup`                                | `string \| string[]`                        | `[]`                            | Command or ordered list of commands run when a new worktree is created.                                                                                                                                                                                                                 |
| `worktree.teardown`                             | `string \| string[]`                        | `[]`                            | Command or ordered list of commands run before a Concurrent-managed worktree is removed on archive.                                                                                                                                                                                     |
| `worktree.teardownTimeoutMs`                    | `number`                                    | `60000`                         | Positive integer timeout (ms, max `2147483647`) for worktree teardown commands. Invalid values fall back to `60000`.                                                                                                                                                                    |
| `worktree.terminals`                            | `Array<{ name?: string, command: string }>` | `[]`                            | Terminals opened automatically when a new worktree finishes setup.                                                                                                                                                                                                                      |
| `worktree.servicePorts.range`                   | `string`                                    | Host setting or dynamic OS port | Inclusive TCP port range `"<start>-<end>"` (`1-65535`) for this project's service scripts. Overrides `worktrees.servicePorts` in `config.json`.                                                                                                                                         |
| `worktree.servicePorts.portScript`              | `string`                                    | —                               | Command that prints one TCP port on stdout (10 s timeout, 1 KiB max output). Invoked without a shell with arguments `[scriptName, workspaceId, branchName, cwd]` and env vars `CONCURRENT_SCRIPTNAME`, `CONCURRENT_WORKSPACE_ID`, `CONCURRENT_BRANCH_NAME`, `CONCURRENT_WORKTREE_PATH`. |
| `scripts.<name>.type`                           | `"script" \| "service"`                     | `"script"`                      | `"script"` runs to completion; `"service"` is a long-running process that may bind a port.                                                                                                                                                                                              |
| `scripts.<name>.command`                        | `string`                                    | Required                        | Shell command executed for this script or service.                                                                                                                                                                                                                                      |
| `scripts.<name>.port`                           | `number`                                    | Dynamically allocated           | Optional fixed TCP port for a `type: "service"` script. Ignored for plain scripts.                                                                                                                                                                                                      |
| `metadataGeneration.title.instructions`         | `string`                                    | —                               | Replaces Concurrent's default style instructions for workspace titles.                                                                                                                                                                                                                  |
| `metadataGeneration.branchName.instructions`    | `string`                                    | —                               | Replaces Concurrent's default style instructions for worktree branch names.                                                                                                                                                                                                             |
| `metadataGeneration.commitMessage.instructions` | `string`                                    | —                               | Replaces Concurrent's default style instructions for commit messages.                                                                                                                                                                                                                   |
| `metadataGeneration.pullRequest.instructions`   | `string`                                    | —                               | Replaces Concurrent's default style instructions for pull request titles and bodies.                                                                                                                                                                                                    |

`concurrent.json` has no `healthcheck` key. Running `service` scripts with a port are TCP-probed automatically every 3 seconds and report `healthy` or `unhealthy`.

### Injected script and worktree environment variables {#injected-script-and-worktree-env}

| Variable                          | Available in                                          | Value                                                                                                                   |
| --------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `HOST`                            | Service scripts                                       | `"127.0.0.1"` when the daemon listens on loopback, `"0.0.0.0"` otherwise.                                               |
| `CONCURRENT_PORT`                 | Service scripts                                       | Allocated or configured TCP port for the current service.                                                               |
| `CONCURRENT_URL`                  | Service scripts                                       | Local URL (`http://localhost:<port>`) for the current service.                                                          |
| `CONCURRENT_SERVICE_<NAME>_PORT`  | Service scripts                                       | Port for each peer service in the workspace (`<NAME>` is uppercased with non-alphanumeric characters collapsed to `_`). |
| `CONCURRENT_SERVICE_<NAME>_URL`   | Service scripts                                       | Local URL (`http://localhost:<port>`) for each peer service in the workspace.                                           |
| `CONCURRENT_SOURCE_CHECKOUT_PATH` | Worktree setup, teardown, and terminals               | Absolute path to the repository's primary checkout directory.                                                           |
| `CONCURRENT_WORKTREE_PATH`        | Worktree setup, teardown, terminals, and `portScript` | Absolute path to the worktree directory.                                                                                |
| `CONCURRENT_BRANCH_NAME`          | Worktree setup, teardown, terminals, and `portScript` | Branch name for the worktree (empty string when detached).                                                              |
| `CONCURRENT_WORKTREE_PORT`        | Worktree setup, teardown, and terminals               | Allocated base port for the worktree when assigned.                                                                     |
| `CONCURRENT_SCRIPTNAME`           | `servicePorts.portScript`                             | Script name requesting a port.                                                                                          |

## Environment variables {#environment-variables}

Every `CONCURRENT_*` setting below also accepts its legacy `CONCURRENT_*` spelling as a fallback (for example, `CONCURRENT_LISTEN` still works where `CONCURRENT_LISTEN` is documented). `CONCURRENT_*` always wins when both are set. Prefer the `CONCURRENT_*` spelling in new setups.

### Daemon and CLI targeting {#daemon-and-cli-targeting}

| Variable              | Scope          | Description                                                                                                                                                                                                                           |
| --------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CONCURRENT_HOME`     | Daemon and CLI | Concurrent home directory (default `~/.concurrent`). Overridden by `--home`.                                                                                                                                                          |
| `CONCURRENT_HOST`     | CLI            | Target daemon address or URI (for example `127.0.0.1:6777` or `tcp://host:6777`). Overridden by `--host`.                                                                                                                             |
| `CONCURRENT_PASSWORD` | Daemon and CLI | On foreground daemon launches, plaintext password hashed at startup (overrides `daemon.auth.password`; whitespace-only values are rejected). On CLI commands, fallback password when the host URI has no `password=` query parameter. |

### Deployment daemon overrides {#deployment-daemon-overrides}

Active under foreground `concurrent daemon run`, Docker, and direct supervisor launches. Managed `concurrent daemon start` and Desktop launches strip these variables so `config.json` stays authoritative.

| Variable                                  | Overrides / behavior                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                    | Fallback TCP port for `127.0.0.1:<PORT>` when neither `--listen`, `CONCURRENT_LISTEN`, nor `daemon.listen` is set.              |
| `CONCURRENT_LISTEN`                       | Overrides `daemon.listen`.                                                                                                      |
| `CONCURRENT_HOSTNAMES`                    | Appends comma-separated entries to `daemon.hostnames` (`true` allows any host). Replaces deprecated `CONCURRENT_ALLOWED_HOSTS`. |
| `CONCURRENT_CORS_ORIGINS`                 | Appends comma-separated origins to `daemon.cors.allowedOrigins`.                                                                |
| `CONCURRENT_TRUSTED_PROXIES`              | Overrides `daemon.trustedProxies` (`true`, `false`, or comma-separated proxy list).                                             |
| `CONCURRENT_APP_BASE_URL`                 | Overrides `app.baseUrl`.                                                                                                        |
| `CONCURRENT_RELAY_ENABLED`                | Overrides `daemon.relay.enabled` (`true`/`false`/`1`/`0`/`yes`/`no`/`on`/`off`).                                                |
| `CONCURRENT_RELAY_ENDPOINT`               | Overrides `daemon.relay.endpoint`.                                                                                              |
| `CONCURRENT_RELAY_PUBLIC_ENDPOINT`        | Overrides `daemon.relay.publicEndpoint`.                                                                                        |
| `CONCURRENT_RELAY_USE_TLS`                | Overrides `daemon.relay.useTls`. Non-boolean values fail startup rather than downgrading TLS.                                   |
| `CONCURRENT_RELAY_PUBLIC_USE_TLS`         | Overrides `daemon.relay.publicUseTls`. Non-boolean values fail startup.                                                         |
| `CONCURRENT_WEB_UI_ENABLED`               | Overrides `features.webUi.enabled`.                                                                                             |
| `CONCURRENT_WEB_UI_DIST_DIR`              | Overrides `features.webUi.distDir`.                                                                                             |
| `CONCURRENT_PLUGIN_REGISTRY`              | Overrides the default plugin registry URL (`https://plugins.concurrent.invalid`).                                               |
| `CONCURRENT_GIT_MAX_PROCESSES_PER_SECOND` | Overrides `daemon.git.maxProcessesPerSecond`.                                                                                   |
| `CONCURRENT_GIT_MAX_PROCESS_CONCURRENCY`  | Overrides `daemon.git.maxProcessConcurrency`. Replaces deprecated `CONCURRENT_GIT_CONCURRENCY`.                                 |
| `CONCURRENT_LOG_CONSOLE_LEVEL`            | Overrides `log.console.level`.                                                                                                  |
| `CONCURRENT_LOG_CONSOLE_FORMAT`           | Overrides `log.console.format` (`json` or `pretty`).                                                                            |
| `CONCURRENT_LOG_FILE_LEVEL`               | Overrides `log.file.level`.                                                                                                     |
| `CONCURRENT_LOG_FILE_PATH`                | Overrides `log.file.path`.                                                                                                      |
| `CONCURRENT_LOG_FILE_ROTATE_SIZE`         | Overrides `log.file.rotate.maxSize` in daemon config resolution.                                                                |
| `CONCURRENT_LOG_FILE_ROTATE_COUNT`        | Overrides `log.file.rotate.maxFiles` in daemon config resolution.                                                               |
| `CONCURRENT_LOG_ROTATE_SIZE`              | Fallback rotation max file size for the daemon supervisor when `log.file.rotate.maxSize` is unset (default `"10m"`).            |
| `CONCURRENT_LOG_ROTATE_COUNT`             | Fallback rotation file count for the daemon supervisor when `log.file.rotate.maxFiles` is unset (default `3`).                  |
| `CONCURRENT_LOG_LEVEL`, `CONCURRENT_LOG`  | Legacy global log level overrides (`CONCURRENT_LOG_LEVEL` takes precedence over `CONCURRENT_LOG`).                              |
| `CONCURRENT_LOG_FORMAT`                   | Legacy console log format override.                                                                                             |
| `MCP_DEBUG`                               | Set to `1` to enable verbose internal MCP debug logging.                                                                        |

### Speech and voice {#speech-and-voice}

| Variable                                    | Overrides / behavior                                                                                                                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CONCURRENT_DICTATION_ENABLED`              | Overrides `features.dictation.enabled`.                                                                                                                                                                      |
| `CONCURRENT_DICTATION_STT_PROVIDER`         | Overrides `features.dictation.stt.provider` (`local` or `openai`).                                                                                                                                           |
| `CONCURRENT_DICTATION_LOCAL_STT_MODEL`      | Overrides the local dictation STT model ID.                                                                                                                                                                  |
| `CONCURRENT_DICTATION_LANGUAGE`             | Overrides dictation STT language (also fallback for voice STT language).                                                                                                                                     |
| `CONCURRENT_VOICE_MODE_ENABLED`             | Overrides `features.voiceMode.enabled`.                                                                                                                                                                      |
| `CONCURRENT_VOICE_LLM_PROVIDER`             | Overrides `features.voiceMode.llm.provider`.                                                                                                                                                                 |
| `CONCURRENT_VOICE_STT_PROVIDER`             | Overrides `features.voiceMode.stt.provider` (`local` or `openai`).                                                                                                                                           |
| `CONCURRENT_VOICE_TTS_PROVIDER`             | Overrides `features.voiceMode.tts.provider` (`local` or `openai`).                                                                                                                                           |
| `CONCURRENT_VOICE_TURN_DETECTION_PROVIDER`  | Overrides `features.voiceMode.turnDetection.provider` (`local` or `openai`).                                                                                                                                 |
| `CONCURRENT_VOICE_LOCAL_STT_MODEL`          | Overrides the local voice-mode STT model ID.                                                                                                                                                                 |
| `CONCURRENT_VOICE_LOCAL_TTS_MODEL`          | Overrides the local voice-mode TTS model ID.                                                                                                                                                                 |
| `CONCURRENT_VOICE_LOCAL_TTS_SPEAKER_ID`     | Overrides `features.voiceMode.tts.speakerId` for local TTS.                                                                                                                                                  |
| `CONCURRENT_VOICE_LOCAL_TTS_SPEED`          | Overrides `features.voiceMode.tts.speed` for local TTS.                                                                                                                                                      |
| `CONCURRENT_VOICE_LANGUAGE`                 | Overrides voice-mode STT language.                                                                                                                                                                           |
| `CONCURRENT_LOCAL_MODELS_DIR`               | Overrides `providers.local.modelsDir`.                                                                                                                                                                       |
| `STT_MODEL`                                 | Overrides OpenAI STT model ID (defaults to `"gpt-transcribe"` on `api.openai.com`, or `"whisper-1"` on custom base URLs).                                                                                    |
| `STT_CONFIDENCE_THRESHOLD`                  | Overrides OpenAI STT confidence threshold.                                                                                                                                                                   |
| `TTS_MODEL`                                 | Overrides OpenAI-compatible TTS model ID (default `"tts-1"`).                                                                                                                                                |
| `TTS_VOICE`                                 | Overrides OpenAI-compatible TTS voice (default `"alloy"`).                                                                                                                                                   |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`         | Fallback OpenAI API key and base URL when neither site config nor endpoint-specific variables are set. Not inherited by a custom `baseUrl` saved in `config.json`; custom URLs may omit the key.             |
| `OPENAI_STT_API_KEY`, `OPENAI_STT_BASE_URL` | Fallback OpenAI STT API key and base URL when not saved in `config.json`. Not inherited by a saved custom `baseUrl`; custom URLs may omit the key.                                                           |
| `OPENAI_TTS_API_KEY`, `OPENAI_TTS_BASE_URL` | Fallback API key and base URL for OpenAI-compatible TTS when not saved in `config.json`. Hosted `api.openai.com` TTS is discontinued, so TTS requires a custom non-OpenAI URL; custom URLs may omit the key. |

### Hub CLI {#hub-cli}

| Variable                 | Description                                                                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CONCURRENT_HUB_URL`     | Hub origin for `concurrent hub` commands when no command origin or `--hub` flag is passed (default `https://hub.concurrent.invalid` if no stored login is active). |
| `CONCURRENT_HUB_API_KEY` | API key for `concurrent hub` commands when `--api-key` is not passed (overrides stored login credentials).                                                         |

### Injected runtime context {#injected-runtime-context}

Set automatically by the daemon in launched agent processes and workspace terminals.

| Variable                  | Set in                                       | Description                                                                                                                                                                         |
| ------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CONCURRENT_AGENT_ID`     | Agent processes                              | ID of the running agent session. Used by CLI commands such as `concurrent run`, `concurrent send`, `concurrent schedule`, and `concurrent heartbeat` to identify the calling agent. |
| `CONCURRENT_WORKSPACE_ID` | Agent processes, terminals, and `portScript` | ID of the workspace owning the agent or terminal.                                                                                                                                   |
| `CONCURRENT_TERMINAL_ID`  | Workspace terminals                          | ID of the workspace terminal session. Used by process cleanup.                                                                                                                      |
