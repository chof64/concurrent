// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { DaemonClient } from "@chof64/concurrent-client/internal/daemon-client";

/** Stops a terminal on its host. Throws when the host does not stop it. */
export async function killTerminal(
  client: Pick<DaemonClient, "killTerminal">,
  terminalId: string,
): Promise<void> {
  const { success } = await client.killTerminal(terminalId);
  if (!success) {
    throw new Error("Unable to close terminal");
  }
}
