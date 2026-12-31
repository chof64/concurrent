// Modified in 2026 for Concurrent (@chof64/concurrent)
import { $, ProcessPromise } from "zx";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { envWithoutDaemonEnv } from "./daemon-env.ts";

const cliHome = mkdtempSync(join(tmpdir(), "paseo-test-cli-os-home-"));
process.once("exit", () => rmSync(cliHome, { recursive: true, force: true }));

const CLI_ENTRY = join(import.meta.dirname, "..", "..", "dist", "index.js");

export function runLocalPaseo(
  args: string[],
  env: NodeJS.ProcessEnv = {},
  cwd = process.cwd(),
): ProcessPromise {
  $.verbose = false;
  return $({
    cwd,
    env: {
      ...envWithoutDaemonEnv(),
      ...env,
      HOME: cliHome,
      USERPROFILE: cliHome,
    },
  })`${process.execPath} ${CLI_ENTRY} ${args}`.nothrow();
}
