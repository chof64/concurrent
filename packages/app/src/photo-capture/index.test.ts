// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import * as defaultCapture from "./index";
import * as webCapture from "./index.web";

describe("photo capture support", () => {
  it("is off on web, which has no system camera", () => {
    expect(defaultCapture.supportsPhotoCapture).toBe(false);
    expect(webCapture.supportsPhotoCapture).toBe(false);
  });
});
