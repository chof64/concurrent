// Modified in 2026 for Concurrent (@chof64/concurrent)
// Concurrent product identity: environment namespace and defaults that keep a Concurrent
// install (daemon home, ports, sockets, settings) independent from a Paseo install on the
// same machine. Only the CONCURRENT_* namespace is read: CONCURRENT_* variables are ignored,
// so a Concurrent daemon never picks up a Paseo install's configuration.
export const PRODUCT_ENV_PREFIX = "CONCURRENT";

/** Default daemon home directory name (`~/.concurrent`), independent from Paseo's `~/.paseo`. */
export const DEFAULT_HOME_DIRNAME = ".concurrent";

/** Local IPC directory/file namespace (`concurrent-<uid>`, `concurrent-owner-*`). */
export const IPC_NAMESPACE = "concurrent";

/**
 * Read a namespaced setting: `CONCURRENT_<suffix>`.
 * An empty value counts as unset so a set-but-empty variable (compose
 * interpolation, `Environment=` lines) never shadows a default.
 */
export function readProductEnv(
  env: Readonly<Record<string, string | undefined>>,
  suffix: string,
): string | undefined {
  const value = env[`${PRODUCT_ENV_PREFIX}_${suffix}`];
  if (value !== undefined && value !== "") return value;
  return undefined;
}

/** The canonical variable name for messages and docs, e.g. `CONCURRENT_LISTEN`. */
export function productEnvKey(suffix: string): string {
  return `${PRODUCT_ENV_PREFIX}_${suffix}`;
}

/** The variable names for each suffix, for launch-environment stripping. */
export function expandProductEnvKeys(suffixes: readonly string[]): string[] {
  return suffixes.map((suffix) => `${PRODUCT_ENV_PREFIX}_${suffix}`);
}
