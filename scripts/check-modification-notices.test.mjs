import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import {
  checkHeaderText,
  compileNoticeCoverage,
  isNoticeCovered,
  parseNameStatus,
  parseNoticeCoverage,
  runCheck,
  suggestFix,
} from "./check-modification-notices.mjs";

const YEAR = 2027;
const MARKER = `Modified in ${YEAR} for Concurrent (@chof64/concurrent)`;

test("accepts a current-year header on line 1 in each comment style", () => {
  for (const line of [
    `// ${MARKER}`,
    `# ${MARKER}`,
    `REM ${MARKER}`,
    `<!-- ${MARKER} -->`,
    `   // ${MARKER}   `,
  ]) {
    assert.deepEqual(checkHeaderText(`${line}\ncode();\n`, YEAR), {
      status: "ok",
      years: [String(YEAR)],
    });
  }
});

test("accepts a header on line 2 after a shebang or directive", () => {
  for (const first of [
    "#!/usr/bin/env node",
    '"use strict";',
    "// @vitest-environment node",
    "<!doctype html>",
    "@echo off",
    "# syntax=docker/dockerfile:1",
  ]) {
    assert.equal(checkHeaderText(`${first}\n// ${MARKER}\n`, YEAR).status, "ok", first);
  }
});

test("rejects headers below line 2", () => {
  assert.deepEqual(checkHeaderText(`line one\nline two\n// ${MARKER}\n`, YEAR), {
    status: "missing",
    years: [],
  });
});

test("reports a stale year and accepts ranges containing the current year", () => {
  assert.deepEqual(
    checkHeaderText("// Modified in 2026 for Concurrent (@chof64/concurrent)\n", YEAR),
    { status: "stale", years: ["2026"] },
  );
  for (const years of ["2026-2027", "2026, 2027", "2024, 2026-2027"]) {
    const line = `// Modified in ${years} for Concurrent (@chof64/concurrent)`;
    assert.equal(checkHeaderText(`${line}\n`, YEAR).status, "ok", line);
  }
});

test("ignores lookalike text without the full marker", () => {
  for (const line of [
    `.option("--input <json>", "Modified input parameters (JSON)"),`,
    `// Modified in ${YEAR}`,
    `// modified in ${YEAR} for Concurrent (@chof64/concurrent)`,
    `// Modified for Concurrent (@chof64/concurrent)`,
    `// Modified in ${YEAR} for Concurrent (@someone-else/fork)`,
  ]) {
    assert.deepEqual(checkHeaderText(`${line}\n`, YEAR), { status: "missing", years: [] }, line);
  }
});

test("handles CRLF line endings and a byte-order mark", () => {
  assert.equal(checkHeaderText(`// ${MARKER}\r\ncode();\r\n`, YEAR).status, "ok");
  assert.equal(checkHeaderText(`\uFEFF// ${MARKER}\n`, YEAR).status, "ok");
});

test("parseNameStatus reads NUL-separated status records", () => {
  const output = [
    "M",
    "a.js",
    "A",
    "b.js",
    "R100",
    "old.js",
    "new.js",
    "C075",
    "src.js",
    "copy.js",
    "",
  ].join("\0");
  assert.deepEqual(parseNameStatus(output), [
    { status: "M", oldPath: null, path: "a.js" },
    { status: "A", oldPath: null, path: "b.js" },
    { status: "R", oldPath: "old.js", path: "new.js" },
    { status: "C", oldPath: "src.js", path: "copy.js" },
  ]);
  assert.deepEqual(parseNameStatus(""), []);
});

const NOTICE_EXCERPT = `Some Fork
https://example.test/fork

Modified Files Without Inline Comment Support
---------------------------------------------
- package-lock.json
- concurrent.json (renamed from upstream paseo.json; env renamed)
- plugins/*/paseo-plugin.json and plugin-examples/*/paseo-plugin.json (58 manifests;
  lowered to the fork baseline >=0.0.1)
- packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.android.ad and
  native-terminal-selection-panels.ios.ad (agent-device DSL)
- packages/server/fixtures/
  background.json, foreground.json
`;

test("parseNoticeCoverage expands globs, continuations, and directory prefixes", () => {
  assert.deepEqual(parseNoticeCoverage(NOTICE_EXCERPT), [
    "package-lock.json",
    "concurrent.json",
    "plugins/*/paseo-plugin.json",
    "plugin-examples/*/paseo-plugin.json",
    "packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.android.ad",
    "packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.ios.ad",
    "packages/server/fixtures/background.json",
    "packages/server/fixtures/foreground.json",
  ]);
  assert.deepEqual(parseNoticeCoverage("no coverage heading here\n- a.json\n"), []);
});

test("isNoticeCovered matches exact paths and single-segment globs", () => {
  const coverage = compileNoticeCoverage(parseNoticeCoverage(NOTICE_EXCERPT));
  for (const covered of [
    "package-lock.json",
    "concurrent.json",
    "plugins/my-plugin/paseo-plugin.json",
    "plugin-examples/demo/paseo-plugin.json",
    "packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.ios.ad",
    "packages/server/fixtures/background.json",
  ]) {
    assert.equal(isNoticeCovered(coverage, covered), true, covered);
  }
  for (const uncovered of [
    "packages/app/package-lock.json",
    "plugins/nested/deep/paseo-plugin.json",
    "packages/server/fixtures/other.json",
    "packages/server/src/index.ts",
  ]) {
    assert.equal(isNoticeCovered(coverage, uncovered), false, uncovered);
  }
});

test("the NOTICE parser covers the repository's listed files", async () => {
  const noticeText = await readFile(new URL("../NOTICE", import.meta.url), "utf8");
  const coverage = compileNoticeCoverage(parseNoticeCoverage(noticeText));
  for (const covered of [
    "package.json",
    "package-lock.json",
    "concurrent.json",
    "paseo.json",
    "packages/app/eas.json",
    "packages/app/package.json",
    "packages/website/src/i18n/resources/en.json",
    "plugins/my-plugin/paseo-plugin.json",
    "plugin-examples/demo/paseo-plugin.json",
    "packages/app/e2e/support/fixtures/recording/paseo-plugin.json",
    "packages/server/src/server/plugins/test-fixtures/demo/paseo-plugin.json",
    "packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.android.ad",
    "packages/app/e2e/mobile/agent-device/native-terminal-selection-panels.ios.ad",
    "packages/server/src/server/agent/providers/pi/extensions/edxeth-pi-subagents/fixtures/background.json",
    "fastlane/metadata/android/en-US/full_description.txt",
  ]) {
    assert.equal(isNoticeCovered(coverage, covered), true, covered);
  }
  assert.equal(isNoticeCovered(coverage, "packages/server/src/index.ts"), false);
});

test("suggestFix routes comment-less formats to NOTICE and shows a header example otherwise", () => {
  assert.match(suggestFix("packages/app/eas.json", YEAR), /NOTICE/);
  assert.match(suggestFix("notes.txt", YEAR), /NOTICE/);
  assert.match(suggestFix("LICENSE", YEAR), /NOTICE/);
  assert.match(
    suggestFix("src/index.ts", YEAR),
    /\/\/ Modified in 2027 for Concurrent \(@chof64\/concurrent\)/,
  );
  assert.match(suggestFix("scripts/deploy.sh", YEAR), /# Modified in 2027/);
  assert.match(suggestFix(".github/workflows/ci.yml", YEAR), /# Modified in 2027/);
  assert.match(suggestFix("Dockerfile", YEAR), /# Modified in 2027/);
  assert.match(suggestFix("docs/guide.md", YEAR), /<!-- Modified in 2027/);
  assert.match(suggestFix("scripts/run.bat", YEAR), /REM Modified in 2027/);
  assert.match(suggestFix("weird.xyz", YEAR), /comment syntax/);
});

async function withGitRepo(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "modification-notices-"));
  try {
    const git = (args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" });
    git(["-c", "init.defaultBranch=main", "init"]);
    git(["config", "user.email", "test@example.com"]);
    git(["config", "user.name", "Test"]);
    git(["config", "commit.gpgsign", "false"]);
    await fn(dir, git);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("runCheck flags missing and stale headers while skipping new and NOTICE-listed files", async () => {
  await withGitRepo(async (dir, git) => {
    const header2026 = "// Modified in 2026 for Concurrent (@chof64/concurrent)\n";
    const body = ["alpha", "bravo", "charlie", "delta", "echo"]
      .map((word) => `console.log("${word}");\n`)
      .join("");
    await writeFile(
      dir + "/NOTICE",
      "Test NOTICE\n\nModified Files Without Inline Comment Support\n---\n- data.json\n",
    );
    await writeFile(dir + "/upstream.js", `${header2026}${body}`);
    await writeFile(dir + "/data.json", "{}\n");
    await writeFile(dir + "/notes.txt", "hello\n");
    git(["add", "-A"]);
    git(["commit", "-m", "base"]);
    const base = git(["rev-parse", "HEAD"]).trim();

    await writeFile(dir + "/upstream.js", `${header2026}${body}console.log("changed");\n`);
    await writeFile(dir + "/data.json", '{"a":1}\n');
    await writeFile(dir + "/notes.txt", "hello world\n");
    await writeFile(dir + "/new.js", "console.log('new');\n");
    await writeFile(dir + "/copy.js", `${header2026}${body}console.log("copy");\n`);
    git(["add", "-A"]);
    git(["commit", "-m", "pr"]);
    const head = git(["rev-parse", "HEAD"]).trim();

    const result = await runCheck({ repoRoot: dir, base, head, year: 2027, forkPoint: base });
    assert.deepEqual(result.failures.map((failure) => [failure.path, failure.status]).sort(), [
      ["copy.js", "stale"],
      ["notes.txt", "missing"],
      ["upstream.js", "stale"],
    ]);
    assert.equal(result.counts.skippedNew, 1);
    assert.equal(result.counts.noticeCovered, 1);

    const current = await runCheck({ repoRoot: dir, base, head, year: 2026, forkPoint: base });
    assert.deepEqual(
      current.failures.map((failure) => failure.path),
      ["notes.txt"],
    );

    const empty = await runCheck({ repoRoot: dir, base: head, head, year: 2027, forkPoint: base });
    assert.deepEqual(empty.failures, []);
    assert.equal(empty.counts.checked, 0);
  });
});

test("runCheck rejects an unresolvable base", async () => {
  await withGitRepo(async (dir) => {
    await assert.rejects(
      () =>
        runCheck({
          repoRoot: dir,
          base: "does-not-exist",
          head: null,
          year: 2027,
          forkPoint: "also-missing",
        }),
      /Cannot resolve --base/,
    );
  });
});
