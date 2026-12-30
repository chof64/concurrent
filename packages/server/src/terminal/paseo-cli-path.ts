// Modified in 2027 for Concurrent (@chof64/concurrent)
import { dirname, resolve as resolvePath } from "node:path";
import { readProductEnv } from "../server/product-env.js";

// Where the Concurrent CLI lives, for the PATH entry every terminal gets. Kept apart from
// terminal.ts so the daemon can resolve it without loading node-pty.
// Launchers that ship the CLI (@chof64/concurrent-cli, @chof64/concurrent-desktop) pass
// CONCURRENT_CLI; @chof64/concurrent-server does not depend on @chof64/concurrent-cli.

export function resolveExternalProcessPath(filePath: string): string {
  return filePath.replace(/\.asar(?=[/\\]|$)/, ".asar.unpacked");
}

export function resolvePaseoCliBinDir(): string | null {
  const cliExecutable = resolvePaseoCliExecutablePath();
  return cliExecutable ? dirname(cliExecutable) : null;
}

export function resolvePaseoCliExecutablePath(): string | null {
  const configuredCli = readProductEnv(process.env, "CLI")?.trim();
  return configuredCli ? resolvePath(configuredCli) : null;
}
