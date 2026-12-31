// Modified in 2026 for Concurrent (@chof64/concurrent)
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve as resolvePath } from "node:path";
import { readProductEnv } from "../server/product-env.js";

// Where the Concurrent CLI lives, for the PATH entry every terminal gets. Kept apart from
// terminal.ts so the daemon can resolve it without loading node-pty.

const require = createRequire(import.meta.url);
// The staged fork package first (an installed Concurrent), then the workspace spelling (dev).
const CONCURRENT_CLI_BIN_ENTRY = "@chof64/concurrent-cli/bin/concurrent";
const PASEO_CLI_BIN_ENTRY = "@getpaseo/cli/bin/paseo";

export function resolveExternalProcessPath(filePath: string): string {
  return filePath.replace(/\.asar(?=[/\\]|$)/, ".asar.unpacked");
}

export function resolvePaseoCliBinDir(): string | null {
  const cliExecutable = resolvePaseoCliExecutablePath();
  return cliExecutable ? dirname(cliExecutable) : null;
}

export function resolvePaseoCliExecutablePath(): string | null {
  const configuredCli = readProductEnv(process.env, "CLI")?.trim();
  if (configuredCli) {
    return resolvePath(configuredCli);
  }

  const cliEntrypoint = resolvePaseoCliBinEntrypoint();
  if (!cliEntrypoint) {
    return null;
  }

  const externalCliEntrypoint = resolveExternalProcessPath(cliEntrypoint);
  const npmBinDir = findNpmBinDir(dirname(externalCliEntrypoint));
  if (npmBinDir) {
    const shim = resolvePaseoCliShim(npmBinDir);
    if (shim) {
      return shim;
    }
  }

  return externalCliEntrypoint;
}

function resolvePaseoCliBinEntrypoint(): string | null {
  for (const entry of [CONCURRENT_CLI_BIN_ENTRY, PASEO_CLI_BIN_ENTRY]) {
    try {
      return require.resolve(entry);
    } catch {
      // Try the next spelling.
    }
  }
  return null;
}

function findNpmBinDir(startPath: string): string | null {
  let current = startPath;
  while (true) {
    const candidate = join(current, "node_modules", ".bin");
    if (hasPaseoCliShim(candidate)) {
      return candidate;
    }

    const parent = dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

function hasPaseoCliShim(binDir: string): boolean {
  return resolvePaseoCliShim(binDir) !== null;
}

function resolvePaseoCliShim(binDir: string): string | null {
  for (const name of paseoCliShimNames()) {
    const candidate = join(binDir, name);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function paseoCliShimNames(): string[] {
  return process.platform === "win32"
    ? ["concurrent.cmd", "concurrent.exe", "concurrent", "paseo.cmd", "paseo.exe", "paseo"]
    : ["concurrent", "paseo"];
}
