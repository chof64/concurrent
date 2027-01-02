// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { registerSource } from "./server/source.js";
export default function contribute(server: PluginServerContext) {
  registerSource(server);
  return () => {};
}
