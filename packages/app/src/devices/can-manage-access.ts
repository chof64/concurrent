// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { DaemonPermission } from "@chof64/concurrent-protocol/daemon-permissions";

/** Hosts that omit permissions predate them and grant the connected owner everything. */
export function canManageAccess(permissions: readonly DaemonPermission[] | undefined): boolean {
  return permissions === undefined || permissions.includes("access.manage");
}

/** The same default for the daemon's own settings: Tailscale, relay. */
export function canManageDaemon(permissions: readonly DaemonPermission[] | undefined): boolean {
  return permissions === undefined || permissions.includes("daemon.manage");
}
