// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import {
  getLatestAndroidVersionFromReleases,
  selectStableRelease,
  type GitHubRelease,
} from "./latest-release";

function release({
  version,
  hasApk,
  prerelease = false,
}: {
  version: string;
  hasApk: boolean;
  prerelease?: boolean;
}): GitHubRelease {
  const tag = `v${version}`;
  return {
    tag_name: tag,
    assets: hasApk ? [{ name: `concurrent-${tag}-android.apk` }] : [],
    prerelease,
    draft: false,
  };
}

function desktopRelease({
  version,
  prerelease = false,
  draft = false,
}: {
  version: string;
  prerelease?: boolean;
  draft?: boolean;
}): GitHubRelease {
  return {
    tag_name: `v${version}`,
    assets: [
      { name: `Concurrent-${version}-arm64.dmg` },
      { name: `Concurrent-${version}-x64.dmg` },
      { name: "Concurrent-x86_64.AppImage" },
      { name: `Concurrent-Setup-${version}-x64.exe` },
      { name: `Concurrent-Setup-${version}-arm64.exe` },
    ],
    prerelease,
    draft,
  };
}

function macOnlyRelease({ version }: { version: string }): GitHubRelease {
  return {
    tag_name: `v${version}`,
    assets: [{ name: `Concurrent-${version}-arm64.dmg` }],
    prerelease: false,
    draft: false,
  };
}

describe("getLatestAndroidVersionFromReleases", () => {
  it("selects the latest stable release that contains an Android APK", () => {
    const releases = [
      release({ version: "0.1.109", hasApk: true, prerelease: true }),
      release({ version: "0.1.108", hasApk: false }),
      release({ version: "0.1.107", hasApk: true }),
    ];

    expect(getLatestAndroidVersionFromReleases(releases)).toBe("0.1.107");
  });
});

describe("selectStableRelease", () => {
  it("skips prereleases, drafts and releases whose desktop assets are still uploading", () => {
    const stable = selectStableRelease([
      desktopRelease({ version: "0.3.0-beta.1", prerelease: true }),
      desktopRelease({ version: "0.2.6", draft: true }),
      release({ version: "0.2.5", hasApk: true }),
      desktopRelease({ version: "0.2.4" }),
    ]);

    expect(stable.version).toBe("0.2.4");
    expect(stable.windowsArm64Asset).toBe("Concurrent-Setup-0.2.4-arm64.exe");
  });

  it("accepts a mac-only release and leaves the other platforms empty", () => {
    const stable = selectStableRelease([macOnlyRelease({ version: "0.3.1" })]);

    expect(stable.version).toBe("0.3.1");
    expect(stable.macIntelDmgAsset).toBeNull();
    expect(stable.linuxAppImageAsset).toBeNull();
    expect(stable.windowsX64Asset).toBeNull();
    expect(stable.windowsArm64Asset).toBeNull();
  });

  it("discovers the Intel disk image when the release has one", () => {
    const stable = selectStableRelease([desktopRelease({ version: "0.2.4" })]);

    expect(stable.macIntelDmgAsset).toBe("Concurrent-0.2.4-x64.dmg");
    expect(stable.linuxAppImageAsset).toBe("Concurrent-x86_64.AppImage");
  });
});
