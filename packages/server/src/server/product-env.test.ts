// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, test } from "vitest";
import { expandProductEnvKeys, productEnvKey, readProductEnv } from "./product-env.js";

describe("readProductEnv", () => {
  test("reads the CONCURRENT_* spelling", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "/new" }, "HOME")).toBe("/new");
    expect(readProductEnv({}, "HOME")).toBeUndefined();
  });

  test("ignores the Paseo PASEO_* spelling", () => {
    expect(readProductEnv({ PASEO_HOME: "/old" }, "HOME")).toBeUndefined();
    expect(readProductEnv({ CONCURRENT_HOME: "/new", PASEO_HOME: "/old" }, "HOME")).toBe("/new");
  });

  test("treats an empty value as unset so it never shadows a default", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "" }, "HOME")).toBeUndefined();
  });

  test("leaves whitespace-only values to the caller", () => {
    expect(readProductEnv({ CONCURRENT_HOME: "  " }, "HOME")).toBe("  ");
  });
});

describe("productEnvKey", () => {
  test("builds the canonical variable name", () => {
    expect(productEnvKey("LISTEN")).toBe("CONCURRENT_LISTEN");
  });
});

describe("expandProductEnvKeys", () => {
  test("expands each suffix to its variable name", () => {
    expect(expandProductEnvKeys(["HOME", "LISTEN"])).toEqual([
      "CONCURRENT_HOME",
      "CONCURRENT_LISTEN",
    ]);
  });
});
