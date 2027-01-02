// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defineRpc } from "@chof64/concurrent-plugin";
import { z } from "zod";

export const incrementRpc = defineRpc({
  name: "increment",
  input: z.object({ value: z.number() }),
  output: z.object({ value: z.number(), handledBy: z.string() }),
});
