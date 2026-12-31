// Published upstream Paseo daemons hide non-legacy providers (including `mock`) from
// clients advertising appVersion < 0.1.45, which rejects Concurrent's reset 0.0.1 version.
// Daemons at 0.8.0+ accept the client's `all_providers` flag instead, but pre-0.8.0 daemons
// ignore that flag, so tests talking to old published daemons advertise this compat version.
export const PUBLISHED_PASEO_COMPAT_APP_VERSION = "0.23.1";

/** Rewrites the appVersion of a `hello` websocket frame; passes anything else through. */
export function rewriteHelloAppVersion(frame: string | Buffer): string | Buffer {
  if (typeof frame !== "string") return frame;
  try {
    const parsed = JSON.parse(frame) as Record<string, unknown>;
    if (parsed.type === "hello") {
      return JSON.stringify({ ...parsed, appVersion: PUBLISHED_PASEO_COMPAT_APP_VERSION });
    }
  } catch {
    // Pass non-JSON frames through untouched.
  }
  return frame;
}
