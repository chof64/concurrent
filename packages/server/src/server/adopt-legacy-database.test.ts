import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { createTempDir, removeTempDir } from "../test-utils/temp-dir.js";
import { createTestLogger } from "../test-utils/test-logger.js";
import { adoptLegacyDatabase } from "./adopt-legacy-database.js";
import { SqliteWorkspaceRegistry } from "./sqlite-workspace-registry.js";
import { openTestWorkspaceDatabase } from "./test-utils/workspace-registry.js";
import { createPersistedWorkspaceRecord } from "./workspace-registry.js";
import { WorkspaceRegistryTable } from "./workspace-registry-table.js";

const logger = createTestLogger();
let homes: string[] = [];

afterEach(async () => {
  await Promise.all(homes.map((home) => removeTempDir(home)));
  homes = [];
});

async function makeHome(): Promise<string> {
  const home = await createTempDir("concurrent-adopt-db-");
  homes.push(home);
  return home;
}

describe("adoptLegacyDatabase", () => {
  test("copies paseo.db and its WAL sidecars to concurrent.db", async () => {
    const home = await makeHome();
    await writeFile(join(home, "paseo.db"), "database-bytes");
    await writeFile(join(home, "paseo.db-wal"), "wal-bytes");

    await expect(adoptLegacyDatabase(home, logger)).resolves.toBe(true);

    await expect(readFile(join(home, "concurrent.db"), "utf8")).resolves.toBe("database-bytes");
    await expect(readFile(join(home, "concurrent.db-wal"), "utf8")).resolves.toBe("wal-bytes");
  });

  test("does nothing when the home holds no paseo.db", async () => {
    const home = await makeHome();

    await expect(adoptLegacyDatabase(home, logger)).resolves.toBe(false);
  });

  test("does nothing when paseo.db is empty", async () => {
    const home = await makeHome();
    await writeFile(join(home, "paseo.db"), "");

    await expect(adoptLegacyDatabase(home, logger)).resolves.toBe(false);
  });

  test("leaves an existing concurrent.db alone", async () => {
    const home = await makeHome();
    await writeFile(join(home, "concurrent.db"), "current-bytes");
    await writeFile(join(home, "paseo.db"), "legacy-bytes");

    await expect(adoptLegacyDatabase(home, logger)).resolves.toBe(false);

    await expect(readFile(join(home, "concurrent.db"), "utf8")).resolves.toBe("current-bytes");
  });

  test("refuses to copy while a live Paseo daemon owns the home", async () => {
    const home = await makeHome();
    await writeFile(join(home, "paseo.db"), "database-bytes");
    await writeFile(
      join(home, "paseo.pid"),
      JSON.stringify({
        pid: process.pid,
        startedAt: new Date().toISOString(),
        hostname: "test-host",
        uid: process.getuid?.() ?? 0,
        listen: "127.0.0.1:6767",
      }),
    );

    await expect(adoptLegacyDatabase(home, logger)).rejects.toThrow(
      "A Paseo daemon is already running in this home",
    );
  });

  test("a Paseo-adopted home loads its workspaces instead of failing the import", async () => {
    const home = await makeHome();
    const workspaceId = "workspace-adopted";
    // A database as Paseo left it: workspaces imported, marker stamped.
    const legacy = openTestWorkspaceDatabase(join(home, "paseo.db"));
    try {
      new WorkspaceRegistryTable(legacy).importLegacy(
        [
          createPersistedWorkspaceRecord({
            workspaceId,
            projectId: null,
            cwd: join(home, "project"),
            kind: "directory",
            displayName: "Adopted",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }),
        ],
        { importedCount: 1, legacyFiles: "retired" },
      );
    } finally {
      legacy.close();
    }
    // The marker file as Paseo's retire step wrote it.
    await mkdir(join(home, "projects"), { recursive: true });
    await writeFile(
      join(home, "projects", "workspaces.v2.json.sqlite-migrated"),
      JSON.stringify({ migratedToSqlite: true, database: "paseo.db" }),
    );

    await expect(adoptLegacyDatabase(home, logger)).resolves.toBe(true);

    const database = openTestWorkspaceDatabase(join(home, "concurrent.db"));
    try {
      const registry = new SqliteWorkspaceRegistry({ database, paseoHome: home, logger });
      await registry.initialize();
      await expect(registry.listActive()).resolves.toMatchObject([{ workspaceId }]);
    } finally {
      database.close();
    }
  });

  test("the same Paseo-adopted home fails without adoption", async () => {
    const home = await makeHome();
    const legacy = openTestWorkspaceDatabase(join(home, "paseo.db"));
    try {
      new WorkspaceRegistryTable(legacy).importLegacy([], {
        importedCount: 0,
        legacyFiles: "retired",
      });
    } finally {
      legacy.close();
    }
    await mkdir(join(home, "projects"), { recursive: true });
    await writeFile(
      join(home, "projects", "workspaces.v2.json.sqlite-migrated"),
      JSON.stringify({ migratedToSqlite: true, database: "paseo.db" }),
    );

    const database = openTestWorkspaceDatabase(join(home, "concurrent.db"));
    try {
      const registry = new SqliteWorkspaceRegistry({ database, paseoHome: home, logger });
      await expect(registry.initialize()).rejects.toThrow("was already moved into concurrent.db");
    } finally {
      database.close();
    }
  });
});
