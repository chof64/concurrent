// Modified in 2026 for Concurrent (@chof64/concurrent)
import os from "node:os";
import path from "node:path";
import { DEFAULT_HOME_DIRNAME, readProductEnv } from "./product-env.js";

function expandHomeDir(input: string): string {
  if (input.startsWith("~/")) {
    return path.join(os.homedir(), input.slice(2));
  }
  if (input === "~") {
    return os.homedir();
  }
  return input;
}

export function resolvePaseoHome(env: NodeJS.ProcessEnv = process.env): string {
  // A blank value counts as unset: path.resolve("") is the working directory.
  // CONCURRENT_HOME wins; CONCURRENT_HOME is a legacy fallback; the default home is
  // ~/.concurrent so a Concurrent daemon never shares state with a Paseo daemon.
  const configured = readProductEnv(env, "HOME");
  const home = configured?.trim() ? configured : `~/${DEFAULT_HOME_DIRNAME}`;
  return path.resolve(expandHomeDir(home));
}
