// Modified in 2027 for Concurrent (@chof64/concurrent)
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, posix, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const requireFromTest = createRequire(import.meta.url);

function parseBooleanEntitlementKeys(plistPath: string): string[] {
  const xml = readFileSync(plistPath, "utf8");
  const keys: string[] = [];
  const pattern = /<key>([^<]+)<\/key>\s*<(true|false)\/>/g;
  for (const match of xml.matchAll(pattern)) {
    if (match[2] === "true") {
      keys.push(match[1]!);
    }
  }
  return keys.sort();
}

function writeExecutable(filePath: string, contents: string): void {
  writeFileSync(filePath, contents, "utf8");
  chmodSync(filePath, 0o755);
}

function createFakeMacBundle(options: {
  includePluginHelper: boolean;
  includeGenericHelper?: boolean;
}): {
  root: string;
  shimPath: string;
} {
  const root = mkdtempSync(join(tmpdir(), "paseo-cli-shim-test-"));
  const appPath = join(root, "Concurrent.app");
  const contentsPath = join(appPath, "Contents");
  const resourcesPath = join(contentsPath, "Resources");
  const shimPath = join(resourcesPath, "bin", "concurrent");
  const mainPath = join(contentsPath, "MacOS", "Concurrent");
  const genericHelperPath = join(
    contentsPath,
    "Frameworks",
    "Concurrent Helper.app",
    "Contents",
    "MacOS",
    "Concurrent Helper",
  );
  const pluginHelperPath = join(
    contentsPath,
    "Frameworks",
    "Concurrent Helper (Plugin).app",
    "Contents",
    "MacOS",
    "Concurrent Helper (Plugin)",
  );

  mkdirSync(dirname(shimPath), { recursive: true });
  mkdirSync(dirname(mainPath), { recursive: true });
  copyFileSync(join(packageRoot, "bin", "concurrent"), shimPath);
  chmodSync(shimPath, 0o755);

  writeExecutable(mainPath, "#!/bin/sh\necho main-executable\n");

  if (options.includeGenericHelper) {
    mkdirSync(dirname(genericHelperPath), { recursive: true });
    writeExecutable(genericHelperPath, "#!/bin/sh\necho generic-helper-executable\n");
  }

  if (options.includePluginHelper) {
    mkdirSync(dirname(pluginHelperPath), { recursive: true });
    writeExecutable(
      pluginHelperPath,
      [
        "#!/bin/sh",
        'printf "plugin-helper env=%s/%s cli=%s\\n" "$ELECTRON_RUN_AS_NODE" "$CONCURRENT_NODE_ENV" "$CONCURRENT_CLI"',
        'printf "args=%s\\n" "$*"',
        "",
      ].join("\n"),
    );
  }

  return { root, shimPath };
}

describe("desktop packaging", () => {
  it("uses an Electron runtime whose Squirrel handoff explicitly wakes ShipIt", () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
      devDependencies?: Record<string, string>;
    };
    const electronVersion = pkg.devDependencies?.electron ?? "0.0.0";
    const electronMajor = Number(electronVersion.split(".")[0]);

    expect(electronMajor).toBeGreaterThanOrEqual(44);
  });

  it("requires macOS 13 or newer in the packaged application", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain('minimumSystemVersion: "13.0.0"');
  });

  it("unpacks server zsh shell integration files for external shells", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain(
      "node_modules/@chof64/concurrent-server/dist/server/terminal/shell-integration/**/*",
    );
    expect(config).not.toContain(
      "node_modules/@chof64/concurrent-server/dist/src/terminal/shell-integration/**/*",
    );
  });

  it("excludes package debug/source files from the packaged app", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain("!**/*.map");
    expect(config).toContain("!node_modules/@chof64/concurrent-*/src/**");
    expect(config).toContain("!node_modules/@chof64/concurrent-*/**/*.test.*");
    expect(config).toContain("!node_modules/@chof64/concurrent-*/**/*.spec.*");
  });

  it("excludes the bundled daemon web UI from the packaged app", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain("!node_modules/@chof64/concurrent-server/dist/server/web-ui/**");
  });

  it("uses the server skill catalog without a duplicate desktop resource", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
    const serverPackage = readFileSync(join(packageRoot, "..", "server", "package.json"), "utf8");
    const runtimeTrace = readFileSync(
      join(packageRoot, "..", "..", "scripts", "trace-daemon.mjs"),
      "utf8",
    );

    expect(config).not.toContain("from: ../../skills");
    expect(serverPackage).toContain("fs.rmSync('dist/server/skills',{recursive:true,force:true})");
    expect(serverPackage).toContain("fs.cpSync('../../skills','dist/server/skills'");
    expect(runtimeTrace).toContain('"packages/server/dist/server/skills/**"');
  });

  it("registers Concurrent agent links with the operating system", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain("name: Concurrent agent link");
    expect(config).not.toContain("- paseo");
    expect(config).toContain("- concurrent");
  });

  // electron-builder packs production dependencies declared in package.json into
  // app.asar. Runtime code in runtime-paths.ts and bin/concurrent dynamically resolves
  // these workspace packages by string, so static analysis (TypeScript, Knip) cannot
  // see the link. If a runtime-required workspace dep is dropped from
  // dependencies, the build still succeeds but ships a broken bundle. This
  // assertion is the safety net.
  it("declares all workspace packages required at runtime", () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    const deps = pkg.dependencies ?? {};

    for (const required of ["@chof64/concurrent-cli", "@chof64/concurrent-server"]) {
      expect(deps[required], `${required} must be declared in dependencies`).toBe("*");
    }
  });

  it("launches the packaged macOS CLI through Helper (Plugin) instead of the main app or generic Helper", () => {
    if (process.platform === "win32") return;

    const bundle = createFakeMacBundle({
      includePluginHelper: true,
      includeGenericHelper: true,
    });
    try {
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`plugin-helper env=1/production cli=${bundle.shimPath}`);
      expect(result.stdout).toContain("node-entrypoint-runner.js");
      expect(result.stdout).toContain("node-script");
      expect(result.stdout).toContain("@chof64/concurrent-cli/dist/index.js");
      expect(result.stdout).toContain("--version");
      expect(result.stdout).not.toContain("main-executable");
      expect(result.stdout).not.toContain("generic-helper-executable");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

  it("fails packaged macOS CLI startup when Helper (Plugin) is missing", () => {
    if (process.platform === "win32") return;

    const bundle = createFakeMacBundle({
      includePluginHelper: false,
      includeGenericHelper: true,
    });
    try {
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Bundled Concurrent Helper (Plugin) executable not found");
      expect(result.stdout).not.toContain("main-executable");
      expect(result.stdout).not.toContain("generic-helper-executable");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

  it("scopes macOS disable-library-validation to Helper (Plugin) while keeping main app and other helpers library-validated", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
    expect(config).toContain("hardenedRuntime: true");
    expect(config).toContain("sign: ./scripts/mac-sign.js");
    expect(config).toContain("entitlements: build/entitlements.mac.plist");
    expect(config).toContain("entitlementsInherit: build/entitlements.mac.inherit.plist");

    const appEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.plist"),
    );
    const inheritEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.inherit.plist"),
    );
    const pluginEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.plugin.plist"),
    );

    expect(appEntitlements).toEqual([
      "com.apple.security.cs.allow-jit",
      "com.apple.security.device.audio-input",
    ]);
    expect(appEntitlements).not.toContain("com.apple.security.cs.disable-library-validation");
    expect(appEntitlements).not.toContain("com.apple.security.cs.allow-unsigned-executable-memory");

    expect(inheritEntitlements).toEqual(["com.apple.security.cs.allow-jit"]);
    expect(inheritEntitlements).not.toContain("com.apple.security.cs.disable-library-validation");
    expect(inheritEntitlements).not.toContain("com.apple.security.device.audio-input");

    expect(pluginEntitlements).toEqual([
      "com.apple.security.cs.allow-jit",
      "com.apple.security.cs.allow-unsigned-executable-memory",
      "com.apple.security.cs.disable-library-validation",
    ]);
    for (const key of pluginEntitlements) {
      expect(key).not.toMatch(/^com\.apple\.security\.(device|personal-information|automation)\./);
    }
  });

  it("overrides only Helper (Plugin) entitlements through the mac.sign entry point while preserving electron-builder defaults", async () => {
    interface MacSignOptions {
      app: string;
      platform: string;
      optionsForFile?: (filePath: string) => Record<string, unknown>;
    }

    const macSign = requireFromTest(join(packageRoot, "scripts", "mac-sign.js")) as {
      default: (opts: MacSignOptions) => Promise<void>;
      sign: (opts: MacSignOptions) => Promise<void>;
      PLUGIN_HELPER_ENTITLEMENTS_PATH: string;
      createMacSigner: (deps?: {
        signAsync?: (opts: MacSignOptions) => Promise<void>;
        sleep?: (ms: number) => Promise<void>;
        maxAttempts?: number;
        baseDelayMs?: number;
      }) => (opts: MacSignOptions) => Promise<void>;
    };

    expect(macSign.default).toBe(macSign.sign);

    const appPath = "/tmp/release/mac-arm64/Paseo.app";
    const appPlist = join(packageRoot, "build", "entitlements.mac.plist");
    const inheritPlist = join(packageRoot, "build", "entitlements.mac.inherit.plist");
    const loginHelperPlist = join(packageRoot, "build", "entitlements.mac.login.plist");

    const received: MacSignOptions[] = [];
    const sleeps: number[] = [];
    const signMacApp = macSign.createMacSigner({
      signAsync: async (opts) => {
        received.push(opts);
        if (received.length < 3) {
          throw new Error("The timestamp service is not available.");
        }
      },
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      maxAttempts: 4,
      baseDelayMs: 100,
    });

    await signMacApp({
      app: appPath,
      platform: "darwin",
      optionsForFile: (filePath) => {
        let entitlements = inheritPlist;
        if (filePath === appPath) {
          entitlements = appPlist;
        } else if (filePath.includes("Library/LoginItems")) {
          entitlements = loginHelperPlist;
        }
        return {
          entitlements,
          hardenedRuntime: true,
          timestamp: "http://timestamp.apple.com/ts01",
          additionalArguments: ["--strict"],
        };
      },
    });

    expect(received).toHaveLength(3);
    expect(sleeps).toEqual([100, 200]);

    const forwarded = received[0]!;
    const forFile = (relativePath: string) =>
      forwarded.optionsForFile!(relativePath ? posix.join(appPath, relativePath) : appPath);

    expect(forFile("")).toEqual({
      hardenedRuntime: true,
      timestamp: "http://timestamp.apple.com/ts01",
      additionalArguments: ["--strict"],
      entitlements: appPlist,
    });

    expect(forFile("Contents/Frameworks/Paseo Helper (Plugin).app")).toEqual({
      hardenedRuntime: true,
      timestamp: "http://timestamp.apple.com/ts01",
      additionalArguments: ["--strict"],
      entitlements: macSign.PLUGIN_HELPER_ENTITLEMENTS_PATH,
    });
    expect(
      forFile("Contents/Frameworks/Paseo Helper (Plugin).app/Contents/MacOS/Paseo Helper (Plugin)")
        .entitlements,
    ).toBe(macSign.PLUGIN_HELPER_ENTITLEMENTS_PATH);

    for (const libraryValidatedPath of [
      "Contents/Frameworks/Paseo Helper.app",
      "Contents/Frameworks/Paseo Helper.app/Contents/MacOS/Paseo Helper",
      "Contents/Frameworks/Paseo Helper (GPU).app",
      "Contents/Frameworks/Paseo Helper (GPU).app/Contents/MacOS/Paseo Helper (GPU)",
      "Contents/Frameworks/Paseo Helper (Renderer).app",
      "Contents/Frameworks/Paseo Helper (Renderer).app/Contents/MacOS/Paseo Helper (Renderer)",
      "Contents/Frameworks/Squirrel.framework/Versions/A/Resources/ShipIt",
      "Contents/Resources/app.asar.unpacked/Paseo Helper (Plugin).app/Contents/MacOS/fake",
    ]) {
      expect(forFile(libraryValidatedPath).entitlements, libraryValidatedPath).toBe(inheritPlist);
    }

    expect(forFile("Contents/Library/LoginItems/Paseo Login Helper.app").entitlements).toBe(
      loginHelperPlist,
    );

    const masReceived: MacSignOptions[] = [];
    const masOpts: MacSignOptions = { app: appPath, platform: "mas" };
    await macSign.createMacSigner({
      signAsync: async (opts) => {
        masReceived.push(opts);
      },
    })(masOpts);
    expect(masReceived).toEqual([masOpts]);
  });

  it("verifies signed macOS entitlements and live ad-hoc addon dlopen behavior in packaged smoke", () => {
    const smoke = requireFromTest(join(packageRoot, "e2e", "packaged-app-smoke.js")) as {
      assertDarwinSigningAndLibraryValidation: (
        appPath: string,
        deps?: {
          platform?: NodeJS.Platform;
          arch?: string;
          log?: (message: string) => void;
          spawnSync?: (
            command: string,
            args: string[],
            options?: Record<string, unknown>,
          ) => { status: number | null; stdout: string; stderr: string };
        },
      ) => void;
    };

    const root = mkdtempSync(join(tmpdir(), "paseo-darwin-smoke-test-"));
    try {
      const appPath = join(root, "Concurrent.app");
      const pluginHelperExe = join(
        appPath,
        "Contents",
        "Frameworks",
        "Concurrent Helper (Plugin).app",
        "Contents",
        "MacOS",
        "Concurrent Helper (Plugin)",
      );
      const genericHelperExe = join(
        appPath,
        "Contents",
        "Frameworks",
        "Concurrent Helper.app",
        "Contents",
        "MacOS",
        "Concurrent Helper",
      );
      const bundledAddon = join(
        appPath,
        "Contents",
        "Resources",
        "app.asar.unpacked",
        "node_modules",
        "@chof64",
        "concurrent-server",
        "node_modules",
        "node-pty",
        "prebuilds",
        "darwin-arm64",
        "pty.node",
      );
      mkdirSync(dirname(pluginHelperExe), { recursive: true });
      mkdirSync(dirname(genericHelperExe), { recursive: true });
      mkdirSync(dirname(bundledAddon), { recursive: true });
      writeExecutable(pluginHelperExe, "#!/bin/sh\n");
      writeExecutable(genericHelperExe, "#!/bin/sh\n");
      writeFileSync(bundledAddon, "fake-mach-o");

      const entitlementsByPath = new Map<string, string>([
        [appPath, readFileSync(join(packageRoot, "build", "entitlements.mac.plist"), "utf8")],
        [
          join(appPath, "Contents", "Frameworks", "Concurrent Helper.app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Concurrent Helper (GPU).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Concurrent Helper (Renderer).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Concurrent Helper (Plugin).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.plugin.plist"), "utf8"),
        ],
      ]);

      const invocations: Array<{ command: string; args: string[] }> = [];
      const createFakeSpawn = (overrides?: {
        genericHelperResult?: { status: number; stdout: string; stderr: string };
        sipEnabled?: boolean;
        missingRuntimeFlagFor?: string;
        unsignedCodeSignFor?: string;
        defaultCodeSignFlags?: string;
        entitlementsOverride?: Map<string, string>;
      }) => {
        const map = overrides?.entitlementsOverride ?? entitlementsByPath;
        const sipStatusLine = `System Integrity Protection status: ${overrides?.sipEnabled === false ? "disabled" : "enabled"}.\n`;
        const genericHelperResult = overrides?.genericHelperResult ?? {
          status: 1,
          stdout: "",
          stderr:
            "Error: dlopen(pty.node): code signature not valid for use in process: mapping process and mapped file (non-platform) have different Team IDs",
        };
        return (command: string, args: string[]) => {
          invocations.push({ command, args });
          if (command === "codesign") {
            if (args[0] === "-d" && args[1] === "-v") {
              if (overrides?.unsignedCodeSignFor === args[2]) {
                return { status: 1, stdout: "", stderr: "code object is not signed at all\n" };
              }
              const flags =
                overrides?.missingRuntimeFlagFor === args[2]
                  ? "flags=0x0(none)"
                  : (overrides?.defaultCodeSignFlags ?? "flags=0x10000(runtime)");
              return { status: 0, stdout: "", stderr: `CodeDirectory v=20500 size=100 ${flags}\n` };
            }
            if (args[0] === "-d" && args[1] === "--entitlements") {
              return { status: 0, stdout: map.get(args[3]!) ?? "", stderr: "" };
            }
            if (args[0] === "--force") {
              return { status: 0, stdout: "", stderr: "" };
            }
          }
          if (command === "csrutil") {
            return { status: 0, stdout: sipStatusLine, stderr: "" };
          }
          if (command === pluginHelperExe) {
            return { status: 0, stdout: "fork,open,process,resize\n", stderr: "" };
          }
          if (command === genericHelperExe) {
            return genericHelperResult;
          }
          return { status: 1, stdout: "", stderr: `Unexpected command: ${command}` };
        };
      };

      const addonLoadedResult = { status: 0, stdout: "fork,open,process,resize\n", stderr: "" };

      smoke.assertDarwinSigningAndLibraryValidation(appPath, {
        platform: "darwin",
        arch: "arm64",
        log: () => {},
        spawnSync: createFakeSpawn(),
      });

      expect(
        invocations.some((call) => call.command === "codesign" && call.args[0] === "--force"),
      ).toBe(true);
      expect(invocations.some((call) => call.command === pluginHelperExe)).toBe(true);
      expect(invocations.some((call) => call.command === genericHelperExe)).toBe(true);

      // When SIP is enabled, generic Helper must reject the ad-hoc-signed addon.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: addonLoadedResult,
            sipEnabled: true,
          }),
        }),
      ).toThrow(/Expected generic Helper to reject ad-hoc-signed addon/);

      // When host SIP is disabled (e.g. GitHub Actions macOS runners), the smoke still passes
      // after confirming Hardened Runtime flags, per-bundle entitlements, and Helper (Plugin) dlopen.
      const sipDisabledLogs: string[] = [];
      smoke.assertDarwinSigningAndLibraryValidation(appPath, {
        platform: "darwin",
        arch: "arm64",
        log: (message) => sipDisabledLogs.push(message),
        spawnSync: createFakeSpawn({
          genericHelperResult: addonLoadedResult,
          sipEnabled: false,
        }),
      });
      expect(sipDisabledLogs.some((line) => line.includes("host SIP is disabled"))).toBe(true);

      // When allowUnsigned is enabled (ad-hoc signed builds), Hardened Runtime must be absent
      // so SIP-enabled Macs do not abort on Library Validation ("different Team IDs").
      const unsignedLogs: string[] = [];
      smoke.assertDarwinSigningAndLibraryValidation(appPath, {
        platform: "darwin",
        arch: "arm64",
        allowUnsigned: true,
        log: (message) => unsignedLogs.push(message),
        spawnSync: createFakeSpawn({
          genericHelperResult: addonLoadedResult,
          sipEnabled: true,
          defaultCodeSignFlags: "flags=0x2(adhoc)",
        }),
      });
      expect(unsignedLogs.some((line) => line.includes("app bundle is ad-hoc signed"))).toBe(true);

      // Ad-hoc bundles carrying Hardened Runtime must fail smoke even on SIP-disabled CI runners.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          allowUnsigned: true,
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: addonLoadedResult,
            sipEnabled: false,
            defaultCodeSignFlags: "flags=0x10002(adhoc,runtime)",
          }),
        }),
      ).toThrow(/Unexpected Hardened Runtime flag on ad-hoc Concurrent\.app/);

      // An unsigned bundle on the ad-hoc path must report a codesign failure, not a missing runtime flag.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          allowUnsigned: true,
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: addonLoadedResult,
            sipEnabled: false,
            defaultCodeSignFlags: "flags=0x2(adhoc)",
            unsignedCodeSignFor: join(appPath, "Contents", "Frameworks", "Concurrent Helper.app"),
          }),
        }),
      ).toThrow(/codesign -d -v failed for Concurrent Helper\.app/);

      // Even when SIP is disabled, an unrelated non-zero generic Helper failure must still fail smoke.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: { status: 134, stdout: "", stderr: "Abort trap: 6" },
            sipEnabled: false,
          }),
        }),
      ).toThrow(/Expected generic Helper to reject ad-hoc-signed addon/);

      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            missingRuntimeFlagFor: join(appPath, "Contents", "Frameworks", "Concurrent Helper.app"),
          }),
        }),
      ).toThrow(/Expected Hardened Runtime flag on Concurrent Helper\.app/);

      const badEntitlements = new Map(entitlementsByPath);
      badEntitlements.set(
        appPath,
        readFileSync(join(packageRoot, "build", "entitlements.mac.plugin.plist"), "utf8"),
      );
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({ entitlementsOverride: badEntitlements }),
        }),
      ).toThrow(/Unexpected macOS entitlements on Concurrent\.app/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

it("installs the Linux helper as root-owned 4755 regardless of root's namespace access", () => {
  const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
  expect(config).toContain("afterInstall: scripts/linux-sandbox/after-install.tpl");
  const installer = readFileSync(
    join(packageRoot, "scripts/linux-sandbox/after-install.tpl"),
    "utf8",
  );
  expect(installer).not.toContain("unshare");
  expect(installer).toContain("chown root:root '/opt/${sanitizedProductName}/chrome-sandbox'");
  expect(installer).toContain("chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox'");
  expect(installer).not.toContain("chmod 0755");
});

it("prunes bundled Claude Agent SDK binaries whether hoisted or nested under @chof64/concurrent-server", async () => {
  const afterPack = requireFromTest("../../scripts/after-pack.js").default as (context: {
    appOutDir: string;
    electronPlatformName: string;
    arch: number;
  }) => Promise<void>;

  const root = mkdtempSync(join(tmpdir(), "paseo-after-pack-claude-sdk-"));
  try {
    const appOutDir = join(root, "dist");
    const unpackedNodeModules = join(
      appOutDir,
      "Concurrent.app",
      "Contents",
      "Resources",
      "app.asar.unpacked",
      "node_modules",
    );
    const roots = [
      unpackedNodeModules,
      join(unpackedNodeModules, "@chof64", "concurrent-server", "node_modules"),
    ];

    const fixtures = roots.map((moduleRoot) => {
      const bundledDir = join(moduleRoot, "@anthropic-ai", "claude-agent-sdk-darwin-arm64");
      const bundledBinary = join(bundledDir, "claude");
      const foreignRipgrepDir = join(
        moduleRoot,
        "@anthropic-ai",
        "claude-agent-sdk",
        "vendor",
        "ripgrep",
        "x64-linux",
      );
      const foreignRipgrep = join(foreignRipgrepDir, "rg");
      const keptRipgrep = join(
        moduleRoot,
        "@anthropic-ai",
        "claude-agent-sdk",
        "vendor",
        "ripgrep",
        "arm64-darwin",
        "rg",
      );
      mkdirSync(dirname(bundledBinary), { recursive: true });
      mkdirSync(dirname(foreignRipgrep), { recursive: true });
      mkdirSync(dirname(keptRipgrep), { recursive: true });
      writeFileSync(bundledBinary, "fake-claude-binary");
      writeFileSync(foreignRipgrep, "foreign-rg");
      writeFileSync(keptRipgrep, "kept-rg");
      return { bundledDir, foreignRipgrepDir, keptRipgrep };
    });

    await afterPack({ appOutDir, electronPlatformName: "darwin", arch: 3 });

    for (const { bundledDir, foreignRipgrepDir, keptRipgrep } of fixtures) {
      expect(existsSync(bundledDir)).toBe(false);
      expect(existsSync(foreignRipgrepDir)).toBe(false);
      expect(existsSync(keptRipgrep)).toBe(true);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

interface AfterPackScript {
  adhocSignMacApp: (
    appPath: string,
    deps?: {
      run?: (command: string, args: string[], options?: unknown) => void;
      capture?: (command: string, args: string[]) => { status: number | null; output: string };
    },
  ) => void;
}

function requireAfterPack(): AfterPackScript {
  return requireFromTest(join(packageRoot, "scripts", "after-pack.js")) as AfterPackScript;
}

function writeMachOFile(filePath: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  // Little-endian 64-bit Mach-O magic (CF FA ED FE), as shipped in arm64 Mac binaries.
  writeFileSync(filePath, Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 0x00, 0x00, 0x00, 0x00]));
  chmodSync(filePath, 0o755);
}

function createAdhocSignFixture(): {
  root: string;
  appPath: string;
  machOFiles: string[];
  plainFiles: string[];
  frameworkBundle: string;
  genericHelperBundle: string;
  pluginHelperBundle: string;
} {
  const root = mkdtempSync(join(tmpdir(), "paseo-adhoc-sign-"));
  const appPath = join(root, "Concurrent.app");
  const frameworkBundle = join(appPath, "Contents", "Frameworks", "Electron Framework.framework");
  const genericHelperBundle = join(appPath, "Contents", "Frameworks", "Concurrent Helper.app");
  const pluginHelperBundle = join(
    appPath,
    "Contents",
    "Frameworks",
    "Concurrent Helper (Plugin).app",
  );
  const machOFiles = [
    join(appPath, "Contents", "MacOS", "Concurrent"),
    join(frameworkBundle, "Versions", "A", "Electron Framework"),
    join(frameworkBundle, "Versions", "A", "Libraries", "libffmpeg.dylib"),
    join(genericHelperBundle, "Contents", "MacOS", "Concurrent Helper"),
    join(pluginHelperBundle, "Contents", "MacOS", "Concurrent Helper (Plugin)"),
    join(
      appPath,
      "Contents",
      "Resources",
      "app.asar.unpacked",
      "node_modules",
      "node-pty",
      "prebuilds",
      "darwin-arm64",
      "pty.node",
    ),
  ];
  for (const file of machOFiles) {
    writeMachOFile(file);
  }
  const plainFiles = [
    join(appPath, "Contents", "Resources", "app.asar"),
    join(appPath, "Contents", "Info.plist"),
  ];
  for (const file of plainFiles) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "not-code");
  }
  // Versioned-framework symlinks resolve inside codesign; signing must not chase them.
  symlinkSync("A", join(frameworkBundle, "Versions", "Current"));
  return {
    root,
    appPath,
    machOFiles,
    plainFiles,
    frameworkBundle,
    genericHelperBundle,
    pluginHelperBundle,
  };
}

it("ad-hoc signs every nested macOS binary bottom-up without --deep or Hardened Runtime", () => {
  const { adhocSignMacApp } = requireAfterPack();
  const {
    root,
    appPath,
    machOFiles,
    plainFiles,
    frameworkBundle,
    genericHelperBundle,
    pluginHelperBundle,
  } = createAdhocSignFixture();
  try {
    const calls: Array<{ command: string; args: string[] }> = [];
    const inspections: string[] = [];
    adhocSignMacApp(appPath, {
      run: (command, args) => {
        calls.push({ command, args });
      },
      capture: (command, args) => {
        expect(command).toBe("codesign");
        inspections.push(args[args.length - 1]!);
        return {
          status: 0,
          output:
            "Executable=/fake\nCodeDirectory v=20400 size=100 flags=0x2(adhoc)\nSignature=adhoc\n",
        };
      },
    });

    // Regression guards:
    // - `codesign --deep` silently leaves nested frameworks on a foreign Team ID.
    // - `--options runtime` on an ad-hoc signature enables Library Validation without a Team ID,
    //   causing SIP-enabled Macs to abort at launch with "different Team IDs".
    for (const call of calls) {
      expect(call.args).not.toContain("--deep");
      expect(call.args).not.toContain("--options");
      expect(call.args).not.toContain("runtime");
    }

    for (const file of machOFiles) {
      const matches = calls.filter(
        (call) => call.command === "codesign" && call.args[call.args.length - 1] === file,
      );
      expect(matches).toEqual([{ command: "codesign", args: ["--force", "--sign", "-", file] }]);
    }
    for (const file of plainFiles) {
      expect(calls.map((call) => call.args[call.args.length - 1])).not.toContain(file);
    }

    const bundleCall = (bundle: string) =>
      calls.find(
        (call) => call.command === "codesign" && call.args[call.args.length - 1] === bundle,
      );
    expect(bundleCall(frameworkBundle)?.args).toEqual(["--force", "--sign", "-", frameworkBundle]);
    expect(bundleCall(genericHelperBundle)?.args).toEqual([
      "--force",
      "--sign",
      "-",
      "--entitlements",
      join(packageRoot, "build", "entitlements.mac.inherit.plist"),
      genericHelperBundle,
    ]);
    expect(bundleCall(pluginHelperBundle)?.args).toEqual([
      "--force",
      "--sign",
      "-",
      "--entitlements",
      join(packageRoot, "build", "entitlements.mac.plugin.plist"),
      pluginHelperBundle,
    ]);

    const lastCall = calls[calls.length - 1]!;
    expect(lastCall).toEqual({
      command: "codesign",
      args: [
        "--force",
        "--sign",
        "-",
        "--entitlements",
        join(packageRoot, "build", "entitlements.mac.plist"),
        appPath,
      ],
    });

    // Innermost first: every binary precedes its containing bundle, and every
    // bundle precedes the main app seal.
    const callIndex = new Map(calls.map((call, index) => [call.args[call.args.length - 1], index]));
    const nestedBundles = [frameworkBundle, genericHelperBundle, pluginHelperBundle];
    for (const file of machOFiles) {
      expect(callIndex.get(file)!).toBeLessThan(callIndex.get(appPath)!);
      const container = nestedBundles.find((bundle) => file.startsWith(`${bundle}${sep}`));
      if (container) {
        expect(callIndex.get(file)!).toBeLessThan(callIndex.get(container)!);
      }
    }

    // Post-sign verification inspects every signed binary for a foreign Team ID or runtime flag.
    expect([...inspections].sort()).toEqual([...machOFiles].sort());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("fails the ad-hoc build when a signed binary carries the Hardened Runtime flag", () => {
  const { adhocSignMacApp } = requireAfterPack();
  const { root, appPath } = createAdhocSignFixture();
  try {
    expect(() =>
      adhocSignMacApp(appPath, {
        run: () => {},
        capture: () => ({
          status: 0,
          output:
            "Executable=/fake\nCodeDirectory v=20500 size=100 flags=0x10002(adhoc,runtime)\nSignature=adhoc\n",
        }),
      }),
    ).toThrow(/unexpected Hardened Runtime flag/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("fails the ad-hoc build when a nested binary keeps a foreign Team ID", () => {
  const { adhocSignMacApp } = requireAfterPack();
  const { root, appPath } = createAdhocSignFixture();
  try {
    expect(() =>
      adhocSignMacApp(appPath, {
        run: () => {},
        capture: () => ({
          status: 0,
          output: "Authority=Developer ID Application: Someone Else\nTeamIdentifier=FOREIGNTEAM\n",
        }),
      }),
    ).toThrow(/different Team IDs/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("fails the ad-hoc build when a nested binary is left unsigned", () => {
  const { adhocSignMacApp } = requireAfterPack();
  const { root, appPath } = createAdhocSignFixture();
  try {
    expect(() =>
      adhocSignMacApp(appPath, {
        run: () => {},
        capture: () => ({ status: 1, output: "code object is not signed at all" }),
      }),
    ).toThrow(/not signed/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
