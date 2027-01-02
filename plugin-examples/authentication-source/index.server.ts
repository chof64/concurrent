// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { createLoginOnlySource, createSyntheticSource } from "./server/source";
export default function contribute(server: PluginServerContext) {
  server.registerAuthenticationSource(createSyntheticSource());
  server.registerAuthenticationSource(createLoginOnlySource());
  return () => {};
}
