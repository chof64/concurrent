// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, test } from "vitest";
import {
  DESKTOP_SPLASH_LOGO_SIZE,
  MOBILE_SPLASH_LOGO_SIZE,
  SPLASH_SHIMMER_DURATION_MS,
  SPLASH_SHIMMER_PEAK_WIDTH,
  buildWebSplashShimmerGradient,
} from "./shimmer";

describe("startup splash logo shimmer", () => {
  test("matches desktop and mobile splash dimensions and cycle duration", () => {
    expect(DESKTOP_SPLASH_LOGO_SIZE).toBe(96);
    expect(MOBILE_SPLASH_LOGO_SIZE).toBe(182);
    expect(SPLASH_SHIMMER_PEAK_WIDTH).toBe(120);
    expect(SPLASH_SHIMMER_DURATION_MS).toBe(1800);
  });

  test("formats valid linear-gradient CSS for theme hex colors and rejects invalid colors", () => {
    for (const foreground of ["#fafafa", "#1a1a1e", "#dad7cb", "#1a1a1eff"]) {
      expect(buildWebSplashShimmerGradient(foreground)).toMatch(/^linear-gradient\(90deg, .+\)$/);
    }

    expect(() => buildWebSplashShimmerGradient("currentColor")).toThrow();
  });
});
