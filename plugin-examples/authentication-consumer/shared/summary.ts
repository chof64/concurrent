// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defineRpc } from "@chof64/concurrent-plugin";
import { z } from "zod";
export const summary = defineRpc({
  name: "authentication.summary",
  input: z.object({ forceRefresh: z.boolean().optional() }),
  output: z.object({ status: z.string(), greeting: z.string().optional(), changes: z.number() }),
});
