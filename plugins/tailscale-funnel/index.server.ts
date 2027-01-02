// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { createTailscaleFunnelProvider } from "./server/tailscale.js";

export default function contribute(server: PluginServerContext) {
  return server.registerTunnelProvider(createTailscaleFunnelProvider());
}
