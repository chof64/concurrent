// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defineRpc } from "@chof64/concurrent-plugin";
import type { PluginServerContext } from "@chof64/concurrent-plugin/server";
import { z } from "zod";

const state = defineRpc({
  name: "state",
  input: z.object({}),
  output: z.object({ workspaces: z.number() }),
});

export default function contribute(server: PluginServerContext) {
  let workspaces = 0;
  server.handle(state, () => ({ workspaces }));
  server.on("workspace.created", () => {
    workspaces += 1;
  });
  return () => {};
}
