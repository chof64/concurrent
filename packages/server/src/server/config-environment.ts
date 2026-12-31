// Modified in 2026 for Concurrent (@chof64/concurrent)
import { stripLinuxDesktopRuntimeEnv } from "./paseo-env.js";
import { expandProductEnvKeys } from "./product-env.js";

// Daemon configuration inputs. General provider credentials and executable/runtime
// controls remain available to managed launches and their agent processes.
// Each suffix expands to both CONCURRENT_* (canonical) and PASEO_* (legacy fallback).
const DAEMON_SETTING_ENV_SUFFIXES = [
  "MCP_DEBUG",
  "OPENAI_STT_BASE_URL",
  "OPENAI_TTS_BASE_URL",
  "ALLOWED_HOSTS",
  "APP_BASE_URL",
  "CORS_ORIGINS",
  "DICTATION_ENABLED",
  "DICTATION_LANGUAGE",
  "DICTATION_LOCAL_STT_MODEL",
  "DICTATION_STT_PROVIDER",
  "GIT_CONCURRENCY",
  "GIT_MAX_PROCESSES_PER_SECOND",
  "GIT_MAX_PROCESS_CONCURRENCY",
  "HOSTNAMES",
  "LISTEN",
  "LOCAL_MODELS_DIR",
  "LOG",
  "LOG_CONSOLE_FORMAT",
  "LOG_CONSOLE_LEVEL",
  "LOG_FILE_LEVEL",
  "LOG_FILE_PATH",
  "LOG_FILE_ROTATE_COUNT",
  "LOG_FILE_ROTATE_SIZE",
  "LOG_FORMAT",
  "LOG_LEVEL",
  "LOG_ROTATE_COUNT",
  "LOG_ROTATE_SIZE",
  "PASSWORD",
  "PLUGIN_REGISTRY",
  "RELAY_ENABLED",
  "RELAY_ENDPOINT",
  "RELAY_PUBLIC_ENDPOINT",
  "RELAY_PUBLIC_USE_TLS",
  "RELAY_USE_TLS",
  // COMPAT(serviceProxyRemoved): added in v0.19.0, remove after 2027-06-01.
  // Kept here so startup deprecation checks can detect and warn on legacy env vars.
  "SERVICE_PROXY_ENABLED",
  "SERVICE_PROXY_LISTEN",
  "SERVICE_PROXY_PUBLIC_BASE_URL",
  "TRUSTED_PROXIES",
  "VOICE_LANGUAGE",
  "VOICE_LLM_PROVIDER",
  "VOICE_LOCAL_STT_MODEL",
  "VOICE_LOCAL_TTS_MODEL",
  "VOICE_LOCAL_TTS_SPEAKER_ID",
  "VOICE_LOCAL_TTS_SPEED",
  "VOICE_MODE_ENABLED",
  "VOICE_STT_PROVIDER",
  "VOICE_TTS_PROVIDER",
  "VOICE_TURN_DETECTION_PROVIDER",
  "WEB_UI_DIST_DIR",
  "WEB_UI_ENABLED",
  "PORT",
  "STT_CONFIDENCE_THRESHOLD",
  "STT_MODEL",
  "TTS_MODEL",
  "TTS_VOICE",
] as const;

function expandSettingKey(suffix: string): string[] {
  // Vendor-neutral keys (MCP_*, OPENAI_*, PORT, STT_*, TTS_*) have no product prefix.
  if (
    suffix === "PORT" ||
    suffix.startsWith("MCP_") ||
    suffix.startsWith("OPENAI_") ||
    suffix.startsWith("STT_") ||
    suffix.startsWith("TTS_")
  ) {
    return [suffix];
  }
  return expandProductEnvKeys([suffix]);
}

export const DAEMON_SETTING_ENV_KEYS: readonly string[] =
  DAEMON_SETTING_ENV_SUFFIXES.flatMap(expandSettingKey);

const CONFIG_CONTEXT_ENV_KEYS = [
  ...expandProductEnvKeys(["NODE_ENV", "DESKTOP_MANAGED"]),
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENAI_STT_API_KEY",
  "OPENAI_TTS_API_KEY",
] as const;

export function configurationEnvironment(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    [...DAEMON_SETTING_ENV_KEYS, ...CONFIG_CONTEXT_ENV_KEYS].map((key) => [key, env[key]]),
  );
}

export function daemonLaunchEnvironment(input: {
  env: NodeJS.ProcessEnv;
  home: string;
  mode: "managed" | "deployment";
  desktopManaged?: boolean;
  platform?: NodeJS.Platform;
}): NodeJS.ProcessEnv {
  const env = { ...input.env };
  if (input.mode === "managed") {
    for (const key of DAEMON_SETTING_ENV_KEYS) delete env[key];
  }
  delete env.CONCURRENT_HOST;
  delete env.PASEO_HOST;
  delete env.CONCURRENT_DESKTOP_MANAGED;
  delete env.PASEO_DESKTOP_MANAGED;
  stripLinuxDesktopRuntimeEnv(env, { platform: input.platform });
  env.CONCURRENT_HOME = input.home;
  // Legacy spelling for older supervised children during upgrades.
  env.PASEO_HOME = input.home;
  if (input.desktopManaged) {
    env.CONCURRENT_DESKTOP_MANAGED = "1";
    env.PASEO_DESKTOP_MANAGED = "1";
  }
  return env;
}
