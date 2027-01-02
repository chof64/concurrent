// Modified in 2026-2027 for Concurrent (@chof64/concurrent)
// Replays GitHub events through every GitHub Actions workflow trigger to verify
// stable tags start the intended release workflows and prerelease tags do not.
// Workflows are parsed with Ruby's Psych (falling back to Bun locally), so CI
// runs this without `npm ci`, next to the other release contract tests.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const repoRoot = new URL("../", import.meta.url);
const WORKFLOW_DIRECTORIES = [".github/workflows"];

function loadWorkflows() {
  const paths = WORKFLOW_DIRECTORIES.flatMap((directory) =>
    readdirSync(new URL(directory, repoRoot))
      .filter((name) => name.endsWith(".yml"))
      .map((name) => `${directory}/${name}`),
  );
  let output;
  try {
    output = execFileSync(
      "ruby",
      [
        "-ryaml",
        "-rjson",
        "-e",
        "puts JSON.generate(ARGV.to_h { |path| [path, YAML.safe_load_file(path, aliases: true)] })",
        ...paths,
      ],
      { cwd: repoRoot, encoding: "utf8" },
    );
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    output = execFileSync(
      "bun",
      [
        "-e",
        'const fs = require("node:fs"); console.log(JSON.stringify(Object.fromEntries(process.argv.slice(1).map((p) => [p, Bun.YAML.parse(fs.readFileSync(p, "utf8"))]))));',
        ...paths,
      ],
      { cwd: repoRoot, encoding: "utf8" },
    );
  }
  return new Map(Object.entries(JSON.parse(output)));
}

const workflows = loadWorkflows();

function triggersOf(workflow) {
  // Psych reads the bare `on` key as the boolean true.
  const triggers = workflow.on ?? workflow.true;
  if (typeof triggers === "string") {
    return { [triggers]: null };
  }
  if (Array.isArray(triggers)) {
    return Object.fromEntries(triggers.map((name) => [name, null]));
  }
  return triggers;
}

function globToRegExp(pattern) {
  const source = pattern
    .split("**")
    .map((part) =>
      part
        .split("*")
        .map((text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join("[^/]*"),
    )
    .join(".*");
  return new RegExp(`^${source}$`);
}

// GitHub filter semantics: patterns apply in order and the last match wins.
function matchesFilter(patterns, value) {
  let matched = false;
  for (const pattern of patterns) {
    const negated = pattern.startsWith("!");
    if (globToRegExp(negated ? pattern.slice(1) : pattern).test(value)) {
      matched = !negated;
    }
  }
  return matched;
}

function startsWorkflow(workflow, event) {
  const triggers = triggersOf(workflow);
  if (!(event.name in triggers)) {
    return false;
  }
  const filter = triggers[event.name] ?? {};
  if (event.name === "push") {
    if (filter.tags || filter["tags-ignore"]) {
      return filter.tags
        ? matchesFilter(filter.tags, event.tag)
        : !matchesFilter(filter["tags-ignore"], event.tag);
    }
    // A push filter that names only branches never starts on a tag push.
    // Path filters are not evaluated for tag pushes.
    return !(filter.branches || filter["branches-ignore"]);
  }
  if (event.name === "release") {
    return !filter.types || filter.types.includes(event.action);
  }
  if (event.name === "workflow_dispatch") {
    return event.workflow === undefined;
  }
  return true;
}

function startedWorkflows(event) {
  return [...workflows]
    .filter(([path, workflow]) => {
      if (event.name === "workflow_dispatch") {
        return path.endsWith(`/${event.workflow}`) && "workflow_dispatch" in triggersOf(workflow);
      }
      return startsWorkflow(workflow, event);
    })
    .map(([path]) => path)
    .sort();
}

// Evaluates a workflow job's `if:` expression. Missing context reads as undefined,
// like GitHub's null, and upstream job results read from `needs`.
function evaluateJobIf(expression, context) {
  const source = expression
    .trim()
    .replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, "$1")
    .replace(/\bneeds\.([\w-]+)/g, 'needs["$1"]')
    .replace(/\bafter\.([\w-]+)/g, 'after["$1"]')
    .replace(/([\w\]])\.(?=[A-Za-z_])/g, "$1?.");
  return runInNewContext(source, {
    always: () => true,
    cancelled: () => false,
    startsWith: (value, prefix) => String(value ?? "").startsWith(prefix),
    contains: (value, search) => String(value ?? "").includes(search),
    format: (template, ...args) =>
      String(template).replace(/\{(\d+)\}/g, (_, index) => String(args[Number(index)] ?? "")),
    needs: {},
    after: {},
    vars: {},
    inputs: {},
    ...context,
  });
}

function runningJobs(path, context) {
  const workflow = workflows.get(path);
  return Object.entries(workflow.jobs)
    .filter(([, job]) => job.if === undefined || evaluateJobIf(String(job.if), context))
    .map(([name]) => name);
}

const ACTIVE_TAG_PUBLISHERS = [
  ".github/workflows/desktop-release.yml",
  ".github/workflows/npm-release.yml",
];

test("a Stable tag starts only the macOS desktop and npm release workflows", () => {
  const tag = "v0.21.4";
  assert.deepEqual(startedWorkflows({ name: "push", tag }), ACTIVE_TAG_PUBLISHERS);

  const github = { event_name: "push", ref: `refs/tags/${tag}`, ref_name: tag };
  assert.deepEqual(runningJobs(".github/workflows/npm-release.yml", { github }), ["publish"]);
  assert.deepEqual(
    runningJobs(".github/workflows/desktop-release.yml", {
      github,
      needs: {
        "create-release": { result: "success" },
        "publish-macos": { result: "success" },
      },
    }),
    ["create-release", "publish-macos", "update-homebrew-cask"],
  );

  for (const workflow of ["docker.yml", "release.yml"]) {
    assert.deepEqual(startedWorkflows({ name: "workflow_dispatch", workflow }), [
      `.github/workflows/${workflow}`,
    ]);
  }
  assert.deepEqual(startedWorkflows({ name: "release", action: "published" }), []);
});

test("prerelease tags launch no desktop or npm workflows", () => {
  assert.deepEqual(startedWorkflows({ name: "push", tag: "v0.21.4-beta.1" }), []);
  assert.deepEqual(startedWorkflows({ name: "push", tag: "v0.21.8-nightly.20261218.1" }), []);
});
