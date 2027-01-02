// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defineSettings } from "@chof64/concurrent-plugin";
import { z } from "zod";
export const folders = defineSettings({
  id: "folders",
  scope: "device",
  version: 1,
  schema: z.object({ collapsed: z.array(z.string()).default([]) }),
});
