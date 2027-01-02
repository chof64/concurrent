// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { copyWorktreeIncludes } from "./server/copy.js";

export default function contribute(server: PluginServerContext) {
  return server.addHook("worktree.create.after", async ({ worktree }) => {
    if (worktree.untrusted) return;
    await copyWorktreeIncludes(worktree.path, worktree.sourceCheckout);
  });
}
