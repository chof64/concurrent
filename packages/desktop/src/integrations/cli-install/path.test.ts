// Modified in 2027 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import { resolveCliInstallSourcePath, resolveCliShimPath } from "./path";

describe("cli-install-path", () => {
  it("uses the bundled shim for packaged macOS installs", () => {
    expect(
      resolveCliInstallSourcePath({
        platform: "darwin",
        isPackaged: true,
        executablePath: "/Applications/Concurrent.app/Contents/MacOS/Concurrent",
        shimPath: "/Applications/Concurrent.app/Contents/Resources/bin/concurrent",
      }),
    ).toBe("/Applications/Concurrent.app/Contents/Resources/bin/concurrent");
  });

  it("prefers the original AppImage path on linux", () => {
    expect(
      resolveCliInstallSourcePath({
        platform: "linux",
        isPackaged: true,
        executablePath: "/tmp/.mount_concurrent123/concurrent",
        shimPath: "/tmp/.mount_concurrent123/resources/bin/concurrent",
        appImagePath: "/home/user/Applications/Concurrent.AppImage",
      }),
    ).toBe("/home/user/Applications/Concurrent.AppImage");
  });

  it("uses the bundled shim for packaged linux installs outside an AppImage", () => {
    expect(
      resolveCliInstallSourcePath({
        platform: "linux",
        isPackaged: true,
        executablePath: "/opt/Concurrent/Concurrent",
        shimPath: "/opt/Concurrent/resources/bin/concurrent",
      }),
    ).toBe("/opt/Concurrent/resources/bin/concurrent");
  });

  it("falls back to the shim on windows and in development", () => {
    expect(
      resolveCliInstallSourcePath({
        platform: "win32",
        isPackaged: true,
        executablePath: "C:\\Users\\user\\AppData\\Local\\Programs\\Concurrent\\Concurrent.exe",
        shimPath:
          "C:\\Users\\user\\AppData\\Local\\Programs\\Concurrent\\resources\\bin\\concurrent.cmd",
      }),
    ).toBe("C:\\Users\\user\\AppData\\Local\\Programs\\Concurrent\\resources\\bin\\concurrent.cmd");

    expect(
      resolveCliInstallSourcePath({
        platform: "linux",
        isPackaged: false,
        executablePath: "/opt/Concurrent/concurrent",
        shimPath: "/opt/Concurrent/resources/bin/concurrent",
      }),
    ).toBe("/opt/Concurrent/resources/bin/concurrent");
  });
});

describe("CLI executable selection", () => {
  const resolveWorkspaceCli = () =>
    createRequire(import.meta.url).resolve("@chof64/concurrent-cli/bin/concurrent");

  it("uses the workspace CLI for an unpackaged Electron launcher", () => {
    expect(
      resolveCliShimPath({
        platform: "linux",
        isPackaged: false,
        executablePath: "/usr/bin/electron",
        resolveWorkspaceCli,
      }),
    ).toBe(resolveWorkspaceCli());
  });

  it("uses the application shim for a packaged launcher", () => {
    expect(
      resolveCliShimPath({
        platform: "linux",
        isPackaged: true,
        executablePath: "/opt/Concurrent/Concurrent",
        resolveWorkspaceCli,
      }),
    ).toBe(path.join("/opt/Concurrent", "resources", "bin", "concurrent"));
    expect(
      resolveCliShimPath({
        platform: "darwin",
        isPackaged: true,
        executablePath: "/Applications/Concurrent.app/Contents/MacOS/Concurrent",
        resolveWorkspaceCli,
      }),
    ).toBe(path.join("/Applications/Concurrent.app", "Contents", "Resources", "bin", "concurrent"));
  });
});
