// Modified in 2027 for Concurrent (@chof64/concurrent)
import { basename, dirname, join } from "node:path";
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";

export default function contribute(server: PluginServerContext) {
  return server.addHook("worktree.create.before", async ({ request }) => ({
    ...request,
    path: join(
      dirname(request.sourceCheckout),
      `${basename(request.sourceCheckout)}.${request.branch.replaceAll("/", "-")}`,
    ),
  }));
}
