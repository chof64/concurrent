// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { parseAppLanguage, resolveSupportedLocale } from "./locales";

describe("parseAppLanguage", () => {
  it("accepts system and English", () => {
    expect(["system", "en"].map(parseAppLanguage)).toEqual(["system", "en"]);
  });

  it("returns null for unknown values", () => {
    expect(parseAppLanguage("de")).toBeNull();
    expect(parseAppLanguage(null)).toBeNull();
  });
});

describe("resolveSupportedLocale", () => {
  it("resolves every language preference to English", () => {
    expect(resolveSupportedLocale("en", ["zh-CN"])).toBe("en");
    expect(resolveSupportedLocale("system", ["en-US"])).toBe("en");
    expect(resolveSupportedLocale("system", ["ja-JP"])).toBe("en");
    expect(resolveSupportedLocale("system", [])).toBe("en");
  });
});
