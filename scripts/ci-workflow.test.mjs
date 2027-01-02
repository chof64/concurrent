// Modified in 2026-2027 for Concurrent (@chof64/concurrent)
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative as relativePath } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { PUBLISH_WORKSPACES } from "./publish-release-packages.mjs";

const repoRoot = new URL("../", import.meta.url);
const ciWorkflowPath = new URL(".github/workflows/ci.yml", repoRoot);
const dockerWorkflowPath = new URL(".github/workflows/docker.yml", repoRoot);
const dockerfilePath = new URL("docker/base/Dockerfile", repoRoot);
const filtersPath = new URL(".github/ci-paths.yml", repoRoot);
const serverTsconfigPath = new URL("packages/server/tsconfig.server.json", repoRoot);
const desktopPackagePath = new URL("packages/desktop/package.json", repoRoot);

function loadWorkflowYaml(relativeWorkflowPath) {
  let output;
  try {
    output = execFileSync(
      "ruby",
      [
        "-ryaml",
        "-rjson",
        "-e",
        "puts JSON.generate(YAML.safe_load_file(ARGV[0], aliases: true))",
        relativeWorkflowPath,
      ],
      { cwd: repoRoot, encoding: "utf8" },
    );
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    output = execFileSync(
      "bun",
      [
        "-e",
        'const fs = require("node:fs"); console.log(JSON.stringify(Bun.YAML.parse(fs.readFileSync(process.argv[1], "utf8"))));',
        relativeWorkflowPath,
      ],
      { cwd: repoRoot, encoding: "utf8" },
    );
  }
  return JSON.parse(output);
}

// `optional` marks the jobs behind no check the `main` ruleset requires. ci.yml's
// `required` job summarizes all the others.
const gatedCiJobs = new Map([
  ["quality", { name: "quality", contracts: ["format", "quality", "relay", "sdk"] }],
  ["typecheck", { name: "typecheck", contract: "quality" }],
  ["server-unit", { name: "server-unit (ubuntu-latest)", contracts: ["server", "hub"] }],
  ["server-integration", { name: "server-integration (ubuntu-latest)", contract: "server" }],
  [
    "server-tests-macos",
    { name: "server-tests (macos-latest, file observation)", contract: "server", optional: true },
  ],
  ["desktop-tests-ubuntu", { name: "desktop-tests (ubuntu-latest)", contract: "desktop" }],
  ["app-unit", { name: "app-unit", contract: "app" }],
  ["app-browser", { name: "app-browser", contract: "app" }],
  ["web-bundle", { name: "web-bundle", contract: "browser", optional: true }],
  ["playwright-1", { name: "playwright (shard 1/8)", contract: "browser" }],
  ["playwright-2", { name: "playwright (shard 2/8)", contract: "browser" }],
  ["playwright-3", { name: "playwright (shard 3/8)", contract: "browser" }],
  ["playwright-4", { name: "playwright (shard 4/8)", contract: "browser" }],
  ["playwright-5", { name: "playwright (shard 5/8)", contract: "browser" }],
  ["playwright-6", { name: "playwright (shard 6/8)", contract: "browser" }],
  ["playwright-7", { name: "playwright (shard 7/8)", contract: "browser" }],
  ["playwright-8", { name: "playwright (shard 8/8)", contract: "browser" }],
  ["cli-tests-1", { name: "cli-tests (shard 1/3)", contract: "cli" }],
  ["cli-tests-2", { name: "cli-tests (shard 2/3)", contract: "cli" }],
  ["cli-tests-3", { name: "cli-tests (shard 3/3)", contract: "cli" }],
]);

function jobBlocks(source) {
  const jobs = new Map();
  let currentJob;

  for (const line of (source.split("\njobs:\n")[1] ?? source).split("\n")) {
    const jobMatch = /^  ([a-z0-9_-]+):\s*$/.exec(line);
    if (jobMatch) {
      currentJob = jobMatch[1];
      jobs.set(currentJob, []);
      continue;
    }
    if (currentJob) jobs.get(currentJob).push(line);
  }
  return jobs;
}

function loadFilters(path) {
  const filters = {};
  let currentFilter;

  for (const line of readFileSync(path, "utf8").split("\n")) {
    const filterMatch = /^([a-z_]+):\s*$/.exec(line);
    if (filterMatch) {
      currentFilter = filterMatch[1];
      filters[currentFilter] = [];
      continue;
    }
    const patternMatch = /^  - "([^"]+)"\s*$/.exec(line);
    if (currentFilter && patternMatch) filters[currentFilter].push(patternMatch[1]);
  }
  return filters;
}

function filesUnder(relativeDirectory, predicate) {
  const directory = new URL(`${relativeDirectory}/`, repoRoot);
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      [relativeDirectory, relativePath(directory.pathname, entry.parentPath), entry.name]
        .filter(Boolean)
        .join("/")
        .replaceAll("\\", "/"),
    )
    .filter(predicate)
    .sort();
}

// Evaluates a workflow's own cancel-in-progress expression for a given trigger.
function cancelsInProgress(workflowPath, { ref, event = "push", inputs = {} }) {
  const source = readFileSync(workflowPath, "utf8");
  const expression = /^concurrency:\n  group: .+\n  cancel-in-progress: \$\{\{ (.+) \}\}$/m.exec(
    source,
  );
  assert.ok(expression, `${workflowPath.pathname} decides cancellation per run`);
  return runInNewContext(expression[1], {
    github: { ref, event_name: event },
    inputs,
    startsWith: (value, prefix) => value.startsWith(prefix),
  });
}

test("gated checks are statically named jobs with real job-level gating", () => {
  const workflowSource = readFileSync(ciWorkflowPath, "utf8");
  const jobs = jobBlocks(workflowSource);
  const trigger = workflowSource.split("jobs:", 1)[0];

  assert.match(trigger, /^\s+merge_group:\s*$/m);
  assert.doesNotMatch(workflowSource, /strategy:\s*\n\s+matrix:/);
  assert.doesNotMatch(workflowSource, /RUN_TESTS|Skip unaffected|No .* changes detected/);

  for (const [jobId, expected] of gatedCiJobs) {
    const job = jobs.get(jobId)?.join("\n");
    assert.ok(job, `missing static job ${jobId}`);
    assert.match(job, new RegExp(`^    name: ${expected.name.replace(/[()]/g, "\\$&")}$`, "m"));
    assert.match(job, /needs\.changes\.outputs\.full != 'false'/);
    for (const contract of expected.contracts ?? [expected.contract]) {
      assert.match(job, new RegExp(`needs\\.changes\\.outputs\\.${contract} != 'false'`));
    }
  }
});

test("the required job covers the jobs behind every required check", () => {
  const { jobs } = loadWorkflowYaml(".github/workflows/ci.yml");
  const requiredJobs = [...gatedCiJobs.keys()].filter((jobId) => !gatedCiJobs.get(jobId).optional);

  assert.deepEqual(jobs.required.needs.toSorted(), requiredJobs.toSorted());
  assert.deepEqual(
    Object.keys(jobs).toSorted(),
    [...gatedCiJobs.keys(), "changes", "required"].toSorted(),
    "every new job declares whether it is optional",
  );
  assert.equal(jobs.required.if, "${{ always() }}");

  // A failed upstream job makes success() false. A required job that skips then
  // would pass `required` without running.
  for (const jobId of requiredJobs) {
    const condition = /^\$\{\{ (.*!cancelled\(\).*) \}\}$/.exec(jobs[jobId].if);
    assert.ok(condition, `${jobId} needs !cancelled() to override the default success() check`);
    const runs = runInNewContext(condition[1], {
      needs: { changes: { outputs: {} } },
      cancelled: () => false,
      success: () => false,
    });
    assert.equal(runs, true, `${jobId} must run after a failed upstream job`);
  }
});

test("the required job passes only when every need succeeded or was skipped", () => {
  const [step] = loadWorkflowYaml(".github/workflows/ci.yml").jobs.required.steps;
  assert.equal(step.env.NEEDS, "${{ toJSON(needs) }}");
  const passes = (...results) => {
    const needs = Object.fromEntries(results.map((result, index) => [`job-${index}`, { result }]));
    const env = { ...process.env, NEEDS: JSON.stringify(needs) };
    return spawnSync("bash", ["-e", "-c", step.run], { env }).status === 0;
  };

  assert.equal(passes("success", "skipped"), true);
  assert.equal(passes("skipped", "skipped"), true);
  assert.equal(passes("success", "failure"), false);
  assert.equal(passes("cancelled", "success"), false);
});

test("CI injects OpenRouter as its only provider inference secret", () => {
  const source = readFileSync(ciWorkflowPath, "utf8");
  const providerSecrets = new Set(
    [...source.matchAll(/secrets\.([A-Z0-9_]+)/g)]
      .map((match) => match[1])
      .filter((name) => /ANTHROPIC|CLAUDE|OPENAI|OPENROUTER|CODEX|GEMINI/.test(name)),
  );
  assert.deepEqual([...providerSecrets], ["OPENROUTER_API_KEY"]);
});

test("pull-request checks run for every base branch, including stacked PRs", () => {
  const trigger = readFileSync(ciWorkflowPath, "utf8").split("jobs:", 1)[0];
  const pullRequest = trigger.match(/^  pull_request:\n((?:    .*\n)*)/m);
  assert.ok(pullRequest, "ci.yml runs on pull requests");
  assert.doesNotMatch(pullRequest[1], /branches/);
});

test("superseded CI and Docker check runs cancel everywhere except main", () => {
  assert.match(
    readFileSync(ciWorkflowPath, "utf8"),
    /^concurrency:\n  group: ci-\$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}$/m,
    "CI groups runs by ref",
  );
  for (const workflowPath of [ciWorkflowPath, dockerWorkflowPath]) {
    const cancels = (ref) => cancelsInProgress(workflowPath, { ref });
    // A run cancelled mid-flight leaves CANCELLED checks, which paint the main commit red.
    assert.equal(cancels("refs/heads/main"), false, workflowPath.pathname);
    assert.equal(cancels("refs/pull/1/merge"), true, workflowPath.pathname);
    assert.equal(cancels("refs/heads/release/1.0"), true, workflowPath.pathname);
  }
  for (const workflowPath of [ciWorkflowPath, dockerWorkflowPath]) {
    let source = readFileSync(workflowPath, "utf8");
    // ci.yml's `required` job must outlive cancellation to report it as a failure.
    if (workflowPath === ciWorkflowPath) source = source.replace("    if: ${{ always() }}\n", "");
    assert.doesNotMatch(
      source,
      /\$\{\{\s*always\(\)/,
      "always() keeps jobs alive after concurrency cancellation; use !cancelled() for fail-open gating",
    );
  }
});

test("published npm packages declare and ship the repository license", () => {
  const rootManifest = JSON.parse(readFileSync(new URL("package.json", repoRoot), "utf8"));
  assert.match(rootManifest.scripts["release:publish"], /scripts\/publish-release-packages\.mjs/);
  assert.match(rootManifest.scripts["release:ship"], /^npm run release:push$/);
  assert.match(rootManifest.scripts["release:ship:beta"], /^npm run release:push$/);
  const workspaceArgs = PUBLISH_WORKSPACES.map((workspace) => `--workspace=${workspace}`);
  const packed = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--json", ...workspaceArgs], {
      cwd: repoRoot,
      encoding: "utf8",
    }),
  );
  const manifests = new Map(
    rootManifest.workspaces.map((workspace) => {
      const directory = new URL(`${workspace}/`, repoRoot);
      const manifest = JSON.parse(readFileSync(new URL("package.json", directory), "utf8"));
      return [manifest.name, { directory, manifest }];
    }),
  );
  const licenses = packed.map(({ name, files }) => ({
    name,
    license: manifests.get(name).manifest.license,
    files: files.filter((file) => file.path === "LICENSE").map((file) => file.path),
  }));
  assert.deepEqual(
    licenses,
    PUBLISH_WORKSPACES.map((workspace) => ({
      name: workspace,
      license: "Apache-2.0",
      files: ["LICENSE"],
    })),
  );
  const repositoryLicense = readFileSync(new URL("LICENSE", repoRoot), "utf8");
  for (const { name } of packed) {
    const { directory } = manifests.get(name);
    assert.equal(readFileSync(new URL("LICENSE", directory), "utf8"), repositoryLicense, name);
  }
});

test("focused contracts stay inside existing required checks", () => {
  const jobs = jobBlocks(readFileSync(ciWorkflowPath, "utf8"));
  const changes = jobs.get("changes")?.join("\n") ?? "";
  const serverUnit = jobs.get("server-unit")?.join("\n") ?? "";
  const serverIntegration = jobs.get("server-integration")?.join("\n") ?? "";
  const desktop = jobs.get("desktop-tests-ubuntu")?.join("\n") ?? "";

  assert.match(changes, /scripts\/daemon-launch-contract\.test\.mjs/);
  assert.doesNotMatch(changes, /Install dependencies|npm run build/);

  assert.match(serverUnit, /test:hub-cli-contract/);
  assert.match(serverUnit, /npm run test:unit --workspace=@chof64\/concurrent-server/);
  assert.match(serverUnit, /npm run test --workspace=@chof64\/concurrent-builtin-plugins/);
  assert.match(
    serverIntegration,
    /npm run test:integration --workspace=@chof64\/concurrent-server/,
  );

  assert.match(desktop, /CONCURRENT_WEB_PLATFORM=electron npx expo export --platform web/);
  assert.match(desktop, /E2E_WEB_DIST_DIR: packages\/app\/dist/);
  assert.match(desktop, /test:e2e:renderer/);
  assert.match(desktop, /test:e2e:browser-tabs/);
  assert.match(desktop, /npm run test --workspace=@chof64\/concurrent-desktop/);
});

test("ordinary CI splits app unit and browser tests cleanly without prebuilding Android modules", () => {
  const source = readFileSync(ciWorkflowPath, "utf8");
  const jobs = jobBlocks(source);
  const appUnit = jobs.get("app-unit").join("\n");
  const appBrowser = jobs.get("app-browser").join("\n");

  assert.match(appUnit, /npm run build:app-deps/);
  assert.match(appUnit, /npm run test --workspace=@chof64\/concurrent-app -- --project unit/);
  assert.match(appUnit, /code-block-highlighter\.test\.mjs/);

  assert.match(appBrowser, /npm run build:app-deps/);
  assert.match(appBrowser, /npm run test:browser --workspace=@chof64\/concurrent-app/);
  assert.match(appBrowser, /\*playwright_cache/);
  assert.doesNotMatch(source, /test:android|expo prebuild|gradlew|actions\/setup-java/);
});

test("server builds exclude test utilities at every domain depth", () => {
  const tsconfig = JSON.parse(readFileSync(serverTsconfigPath, "utf8"));
  assert.ok(tsconfig.exclude.includes("src/server/**/test-utils/**"));
  assert.ok(!tsconfig.exclude.includes("src/server/test-utils/**"));
});

test("PR routing declares stable behavior ownership", () => {
  const filters = loadFilters(filtersPath);
  assert.deepEqual(filters, {
    routing: [".github/ci-paths.yml"],
    workspace: [
      ".mise.toml",
      ".tool-versions",
      "package.json",
      "package-lock.json",
      "patches/**",
      "scripts/**",
      "tsconfig.json",
      "tsconfig.base.json",
      "vitest.config.ts",
    ],
    ci: [".github/workflows/ci.yml"],
    format: [
      ".agents/**/*.{cjs,css,html,js,json,jsonc,jsx,md,mjs,ts,tsx,yaml,yml}",
      ".github/**/*.{cjs,css,html,js,json,jsonc,jsx,md,mjs,ts,tsx,yaml,yml}",
      "**/*.{cjs,css,html,js,json,jsonc,jsx,md,mjs,ts,tsx,yaml,yml}",
      "packages/expo-two-way-audio/**",
    ],
    quality: ["**/*.{cjs,js,json,jsx,mjs,ts,tsx}", "packages/expo-two-way-audio/**"],
    hub: ["packages/cli/src/commands/hub/**", "packages/server/src/server/hub/**"],
    server: ["plugins/**", "packages/server/**", "packages/app/e2e/support/fixtures/recording.*"],
    desktop: [
      "packages/desktop/**",
      "packages/app/src/desktop/**",
      "packages/app/src/**/*.electron.{ts,tsx}",
      "packages/server/src/server/browser-tools/**",
      "packages/app/e2e/support/**",
      "packages/app/*config.{cjs,js,ts}",
      "packages/app/package.json",
    ],
    app: [
      "packages/app/**",
      "packages/expo-two-way-audio/**",
      "packages/react-native-enriched-markdown/**",
    ],
    sdk: [
      "packages/plugin/**",
      "plugin-examples/**",
      "public-docs/plugins/**",
      "skills/paseo-plugin/**",
      "packages/client/**",
      "packages/highlight/**",
      "packages/protocol/**",
      "packages/workflows/**",
    ],
    browser: [
      "packages/server/src/server/agent/provider-snapshot-manager.ts",
      "packages/server/src/server/session/provider/provider-catalog-session.ts",
      "packages/client/src/compat/normalize-provider-models.ts",
      "packages/protocol/src/client-capabilities.ts",
      "packages/server/src/server/agent/provider-registry.ts",
      "packages/server/src/server/agent/agent-sdk-types.ts",
      "packages/server/src/server/agent/providers/codex-app-server-agent.ts",
      "packages/server/src/server/agent/providers/claude/agent.ts",
      "packages/server/src/server/agent/plugin-provider.ts",
      "packages/server/src/server/plugins/{index,managed-source,plugin-process,plugin-process-protocol,runtime}.ts",
      "packages/server/src/executable-resolution/**",
      "packages/plugin/src/server/provider.ts",
      "packages/app/src/!(desktop)/**",
      "packages/app/e2e/browser/**",
      "packages/app/e2e/support/**",
      "packages/app/assets/**",
      "packages/app/public/**",
      "packages/app/index.ts",
      "packages/app/*config.{cjs,js,ts}",
      "packages/app/package.json",
      "packages/react-native-enriched-markdown/**",
    ],
    relay: ["packages/relay/**"],
    cli: ["packages/cli/**", "packages/server/**", "packages/plugin/**", "plugins/**"],
  });
});

test("cross-package invariants live in the suite that owns them", () => {
  const cliTests = filesUnder("packages/cli", (path) => path.endsWith(".test.ts"));
  assert.ok(cliTests.length > 0);
  for (const path of cliTests) {
    assert.doesNotMatch(
      readFileSync(new URL(path, repoRoot), "utf8"),
      /server\/src\/server\/test-utils/,
      path,
    );
  }

  const protocolWireCompatibility = new URL(
    "packages/protocol/src/messages.wire-compat.test.ts",
    repoRoot,
  );
  assert.match(readFileSync(protocolWireCompatibility, "utf8"), /wire schema compatibility/);
});

test("browser and desktop tests have exclusive, directory-owned suites", () => {
  const filters = loadFilters(filtersPath);
  const browserSpecs = filesUnder("packages/app/e2e", (path) => path.endsWith(".spec.ts"));
  const desktopSpecs = filesUnder("packages/desktop/e2e", (path) => path.endsWith(".spec.ts"));

  assert.ok(browserSpecs.length > 0);
  assert.ok(desktopSpecs.length > 0);
  assert.ok(browserSpecs.every((path) => path.startsWith("packages/app/e2e/browser/")));
  assert.ok(desktopSpecs.every((path) => path.startsWith("packages/desktop/e2e/")));

  const desktopPackage = JSON.parse(readFileSync(desktopPackagePath, "utf8"));
  assert.match(desktopPackage.scripts.test, /--exclude ["']e2e\/\*\*["']/);

  for (const path of browserSpecs) {
    assert.doesNotMatch(
      readFileSync(new URL(path, repoRoot), "utf8"),
      /paseoDesktop|injectDesktopBridge/,
    );
  }
  for (const path of desktopSpecs) {
    assert.ok(path.startsWith("packages/desktop/e2e/"));
  }

  const routingSource = readFileSync(filtersPath, "utf8");
  assert.doesNotMatch(routingSource, /desktop_bridge|playwright_desktop|browser-\*|browser-\*\//);
  assert.deepEqual(filters.desktop, [
    "packages/desktop/**",
    "packages/app/src/desktop/**",
    "packages/app/src/**/*.electron.{ts,tsx}",
    "packages/server/src/server/browser-tools/**",
    "packages/app/e2e/support/**",
    "packages/app/*config.{cjs,js,ts}",
    "packages/app/package.json",
  ]);
  assert.deepEqual(filters.browser, [
    "packages/server/src/server/agent/provider-snapshot-manager.ts",
    "packages/server/src/server/session/provider/provider-catalog-session.ts",
    "packages/client/src/compat/normalize-provider-models.ts",
    "packages/protocol/src/client-capabilities.ts",
    "packages/server/src/server/agent/provider-registry.ts",
    "packages/server/src/server/agent/agent-sdk-types.ts",
    "packages/server/src/server/agent/providers/codex-app-server-agent.ts",
    "packages/server/src/server/agent/providers/claude/agent.ts",
    "packages/server/src/server/agent/plugin-provider.ts",
    "packages/server/src/server/plugins/{index,managed-source,plugin-process,plugin-process-protocol,runtime}.ts",
    "packages/server/src/executable-resolution/**",
    "packages/plugin/src/server/provider.ts",
    "packages/app/src/!(desktop)/**",
    "packages/app/e2e/browser/**",
    "packages/app/e2e/support/**",
    "packages/app/assets/**",
    "packages/app/public/**",
    "packages/app/index.ts",
    "packages/app/*config.{cjs,js,ts}",
    "packages/app/package.json",
    "packages/react-native-enriched-markdown/**",
  ]);
});

test("Docker image installs the daemon closure traced from the lockfile tree", () => {
  const dockerfile = readFileSync(dockerfilePath, "utf8").replace(/\\\n/g, " ");
  const stages = dockerfile.split(/^FROM /m).slice(1);
  const finalStage = stages.at(-1);

  assert.doesNotMatch(dockerfile, /npm install\b/, "no install resolves dependencies afresh");
  assert.doesNotMatch(dockerfile, /npm pack\b|paseo-packs/, "no workspace tarballs");
  assert.match(dockerfile, /^RUN .*\bnpm ci\b/m, "dependencies come from package-lock.json");
  assert.match(dockerfile, /scripts\/trace-daemon\.mjs/, "the daemon runtime closure is traced");
  const closureStage = stages.find((stage) => /\bAS closure\b/.test(stage.split("\n", 1)[0]));
  assert.ok(closureStage, "a closure stage assembles the runtime tree");
  assert.doesNotMatch(
    closureStage.split("\n", 1)[0],
    /--platform=\$BUILDPLATFORM/,
    "native packages resolve for the target architecture",
  );
  assert.doesNotMatch(finalStage, /\bnpm\b/, "the final stage never talks to the npm registry");
  assert.match(finalStage, /COPY --from=\S+ \/opt\/concurrent \/opt\/concurrent/);
  assert.match(finalStage, /\/usr\/local\/bin\/concurrent\b/, "concurrent is on PATH");
});

test("Docker checks build every published platform on a native runner without publishing", () => {
  const source = readFileSync(dockerWorkflowPath, "utf8");
  const jobs = jobBlocks(source);
  const build = jobs.get("build").join("\n");
  const publish = jobs.get("publish").join("\n");
  const platforms = /^  PLATFORMS: (.+)$/m.exec(source)[1].split(",");
  const targets = [...build.matchAll(/- platform: (\S+)\s+runner: (\S+)/g)];
  assert.deepEqual(
    targets.map(([, platform]) => platform),
    platforms,
  );
  for (const [, platform, runner] of targets) {
    assert.equal(runner.endsWith("-arm"), platform === "linux/arm64");
  }
  assert.match(build, /runs-on: \$\{\{ matrix.runner \}\}/);
  assert.match(build, /platforms: \$\{\{ matrix.platform \}\}/);
  assert.match(build, /fail-fast: false/);
  assert.match(build, /push: false/);
  assert.doesNotMatch(build, /setup-qemu|packages: write|push: true/);
  assert.match(publish, /platforms: \$\{\{ env.PLATFORMS \}\}/);
  assert.match(publish, /push: true/);
});

test("Docker packaging is gated to manual runs while focusing on macOS releases", () => {
  const docker = readFileSync(dockerWorkflowPath, "utf8");
  const dockerTrigger = docker.split("jobs:", 1)[0];
  assert.match(dockerTrigger, /^\s+workflow_dispatch:/m);
  assert.doesNotMatch(dockerTrigger, /\bpush:/);
  assert.doesNotMatch(dockerTrigger, /pull_request/);
  assert.doesNotMatch(docker, /dorny\/paths-filter/);
  assert.match(
    docker,
    /group: docker-\$\{\{ github\.workflow \}\}-\$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.publish == 'true' && format\('publish-\{0\}', inputs\.concurrent_version \|\| github\.run_id\) \|\| github\.ref \}\}/,
    "manual Docker release retries use their own concurrency group so main pushes never cancel them",
  );
  const dispatch = (publish) =>
    cancelsInProgress(dockerWorkflowPath, {
      ref: "refs/heads/release/1.0",
      event: "workflow_dispatch",
      inputs: { publish },
    });
  assert.equal(dispatch("true"), false, "manual publishes finish");
  assert.equal(dispatch("false"), true, "a newer manual check supersedes the running one");
});

test("eight Playwright shards share three-worker coverage and cached Chromium", () => {
  const source = readFileSync(ciWorkflowPath, "utf8");
  const jobs = jobBlocks(source);
  const webBundle = jobs.get("web-bundle")?.join("\n") ?? "";
  assert.match(webBundle, /^    needs: changes$/m);
  assert.match(
    webBundle,
    /cd packages\/app && CONCURRENT_WEB_PROFILING=1 npx expo export --platform web/,
  );
  assert.match(webBundle, /npm run check:web-size --workspace=@chof64\/concurrent-app/);
  assert.match(webBundle, /name: e2e-build-outputs/);
  for (let shard = 1; shard <= 8; shard++) {
    const job = jobs.get(`playwright-${shard}`).join("\n");
    assert.match(job, /^    needs: \[changes, web-bundle\]$/m);
    assert.doesNotMatch(
      job,
      /needs\.web-bundle\.result == 'success'/,
      "required Playwright checks must fail rather than skip when web-bundle fails",
    );
    assert.match(job, new RegExp(`PLAYWRIGHT_SHARD: "${shard}/8"`));
    assert.match(job, new RegExp(`PLAYWRIGHT_ARTIFACT: "${shard}"`));
    assert.match(
      job,
      shard === 1 ? /steps: &playwright_test_steps/ : /steps: \*playwright_test_steps/,
    );
  }
  const shared = jobs.get("playwright-1").join("\n");
  assert.match(shared, /if: \$\{\{ needs\.web-bundle\.result != 'success' \}\}/);
  assert.match(shared, /\*playwright_cache/);
  assert.match(shared, /E2E_WORKERS: "3"/);
  assert.match(shared, /E2E_WEB_DIST_DIR: packages\/app\/dist/);
  const weights = /PWTEST_SHARD_WEIGHTS: "([\d:]+)"/.exec(shared)[1].split(":").map(Number);
  assert.equal(weights.length, 8);
  assert.ok(weights.every((weight) => weight > 0));
  assert.match(shared, /npm run test:e2e --workspace=@chof64\/concurrent-app -- --shard=/);
});

test("quality preserves commands and routes each domain independently after failures", () => {
  const jobs = jobBlocks(readFileSync(ciWorkflowPath, "utf8"));
  const quality = jobs.get("quality").join("\n");
  assert.doesNotMatch(quality, /^\s+continue-on-error:/m);
  const commands = [
    { domain: "format", cmd: "npm run format:check" },
    {
      domain: "quality",
      cmd: "npm exec --no -- lockfile-lint --path package-lock.json --type npm --allowed-hosts npm --allowed-urls https://github.com/getpaseo/zod-aot/releases/download/v0.21.9-paseo.1/zod-aot-0.21.9-paseo.1.tgz --validate-https --validate-integrity",
    },
    { domain: "quality", cmd: "npm run lint" },
    { domain: "quality", cmd: "node --test scripts/oxlint/paseo-plugin.test.mjs" },
    { domain: "quality", cmd: "node --test scripts/published-package-deps.test.mjs" },
    { domain: "sdk", cmd: "npm run build:client" },
    { domain: "relay-only", cmd: "npm run build:relay" },
    { domain: "relay", cmd: "npm run test --workspace=@chof64/concurrent-relay" },
    { domain: "sdk", cmd: "npm run build:plugin" },
    { domain: "sdk", cmd: "npm run test --workspace=@chof64/concurrent-plugin" },
    { domain: "sdk", cmd: "npm run test --workspace=@chof64/concurrent-protocol" },
    { domain: "sdk", cmd: "npm run test --workspace=@chof64/concurrent-client" },
    { domain: "sdk", cmd: "npm run test --workspace=@chof64/concurrent-highlight" },
    { domain: "sdk", cmd: "npm run build:workflows" },
    { domain: "sdk", cmd: "npm run test --workspace=@chof64/concurrent-workflows" },
    { domain: "sdk", cmd: "npm run typecheck:examples --workspace=@chof64/concurrent-client" },
  ];
  const checks = [...quality.matchAll(/        if: \$\{\{ (.+) \}\}\n        run: (.+)/g)];
  assert.deepEqual(
    checks.map(([, , command]) => command),
    commands.map(({ cmd }) => cmd),
  );
  const domains = ["format", "quality", "relay", "sdk"];
  function accepts(expression, outputs, { cancelled = false, installed = true } = {}) {
    assert.match(expression, /!cancelled\(\)/);
    return runInNewContext(expression, {
      needs: { changes: { outputs } },
      steps: { install: { outcome: installed ? "success" : "failure" } },
      cancelled: () => cancelled,
      success: () => false,
    });
  }
  const disabled = { full: "false", ...Object.fromEntries(domains.map((key) => [key, "false"])) };
  const jobCondition = /    if: \$\{\{ (.+) \}\}/.exec(quality)[1];
  assert.equal(accepts(jobCondition, disabled), false);
  for (const selected of domains) {
    const outputs = { ...disabled, [selected]: "true" };
    assert.equal(accepts(jobCondition, outputs), true);
    for (let i = 0; i < checks.length; i++) {
      const [, expression, command] = checks[i];
      const expected =
        commands[i].domain === selected ||
        (commands[i].domain === "relay-only" && selected === "relay");
      assert.equal(accepts(expression, outputs), expected, `${selected}: ${command}`);
    }
  }
  for (let i = 0; i < checks.length; i++) {
    const [, expression, command] = checks[i];
    const isRelayOnly = commands[i].domain === "relay-only";
    assert.equal(accepts(expression, { ...disabled, full: "true" }), !isRelayOnly, command);
    assert.equal(accepts(expression, {}), !isRelayOnly, `fail-open: ${command}`);
    assert.equal(accepts(expression, {}, { cancelled: true }), false);
    assert.equal(accepts(expression, {}, { installed: false }), false);
  }
  assert.equal(accepts(jobCondition, {}, { cancelled: true }), false);
});

test("server unit and integration suites run in parallel on Ubuntu with complete routed coverage", () => {
  const source = readFileSync(ciWorkflowPath, "utf8");
  const jobs = jobBlocks(source);
  const unit = jobs.get("server-unit").join("\n");
  const integration = jobs.get("server-integration").join("\n");

  assert.match(unit, /^    runs-on: ubuntu-latest$/m);
  assert.match(unit, /run: npm run test:unit --workspace=@chof64\/concurrent-server/);
  assert.match(unit, /run: npm run test --workspace=@chof64\/concurrent-builtin-plugins/);
  assert.match(unit, /run: npm run test:hub-cli-contract --workspace=@chof64\/concurrent-server/);

  assert.match(integration, /^    runs-on: ubuntu-latest$/m);
  assert.match(integration, /^    needs: changes$/m);
  assert.match(integration, /run: npm run test:integration --workspace=@chof64\/concurrent-server/);
  for (const step of [
    "server_capacity",
    "server_checkout",
    "server_node",
    "server_fetch",
    "server_install",
    "server_build",
  ]) {
    assert.match(unit, new RegExp(`&${step}\\b`));
    assert.match(integration, new RegExp(`- \\*${step}\\b`));
  }
  assert.match(integration, /env: \*server_test_env/);

  const scripts = JSON.parse(
    readFileSync(new URL("packages/server/package.json", repoRoot), "utf8"),
  ).scripts;
  assert.equal(scripts.test, "npm run test:unit && npm run test:integration");
  assert.equal(scripts["test:unit"], 'vitest run --fileParallelism --exclude "**/*.e2e.test.ts"');
  assert.equal(
    scripts["test:integration"],
    "npm run test:integration:files && npm run test:integration:named",
  );
  const serverConfig = readFileSync(new URL("packages/server/vitest.config.ts", repoRoot), "utf8");
  assert.doesNotMatch(serverConfig, /maxWorkers:\s*1\b/);

  function condition(job) {
    return /    if: \$\{\{ (.+) \}\}/.exec(job)[1];
  }
  function selected(expression, outputs, cancelled = false) {
    return runInNewContext(expression, {
      needs: { changes: { outputs } },
      cancelled: () => cancelled,
    });
  }
  const unitCondition = condition(unit);
  const integrationCondition = condition(integration);
  const unitStep =
    /      - name: Run server unit tests\n        if: \$\{\{ (.+) \}\}/.exec(unit)[1];
  const hubStep =
    /      - name: Run Hub CLI\/daemon contract\n        if: \$\{\{ (.+) \}\}/.exec(unit)[1];
  const pluginStep =
    /      - name: Run built-in plugin tests\n        if: \$\{\{ (.+) \}\}/.exec(unit)[1];
  for (const [outputs, units, integrations, hub] of [
    [{ full: "true", server: "false", hub: "false" }, true, true, false],
    [{ full: "false", server: "true", hub: "false" }, true, true, false],
    [{ full: "false", server: "false", hub: "true" }, true, false, true],
    [{ full: "false", server: "false", hub: "false" }, false, false, false],
    [{}, true, true, false],
  ]) {
    assert.equal(selected(unitCondition, outputs), units);
    assert.equal(selected(integrationCondition, outputs), integrations);
    assert.equal(selected(unitStep, outputs), integrations);
    assert.equal(selected(pluginStep, outputs), integrations);
    assert.equal(selected(hubStep, outputs), hub);
    assert.equal(selected(unitCondition, outputs, true), false);
    assert.equal(selected(integrationCondition, outputs, true), false);
  }
});

test("desktop release prepares manifests safely and uses the xcrun retry script", () => {
  const workflow = readFileSync(new URL(".github/workflows/desktop-release.yml", repoRoot), "utf8");
  assert.match(workflow, /scripts\/macos-xcrun-retry\.sh/);
  assert.match(workflow, /mkdir -p release-manifests/);
  assert.match(workflow, /ONNXRUNTIME_NODE_INSTALL: skip/);
  assert.match(workflow, /metro-cache-desktop-/);
});

test("desktop release stamps an 18-hour rollout on a tag push and by default on a manual run", () => {
  const workflow = readFileSync(new URL(".github/workflows/desktop-release.yml", repoRoot), "utf8");
  const manualRunDefault = /\n {6}rollout_hours:\n(?: {8}.*\n)*? {8}default: "(\d+)"/.exec(
    workflow,
  );
  const tagPushDefault =
    /\n {2}ROLLOUT_HOURS: \$\{\{.*inputs\.rollout_hours \|\| '(\d+)' \}\}/.exec(workflow);

  assert.equal(manualRunDefault?.[1], "18");
  assert.equal(tagPushDefault?.[1], "18");
});

test("macOS release xcrun wrapper retries transient stapling and notarization failures without rebuilding", async (t) => {
  const wrapperSource = readFileSync(new URL("scripts/macos-xcrun-retry.sh", repoRoot), "utf8");
  const networkLostError =
    'Error Domain=NSURLErrorDomain Code=-1005 "The network connection was lost."';
  const notaryTimeoutWithId =
    'Error: HTTPError(statusCode: nil, error: Error Domain=NSURLErrorDomain Code=-1001 "The request timed out." UserInfo={NSErrorFailingURLStringKey=https://appstoreconnect.apple.com/notary/v2/submissions/ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba?})';
  const notaryOfflineWithId =
    'Error: HTTPError(statusCode: nil, error: Error Domain=NSURLErrorDomain Code=-1009 "The Internet connection appears to be offline." UserInfo={NSErrorFailingURLStringKey=https://appstoreconnect.apple.com/notary/v2/submissions/ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba?})';
  const notaryUploadTimeout =
    'Error: HTTPError(statusCode: nil, error: Error Domain=NSURLErrorDomain Code=-1001 "The request timed out.")';
  const acceptedJson = JSON.stringify({
    id: "ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba",
    message: "Successfully received submission info",
    status: "Accepted",
  });
  const invalidJson = JSON.stringify({
    id: "ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba",
    message: "Submission invalid",
    status: "Invalid",
  });

  const cases = [
    {
      name: "stapler success",
      steps: [{ code: 0, output: "stapled" }],
      args: ["stapler", "staple", "-v", "Paseo signed.app"],
      expected: 0,
      expectedCalls: [["stapler", "staple", "-v", "Paseo signed.app"]],
      expectPattern: /stapled/,
    },
    {
      name: "stapler transient then success",
      steps: [
        { code: 68, output: networkLostError },
        { code: 0, output: "stapled" },
      ],
      args: ["stapler", "staple", "-v", "Paseo signed.app"],
      expected: 0,
      expectedCalls: [
        ["stapler", "staple", "-v", "Paseo signed.app"],
        ["stapler", "staple", "-v", "Paseo signed.app"],
      ],
      expectPattern: /stapled/,
    },
    {
      name: "stapler exhausted network retries",
      steps: [
        { code: 68, output: networkLostError },
        { code: 68, output: networkLostError },
        { code: 68, output: networkLostError },
        { code: 68, output: networkLostError },
      ],
      args: ["stapler", "staple", "-v", "Paseo signed.app"],
      expected: 68,
      expectedCalls: Array.from({ length: 4 }, () => [
        "stapler",
        "staple",
        "-v",
        "Paseo signed.app",
      ]),
      expectPattern: /network connection was lost/,
    },
    {
      name: "stapler non-network error is not retried",
      steps: [{ code: 68, output: "ticket not found" }],
      args: ["stapler", "staple", "-v", "Paseo signed.app"],
      expected: 68,
      expectedCalls: [["stapler", "staple", "-v", "Paseo signed.app"]],
      expectPattern: /ticket not found/,
    },
    {
      name: "notarytool switches to wait when polling fails after upload and emits clean JSON",
      steps: [
        { code: 1, output: notaryTimeoutWithId },
        { code: 1, output: notaryOfflineWithId },
        { code: 0, output: acceptedJson },
      ],
      args: [
        "notarytool",
        "submit",
        "/tmp/Paseo.zip",
        "--apple-id",
        "id",
        "--password",
        "pw",
        "--team-id",
        "team",
        "--wait",
        "--output-format",
        "json",
      ],
      expected: 0,
      expectedCalls: [
        [
          "notarytool",
          "submit",
          "/tmp/Paseo.zip",
          "--apple-id",
          "id",
          "--password",
          "pw",
          "--team-id",
          "team",
          "--wait",
          "--output-format",
          "json",
        ],
        [
          "notarytool",
          "wait",
          "ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba",
          "--apple-id",
          "id",
          "--password",
          "pw",
          "--team-id",
          "team",
          "--output-format",
          "json",
        ],
        [
          "notarytool",
          "wait",
          "ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba",
          "--apple-id",
          "id",
          "--password",
          "pw",
          "--team-id",
          "team",
          "--output-format",
          "json",
        ],
      ],
      expectCleanJson: true,
    },
    {
      name: "notarytool retries submit when upload fails before submission ID exists",
      steps: [
        { code: 1, output: notaryUploadTimeout },
        { code: 0, output: acceptedJson },
      ],
      args: [
        "notarytool",
        "submit",
        "/tmp/Paseo.zip",
        "--apple-id",
        "id",
        "--wait",
        "--output-format",
        "json",
      ],
      expected: 0,
      expectedCalls: [
        [
          "notarytool",
          "submit",
          "/tmp/Paseo.zip",
          "--apple-id",
          "id",
          "--wait",
          "--output-format",
          "json",
        ],
        [
          "notarytool",
          "submit",
          "/tmp/Paseo.zip",
          "--apple-id",
          "id",
          "--wait",
          "--output-format",
          "json",
        ],
      ],
      expectCleanJson: true,
    },
    {
      name: "notarytool deterministic Invalid rejection is never retried",
      steps: [{ code: 0, output: invalidJson }],
      args: [
        "notarytool",
        "submit",
        "/tmp/Paseo.zip",
        "--apple-id",
        "id",
        "--wait",
        "--output-format",
        "json",
      ],
      expected: 0,
      expectedCalls: [
        [
          "notarytool",
          "submit",
          "/tmp/Paseo.zip",
          "--apple-id",
          "id",
          "--wait",
          "--output-format",
          "json",
        ],
      ],
      expectCleanJson: true,
    },
    {
      name: "notarytool bad credentials error is never retried",
      steps: [{ code: 1, output: "Error: HTTP status code: 401. Invalid credentials." }],
      args: [
        "notarytool",
        "submit",
        "/tmp/Paseo.zip",
        "--apple-id",
        "id",
        "--wait",
        "--output-format",
        "json",
      ],
      expected: 1,
      expectedCalls: [
        [
          "notarytool",
          "submit",
          "/tmp/Paseo.zip",
          "--apple-id",
          "id",
          "--wait",
          "--output-format",
          "json",
        ],
      ],
      expectPattern: /Invalid credentials/,
    },
  ];
  for (const scenario of cases) {
    await t.test(scenario.name, () => {
      const directory = mkdtempSync(join(tmpdir(), "xcrun-retry-"));
      try {
        const statePath = join(directory, "state.json");
        const realXcrun = join(directory, "real-xcrun");
        const wrapperPath = join(directory, "xcrun");
        writeFileSync(wrapperPath, wrapperSource, { mode: 0o755 });
        writeFileSync(join(directory, "sleep"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
        writeFileSync(statePath, JSON.stringify({ steps: scenario.steps, calls: [] }));
        writeFileSync(
          realXcrun,
          `#!/usr/bin/env node
const fs = require("node:fs");
const state = JSON.parse(fs.readFileSync(process.env.XCRUN_STATE, "utf8"));
state.calls.push(process.argv.slice(2));
const next = state.steps.shift();
fs.writeFileSync(process.env.XCRUN_STATE, JSON.stringify(state));
if (!next) process.exit(99);
process.stdout.write(next.output + "\\n");
process.exit(next.code);
`,
          { mode: 0o755 },
        );
        const result = spawnSync("bash", [wrapperPath, ...scenario.args], {
          encoding: "utf8",
          env: {
            ...process.env,
            CONCURRENT_REAL_XCRUN: realXcrun,
            XCRUN_STATE: statePath,
            PATH: `${directory}:${process.env.PATH}`,
          },
          timeout: 5000,
        });
        assert.equal(result.status, scenario.expected, result.stdout + result.stderr);
        const state = JSON.parse(readFileSync(statePath, "utf8"));
        assert.deepEqual(state.calls, scenario.expectedCalls);
        if (scenario.expectCleanJson) {
          // @electron/notarize merges stdout and stderr before calling JSON.parse.
          const parsed = JSON.parse((result.stdout + result.stderr).trim());
          assert.equal(parsed.id, "ee2872f3-65d9-49f7-b2b5-adcdfe2db6ba");
        }
        if (scenario.expectPattern) {
          assert.match(result.stdout + result.stderr, scenario.expectPattern);
        }
      } finally {
        rmSync(directory, { recursive: true, force: true });
      }
    });
  }
});

// GitHub retires macOS 14 on 2026-11-02; brownouts already reject these jobs.
test("workflows avoid retired macOS 14 runners", () => {
  for (const path of filesUnder(".github/workflows", (candidate) => /\.ya?ml$/.test(candidate))) {
    assert.doesNotMatch(
      readFileSync(new URL(path, repoRoot), "utf8"),
      /macos-14(?:-large|-xlarge)?\b/,
      path,
    );
  }
});

test("macOS jobs use latest runners for Apple Silicon releases", () => {
  assert.match(
    jobBlocks(readFileSync(ciWorkflowPath, "utf8")).get("server-tests-macos").join("\n"),
    /^    runs-on: macos-latest$/m,
  );
  const release = readFileSync(new URL(".github/workflows/desktop-release.yml", repoRoot), "utf8");
  assert.match(release, /runner: macos-latest\n\s+electron_arch: arm64/);
  assert.match(release, /CONCURRENT_MAC_ADHOC_SIGN=1/);
  assert.match(release, /scripts\/render-homebrew-cask\.mjs/);
  assert.match(release, /^  update-homebrew-cask:/m);
});

test("GitHub Actions are pinned to full commit SHAs, standardized, and jobs set timeouts", () => {
  const seenPins = new Map();
  for (const path of filesUnder(".github/workflows", (candidate) => candidate.endsWith(".yml"))) {
    const source = readFileSync(new URL(path, repoRoot), "utf8");
    for (const match of source.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)/gm)) {
      if (match[1].startsWith("./")) continue;
      assert.match(match[1], /@[0-9a-f]{40}$/, `${path}: ${match[1]}`);
      const [action, sha] = match[1].split("@");
      if (seenPins.has(action)) {
        assert.equal(
          sha,
          seenPins.get(action),
          `${path}: ${action} pin drifts from other workflows`,
        );
      } else {
        seenPins.set(action, sha);
      }
    }
    for (const match of source.matchAll(/node-version:\s*["']?([^"'\n]+)["']?/g)) {
      assert.equal(match[1].trim(), "22", `${path}: node-version should be standardized on 22`);
    }
    const parsed = loadWorkflowYaml(path);
    for (const [jobId, job] of Object.entries(parsed.jobs)) {
      assert.equal(
        typeof job["timeout-minutes"],
        "number",
        `${path}: job ${jobId} must set timeout-minutes`,
      );
    }
  }
});

test("npm release uses pinned actions, caches npm and Metro, stages packages, and supports OIDC or NPM_TOKEN", () => {
  const workflow = readFileSync(new URL(".github/workflows/npm-release.yml", repoRoot), "utf8");
  assert.match(workflow, /tags:\s*\n\s*- ["']v\*["']\s*\n\s*- ["']!v\*-\*["']/);
  assert.match(workflow, /contents: read/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /runs-on: ubuntu-latest/);
  assert.match(workflow, /cache: ["']npm["']/);
  assert.doesNotMatch(workflow, /NODE_AUTH_TOKEN|registry-url:/);
  assert.match(workflow, /npm@11\.21\.0/);
  assert.match(workflow, /metro-cache-web-/);
  assert.match(workflow, /build-daemon-web-ui\.mjs --skip-export/);
  assert.match(
    workflow,
    /stage-npm-packages\.mjs --out "\$RUNNER_TEMP\/npm-stage" --require-web-ui/,
  );
  assert.match(workflow, /publish-release-packages\.mjs "\$\{args\[@\]\}"/);
  for (const line of workflow.match(/^\s*-?\s*uses:.*$/gm))
    assert.match(line, /@[a-f0-9]{40}\s+# /);
});

test("desktop release job attests, checksums, validates source, and publishes macOS binaries", () => {
  const workflow = readFileSync(new URL(".github/workflows/desktop-release.yml", repoRoot), "utf8");
  const jobs = jobBlocks(workflow);
  const macos = jobs.get("publish-macos").join("\n");

  assert.match(macos, /id-token: write/);
  assert.match(macos, /attestations: write/);
  assert.match(macos, /actions\/attest-build-provenance@[a-f0-9]{40}/);
  assert.ok(macos.includes("SHA256SUMS-desktop-macos-"));
  assert.match(macos, /release-checksums\.mjs/);
  assert.match(macos, /upload-release-assets\.mjs/);
  assert.ok(macos.includes("release/*.dmg"));
  assert.ok(macos.includes("release/*.zip"));
  assert.match(macos, /git rev-parse HEAD/);
  assert.match(macos, /GITHUB_SHA/);
  assert.match(macos, /git rev-parse.*SOURCE_TAG/);
  assert.match(macos, /SOURCE_TAG#refs\/tags\//);
  assert.ok(macos.indexOf("git rev-parse HEAD") < macos.indexOf("attest-build-provenance"));
  assert.ok(
    macos.indexOf("upload-release-assets.mjs") < macos.indexOf("attest-build-provenance"),
  );
  assert.ok(macos.indexOf("attest-build-provenance") < macos.indexOf('gh "${publish_args[@]}"'));
});

test("npm publication serializes releases and runs checksum tests in CI", () => {
  const workflow = readFileSync(new URL(".github/workflows/npm-release.yml", repoRoot), "utf8");
  assert.match(workflow, /concurrency:\s*\n\s*group: npm-release\s*\n\s*queue: max/);
  const ci = readFileSync(ciWorkflowPath, "utf8");
  assert.match(ci, /Validate CI contracts\n\s*run:.*scripts\/release-checksums\.test\.mjs/);
});

test("npm release offers a main or stable-tag manual run and release.yml dispatches it", () => {
  const workflow = readFileSync(new URL(".github/workflows/npm-release.yml", repoRoot), "utf8");
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(
    workflow,
    /if: github\.event_name == 'workflow_dispatch'[\s\S]*?refs\/heads\/main[\s\S]*?refs\/tags\/v\*/,
  );
  assert.match(workflow, /dry_run:[\s\S]*?default: true/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /contents: read/);

  const releaseWorkflow = readFileSync(new URL(".github/workflows/release.yml", repoRoot), "utf8");
  assert.match(releaseWorkflow, /workflow_dispatch:/);
  assert.match(releaseWorkflow, /gh workflow run desktop-release\.yml/);
  assert.match(releaseWorkflow, /gh workflow run npm-release\.yml/);
});
