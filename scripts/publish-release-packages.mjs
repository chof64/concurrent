// Modified in 2027 for Concurrent (@chof64/concurrent)
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isMainModule } from "./is-main-module.mjs";
import { compareReleaseVersions, parseReleaseVersion } from "./release-version-utils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

export const PUBLISH_WORKSPACES = [
  "@chof64/concurrent-highlight",
  "@chof64/concurrent-relay",
  "@chof64/concurrent-protocol",
  "@chof64/concurrent-client",
  "@chof64/concurrent-plugin",
  "@chof64/concurrent-server",
  "@chof64/concurrent-cli",
];

const PUBLISH_ATTEMPTS = 4;
const PUBLISH_BACKOFF_MS = 15_000;
const VISIBILITY_POLL_MS = 5_000;
const VISIBILITY_TIMEOUT_MS = 20 * 60 * 1_000;
const VIEW_ATTEMPTS = 3;

function usageAndExit(code = 1) {
  process.stderr.write(
    "Usage: node scripts/publish-release-packages.mjs [--nightly] [--dry-run] [--tag <tag>] [--from-dir <dir>] [--otp <code>]\n",
  );
  process.exit(code);
}

const BOOLEAN_FLAGS = {
  "--beta": "beta",
  "--nightly": "nightly",
  "--dry-run": "dryRun",
  "--prepare-canary": "prepareCanary",
};

const VALUE_FLAGS = {
  "--tag": { key: "tag", requireNonEmpty: true },
  "--from-dir": { key: "fromDir", requireNonEmpty: true },
  "--otp": { key: "otp", requireNonEmpty: true },
  "--canary-suffix": { key: "canarySuffix", requireNonEmpty: false },
  "--package": { key: "package", requireNonEmpty: false },
};

function parseArgs(argv) {
  const args = { beta: false, nightly: false, dryRun: false, otp: "", tag: "", fromDir: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      usageAndExit(0);
    } else if (arg in BOOLEAN_FLAGS) {
      args[BOOLEAN_FLAGS[arg]] = true;
    } else if (arg in VALUE_FLAGS) {
      const value = argv[++index];
      const spec = VALUE_FLAGS[arg];
      if (value === undefined || (spec.requireNonEmpty && !value)) usageAndExit(1);
      args[spec.key] = value;
    } else {
      usageAndExit(1);
    }
  }
  return args;
}

export function getNpmStdio({
  interactive = false,
  stdinIsTTY = Boolean(process.stdin.isTTY),
  stdoutIsTTY = Boolean(process.stdout.isTTY),
} = {}) {
  // npm's OTP helper prompts only when both stdin and stdout are TTYs; keep
  // stderr piped so transient registry errors can still be classified for retry.
  if (interactive && stdinIsTTY && stdoutIsTTY) {
    return ["inherit", "inherit", "pipe"];
  }
  return ["ignore", "pipe", "pipe"];
}

function defaultRunNpm(args, options = {}) {
  const command = process.platform === "win32" ? "npm.cmd" : "npm";
  const stdio = getNpmStdio(options);
  if (stdio[0] === "inherit") {
    const result = spawnSync(command, args, {
      cwd: rootDir,
      encoding: "utf8",
      shell: process.platform === "win32",
      stdio,
      timeout: options.timeout,
    });

    if (result.error) {
      return { status: 1, stdout: "", stderr: result.error.message };
    }

    return {
      status: result.status ?? 1,
      stdout: result.stdout ?? "",
      stderr: result.stderr ?? "",
    };
  }

  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: rootDir,
      shell: process.platform === "win32",
      stdio,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let timer;
    if (options.timeout) {
      timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, options.timeout);
    }
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      if (timer) clearTimeout(timer);
      resolve({ status: 1, stdout, stderr: error.message });
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      resolve({
        status: timedOut ? 1 : (code ?? 1),
        stdout,
        stderr: timedOut ? `${stderr}\nETIMEDOUT`.trim() : stderr,
      });
    });
  });
}

function defaultSleep(delayMs) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function outputOf(result) {
  return `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
}

function isNotFoundOutput(text) {
  return /\bE404\b|404 Not Found|is not in this registry/i.test(text);
}

function isAlreadyPublishedConflict(text) {
  return /\bE409\b|EPUBLISHCONFLICT|cannot publish over the previously published versions/i.test(
    text,
  );
}

function isTransientNpmError(text) {
  return /\b(E429|E500|E502|E503|E504|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENOTFOUND|ESOCKETTIMEDOUT|FETCH_ERROR)\b|\b(429|500|502|503|504)\b|socket hang up|network timeout/i.test(
    text,
  );
}

async function defaultVersionCheck(pkg, version) {
  try {
    const response = await fetch(
      `https://registry.npmjs.org/${encodeURIComponent(pkg)}/${encodeURIComponent(version)}`,
      { signal: AbortSignal.timeout(15_000) },
    );
    if (response.status === 404) return { status: 1, stdout: "", stderr: "E404" };
    if (!response.ok) return { status: 1, stdout: "", stderr: `HTTP ${response.status}` };
    const data = await response.json();
    return { status: 0, stdout: JSON.stringify(data.version), stderr: "" };
  } catch (error) {
    return { status: 1, stdout: "", stderr: `FETCH_ERROR ${error.message}` };
  }
}

async function isPackageVersionPublished(pkg, version, { checkVersion, sleep }) {
  const spec = `${pkg}@${version}`;
  for (let attempt = 1; attempt <= VIEW_ATTEMPTS; attempt += 1) {
    const result = await checkVersion(pkg, version);
    if (result.status === 0) {
      try {
        const parsed = JSON.parse(result.stdout.trim());
        if (parsed === version || (Array.isArray(parsed) && parsed.includes(version))) {
          return true;
        }
      } catch {
        if (result.stdout.trim() === version) {
          return true;
        }
      }
      return false;
    }

    const combined = outputOf(result);
    if (isNotFoundOutput(combined)) {
      return false;
    }

    if (attempt < VIEW_ATTEMPTS && isTransientNpmError(combined)) {
      await sleep(attempt * 5_000);
      continue;
    }

    throw new Error(`Failed checking whether ${spec} is published:\n${combined}`);
  }
  return false;
}

async function waitForPackageVisibility(
  pkg,
  version,
  {
    checkVersion,
    sleep,
    now = Date.now,
    visibilityPollMs = VISIBILITY_POLL_MS,
    visibilityTimeoutMs = VISIBILITY_TIMEOUT_MS,
    visibilityAttempts = Math.floor(visibilityTimeoutMs / visibilityPollMs) + 1,
  },
) {
  const spec = `${pkg}@${version}`;
  const deadline = now() + visibilityTimeoutMs;
  for (let attempt = 1; attempt <= visibilityAttempts; attempt += 1) {
    const result = await checkVersion(pkg, version);
    if (result.status === 0 && JSON.parse(result.stdout) === version) return;
    const combined = outputOf(result);
    if (result.status !== 0 && !isNotFoundOutput(combined) && !isTransientNpmError(combined)) {
      throw new Error(`Failed checking whether ${spec} is published:\n${combined}`);
    }
    const remaining = deadline - now();
    if (attempt === visibilityAttempts || remaining <= 0) break;
    console.log(`Waiting for ${spec} to appear on npm (${attempt}/${visibilityAttempts})...`);
    await sleep(Math.min(visibilityPollMs, remaining));
    if (now() >= deadline) break;
  }
  throw new Error(
    `${spec} did not become visible on npm after ${visibilityAttempts} checks or the visibility timeout.`,
  );
}

async function verifyVisibility(packages, version, dryRun, deps) {
  if (!dryRun)
    await Promise.all(packages.map((pkg) => waitForPackageVisibility(pkg, version, deps)));
}

async function publishOnePackage(
  target,
  version,
  { distTag, dryRun, otp },
  { runNpm, sleep, checkVersion, writeStdout, writeStderr },
) {
  const pkg = typeof target === "string" ? target : target.name;
  const packageDir = typeof target === "string" ? null : target.dir;
  const canary = distTag === "canary";
  const spec = `${pkg}@${version}`;
  if (!dryRun && (await isPackageVersionPublished(pkg, version, { checkVersion, sleep }))) {
    if (canary) throw new Error(`Canary ${spec} is already published; choose a fresh suffix.`);
    console.log(`Already published ${spec}; skipping.`);
    return;
  }

  const args = packageDir
    ? ["publish", packageDir, "--access", "public"]
    : ["publish", `--workspace=${pkg}`, "--access", "public"];
  if (distTag !== "latest") {
    args.push("--tag", distTag);
  }
  if (dryRun) {
    // npm 11 rejects already published versions even in dry runs unless forced.
    args.push("--dry-run", "--force");
  }
  if (otp) {
    args.push(`--otp=${otp}`);
  }

  for (let attempt = 1; attempt <= PUBLISH_ATTEMPTS; attempt += 1) {
    const result = await runNpm(args, { interactive: !dryRun });
    if (result.status === 0) {
      if (result.stdout) {
        writeStdout(result.stdout);
      }
      if (result.stderr) writeStderr(result.stderr);
      return;
    }

    const combined = outputOf(result);
    if (!dryRun && !canary && isAlreadyPublishedConflict(combined)) {
      console.log(`Publish conflict for ${spec}; verifying after the publish wave.`);
      return;
    }

    if (attempt < PUBLISH_ATTEMPTS && isTransientNpmError(combined)) {
      const delayMs = attempt * PUBLISH_BACKOFF_MS;
      console.warn(
        `Publishing ${spec} failed transiently; retrying in ${delayMs / 1000}s (${attempt + 1}/${PUBLISH_ATTEMPTS})`,
      );
      await sleep(delayMs);
      continue;
    }

    throw new Error(`Failed to publish ${spec}:\n${combined}`);
  }
}

function loadPublishTargets(fromDir) {
  if (!fromDir) {
    return {
      version: null,
      targets: PUBLISH_WORKSPACES.map((name) => ({ name, dir: null })),
    };
  }
  const resolvedDir = path.resolve(fromDir);
  const manifest = JSON.parse(readFileSync(path.join(resolvedDir, "manifest.json"), "utf8"));
  return {
    version: manifest.version,
    targets: manifest.packages.map((entry) => ({
      name: entry.name,
      dir: path.join(resolvedDir, entry.dir),
    })),
  };
}

/** A retry of an older prerelease must not move its dist-tag backward. */
async function assertDistTagNotSuperseded(version, distTag, { runNpm, sleep }, packageNames) {
  for (const pkg of packageNames) {
    let result;
    for (let attempt = 1; attempt <= VIEW_ATTEMPTS; attempt += 1) {
      result = await runNpm(["view", pkg, "dist-tags", "--json"]);
      if (result.status === 0 || isNotFoundOutput(outputOf(result))) break;
      if (attempt === VIEW_ATTEMPTS || !isTransientNpmError(outputOf(result))) {
        throw new Error(`Failed to read ${pkg} dist-tags:\n${outputOf(result)}`);
      }
      await sleep(attempt * 5_000);
    }
    if (result.status !== 0) continue;
    const current = JSON.parse(result.stdout.trim())[distTag];
    if (current && compareReleaseVersions(current, version) > 0) {
      throw new Error(
        `Refusing to publish ${version}: ${pkg} already has newer ${distTag} ${current}.`,
      );
    }
  }
}

function validateCanary(suffix, target) {
  if (
    typeof suffix !== "string" ||
    !/^canary\.[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*$/.test(suffix) ||
    suffix.split(".").some((part) => /^0[0-9]+$/.test(part))
  ) {
    throw new Error("Invalid canary suffix.");
  }
  if (target !== "all" && target !== "@chof64/concurrent-highlight") {
    throw new Error("Invalid canary package target.");
  }
}

export function prepareCanary(suffix, target, directory = rootDir) {
  validateCanary(suffix, target);
  const packagePath = path.join(directory, "package.json");
  const rootPackage = JSON.parse(readFileSync(packagePath, "utf8"));
  const base = parseReleaseVersion(rootPackage.version).version.split("-")[0];
  const version = `${base}-${suffix}`;
  rootPackage.version = version;
  writeFileSync(packagePath, `${JSON.stringify(rootPackage, null, 2)}\n`);
  for (const workspace of rootPackage.workspaces) {
    const workspacePath = path.join(directory, workspace, "package.json");
    const pkg = JSON.parse(readFileSync(workspacePath, "utf8"));
    if (!PUBLISH_WORKSPACES.includes(pkg.name)) continue;
    pkg.version = version;
    for (const section of [
      "dependencies",
      "devDependencies",
      "peerDependencies",
      "optionalDependencies",
    ]) {
      for (const name of Object.keys(pkg[section] ?? {})) {
        if (PUBLISH_WORKSPACES.includes(name)) pkg[section][name] = version;
      }
    }
    writeFileSync(workspacePath, `${JSON.stringify(pkg, null, 2)}\n`);
  }
}

async function publishTargets(targets, version, publishOptions, runtime) {
  const interactiveTty =
    !publishOptions.dryRun && Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY);
  if (interactiveTty || targets.length <= 1) {
    for (const target of targets) {
      await publishOnePackage(target.dir ? target : target.name, version, publishOptions, runtime);
    }
    return;
  }

  // Publish the first package alone so deterministic auth or registry errors fail fast
  // in a single attempt, then publish the remaining independent tarballs concurrently.
  const [first, ...rest] = targets;
  await publishOnePackage(first.dir ? first : first.name, version, publishOptions, runtime);
  await Promise.all(
    rest.map((target) =>
      publishOnePackage(target.dir ? target : target.name, version, publishOptions, runtime),
    ),
  );
}

async function publishCanary(options, version, { dryRun, otp }, deps, targets) {
  validateCanary(options.canarySuffix, options.package);
  if (
    options.beta ||
    (options.tag !== undefined && options.tag !== "" && options.tag !== "canary") ||
    !new RegExp(`^\\d+\\.\\d+\\.\\d+-${options.canarySuffix.replaceAll(".", "\\.")}$`).test(version)
  ) {
    throw new Error("Canary version or options do not match the requested canary.");
  }
  const selected =
    options.package === "all"
      ? targets
      : targets.filter((target) => target.name === options.package);
  await publishTargets(selected, version, { distTag: "canary", dryRun, otp }, deps);
  await verifyVisibility(
    selected.map((target) => target.name),
    version,
    dryRun,
    deps,
  );
}

/**
 * Nightlies publish every workspace under the `nightly` dist-tag only, so
 * `npm install -g @chof64/concurrent-cli` keeps resolving Stable.
 */
async function publishNightly(version, { dryRun, otp, tag, beta }, deps, targets) {
  if (beta || tag) {
    throw new Error("A nightly publish takes neither --beta nor --tag.");
  }
  if (!parseReleaseVersion(version).isNightly) {
    throw new Error(`Refusing to publish ${version} with --nightly. Expected a nightly version.`);
  }
  const packageNames = targets.map((target) => target.name);
  if (!dryRun) await assertDistTagNotSuperseded(version, "nightly", deps, packageNames);
  await publishTargets(targets, version, { distTag: "nightly", dryRun, otp }, deps);
  await verifyVisibility(packageNames, version, dryRun, deps);
}

function validatePublishOptions(options) {
  if (options.package !== undefined && options.canarySuffix === undefined) {
    throw new Error("A package selector requires a canary suffix.");
  }
}

/**
 * Stable releases publish to `latest`. npm Beta publication is retired (D1032):
 * prereleases reach npm only as Nightlies under the `nightly` dist-tag.
 */
function assertStableRelease(version, options) {
  if (options.beta) {
    throw new Error("npm Beta publication is retired. Publish Nightlies with --nightly.");
  }
  if (options.tag && options.tag !== `v${version}`) {
    throw new Error(`Release tag ${options.tag} does not match package version ${version}.`);
  }
  if (parseReleaseVersion(version).isPrerelease) {
    throw new Error(
      `Refusing to publish prerelease version ${version} to latest. npm only receives Stable and Nightly releases.`,
    );
  }
}

export async function publishReleasePackages(options = {}, deps = {}) {
  validatePublishOptions(options);
  const runNpm = deps.runNpm ?? defaultRunNpm;
  const sleep = deps.sleep ?? defaultSleep;
  const runtime = {
    ...deps,
    runNpm,
    sleep,
    checkVersion: deps.checkVersion ?? defaultVersionCheck,
    writeStdout: deps.writeStdout ?? ((text) => process.stdout.write(text)),
    writeStderr: deps.writeStderr ?? ((text) => process.stderr.write(text)),
  };
  const dryRun = Boolean(options.dryRun);
  const otp = typeof options.otp === "string" ? options.otp.trim() : "";
  const staged = loadPublishTargets(options.fromDir);
  const version =
    options.version ??
    staged.version ??
    JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8")).version;

  if (options.canarySuffix !== undefined) {
    return publishCanary(options, version, { dryRun, otp }, runtime, staged.targets);
  }

  if (options.nightly) {
    return publishNightly(
      version,
      { dryRun, otp, tag: options.tag, beta: options.beta },
      runtime,
      staged.targets,
    );
  }

  assertStableRelease(version, options);

  await publishTargets(staged.targets, version, { distTag: "latest", dryRun, otp }, runtime);
  await verifyVisibility(
    staged.targets.map((target) => target.name),
    version,
    dryRun,
    runtime,
  );
}

if (isMainModule(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (args.prepareCanary) prepareCanary(args.canarySuffix, args.package);
  else await publishReleasePackages(args);
}
