import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { createGrokProvider } from "./server/provider.js";
import { createGrokUsageSource } from "./server/usage-source.js";

export default function contribute(server: PluginServerContext) {
  server.registerUsageSource(createGrokUsageSource());
  server.registerProvider(createGrokProvider());
  return () => {};
}
