// Modified in 2027 for Concurrent (@chof64/concurrent)
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolvePaseoCliBinDir, resolvePaseoCliExecutablePath } from "./paseo-cli-path.js";

const CONCURRENT_CLI = "CONCURRENT_CLI";
const savedEnv = { ...process.env };

afterEach(() => {
  if (savedEnv[CONCURRENT_CLI] === undefined) delete process.env[CONCURRENT_CLI];
  else process.env[CONCURRENT_CLI] = savedEnv[CONCURRENT_CLI];
  delete process.env.PASEO_CLI;
});

describe("paseo-cli-path", () => {
  it("resolves executable and bin dir from CONCURRENT_CLI and ignores PASEO_CLI", () => {
    const cliPath = path.join(path.sep, "opt", "concurrent", "bin", "concurrent");
    process.env[CONCURRENT_CLI] = `  ${cliPath}  `;
    process.env.PASEO_CLI = "/tmp/paseo-cli";

    expect(resolvePaseoCliExecutablePath()).toBe(path.resolve(cliPath));
    expect(resolvePaseoCliBinDir()).toBe(path.dirname(path.resolve(cliPath)));
  });

  it("returns null when CONCURRENT_CLI is unset or blank without resolving @chof64/concurrent-cli", () => {
    delete process.env[CONCURRENT_CLI];
    process.env.PASEO_CLI = "/tmp/paseo-cli";
    expect(resolvePaseoCliExecutablePath()).toBeNull();
    expect(resolvePaseoCliBinDir()).toBeNull();

    process.env[CONCURRENT_CLI] = "   ";
    expect(resolvePaseoCliExecutablePath()).toBeNull();
    expect(resolvePaseoCliBinDir()).toBeNull();
  });
});
