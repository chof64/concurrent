// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import {
  downloadUrls,
  getDesktopDownload,
  parseReleaseAssetUrl,
  type ReleaseAssetInfo,
} from "./downloads";

describe("parseReleaseAssetUrl", () => {
  it("accepts a Concurrent release file", () => {
    const url =
      "https://github.com/chof64/concurrent/releases/download/v0.10.3/Concurrent-0.10.3-arm64.dmg";
    expect(parseReleaseAssetUrl(url)).toBe(url);
  });

  it("rejects a path that climbs into another repository's releases", () => {
    expect(
      parseReleaseAssetUrl(
        "https://github.com/chof64/concurrent/releases/download/v1/../../../../evil/repo/releases/download/v1/app.dmg",
      ),
    ).toBeNull();
    expect(
      parseReleaseAssetUrl(
        "https://github.com/chof64/concurrent/releases/download/v1/%2e%2e/%2e%2e/%2e%2e/%2e%2e/evil/repo/app.dmg",
      ),
    ).toBeNull();
  });

  it("rejects other hosts and malformed values", () => {
    expect(
      parseReleaseAssetUrl(
        "https://github.com.evil.test/chof64/concurrent/releases/download/v1/a.dmg",
      ),
    ).toBeNull();
    expect(
      parseReleaseAssetUrl("http://github.com/chof64/concurrent/releases/download/v1/a.dmg"),
    ).toBeNull();
    expect(parseReleaseAssetUrl("not a url")).toBeNull();
    expect(parseReleaseAssetUrl(undefined)).toBeNull();
  });
});

const LATEST_RELEASE_URL = "https://github.com/chof64/concurrent/releases/latest";

function fullRelease(): ReleaseAssetInfo {
  return {
    version: "0.3.1",
    macIntelDmgAsset: "Concurrent-0.3.1-x64.dmg",
    linuxAppImageAsset: "Concurrent-x86_64.AppImage",
    windowsX64Asset: "Concurrent-Setup-0.3.1-x64.exe",
    windowsArm64Asset: "Concurrent-Setup-0.3.1-arm64.exe",
  };
}

function macOnlyRelease(): ReleaseAssetInfo {
  return {
    version: "0.3.1",
    macIntelDmgAsset: null,
    linuxAppImageAsset: null,
    windowsX64Asset: null,
    windowsArm64Asset: null,
  };
}

describe("downloadUrls", () => {
  it("points every platform at the latest release page when nothing is known", () => {
    const urls = downloadUrls(null);

    expect(urls.macAppleSilicon).toBe(LATEST_RELEASE_URL);
    expect(urls.macIntel).toBe(LATEST_RELEASE_URL);
    expect(urls.linuxAppImage).toBe(LATEST_RELEASE_URL);
    expect(urls.windowsExeX64).toBe(LATEST_RELEASE_URL);
  });

  it("builds a file link for every asset the release has", () => {
    const urls = downloadUrls(fullRelease());
    const base = "https://github.com/chof64/concurrent/releases/download/v0.3.1";

    expect(urls.macAppleSilicon).toBe(`${base}/Concurrent-0.3.1-arm64.dmg`);
    expect(urls.macIntel).toBe(`${base}/Concurrent-0.3.1-x64.dmg`);
    expect(urls.linuxAppImage).toBe(`${base}/Concurrent-x86_64.AppImage`);
    expect(urls.windowsExeX64).toBe(`${base}/Concurrent-Setup-0.3.1-x64.exe`);
    expect(urls.windowsExeArm64).toBe(`${base}/Concurrent-Setup-0.3.1-arm64.exe`);
  });

  it("leaves platforms without assets unlinkable instead of guessing a 404", () => {
    const urls = downloadUrls(macOnlyRelease());

    expect(urls.macAppleSilicon).toContain("Concurrent-0.3.1-arm64.dmg");
    expect(urls.macIntel).toBeNull();
    expect(urls.linuxAppImage).toBeNull();
    expect(urls.linuxDeb).toBeNull();
    expect(urls.linuxRpm).toBeNull();
    expect(urls.windowsExeX64).toBeNull();
    expect(urls.windowsExeArm64).toBeNull();
  });
});

describe("getDesktopDownload", () => {
  it("sends Windows and Linux visitors to the releases page on a mac-only release", () => {
    const release = macOnlyRelease();

    expect(getDesktopDownload(release, "windows", "en").href).toBe(LATEST_RELEASE_URL);
    expect(getDesktopDownload(release, "linux", "en").href).toBe(LATEST_RELEASE_URL);
  });

  it("links the Apple Silicon image for Mac visitors on a mac-only release", () => {
    const download = getDesktopDownload(macOnlyRelease(), "mac", "en");

    expect(download.href).toContain("Concurrent-0.3.1-arm64.dmg");
  });
});
