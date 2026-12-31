// Modified in 2026 for Concurrent (@chof64/concurrent)
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";

import { resolvePaseoHome } from "./paseo-home.js";
describe("resolvePaseoHome", () => {
  test.each([
    ["unset", {}],
    ["empty", { CONCURRENT_HOME: "" }],
    ["whitespace", { CONCURRENT_HOME: " \t\n " }],
    ["legacy empty", { PASEO_HOME: "" }],
    ["legacy whitespace", { PASEO_HOME: " \t\n " }],
  ])("uses the default home when the home variables are %s", (_label, env) => {
    expect(resolvePaseoHome(env)).toBe(path.join(homedir(), ".concurrent"));
  });

  test("prefers CONCURRENT_HOME over the legacy PASEO_HOME fallback", () => {
    expect(resolvePaseoHome({ CONCURRENT_HOME: "/tmp/concurrent", PASEO_HOME: "/tmp/paseo" })).toBe(
      path.resolve("/tmp/concurrent"),
    );
    expect(resolvePaseoHome({ PASEO_HOME: "/tmp/paseo" })).toBe(path.resolve("/tmp/paseo"));
  });

  test("falls back to PASEO_HOME when CONCURRENT_HOME is empty", () => {
    expect(resolvePaseoHome({ CONCURRENT_HOME: "", PASEO_HOME: "/tmp/paseo" })).toBe(
      path.resolve("/tmp/paseo"),
    );
  });

  test("resolves an explicit relative CONCURRENT_HOME against the working directory", () => {
    expect(resolvePaseoHome({ CONCURRENT_HOME: "." })).toBe(process.cwd());
  });

  test("resolves CONCURRENT_HOME without creating it", () => {
    const parent = mkdtempSync(path.join(tmpdir(), "concurrent-home-parent-"));
    const concurrentHome = path.join(parent, "home");
    try {
      expect(resolvePaseoHome({ CONCURRENT_HOME: concurrentHome })).toBe(concurrentHome);
      expect(existsSync(concurrentHome)).toBe(false);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
