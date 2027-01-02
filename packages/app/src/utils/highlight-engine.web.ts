// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { HighlightEngine } from "./highlight-cache";

export async function loadHighlightEngine(): Promise<HighlightEngine> {
  const engine = await import("@chof64/concurrent-highlight");
  // A browser only compiles the WebAssembly engine asynchronously.
  await engine.ensureHighlightReady();
  return engine;
}
