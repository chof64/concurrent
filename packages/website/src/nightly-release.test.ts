// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import {
  isNightlyRelease,
  nightlyChangesUrl,
  nightlyDownloadUrls,
  type NightlyGitHubRelease,
  parseNightlyRecord,
  selectNightlyRelease,
} from "./nightly-release";

function nightly(version: string, platforms: string[]) {
  return {
    version,
    commit: "a".repeat(40),
    platforms: Object.fromEntries(
      platforms.map((platform) => [platform, { availableAt: "2026-12-14T05:40:00.000Z" }]),
    ),
  };
}

function githubNightly(
  version: string,
  {
    desktop = true,
    android = true,
    prerelease = true,
    draft = false,
  }: {
    desktop?: boolean;
    android?: boolean;
    prerelease?: boolean;
    draft?: boolean;
  } = {},
): NightlyGitHubRelease {
  const assets: { name: string }[] = [];
  if (desktop) {
    assets.push(
      { name: `Concurrent-${version}-arm64.dmg` },
      { name: `Concurrent-${version}-x64.dmg` },
      { name: `Concurrent-Setup-${version}-x64.exe` },
      { name: `Concurrent-Setup-${version}-arm64.exe` },
      { name: "Concurrent-x86_64.AppImage" },
      { name: `Concurrent-${version}-amd64.deb` },
      { name: `Concurrent-${version}-x86_64.rpm` },
    );
  }
  if (android) {
    assets.push({ name: `Concurrent-${version}-android.apk` });
  }
  return { tag_name: `v${version}`, assets, prerelease, draft };
}

describe("selectNightlyRelease", () => {
  it("resolves per-Nightly v<version> releases, falls back per platform, and builds per-tag URLs", () => {
    const record = parseNightlyRecord({
      schemaVersion: 1,
      nightlies: [
        nightly("0.21.5-nightly.20261215.1", ["macos", "windows", "linux", "npm", "ios"]),
        nightly("0.21.4-nightly.20261214.1", ["macos", "windows", "linux", "npm", "android"]),
      ],
    });
    const release = selectNightlyRelease(
      [
        { tag_name: "v0.21.4", assets: [], prerelease: false, draft: false },
        githubNightly("0.21.5-nightly.20261216.1", { draft: true }),
        githubNightly("0.21.5-nightly.20261215.1", { desktop: true, android: false }),
        githubNightly("0.21.4-nightly.20261214.1", { desktop: true, android: true }),
      ],
      record,
    );

    expect(release).toEqual({
      newest: "0.21.5-nightly.20261215.1",
      macos: "0.21.5-nightly.20261215.1",
      windows: "0.21.5-nightly.20261215.1",
      linux: "0.21.5-nightly.20261215.1",
      npm: "0.21.5-nightly.20261215.1",
      android: "0.21.4-nightly.20261214.1",
      ios: "0.21.5-nightly.20261215.1",
      windowsX64Asset: "Concurrent-Setup-0.21.5-nightly.20261215.1-x64.exe",
      windowsArm64Asset: "Concurrent-Setup-0.21.5-nightly.20261215.1-arm64.exe",
    });
    expect(isNightlyRelease(release)).toBe(true);
    expect(nightlyChangesUrl(release!.newest)).toBe(
      "https://github.com/chof64/concurrent/releases/tag/v0.21.5-nightly.20261215.1",
    );
    expect(nightlyDownloadUrls(release!)).toEqual({
      macAppleSilicon:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-0.21.5-nightly.20261215.1-arm64.dmg",
      macIntel:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-0.21.5-nightly.20261215.1-x64.dmg",
      windowsExeX64:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-Setup-0.21.5-nightly.20261215.1-x64.exe",
      windowsExeArm64:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-Setup-0.21.5-nightly.20261215.1-arm64.exe",
      linuxAppImage:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-x86_64.AppImage",
      linuxDeb:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-0.21.5-nightly.20261215.1-amd64.deb",
      linuxRpm:
        "https://github.com/chof64/concurrent/releases/download/v0.21.5-nightly.20261215.1/Concurrent-0.21.5-nightly.20261215.1-x86_64.rpm",
      androidApk:
        "https://github.com/chof64/concurrent/releases/download/v0.21.4-nightly.20261214.1/Concurrent-0.21.4-nightly.20261214.1-android.apk",
    });
  });

  it("still resolves desktop and Android when nightly.json is unavailable", () => {
    const release = selectNightlyRelease([githubNightly("0.21.5-nightly.20261215.1")], null);

    expect(release).toEqual({
      newest: "0.21.5-nightly.20261215.1",
      macos: "0.21.5-nightly.20261215.1",
      windows: "0.21.5-nightly.20261215.1",
      linux: "0.21.5-nightly.20261215.1",
      npm: null,
      android: "0.21.5-nightly.20261215.1",
      ios: null,
      windowsX64Asset: "Concurrent-Setup-0.21.5-nightly.20261215.1-x64.exe",
      windowsArm64Asset: "Concurrent-Setup-0.21.5-nightly.20261215.1-arm64.exe",
    });
  });

  it("supports the combined universal Windows NSIS installer when split executables are absent", () => {
    const version = "0.21.5-nightly.20261215.1";
    const release = selectNightlyRelease(
      [
        {
          tag_name: `v${version}`,
          prerelease: true,
          draft: false,
          assets: [
            { name: `Concurrent-${version}-arm64.dmg` },
            { name: `Concurrent-${version}-x64.dmg` },
            { name: `Concurrent-Setup-${version}.exe` },
            { name: "Concurrent-x86_64.AppImage" },
            { name: `Concurrent-${version}-amd64.deb` },
            { name: `Concurrent-${version}-x86_64.rpm` },
          ],
        },
      ],
      null,
    );

    expect(release?.windows).toBe(version);
    expect(release?.windowsX64Asset).toBe(`Concurrent-Setup-${version}.exe`);
    expect(release?.windowsArm64Asset).toBe(`Concurrent-Setup-${version}.exe`);
    expect(isNightlyRelease(release)).toBe(true);
    const urls = nightlyDownloadUrls(release!);
    expect(urls.windowsExeX64).toBe(
      `https://github.com/chof64/concurrent/releases/download/v${version}/Concurrent-Setup-${version}.exe`,
    );
    expect(urls.windowsExeArm64).toBe(
      `https://github.com/chof64/concurrent/releases/download/v${version}/Concurrent-Setup-${version}.exe`,
    );
  });

  it("returns null before any Nightly prerelease has published", () => {
    expect(
      selectNightlyRelease([
        { tag_name: "v0.21.4", assets: [], prerelease: false, draft: false },
        { tag_name: "v0.21.5-beta.1", assets: [], prerelease: true, draft: false },
        githubNightly("0.21.5-nightly.20261215.1", { draft: true }),
      ]),
    ).toBeNull();
  });
});

describe("parseNightlyRecord", () => {
  it("treats pendingPlatforms.ios as unavailable while keeping published npm available", () => {
    const release = parseNightlyRecord({
      schemaVersion: 1,
      nightlies: [
        {
          ...nightly("0.21.5-nightly.20261215.1", ["macos", "windows", "linux", "npm", "android"]),
          pendingPlatforms: {
            ios: {
              appVersion: "0.999.0",
              buildNumber: "2026121501",
              submittedAt: "2026-12-15T05:30:00.000Z",
            },
          },
        },
      ],
    });

    expect(release).toEqual({ npm: "0.21.5-nightly.20261215.1", ios: null });
  });

  it("finds the newest Nightly that published each of npm and iOS", () => {
    const release = parseNightlyRecord({
      schemaVersion: 1,
      nightlies: [
        nightly("0.21.5-nightly.20261216.1", ["macos"]),
        nightly("0.21.5-nightly.20261215.1", ["npm"]),
        nightly("0.21.5-nightly.20261214.1", ["npm", "ios"]),
      ],
    });

    expect(release).toEqual({
      npm: "0.21.5-nightly.20261215.1",
      ios: "0.21.5-nightly.20261214.1",
    });
  });

  it("offers neither before the first one publishes, and nothing when the record is unreadable", () => {
    expect(parseNightlyRecord({ schemaVersion: 1, nightlies: [] })).toEqual({
      npm: null,
      ios: null,
    });
    expect(parseNightlyRecord("not json")).toBeNull();
    expect(
      isNightlyRelease({
        newest: "0.21.4-nightly.20261214.1",
        macos: "0.21.4-nightly.20261214.1",
        windows: null,
        linux: null,
        npm: null,
      }),
    ).toBe(false);
  });
});
