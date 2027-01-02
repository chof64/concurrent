// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { createDirectExampleProvider } from "./server/provider";

export default function contribute(server: PluginServerContext) {
  server.registerProvider(createDirectExampleProvider());
  return () => {};
}
