// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { resolveTouchTiming } from "./touch-timing";

describe("touch timing per target", () => {
  it("enables touch timing and haptics only on mobile touch platforms, not on web or Electron", () => {
    expect(resolveTouchTiming({ isNative: true })).toEqual({
      supportsTouchHaptics: true,
      usesTouchLongPressHold: true,
      commitsPressOnPointerDown: false,
    });
    expect(resolveTouchTiming({ isNative: false })).toEqual({
      supportsTouchHaptics: false,
      usesTouchLongPressHold: false,
      commitsPressOnPointerDown: true,
    });
  });
});
