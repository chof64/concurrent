// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { RpcInput } from "@chof64/concurrent-plugin";
import { incrementRpc } from "../shared/increment";

export function increment(input: RpcInput<typeof incrementRpc>) {
  return {
    value: input.value + 1,
    handledBy: "plugin subprocess",
  };
}
