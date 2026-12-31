---
title: Related projects
description: Community-built plugins, integrations, and hosting setups for Concurrent.
nav: Related projects
order: 91
category: Community
---

# Related projects

Community-built plugins, editor integrations, and hosting setups that extend Concurrent.

## Plugins

Browse reviewed community plugins in the [plugin registry](/plugins). To build and publish your own, see [Plugins](/docs/plugins).

Plugins run unsandboxed with full local access. Review a plugin's listing and source code before installing it.

## Tools and integrations

| Project                                                                                           | What it does                                                                                                                         |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Concurrent for VS Code](https://marketplace.visualstudio.com/items?itemName=hinnes.paseo-vscode) | Opens the matching Concurrent project or worktree in VS Code and adds agent chat, file mentions, and editor links.                   |
| [VS Code Web plugin](https://github.com/itsjustanks/paseo-plugin-vscode-web)                      | Opens a live Concurrent worktree in `vscode.dev` through a VS Code tunnel, including workspaces on headless hosts.                   |
| [Concurrent Icon](https://github.com/gpambrozio/paseo-menubar)                                    | Shows workspace status across Concurrent hosts in the macOS menu bar and opens a workspace with one click.                           |
| [Concurrent Cross-Daemon Comms](https://github.com/xpufx/paseo-cross-daemon-comms)                | Lets agents communicate with agents on another Concurrent daemon through an MCP server.                                              |
| [Concurrent Antigravity ACP](https://github.com/tiezbro/paseo-agy-acp)                            | Connects Google Antigravity CLI to Concurrent through ACP, with Concurrent-specific context, permissions, and concurrency handling.  |
| [Desvio](https://github.com/cleiter/desvio)                                                       | Rebuilds a personal fork from a set of branches, using an agent to resolve new conflicts and Git rerere to replay known resolutions. |

## Hosting and infrastructure

| Project                                                                          | What it does                                                                                                                                                                       |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Concurrent Self-hosted](https://github.com/blockfeed/paseo-selfhosted)          | Packages the Concurrent web UI and a local daemon as a Docker deployment.                                                                                                          |
| [Devbox Fleet](https://github.com/omrihaviv/devbox-fleet)                        | Provisions and maintains per-developer GCP devboxes with Concurrent, coding agents, and Tailscale access.                                                                          |
| [Concurrent Vercel Sandbox](https://github.com/vercel-labs/paseo-vercel-sandbox) | Creates persistent Vercel Sandboxes running a Concurrent daemon with Codex, Claude Code, OpenCode, or Pi through Vercel AI Gateway. Pair each sandbox as a remote Concurrent host. |
