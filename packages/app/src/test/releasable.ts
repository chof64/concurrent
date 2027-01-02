// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { OwnedSubscription } from "@chof64/concurrent-client";

/** The `release` and `closed` of a fake subscription: teardown runs once, then `closed` settles. */
export function releasable(
  teardown: () => void = () => {},
): Pick<OwnedSubscription<unknown>, "release" | "closed"> {
  let settleClosed!: () => void;
  const closed = new Promise<void>((resolve) => {
    settleClosed = resolve;
  });
  let released = false;
  return {
    closed,
    async release() {
      if (released) return;
      released = true;
      teardown();
      settleClosed();
    },
  };
}
