#!/usr/bin/env node

import { execFile } from "node:child_process";
import { appendFile, lstat, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { isMainModule } from "./is-main-module.mjs";

const execFileAsync = promisify(execFile);

const FORK_POINT = "45e16b0b7";
const NOTICE_FILENAME = "NOTICE";
const NOTICE_COVERAGE_HEADING = "Modified Files Without Inline Comment Support";
const HEADER_LINE_LIMIT = 2;
const NOTICE_MARKER = /Modified in (.+?) for Concurrent \(@chof64\/concurrent\)/;
const YEAR_PATTERN = /\b\d{4}\b/g;
const SUMMARY_FAILURE_LIMIT = 50;

const HELP_TEXT = `Usage: npm run notices:check [-- --base <ref>] [-- --head <ref>] [-- --year <YYYY>] [-- --fork-point <sha>]

Checks that every upstream file changed in <base>...<head> carries a
"Modified in <year> for Concurrent (@chof64/concurrent)" header on line 1
(or line 2, right after a shebang or other required first-line directive),
and that the header year is the current year.

- New files (absent at the fork point) and the NOTICE ledger itself are skipped.
- Renames and copies of upstream files are checked via their original path.
- Files whose format cannot carry a header (JSON, lockfiles, ...) pass when
  they are listed under "${NOTICE_COVERAGE_HEADING}" in NOTICE.
- Binary files, symlinks, and directories are skipped.

Defaults: --base origin/main (or main), --head the working tree,
--year the current year, --fork-point ${FORK_POINT}.`;

function parseArgs(argv) {
  const options = {
    base: null,
    head: null,
    year: new Date().getFullYear(),
    forkPoint: FORK_POINT,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const [flag, inlineValue] = arg.split("=", 2);
    const value = (name) => {
      if (inlineValue !== undefined) {
        return inlineValue;
      }
      const next = argv[index + 1];
      if (next === undefined || next.startsWith("-")) {
        throw new Error(`${name} needs a value.\n\n${HELP_TEXT}`);
      }
      index += 1;
      return next;
    };

    if (flag === "--base") {
      options.base = value("--base");
    } else if (flag === "--head") {
      options.head = value("--head");
    } else if (flag === "--year") {
      options.year = Number(value("--year"));
    } else if (flag === "--fork-point") {
      options.forkPoint = value("--fork-point");
    } else if (flag === "--help" || flag === "-h") {
      console.log(HELP_TEXT);
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}\n\n${HELP_TEXT}`);
    }
  }

  if (!Number.isInteger(options.year) || options.year < 1000 || options.year > 9999) {
    throw new Error(`--year must be a four-digit year.\n\n${HELP_TEXT}`);
  }
  return options;
}

async function git(repoRoot, args) {
  const { stdout } = await execFileAsync("git", ["-C", repoRoot, ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

async function resolveRepoRoot(startDir) {
  return (await git(startDir, ["rev-parse", "--show-toplevel"])).trim();
}

async function resolveRef(repoRoot, ref) {
  try {
    return (await git(repoRoot, ["rev-parse", "--verify", `${ref}^{commit}`])).trim();
  } catch {
    return null;
  }
}

async function resolveDefaultBase(repoRoot) {
  for (const candidate of ["origin/main", "main"]) {
    if ((await resolveRef(repoRoot, candidate)) !== null) {
      return candidate;
    }
  }
  throw new Error(
    "Cannot determine the comparison base: neither origin/main nor main exists. Pass --base <ref>.",
  );
}

function parseNameStatus(output) {
  // `git diff --name-status -z` separates every field (status, path, ...) with NUL.
  const fields = output.split("\0");
  const entries = [];
  for (let index = 0; index < fields.length; index += 1) {
    const status = fields[index];
    if (status === "") {
      continue;
    }
    const kind = status[0];
    if (kind === "R" || kind === "C") {
      const oldPath = fields[index + 1] ?? "";
      const filePath = fields[index + 2] ?? "";
      index += 2;
      entries.push({ status: kind, oldPath, path: filePath });
    } else {
      const filePath = fields[index + 1] ?? "";
      index += 1;
      entries.push({ status: kind, oldPath: null, path: filePath });
    }
  }
  return entries.filter((entry) => entry.path !== "");
}

async function changedEntries(repoRoot, base, head) {
  const range = head === null ? base : `${base}...${head}`;
  const output = await git(repoRoot, [
    "diff",
    "--name-status",
    "-z",
    "--diff-filter=ACMR",
    "-C",
    "--find-copies-harder",
    "--no-ext-diff",
    range,
  ]);
  return parseNameStatus(output);
}

function originPath(entry) {
  // Renames and copies carry upstream content under a new name; the old path decides origin.
  return entry.oldPath ?? entry.path;
}

async function upstreamPaths(repoRoot, forkPoint, paths) {
  if (paths.length === 0) {
    return new Set();
  }
  const output = await git(repoRoot, [
    "ls-tree",
    "-r",
    "--name-only",
    "-z",
    forkPoint,
    "--",
    ...paths.map((filePath) => `:(literal)${filePath}`),
  ]);
  return new Set(output.split("\0").filter((filePath) => filePath !== ""));
}

function checkHeaderText(text, year) {
  const lines = text.split(/\r?\n/).slice(0, HEADER_LINE_LIMIT);
  for (const line of lines) {
    const match = NOTICE_MARKER.exec(line);
    if (match) {
      const years = match[1].match(YEAR_PATTERN) ?? [];
      if (years.includes(String(year))) {
        return { status: "ok", years };
      }
      return { status: "stale", years };
    }
  }
  return { status: "missing", years: [] };
}

function parseNoticeCoverage(noticeText) {
  const headingIndex = noticeText.indexOf(NOTICE_COVERAGE_HEADING);
  if (headingIndex === -1) {
    return [];
  }
  const section = noticeText.slice(noticeText.indexOf("\n", headingIndex) + 1);
  const bullets = [];
  for (const line of section.split("\n")) {
    if (line.startsWith("- ")) {
      bullets.push(line.slice("- ".length));
    } else if (bullets.length > 0 && line.trim() !== "") {
      bullets[bullets.length - 1] += ` ${line.trim()}`;
    }
  }

  const patterns = [];
  for (const bullet of bullets) {
    const withoutNotes = bullet.replace(/\([^)]*\)/g, "");
    // A directory prefix and its first file share one joined line
    // ("fixtures/ background.json, ..."), so bare whitespace separates tokens too.
    const parts = withoutNotes
      .split(/,\s*|\s+and\s+|\s+/)
      .map((part) => part.trim())
      .filter((part) => part !== "");
    let dirPrefix = "";
    let previousDir = "";
    for (const part of parts) {
      if (part.endsWith("/")) {
        dirPrefix = part;
      } else if (part.includes("/")) {
        patterns.push(part);
        previousDir = part.slice(0, part.lastIndexOf("/") + 1);
      } else {
        patterns.push(`${dirPrefix || previousDir}${part}`);
      }
    }
  }
  return patterns;
}

function escapeRegExp(text) {
  return text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function compileNoticeCoverage(patterns) {
  return patterns.map((pattern) => {
    const source = pattern
      .split("**")
      .map((part) => part.split("*").map(escapeRegExp).join("[^/]*"))
      .join(".*");
    return new RegExp(`^${source}$`);
  });
}

function isNoticeCovered(coverage, filePath) {
  return coverage.some((expression) => expression.test(filePath));
}

const COMMENTLESS_EXTENSIONS = new Set(["ad", "json", "jsonl", "lock", "map", "txt"]);
const REM_COMMENT_EXTENSIONS = new Set(["bat", "cmd"]);
const HTML_COMMENT_EXTENSIONS = new Set([
  "astro",
  "entitlements",
  "htm",
  "html",
  "markdown",
  "md",
  "plist",
  "storyboard",
  "svelte",
  "svg",
  "vue",
  "xib",
  "xml",
  "xsl",
]);
const HASH_COMMENT_EXTENSIONS = new Set([
  "bash",
  "cfg",
  "conf",
  "dash",
  "desktop",
  "dockerignore",
  "editorconfig",
  "env",
  "ex",
  "exs",
  "fish",
  "gemspec",
  "gitignore",
  "gql",
  "graphql",
  "hcl",
  "ini",
  "jl",
  "ksh",
  "mak",
  "mk",
  "npmrc",
  "pl",
  "pm",
  "pp",
  "properties",
  "ps1",
  "psd1",
  "psm1",
  "py",
  "pyi",
  "pyw",
  "r",
  "rb",
  "rbw",
  "service",
  "sh",
  "socket",
  "t",
  "tf",
  "tfvars",
  "timer",
  "toml",
  "yaml",
  "yml",
  "zsh",
]);
const HASH_COMMENT_BASENAMES = new Set([
  ".dockerignore",
  ".editorconfig",
  ".env",
  ".gitignore",
  ".npmrc",
  "brewfile",
  "containerfile",
  "dockerfile",
  "gemfile",
  "justfile",
  "makefile",
  "rakefile",
  "vagrantfile",
]);
const SLASH_COMMENT_EXTENSIONS = new Set([
  "c",
  "cc",
  "cjs",
  "cs",
  "cts",
  "cpp",
  "css",
  "cxx",
  "d",
  "dart",
  "go",
  "gradle",
  "groovy",
  "h",
  "hpp",
  "java",
  "js",
  "json5",
  "jsonc",
  "jsx",
  "kt",
  "kts",
  "less",
  "m",
  "mdx",
  "mjs",
  "mm",
  "mts",
  "php",
  "prisma",
  "proto",
  "rs",
  "sass",
  "scala",
  "scss",
  "sol",
  "swift",
  "thrift",
  "ts",
  "tsx",
  "zig",
]);

function suggestFix(filePath, year) {
  const marker = `Modified in ${year} for Concurrent (@chof64/concurrent)`;
  const base = path.basename(filePath).toLowerCase();
  const ext = path.extname(base).toLowerCase().slice(1);
  if (COMMENTLESS_EXTENSIONS.has(ext) || base === "license") {
    return `Add "${filePath}" to the "${NOTICE_COVERAGE_HEADING}" list in NOTICE (this format cannot carry a header).`;
  }

  let example = null;
  if (REM_COMMENT_EXTENSIONS.has(ext)) {
    example = `REM ${marker}`;
  } else if (HTML_COMMENT_EXTENSIONS.has(ext)) {
    example = `<!-- ${marker} -->`;
  } else if (
    HASH_COMMENT_EXTENSIONS.has(ext) ||
    HASH_COMMENT_BASENAMES.has(base) ||
    base.startsWith("dockerfile") ||
    base.startsWith("makefile")
  ) {
    example = `# ${marker}`;
  } else if (SLASH_COMMENT_EXTENSIONS.has(ext)) {
    example = `// ${marker}`;
  }
  if (example !== null) {
    return `Add \`${example}\` on line 1 (or line 2, right after a shebang or other required first-line directive).`;
  }
  return (
    `Add a header line containing "${marker}" on line 1 (or line 2, right after a shebang or other ` +
    `required first-line directive) using this file's comment syntax (see NOTICE for the format equivalents).`
  );
}

function describeFailure(failure, year) {
  if (failure.status === "stale") {
    const found = failure.years.length > 0 ? failure.years.join(", ") : "no year";
    return `modification header year is stale (found ${found}; expected ${year}); update the year to ${year}.`;
  }
  return `upstream file changed without a modification header. ${suggestFix(failure.path, year)}`;
}

async function safeLstat(filePath) {
  try {
    return await lstat(filePath);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      return null;
    }
    throw error;
  }
}

async function readNoticeFile(repoRoot) {
  try {
    return await readFile(path.join(repoRoot, NOTICE_FILENAME), "utf8");
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      return "";
    }
    throw error;
  }
}

async function runCheck({ repoRoot, base, head, year, forkPoint }) {
  const baseSha = await resolveRef(repoRoot, base);
  if (baseSha === null) {
    throw new Error(
      `Cannot resolve --base "${base}". Pass a commit, branch, or tag that exists locally.`,
    );
  }
  let headSha = null;
  if (head !== null) {
    headSha = await resolveRef(repoRoot, head);
    if (headSha === null) {
      throw new Error(
        `Cannot resolve --head "${head}". Pass a commit, branch, or tag that exists locally.`,
      );
    }
  }
  const forkSha = await resolveRef(repoRoot, forkPoint);
  if (forkSha === null) {
    throw new Error(
      `Cannot resolve the fork point "${forkPoint}". Fetch full history (actions/checkout with fetch-depth: 0, or git fetch --unshallow).`,
    );
  }

  const entries = await changedEntries(repoRoot, base, head);
  const origins = [...new Set(entries.map(originPath))];
  const upstream = await upstreamPaths(repoRoot, forkPoint, origins);
  const noticeText = await readNoticeFile(repoRoot);
  const coverage = compileNoticeCoverage(parseNoticeCoverage(noticeText));

  const failures = [];
  const counts = {
    checked: 0,
    ok: 0,
    noticeCovered: 0,
    skippedNew: 0,
    skippedBinary: 0,
    skippedOther: 0,
  };
  for (const entry of entries) {
    if (entry.path === NOTICE_FILENAME) {
      counts.skippedOther += 1;
      continue;
    }
    if (!upstream.has(originPath(entry))) {
      counts.skippedNew += 1;
      continue;
    }
    if (isNoticeCovered(coverage, entry.path)) {
      counts.noticeCovered += 1;
      continue;
    }
    const stat = await safeLstat(path.join(repoRoot, entry.path));
    if (stat === null || !stat.isFile() || stat.isSymbolicLink()) {
      counts.skippedOther += 1;
      continue;
    }
    const content = await readFile(path.join(repoRoot, entry.path));
    if (content.includes(0)) {
      counts.skippedBinary += 1;
      continue;
    }
    counts.checked += 1;
    const header = checkHeaderText(content.toString("utf8"), year);
    if (header.status === "ok") {
      counts.ok += 1;
    } else {
      failures.push({ path: entry.path, status: header.status, years: header.years });
    }
  }
  return { failures, counts, base: baseSha, head: headSha, year, forkPoint: forkSha };
}

function escapeWorkflowCommand(value) {
  return value.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

function escapeWorkflowProperty(value) {
  return escapeWorkflowCommand(value).replaceAll(":", "%3A").replaceAll(",", "%2C");
}

function renderSummary(result) {
  const { failures, counts, year } = result;
  if (failures.length === 0) {
    return (
      "## Modification notices — pass\n" +
      `All ${counts.checked} changed upstream file(s) carry a ${year} header ` +
      `(${counts.noticeCovered} NOTICE-listed, ${counts.skippedNew} new files skipped).\n`
    );
  }
  const lines = [`## Modification notices — ${failures.length} file(s) need attention`];
  for (const failure of failures.slice(0, SUMMARY_FAILURE_LIMIT)) {
    lines.push(`- \`${failure.path}\`: ${describeFailure(failure, year)}`);
  }
  if (failures.length > SUMMARY_FAILURE_LIMIT) {
    lines.push(`- …and ${failures.length - SUMMARY_FAILURE_LIMIT} more (see the job log).`);
  }
  return `${lines.join("\n")}\n`;
}

async function report(result) {
  const { failures, counts, base, head, year } = result;
  const range = head === null ? `${base} vs the working tree` : `${base}...${head}`;
  console.log(`Checking modification notices for ${range} (year ${year}).`);
  for (const failure of failures) {
    console.log(`- ${failure.path}: ${describeFailure(failure, year)}`);
  }
  const missing = failures.filter((failure) => failure.status === "missing").length;
  const stale = failures.length - missing;
  console.log(
    `Checked ${counts.checked} upstream file(s): ${counts.ok} current, ` +
      `${missing} missing, ${stale} stale year. Skipped ${counts.skippedNew} new, ` +
      `${counts.noticeCovered} NOTICE-listed, ${counts.skippedBinary} binary, ` +
      `${counts.skippedOther} other.`,
  );

  if (process.env.GITHUB_ACTIONS === "true") {
    for (const failure of failures) {
      console.log(
        `::error file=${escapeWorkflowProperty(failure.path)},line=1::${escapeWorkflowCommand(describeFailure(failure, year))}`,
      );
    }
  }
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    await appendFile(summaryPath, renderSummary(result));
  }
}

if (isMainModule(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const repoRoot = await resolveRepoRoot(process.cwd());
    const base = options.base ?? (await resolveDefaultBase(repoRoot));
    const result = await runCheck({
      repoRoot,
      base,
      head: options.head,
      year: options.year,
      forkPoint: options.forkPoint,
    });
    await report(result);
    if (result.failures.length > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`modification notices: ${error.message}`);
    process.exitCode = 1;
  }
}

export {
  changedEntries,
  checkHeaderText,
  compileNoticeCoverage,
  FORK_POINT,
  isNoticeCovered,
  NOTICE_COVERAGE_HEADING,
  parseArgs,
  parseNameStatus,
  parseNoticeCoverage,
  runCheck,
  suggestFix,
};
