// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { registerConsumer } from "./server/consumer";
export default function contribute(server: PluginServerContext) {
  return registerConsumer(server);
}
