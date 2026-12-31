---
# Modified in 2026 for Concurrent (@chof64/concurrent)
title: Pi
description: Install Pi and run it in Concurrent.
nav: Pi
order: 131
category: Features
---

# Pi

Concurrent runs Pi through your installed `pi` CLI. It uses your existing credentials and settings.

## Getting started

Pi is built into Concurrent and enabled by default.

1. Install [Pi](https://pi.dev) on your daemon host.
2. Connect Pi to a model provider, and make sure that `pi` runs in a terminal.
3. In Concurrent, choose **Pi** when you start an agent.

Pi appears in Concurrent when the daemon can launch `pi`. If `pi` is outside your daemon PATH, use a [command override](/docs/providers/custom#custom-binary).

## Modes and sessions

- Pi has no permission modes, so Concurrent shows no mode selector for a Pi agent.
- Concurrent can import sessions that you started in a terminal. It reads them from `~/.pi/agent/sessions`, or from the session directory that you configured in Pi.

## Timeouts

Concurrent waits 60 seconds for Pi to answer a control request, such as a request for the model list. If Pi needs longer on your host, raise `rpcTimeoutMs` in [Provider options](/docs/providers/custom#provider-options).

## See also

- [Oh My Pi](/docs/providers/omp), a separate provider with its own permission modes.
- [Pi-compatible forks](https://github.com/chof64/concurrent/blob/main/docs/custom-providers.md#omp-profiles-and-pi-compatible-forks) on GitHub, for a provider that keeps Pi's RPC mode under another command.
