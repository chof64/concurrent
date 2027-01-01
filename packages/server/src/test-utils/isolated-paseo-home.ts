// Modified in 2026 for Concurrent (@chof64/concurrent)
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll } from "vitest";

export function isolatePaseoHome(): void {
  let previousHome: string | undefined;
  let home: string | undefined;

  beforeAll(async () => {
    previousHome = process.env.CONCURRENT_HOME;
    home = await mkdtemp(path.join(tmpdir(), "paseo-test-home-"));
    process.env.CONCURRENT_HOME = home;
  });

  afterAll(async () => {
    if (previousHome === undefined) {
      delete process.env.CONCURRENT_HOME;
    } else {
      process.env.CONCURRENT_HOME = previousHome;
    }
    if (home) {
      await rm(home, { recursive: true, force: true, maxRetries: 3 });
    }
  });
}
