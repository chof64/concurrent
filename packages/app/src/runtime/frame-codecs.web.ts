// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { FrameCodec } from "@chof64/concurrent-protocol/frame-transport";
import { createWebDeflateRawCodec } from "@chof64/concurrent-protocol/web-frame-codec";

let cached: readonly FrameCodec[] | null = null;

/** Browser / Electron host codecs via native Web CompressionStream("deflate-raw"). */
export function createAppFrameCodecs(): readonly FrameCodec[] {
  if (cached !== null) return cached;
  const deflate = createWebDeflateRawCodec();
  cached = deflate ? [deflate] : [];
  return cached;
}
