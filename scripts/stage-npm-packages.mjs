#!/usr/bin/env node
// Modified in 2026 for Concurrent (@chof64/concurrent)
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isMainModule } from "./is-main-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

export const PUBLISH_SCOPE_PREFIX = "@chof64/concurrent-";

export const STAGED_PACKAGES = [
  {
    slug: "highlight",
    dir: "packages/highlight",
    internal: "@getpaseo/highlight",
    published: "@chof64/concurrent-highlight",
    copyEntries: ["dist"],
  },
  {
    slug: "relay",
    dir: "packages/relay",
    internal: "@getpaseo/relay",
    published: "@chof64/concurrent-relay",
    copyEntries: ["dist"],
  },
  {
    slug: "protocol",
    dir: "packages/protocol",
    internal: "@getpaseo/protocol",
    published: "@chof64/concurrent-protocol",
    copyEntries: ["dist", "README.md"],
  },
  {
    slug: "client",
    dir: "packages/client",
    internal: "@getpaseo/client",
    published: "@chof64/concurrent-client",
    copyEntries: ["dist", "README.md"],
  },
  {
    slug: "plugin",
    dir: "packages/plugin",
    internal: "@getpaseo/plugin",
    published: "@chof64/concurrent-plugin",
    copyEntries: ["dist"],
  },
  {
    slug: "server",
    dir: "packages/server",
    internal: "@getpaseo/server",
    published: "@chof64/concurrent-server",
    copyEntries: ["dist/server", "dist/src", "dist/scripts", "README.md", ".env.example"],
  },
  {
    slug: "cli",
    dir: "packages/cli",
    internal: "@getpaseo/cli",
    published: "@chof64/concurrent-cli",
    copyEntries: ["bin", "dist"],
  },
];

const INTERNAL_TO_PUBLISHED = new Map(STAGED_PACKAGES.map((pkg) => [pkg.internal, pkg.published]));

const INTERNAL_SPECIFIER_PATTERN =
  /@getpaseo\/(highlight|relay|protocol|client|plugin|server|cli)(?=$|[^A-Za-z0-9_-])/g;

const REWRITABLE_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".ts", ".json"]);
const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

export function rewriteInternalPackageNames(text) {
  return text.replace(INTERNAL_SPECIFIER_PATTERN, (_, name) => `${PUBLISH_SCOPE_PREFIX}${name}`);
}

export function rewriteStagedManifest(
  manifest,
  { dir, published, version, repoUrl, includeNotice = false },
) {
  const next = structuredClone(manifest);
  next.name = published;
  next.version = version;
  next.publishConfig = { ...next.publishConfig, access: "public" };
  next.repository = {
    type: "git",
    url: repoUrl,
    directory: dir,
  };

  if (next.scripts && typeof next.scripts === "object") {
    const scripts = { ...next.scripts };
    delete scripts.prepack;
    next.scripts = scripts;
  }

  for (const section of DEPENDENCY_SECTIONS) {
    const deps = next[section];
    if (!deps || typeof deps !== "object") continue;
    const rewritten = {};
    for (const [depName, depRange] of Object.entries(deps)) {
      const mapped = INTERNAL_TO_PUBLISHED.get(depName);
      if (mapped) {
        rewritten[mapped] = version;
      } else {
        rewritten[depName] = depRange;
      }
    }
    next[section] = rewritten;
  }

  if (published === "@chof64/concurrent-cli") {
    next.bin = { concurrent: "bin/concurrent" };
  }

  if (includeNotice && Array.isArray(next.files) && !next.files.includes("NOTICE")) {
    next.files = [...next.files, "NOTICE"];
  }

  return next;
}

function shouldRewriteFile(relativePath) {
  const normalized = relativePath.split(path.sep).join("/");
  if (
    normalized.startsWith("dist/server/web-ui/") ||
    normalized.startsWith("dist/server/skills/")
  ) {
    return false;
  }
  if (normalized.endsWith(".d.ts")) return true;
  return REWRITABLE_EXTENSIONS.has(path.extname(normalized));
}

function rewriteTree(rootDir, currentDir = rootDir) {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, fullPath);
    if (entry.isDirectory()) {
      rewriteTree(rootDir, fullPath);
      continue;
    }
    if (!entry.isFile() || !shouldRewriteFile(relativePath)) {
      continue;
    }
    const before = readFileSync(fullPath, "utf8");
    const after = rewriteInternalPackageNames(before);
    if (after !== before) {
      writeFileSync(fullPath, after);
    }
  }
}

function assertSafeOutDir(outDir, repoRoot) {
  const resolvedOut = path.resolve(outDir);
  const resolvedRepo = path.resolve(repoRoot);
  const relFromOutToRepo = path.relative(resolvedOut, resolvedRepo);
  if (
    resolvedOut === resolvedRepo ||
    (relFromOutToRepo !== "" &&
      !relFromOutToRepo.startsWith("..") &&
      !path.isAbsolute(relFromOutToRepo))
  ) {
    throw new Error(`Refusing to wipe staging directory ${resolvedOut} containing repo root`);
  }
}

/** Drops staged files the published manifest does not expose. */
function removeDevOnlyPackageFiles(pkg, destRoot) {
  if (pkg.slug !== "cli") return;
  // The staged manifest exposes only the `concurrent` bin; drop the dev-only
  // `paseo` shim so the tarball never carries a second, unlinked entry point.
  rmSync(path.join(destRoot, "bin", "paseo"), { force: true });
}

export function stageNpmPackages({
  repoRoot = REPO_ROOT,
  outDir,
  version,
  repoUrl = "git+https://github.com/chof64/concurrent.git",
  requireWebUi = false,
} = {}) {
  if (!outDir) {
    throw new Error("outDir is required");
  }
  assertSafeOutDir(outDir, repoRoot);
  const rootPkg = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  const resolvedVersion = version || rootPkg.version;
  if (!resolvedVersion || !/^[0-9A-Za-z.+-]+$/.test(resolvedVersion)) {
    throw new Error(`Invalid publish version: ${resolvedVersion}`);
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const rootLicensePath = path.join(repoRoot, "LICENSE");
  const rootNoticePath = path.join(repoRoot, "NOTICE");
  const hasRootNotice = existsSync(rootNoticePath);
  const manifestEntries = [];

  for (const pkg of STAGED_PACKAGES) {
    const srcRoot = path.join(repoRoot, pkg.dir);
    const destRoot = path.join(outDir, pkg.slug);
    mkdirSync(destRoot, { recursive: true });

    if (pkg.slug === "server" && requireWebUi) {
      const webUiIndex = path.join(srcRoot, "dist/server/web-ui/index.html");
      if (!existsSync(webUiIndex)) {
        throw new Error(
          `Daemon web UI missing at ${webUiIndex}; run npm run build:daemon-web-ui before staging`,
        );
      }
    }

    for (const entry of pkg.copyEntries) {
      const srcPath = path.join(srcRoot, entry);
      if (!existsSync(srcPath)) {
        if (entry === "README.md" || entry === ".env.example") continue;
        throw new Error(`Missing build output ${srcPath}; run npm run build:server first`);
      }
      const destPath = path.join(destRoot, entry);
      mkdirSync(path.dirname(destPath), { recursive: true });
      cpSync(srcPath, destPath, {
        recursive: true,
        filter: (filePath) => !filePath.endsWith(".map"),
      });
    }

    removeDevOnlyPackageFiles(pkg, destRoot);

    const pkgLicense = path.join(srcRoot, "LICENSE");
    if (existsSync(pkgLicense)) {
      cpSync(pkgLicense, path.join(destRoot, "LICENSE"));
    } else if (existsSync(rootLicensePath)) {
      cpSync(rootLicensePath, path.join(destRoot, "LICENSE"));
    }

    if (hasRootNotice) {
      cpSync(rootNoticePath, path.join(destRoot, "NOTICE"));
    }

    const rawManifest = JSON.parse(readFileSync(path.join(srcRoot, "package.json"), "utf8"));
    const stagedManifest = rewriteStagedManifest(rawManifest, {
      dir: pkg.dir,
      published: pkg.published,
      version: resolvedVersion,
      repoUrl,
      includeNotice: hasRootNotice,
    });
    writeFileSync(
      path.join(destRoot, "package.json"),
      `${JSON.stringify(stagedManifest, null, 2)}\n`,
    );

    rewriteTree(destRoot);

    manifestEntries.push({
      name: pkg.published,
      internal: pkg.internal,
      dir: pkg.slug,
      version: resolvedVersion,
    });
  }

  const manifestPath = path.join(outDir, "manifest.json");
  writeFileSync(
    manifestPath,
    `${JSON.stringify({ version: resolvedVersion, packages: manifestEntries }, null, 2)}\n`,
  );

  return { version: resolvedVersion, outDir, manifestPath, packages: manifestEntries };
}

function parseArgs(argv) {
  const args = { outDir: "", version: "", requireWebUi: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      const value = argv[++index];
      if (!value) throw new Error("--out requires a directory path");
      args.outDir = path.resolve(value);
    } else if (arg === "--version") {
      const value = argv[++index];
      if (!value) throw new Error("--version requires a value");
      args.version = value;
    } else if (arg === "--require-web-ui") {
      args.requireWebUi = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!args.outDir) {
    throw new Error(
      "Usage: node scripts/stage-npm-packages.mjs --out <dir> [--version <version>] [--require-web-ui]",
    );
  }
  return args;
}

if (isMainModule(import.meta.url)) {
  const result = stageNpmPackages(parseArgs(process.argv.slice(2)));
  console.log(
    `Staged ${result.packages.length} npm packages (${result.version}) in ${result.outDir}`,
  );
}
