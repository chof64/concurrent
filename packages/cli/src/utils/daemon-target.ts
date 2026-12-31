// Modified in 2026 for Concurrent (@chof64/concurrent)
import { parseHostTarget } from "@getpaseo/protocol/host-target";
import { readProductEnv, resolvePaseoHome } from "@getpaseo/server/daemon-files";

export type DaemonTarget = { kind: "instance"; home: string } | { kind: "endpoint"; host: string };

function targetHome(env: NodeJS.ProcessEnv): string | undefined {
  return readProductEnv(env, "HOME");
}

function targetHost(env: NodeJS.ProcessEnv): string | undefined {
  return readProductEnv(env, "HOST");
}

export function selectDaemonTarget(
  options: { home?: string; host?: string },
  env: NodeJS.ProcessEnv = process.env,
  localOnly = false,
): DaemonTarget {
  for (const key of ["home", "host"] as const) {
    if (options[key] !== undefined && !options[key]!.trim())
      throw { code: "TARGET_INVALID", message: `--${key} requires a non-empty value.` };
  }
  if (options.home !== undefined && options.host !== undefined)
    throw { code: "TARGET_AMBIGUOUS", message: "Choose either --home or --host, not both." };
  if (localOnly) {
    if (options.host !== undefined)
      throw {
        code: "LOCAL_OPERATION",
        message: "This is a local operation; use --home. --host is not supported.",
      };
    return {
      kind: "instance",
      home: resolvePaseoHome({ CONCURRENT_HOME: options.home ?? targetHome(env) }),
    };
  }
  if (options.home !== undefined)
    return { kind: "instance", home: resolvePaseoHome({ CONCURRENT_HOME: options.home }) };
  if (options.host !== undefined) return { kind: "endpoint", host: options.host };
  if (targetHome(env) && targetHost(env)) {
    const homeKeys = ["CONCURRENT_HOME", "PASEO_HOME"].filter((key) => env[key]);
    const hostKeys = ["CONCURRENT_HOST", "PASEO_HOST"].filter((key) => env[key]);
    throw {
      code: "TARGET_AMBIGUOUS",
      message: `${homeKeys.join("/")} and ${hostKeys.join("/")} are both set. Choose --home or --host explicitly.`,
    };
  }
  if (targetHost(env)) return { kind: "endpoint", host: targetHost(env)! };
  return { kind: "instance", home: resolvePaseoHome({ CONCURRENT_HOME: targetHome(env) }) };
}

export function describeDaemonTarget(target: DaemonTarget): string {
  if (target.kind === "instance") return `home ${target.home}`;
  try {
    const input = target.host.trim();
    const parsed = parseHostTarget(input);
    // Discovery descriptions are display text; command hints must preserve the address syntax.
    if (parsed.kind === "ssh" || (!parsed.offer && !parsed.socketPath && input.includes("://"))) {
      const url = new URL(input);
      if (decodeURIComponent(url.username).includes(":")) url.username = "REDACTED";
      for (const key of new Set(url.searchParams.keys())) {
        const routingOption =
          (parsed.kind === "ssh" && key === "daemonPort") ||
          (key === "ssl" &&
            url.searchParams.getAll(key).every((value) => value === "true" || value === "false"));
        if (!routingOption) url.searchParams.set(key, "REDACTED");
      }
      return url.toString();
    }
    // Pairing offers must always use safe display text, including prefix-free fragments.
    return parsed.kind === "socket" && !parsed.offer && !input.includes("://")
      ? input
      : parsed.description;
  } catch {
    return "<invalid endpoint>";
  }
}
