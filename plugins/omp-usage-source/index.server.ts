// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { OmpUsageSource } from "./server/usage.js";

export default function contribute(server: PluginServerContext) {
  const source = new OmpUsageSource();
  server.registerUsageSource(source.registration());
  return () => {};
}
