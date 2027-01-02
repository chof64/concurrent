// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { Usage } from "./server/usage.js";
import { createAntigravityProvider } from "./server/provider.js";

export default function contribute(server: PluginServerContext) {
  const usage = new Usage();
  server.registerUsageSource(usage.registration());
  server.registerProvider(createAntigravityProvider());
  return () => {};
}
