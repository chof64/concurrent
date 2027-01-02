// Modified in 2027 for Concurrent (@chof64/concurrent)
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const { smokePackagedDesktopApp } = require("../e2e/packaged-app-smoke.js");

const { installLinuxLauncher } = require("./linux-sandbox");

const EXECUTABLE_NAME = "Concurrent";
const BUILD_DIR = path.resolve(__dirname, "..", "build");

// electron-builder arch enum → Node.js arch string
const ARCH_MAP = { 0: "ia32", 1: "x64", 2: "armv7l", 3: "arm64", 4: "universal" };

const RIPGREP_PLATFORM_DIR = {
  darwin: { arm64: "arm64-darwin", x64: "x64-darwin" },
  linux: { arm64: "arm64-linux", x64: "x64-linux" },
  win32: { arm64: "arm64-win32", x64: "x64-win32" },
};

function rmSafe(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function pruneChildrenExcept(parent, keep) {
  if (!fs.existsSync(parent)) return;
  for (const entry of fs.readdirSync(parent)) {
    if (!keep.has(entry)) {
      rmSafe(path.join(parent, entry));
    }
  }
}

function pruneClaudeAgentSdk(nodeModules, platform, arch) {
  const keepName = RIPGREP_PLATFORM_DIR[platform]?.[arch];
  const roots = [
    nodeModules,
    path.join(nodeModules, "@chof64", "concurrent-server", "node_modules"),
  ];

  for (const root of roots) {
    const vendorRoot = path.join(root, "@anthropic-ai", "claude-agent-sdk", "vendor");
    if (keepName) {
      pruneChildrenExcept(path.join(vendorRoot, "ripgrep"), new Set(["COPYING", keepName]));
      pruneChildrenExcept(path.join(vendorRoot, "tree-sitter-bash"), new Set([keepName]));
    }

    // SDK ≥0.2.113 ships per-platform Claude Code binaries via optionalDependencies
    // (~210 MB each). Paseo requires user-installed `claude` on PATH, matching how
    // Codex/OpenCode are integrated, so drop every bundled copy.
    const anthropicDir = path.join(root, "@anthropic-ai");
    if (fs.existsSync(anthropicDir)) {
      for (const entry of fs.readdirSync(anthropicDir)) {
        if (entry.startsWith("claude-agent-sdk-")) {
          rmSafe(path.join(anthropicDir, entry));
        }
      }
    }
  }
}

function pruneNodePty(nodeModules, platform, arch) {
  const prebuilds = path.join(nodeModules, "node-pty", "prebuilds");
  pruneChildrenExcept(prebuilds, new Set([`${platform}-${arch}`]));

  if (platform !== "win32") {
    rmSafe(path.join(nodeModules, "node-pty", "third_party"));
  }
}

function pruneSharpLibvips(nodeModules, platform, arch) {
  const prefix = `sharp-libvips-${platform}-${arch}`;
  const imgDir = path.join(nodeModules, "@img");
  if (!fs.existsSync(imgDir)) return;

  for (const entry of fs.readdirSync(imgDir)) {
    if (
      entry.startsWith("sharp-") &&
      entry !== prefix &&
      !entry.startsWith(`sharp-${platform}-${arch}`)
    ) {
      rmSafe(path.join(imgDir, entry));
    }
  }
}

function pruneNativeModules(appOutDir, platform, arch) {
  const resourcesDir =
    platform === "darwin"
      ? path.join(appOutDir, `${EXECUTABLE_NAME}.app`, "Contents", "Resources")
      : path.join(appOutDir, "resources");

  const nodeModules = path.join(resourcesDir, "app.asar.unpacked", "node_modules");
  if (!fs.existsSync(nodeModules)) return;

  const before = dirSizeSync(nodeModules);

  pruneClaudeAgentSdk(nodeModules, platform, arch);
  pruneNodePty(nodeModules, platform, arch);
  pruneSharpLibvips(nodeModules, platform, arch);

  const after = dirSizeSync(nodeModules);
  const savedMB = ((before - after) / 1024 / 1024).toFixed(1);
  console.log(`Pruned native modules: ${savedMB} MB removed (${fmtMB(before)} → ${fmtMB(after)})`);
}

function dirSizeSync(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) {
      try {
        total += fs.statSync(path.join(entry.parentPath || entry.path, entry.name)).size;
      } catch {}
    }
  }
  return total;
}

function fmtMB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Bundle layouts codesign must seal explicitly once `--deep` is gone. Electron
// ships .app helpers and .frameworks; the rest keeps future layouts covered.
const MAC_SIGNABLE_BUNDLE_SUFFIXES = [".app", ".framework", ".xpc", ".appex", ".bundle"];

// Mach-O magic numbers as read big-endian, covering thin and fat binaries in
// either byte order.
const MACHO_MAGIC_NUMBERS = new Set([
  0xfeedface, 0xfeedfacf, 0xcafebabe, 0xcafebabf, 0xcefaedfe, 0xcffaedfe, 0xbebafeca, 0xbfbafeca,
]);

function isMachOFile(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, "r");
    const header = Buffer.alloc(4);
    if (fs.readSync(fd, header, 0, 4, 0) !== 4) {
      return false;
    }
    return MACHO_MAGIC_NUMBERS.has(header.readUInt32BE(0));
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

function collectMacAdhocSignTargets(appPath) {
  const files = [];
  const bundles = [];
  const pending = [appPath];
  while (pending.length > 0) {
    const dir = pending.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      // Never chase symlinks: versioned frameworks expose the same binary
      // through Versions/Current aliases, and codesign resolves them itself.
      if (entry.isSymbolicLink()) {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (MAC_SIGNABLE_BUNDLE_SUFFIXES.some((suffix) => entry.name.endsWith(suffix))) {
          bundles.push(fullPath);
        }
        pending.push(fullPath);
      } else if (entry.isFile() && isMachOFile(fullPath)) {
        files.push(fullPath);
      }
    }
  }
  // Innermost first so each bundle seals already-signed code.
  const byDepthDescending = (a, b) => b.split(path.sep).length - a.split(path.sep).length;
  files.sort(byDepthDescending);
  bundles.sort(byDepthDescending);
  return { files, bundles };
}

function entitlementsForAdhocBundle(
  bundlePath,
  { frameworksDir, inheritEntitlements, pluginEntitlements },
) {
  if (path.dirname(bundlePath) !== frameworksDir || !bundlePath.endsWith(".app")) {
    return null;
  }
  if (path.basename(bundlePath, ".app") === `${EXECUTABLE_NAME} Helper (Plugin)`) {
    return pluginEntitlements;
  }
  return inheritEntitlements;
}

function defaultCaptureSignature(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  const output = [result.stdout, result.stderr, result.error?.message]
    .filter((part) => typeof part === "string" && part.length > 0)
    .join("\n");
  return { status: result.status ?? 1, output };
}

const MAC_HARDENED_RUNTIME_FLAG_PATTERN = /flags=0x[0-9a-f]+\([^)]*\bruntime\b[^)]*\)/i;

function verifyMacAdhocSignatures(files, { capture = defaultCaptureSignature } = {}) {
  for (const file of files) {
    const { status, output } = capture("codesign", ["--display", "--verbose=4", file]);
    if (status !== 0 || !output.includes("Signature=adhoc")) {
      throw new Error(
        `Ad-hoc signing verification failed for ${file} (code ${status}): expected Signature=adhoc.\n` +
          `A nested binary keeps a foreign Team ID, and dyld aborts the launch with "different Team IDs".\n` +
          `Output:\n${output || "<empty>"}`,
      );
    }
    if (MAC_HARDENED_RUNTIME_FLAG_PATTERN.test(output)) {
      throw new Error(
        `Ad-hoc signing verification failed for ${file}: unexpected Hardened Runtime flag.\n` +
          `Ad-hoc signatures have no Team ID, so --options runtime enables Library Validation and dyld aborts the launch with "different Team IDs" on SIP-enabled Macs.\n` +
          `Output:\n${output || "<empty>"}`,
      );
    }
  }
}

function adhocSignMacApp(appPath, { run = execFileSync, capture = defaultCaptureSignature } = {}) {
  const mainEntitlements = path.join(BUILD_DIR, "entitlements.mac.plist");
  const inheritEntitlements = path.join(BUILD_DIR, "entitlements.mac.inherit.plist");
  const pluginEntitlements = path.join(BUILD_DIR, "entitlements.mac.plugin.plist");
  const frameworksDir = path.join(appPath, "Contents", "Frameworks");

  // Never `codesign --deep`: it silently skips nested frameworks, leaving them
  // on Electron's Team ID while the main binary goes ad-hoc, and dyld then
  // aborts the launch. Never `--options runtime` on ad-hoc builds either:
  // Hardened Runtime enables Library Validation, which requires a matching
  // non-empty Team ID, so SIP-enabled Macs abort when loading Electron
  // Framework with "different Team IDs". Sign every binary and bundle
  // explicitly, innermost first, without Hardened Runtime.
  const { files, bundles } = collectMacAdhocSignTargets(appPath);

  for (const file of files) {
    run("codesign", ["--force", "--sign", "-", file], {
      stdio: "inherit",
    });
  }

  for (const bundle of bundles) {
    const args = ["--force", "--sign", "-"];
    const entitlements = entitlementsForAdhocBundle(bundle, {
      frameworksDir,
      inheritEntitlements,
      pluginEntitlements,
    });
    if (entitlements !== null) {
      args.push("--entitlements", entitlements);
    }
    args.push(bundle);
    run("codesign", args, { stdio: "inherit" });
  }

  run("codesign", ["--force", "--sign", "-", "--entitlements", mainEntitlements, appPath], {
    stdio: "inherit",
  });

  verifyMacAdhocSignatures(files, { capture });
}

exports.default = async function afterPack(context) {
  const platform = context.electronPlatformName;
  const arch = ARCH_MAP[context.arch] || process.arch;

  pruneNativeModules(context.appOutDir, platform, arch);

  let smokeTarget = null;

  if (platform === "darwin" && process.env.CONCURRENT_MAC_ADHOC_SIGN === "1") {
    const appPath = path.join(context.appOutDir, `${EXECUTABLE_NAME}.app`);
    adhocSignMacApp(appPath);
    smokeTarget = appPath;
  }

  if (platform === "linux") {
    installLinuxLauncher(context.appOutDir);
  }

  if (platform === "linux" || platform === "win32") {
    smokeTarget = context.appOutDir;
  }

  if (smokeTarget !== null) {
    if (arch !== process.arch) {
      console.log(
        `Skipping packaged-app smoke: build arch ${arch} differs from host ${process.arch}.`,
      );
    } else {
      await smokeUnpackedAppIfRequested(smokeTarget);
    }
  }
};

exports.adhocSignMacApp = adhocSignMacApp;

async function smokeUnpackedAppIfRequested(appOutDir) {
  if (process.env.CONCURRENT_DESKTOP_SMOKE !== "1") {
    return;
  }

  await smokePackagedDesktopApp({
    appPath: appOutDir,
  });
}
