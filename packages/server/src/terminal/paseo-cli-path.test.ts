// Modified in 2026 for Concurrent (@chof64/concurrent)
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolvePaseoCliBinDir, resolvePaseoCliExecutablePath } from "./paseo-cli-path.js";

const CONCURRENT_CLI = "CONCURRENT_CLI";
const PASEO_CLI = "PASEO_CLI";

const savedEnv = { ...process.env };

afterEach(() => {
  for (const key of [CONCURRENT_CLI, PASEO_CLI]) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("resolvePaseoCliExecutablePath", () => {
  it("prefers the Concurrent spelling of the CLI override", () => {
    process.env[CONCURRENT_CLI] = "/tmp/concurrent-cli";
    process.env[PASEO_CLI] = "/tmp/paseo-cli";

    expect(resolvePaseoCliExecutablePath()).toBe(resolve("/tmp/concurrent-cli"));
  });

  it("falls back to the Paseo spelling, treating an empty primary as unset", () => {
    process.env[CONCURRENT_CLI] = "";
    process.env[PASEO_CLI] = "/tmp/paseo-cli";

    expect(resolvePaseoCliExecutablePath()).toBe(resolve("/tmp/paseo-cli"));
  });

  it("resolves the workspace CLI when no override is set", () => {
    delete process.env[CONCURRENT_CLI];
    delete process.env[PASEO_CLI];

    const executable = resolvePaseoCliExecutablePath();
    expect(executable).not.toBeNull();
    expect(executable!).toMatch(/(concurrent|paseo)(\.cmd|\.exe)?$/);
    expect(resolvePaseoCliBinDir()).not.toBeNull();
  });
});
