// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { listFindings, readOutline } from "./server/files";
import { findingsRpc, outlineRpc } from "./shared/files";

export default function contribute(server: PluginServerContext) {
  server.handle(findingsRpc, listFindings);
  server.handle(outlineRpc, readOutline);
  return () => {};
}
