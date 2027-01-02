import assert from "node:assert/strict";
import test from "node:test";

import { extractAssetSha256, renderHomebrewCask } from "./render-homebrew-cask.mjs";

const SAMPLE_SHA = "a".repeat(64);

test("extracts the matching arm64 dmg checksum from SHA256SUMS output", () => {
  const checksums = [
    `${"b".repeat(64)}  Concurrent-0.23.2-arm64.zip`,
    `${SAMPLE_SHA}  Concurrent-0.23.2-arm64.dmg`,
    "",
  ].join("\n");

  assert.equal(extractAssetSha256(checksums, "Concurrent-0.23.2-arm64.dmg"), SAMPLE_SHA);
  assert.throws(
    () => extractAssetSha256(checksums, "Concurrent-0.23.2-x64.dmg"),
    /Checksum for Concurrent-0\.23\.2-x64\.dmg not found/,
  );
});

test("renders an unsigned arm64 Homebrew Cask with quarantine removal and concurrent CLI binary", () => {
  const cask = renderHomebrewCask({
    version: "0.23.2",
    sha256: SAMPLE_SHA,
    repo: "chof64/concurrent",
    signed: false,
  });

  assert.match(cask, /^cask "concurrent" do/m);
  assert.match(cask, /version "0\.23\.2"/);
  assert.match(cask, new RegExp(`sha256 "${SAMPLE_SHA}"`));
  assert.match(
    cask,
    /url "https:\/\/github\.com\/chof64\/concurrent\/releases\/download\/v#\{version\}\/Concurrent-#\{version\}-arm64\.dmg"/,
  );
  assert.match(cask, /depends_on arch: :arm64/);
  assert.match(cask, /depends_on macos: :ventura/);
  assert.match(cask, /binary "#\{appdir\}\/Concurrent\.app\/Contents\/Resources\/bin\/concurrent"/);
  assert.match(cask, /^\s{2}postflight_steps do$/m);
  assert.doesNotMatch(cask, /^\s{2}postflight do$/m);
  assert.match(cask, /run "\/usr\/bin\/xattr",/);
  assert.match(
    cask,
    /args:\s+\["-dr", "com\.apple\.quarantine", "\{\{appdir\}\}\/Concurrent\.app"\]/,
  );
  assert.match(cask, /must_succeed: false/);
  assert.match(cask, /print_stderr: false/);
});

test("omits quarantine postflight_steps when the macOS build is signed and notarized", () => {
  const cask = renderHomebrewCask({
    version: "0.23.2",
    sha256: SAMPLE_SHA,
    repo: "chof64/concurrent",
    signed: true,
  });

  assert.doesNotMatch(cask, /postflight/);
  assert.doesNotMatch(cask, /com\.apple\.quarantine/);
});

test("rejects malformed version or tag values that could break Ruby syntax", () => {
  assert.throws(
    () => renderHomebrewCask({ version: '0.23.2"', sha256: SAMPLE_SHA }),
    /Invalid version/,
  );
  assert.throws(
    () =>
      renderHomebrewCask({ version: "0.23.2", tag: "v0.23.2#{system('id')}", sha256: SAMPLE_SHA }),
    /Invalid release tag/,
  );
});
