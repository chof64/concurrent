import { copyFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { Logger } from "pino";
import { assertNoLiveLegacyPidLock } from "./pid-lock.js";

/** SQLite files that make up one database: the file itself plus its WAL sidecars. */
const DATABASE_SUFFIXES = ["", "-wal", "-shm"] as const;

/**
 * Adopt a Paseo database when this home has none of its own yet. A home adopted from Paseo
 * (`CONCURRENT_HOME=$HOME/.paseo`, or a copy of it) holds `paseo.db` but no `concurrent.db`;
 * copying it over keeps every workspace, timeline, and setting, and the copied import markers
 * stop the legacy importers from re-running against already-migrated files. Returns whether
 * anything was adopted. Refuses when a live Paseo daemon still owns the home, so its database
 * is never copied mid-write.
 */
export async function adoptLegacyDatabase(home: string, logger: Logger): Promise<boolean> {
  const target = join(home, "concurrent.db");
  if (await isNonEmptyFile(target)) return false;
  const source = join(home, "paseo.db");
  if (!(await isNonEmptyFile(source))) return false;
  await assertNoLiveLegacyPidLock(home);
  for (const suffix of DATABASE_SUFFIXES) {
    if (!(await isNonEmptyFile(`${source}${suffix}`))) continue;
    await copyFile(`${source}${suffix}`, `${target}${suffix}`);
  }
  logger.info({ from: source, to: target }, "Adopted the existing Paseo database");
  return true;
}

async function isNonEmptyFile(filePath: string): Promise<boolean> {
  const info = await stat(filePath).catch(() => null);
  return info !== null && info.isFile() && info.size > 0;
}
