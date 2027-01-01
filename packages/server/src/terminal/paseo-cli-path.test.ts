// Modified in 2026 for Concurrent (@chof64/concurrent)
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolvePaseoCliBinDir, resolvePaseoCliExecutablePath } from "./paseo-cli-path.js";

const CONCURRENT_CLI = "CONCURRENT_CLI";

const savedEnv = { ...process.env };

afterEach(() => {
  if (savedEnv[CONCURRENT_CLI] === undefined) delete process.env[CONCURRENT_CLI];
  else process.env[CONCURRENT_CLI] = savedEnv[CONCURRENT_CLI];
  delete process.env.PASEO_CLI;
});

describe("resolvePaseoCliExecutablePath", () => {
  it("honors the Concurrent CLI override and ignores the Paseo spelling", () => {
    process.env[CONCURRENT_CLI] = "/tmp/concurrent-cli";
    process.env.PASEO_CLI = "/tmp/paseo-cli";

    expect(resolvePaseoCliExecutablePath()).toBe(resolve("/tmp/concurrent-cli"));
  });

  it("treats an empty override as unset", () => {
    process.env[CONCURRENT_CLI] = "";
    process.env.PASEO_CLI = "/tmp/paseo-cli";

    expect(resolvePaseoCliExecutablePath()).not.toBe(resolve("/tmp/paseo-cli"));
  });

  it("resolves the workspace CLI when no override is set", () => {
    delete process.env[CONCURRENT_CLI];

    const executable = resolvePaseoCliExecutablePath();
    expect(executable).not.toBeNull();
    expect(executable!).toMatch(/concurrent(\.cmd|\.exe)?$/);
    expect(resolvePaseoCliBinDir()).not.toBeNull();
  });
});
