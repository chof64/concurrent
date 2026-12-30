// Modified in 2026 for Concurrent (@chof64/concurrent)
import fs from "node:fs";
import { dump, load } from "js-yaml";
import { isMainModule } from "./is-main-module.mjs";

// electron-updater compares this with os.release(), which reports the Darwin
// kernel version. Darwin 22 is macOS 13 Ventura.
export const MACOS_MINIMUM_DARWIN_VERSION = "22.0.0";

export function mergeMacManifests(inputPaths, outputPath) {
  if (!Array.isArray(inputPaths) || inputPaths.length === 0) {
    throw new Error("mergeMacManifests requires at least one input manifest");
  }
  const manifests = inputPaths.map((manifestPath) => load(fs.readFileSync(manifestPath, "utf8")));
  const files = manifests
    .flatMap((manifest) => manifest.files ?? [])
    .filter((file, index, all) => all.findIndex((entry) => entry.url === file.url) === index);
  const output = dump(
    { ...manifests[0], files, minimumSystemVersion: MACOS_MINIMUM_DARWIN_VERSION },
    { lineWidth: -1, noRefs: true },
  );
  fs.writeFileSync(outputPath, output);
  return output;
}

export function mergeMacManifest(arm64Path, x64Path, outputPath) {
  return mergeMacManifests([arm64Path, x64Path], outputPath);
}

if (isMainModule(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    throw new Error(
      "Usage: node scripts/merge-mac-manifest.mjs <input1.yml> [input2.yml ...] <out.yml>",
    );
  }
  const outputPath = args.at(-1);
  const inputPaths = args.slice(0, -1);
  process.stdout.write(mergeMacManifests(inputPaths, outputPath));
}
