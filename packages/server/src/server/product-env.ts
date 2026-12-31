// Concurrent product identity: environment namespaces and defaults that keep a Concurrent
// install (daemon home, ports, sockets, settings) independent from a Paseo install on the
// same machine. User-facing settings use the CONCURRENT_* namespace; the PASEO_* spelling
// remains a fallback so installs created before the rename keep working.

// COMPAT(paseoEnvFallback): added in 2026 for Concurrent (@chof64/concurrent), remove only
// after a deliberate breaking-change decision. Never hide compatibility in untagged fallbacks:
// every PASEO_* read below goes through readProductEnv/hasProductEnv on purpose.
export const PRODUCT_ENV_PREFIX = "CONCURRENT";
export const LEGACY_ENV_PREFIX = "PASEO";

/** Default daemon home directory name (`~/.concurrent`), independent from Paseo's `~/.paseo`. */
export const DEFAULT_HOME_DIRNAME = ".concurrent";

/** Local IPC directory/file namespace (`concurrent-<uid>`, `concurrent-owner-*`). */
export const IPC_NAMESPACE = "concurrent";

/** Read a namespaced setting: `CONCURRENT_<suffix>`, falling back to legacy `PASEO_<suffix>`. */
export function readProductEnv(
  env: Readonly<Record<string, string | undefined>>,
  suffix: string,
): string | undefined {
  const primary = env[`${PRODUCT_ENV_PREFIX}_${suffix}`];
  if (primary !== undefined) return primary;
  return env[`${LEGACY_ENV_PREFIX}_${suffix}`];
}

/** True when either the `CONCURRENT_*` or the legacy `PASEO_*` spelling is set. */
export function hasProductEnv(
  env: Readonly<Record<string, string | undefined>>,
  suffix: string,
): boolean {
  return readProductEnv(env, suffix) !== undefined;
}

/** The canonical variable name for messages and docs, e.g. `CONCURRENT_LISTEN`. */
export function productEnvKey(suffix: string): string {
  return `${PRODUCT_ENV_PREFIX}_${suffix}`;
}

/** Both spellings of each suffix, for launch-environment stripping. */
export function expandProductEnvKeys(suffixes: readonly string[]): string[] {
  const keys: string[] = [];
  for (const suffix of suffixes) {
    keys.push(`${PRODUCT_ENV_PREFIX}_${suffix}`, `${LEGACY_ENV_PREFIX}_${suffix}`);
  }
  return keys;
}
