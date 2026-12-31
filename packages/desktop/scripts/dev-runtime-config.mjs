// Modified in 2026 for Concurrent (@chof64/concurrent)
import path from "node:path";

export function resolveDevUserDataDir({ devRoot, inheritedUserDataDir, fallbackRoot }) {
  if (devRoot) {
    return path.join(devRoot, ".dev", "user-data");
  }
  if (inheritedUserDataDir) {
    return inheritedUserDataDir;
  }
  if (!fallbackRoot) {
    throw new Error("A dev root or fallback root is required");
  }
  return path.join(fallbackRoot, ".dev", "user-data");
}

export function buildElectronFlags(inheritedFlags, remoteDebuggingPort) {
  const flags = (inheritedFlags ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .filter((flag) => !flag.startsWith("--remote-debugging-port="));
  flags.push(`--remote-debugging-port=${remoteDebuggingPort}`);
  return flags.join(" ");
}

function parsePort(value, name) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${name} must be an integer between 1 and 65535`);
  }
  return port;
}

function devEnv(env, suffix) {
  return env[`CONCURRENT_${suffix}`] ?? env[`PASEO_${suffix}`];
}

export function resolveDevRuntime(env = process.env) {
  const remoteDebuggingPort = devEnv(env, "ELECTRON_REMOTE_DEBUGGING_PORT")
    ? parsePort(
        devEnv(env, "ELECTRON_REMOTE_DEBUGGING_PORT"),
        "CONCURRENT_ELECTRON_REMOTE_DEBUGGING_PORT",
      )
    : 0;
  return {
    electronFlags: buildElectronFlags(devEnv(env, "ELECTRON_FLAGS"), remoteDebuggingPort),
    userDataDir: resolveDevUserDataDir({
      devRoot: devEnv(env, "DEV_ROOT"),
      inheritedUserDataDir: devEnv(env, "ELECTRON_USER_DATA_DIR"),
      fallbackRoot: devEnv(env, "DEV_RUNTIME_FALLBACK_ROOT"),
    }),
  };
}
