import { describe, expect, test } from "vitest";
import { expandProductEnvKeys, productEnvKey, readProductEnv } from "./product-env.js";

describe("readProductEnv", () => {
  test("prefers the CONCURRENT_* spelling over PASEO_*", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "/new", PASEO_HOME: "/old" }, "HOME")).toBe("/new");
  });

  test("falls back to the legacy PASEO_* spelling when unset", () => {
    expect(readProductEnv({ PASEO_HOME: "/old" }, "HOME")).toBe("/old");
    expect(readProductEnv({}, "HOME")).toBeUndefined();
  });

  test("treats an empty primary value as unset so it never shadows the legacy fallback", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "", PASEO_HOME: "/old" }, "HOME")).toBe("/old");
  });

  test("leaves whitespace-only primary values to the caller", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "  ", PASEO_HOME: "/old" }, "HOME")).toBe("  ");
  });
});

describe("productEnvKey", () => {
  test("builds the canonical variable name", () => {
    expect(productEnvKey("LISTEN")).toBe("CONCURRENT_LISTEN");
  });
});

describe("expandProductEnvKeys", () => {
  test("expands each suffix to both spellings", () => {
    expect(expandProductEnvKeys(["HOME", "LISTEN"])).toEqual([
      "CONCURRENT_HOME",
      "PASEO_HOME",
      "CONCURRENT_LISTEN",
      "PASEO_LISTEN",
    ]);
  });
});
