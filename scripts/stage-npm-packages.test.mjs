// Modified in 2027 for Concurrent (@chof64/concurrent)
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { prepareStagedManifest, stageNpmPackages, STAGED_PACKAGES } from "./stage-npm-packages.mjs";

test("pins internal deps, strips prepack, sets repo, and exposes concurrent bin on CLI", () => {
  const staged = prepareStagedManifest(
    {
      name: "@chof64/concurrent-cli",
      version: "0.23.1",
      bin: { concurrent: "bin/concurrent" },
      scripts: { prepack: "npm run build:clean", test: "vitest" },
      dependencies: {
        "@chof64/concurrent-server": "0.23.1",
        "@chof64/concurrent-client": "0.23.1",
        chalk: "5.6.2",
      },
    },
    {
      dir: "packages/cli",
      name: "@chof64/concurrent-cli",
      version: "0.24.0",
      repoUrl: "git+https://github.com/chof64/concurrent.git",
    },
  );

  assert.equal(staged.name, "@chof64/concurrent-cli");
  assert.equal(staged.version, "0.24.0");
  assert.deepEqual(staged.bin, { concurrent: "bin/concurrent" });
  assert.equal(staged.scripts.prepack, undefined);
  assert.deepEqual(staged.dependencies, {
    "@chof64/concurrent-server": "0.24.0",
    "@chof64/concurrent-client": "0.24.0",
    chalk: "5.6.2",
  });
  assert.deepEqual(staged.repository, {
    type: "git",
    url: "git+https://github.com/chof64/concurrent.git",
    directory: "packages/cli",
  });
});

test("stages packages, drops sourcemaps, packs NOTICE, and writes manifest.json", () => {
  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "concurrent-stage-fixture-"));
  const outDir = path.join(fixtureRoot, "staged");
  try {
    writeFileSync(path.join(fixtureRoot, "package.json"), JSON.stringify({ version: "0.23.2" }));
    writeFileSync(path.join(fixtureRoot, "LICENSE"), "Apache-2.0\n");
    writeFileSync(path.join(fixtureRoot, "NOTICE"), "Concurrent\n");

    for (const pkg of STAGED_PACKAGES) {
      const pkgRoot = path.join(fixtureRoot, pkg.dir);
      mkdirSync(pkgRoot, { recursive: true });
      writeFileSync(
        path.join(pkgRoot, "package.json"),
        JSON.stringify({
          name: pkg.name,
          version: "0.23.1",
          license: "Apache-2.0",
          files: ["dist"],
          dependencies: pkg.slug === "cli" ? { "@chof64/concurrent-server": "0.23.1" } : {},
        }),
      );
      for (const entry of pkg.copyEntries) {
        if (entry === "README.md" || entry === ".env.example") continue;
        const target = path.join(pkgRoot, entry);
        mkdirSync(target, { recursive: true });
        writeFileSync(
          path.join(target, "index.js"),
          'export const ref = "@chof64/concurrent-server";\n',
        );
        writeFileSync(path.join(target, "index.js.map"), "{}");
      }
      if (pkg.slug === "cli") {
        writeFileSync(path.join(pkgRoot, "bin", "concurrent"), "#!/usr/bin/env node\n");
      }
      if (pkg.slug === "server") {
        mkdirSync(path.join(pkgRoot, "dist/server/web-ui"), { recursive: true });
        writeFileSync(path.join(pkgRoot, "dist/server/web-ui/index.html"), "<html>ok</html>");
      }
    }

    const result = stageNpmPackages({
      repoRoot: fixtureRoot,
      outDir,
      version: "0.23.2",
      requireWebUi: true,
    });

    assert.equal(result.packages.length, 7);
    assert.equal(result.packages[0].name, "@chof64/concurrent-highlight");
    assert.equal(result.packages.at(-1).name, "@chof64/concurrent-cli");

    const cliJs = readFileSync(path.join(outDir, "cli/dist/index.js"), "utf8");
    assert.equal(cliJs, 'export const ref = "@chof64/concurrent-server";\n');
    assert.equal(existsSync(path.join(outDir, "cli/dist/index.js.map")), false);
    assert.equal(existsSync(path.join(outDir, "cli", "bin", "concurrent")), true);

    for (const pkg of STAGED_PACKAGES) {
      assert.equal(readFileSync(path.join(outDir, pkg.slug, "NOTICE"), "utf8"), "Concurrent\n");
      const stagedPkg = JSON.parse(
        readFileSync(path.join(outDir, pkg.slug, "package.json"), "utf8"),
      );
      assert.ok(stagedPkg.files.includes("NOTICE"), `${pkg.name} should pack NOTICE`);
    }

    const webUiHtml = readFileSync(
      path.join(outDir, "server/dist/server/web-ui/index.html"),
      "utf8",
    );
    assert.equal(webUiHtml, "<html>ok</html>");
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test("refuses to wipe the repo root or a parent directory as outDir", () => {
  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "concurrent-stage-guard-"));
  const nestedRepo = path.join(fixtureRoot, "repo");
  mkdirSync(nestedRepo, { recursive: true });
  writeFileSync(path.join(nestedRepo, "package.json"), JSON.stringify({ version: "0.23.2" }));
  try {
    assert.throws(
      () => stageNpmPackages({ repoRoot: nestedRepo, outDir: nestedRepo, version: "0.23.2" }),
      /Refusing to wipe staging directory/,
    );
    assert.throws(
      () => stageNpmPackages({ repoRoot: nestedRepo, outDir: fixtureRoot, version: "0.23.2" }),
      /Refusing to wipe staging directory/,
    );
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
