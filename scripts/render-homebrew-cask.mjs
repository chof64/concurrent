import fs from "node:fs";
import path from "node:path";

import { isMainModule } from "./is-main-module.mjs";

const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const VERSION_PATTERN = /^[0-9A-Za-z.+-]+$/;
const TAG_PATTERN = /^[0-9A-Za-z._+-]+$/;

export function extractAssetSha256(checksumsText, assetName) {
  for (const rawLine of checksumsText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (!match) continue;
    const [, hash, fileName] = match;
    if (path.basename(fileName.trim()) === assetName) {
      return hash.toLowerCase();
    }
  }
  throw new Error(`Checksum for ${assetName} not found`);
}

export function renderHomebrewCask({
  version,
  sha256,
  tag = `v${version}`,
  repo = "chof64/concurrent",
  signed = false,
}) {
  if (!version || typeof version !== "string" || !VERSION_PATTERN.test(version)) {
    throw new Error(`Invalid version: ${version}`);
  }
  if (!tag || typeof tag !== "string" || !TAG_PATTERN.test(tag)) {
    throw new Error(`Invalid release tag: ${tag}`);
  }
  if (!SHA256_PATTERN.test(sha256)) {
    throw new Error(`Invalid sha256 digest: ${sha256}`);
  }
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error(`Invalid GitHub repo slug: ${repo}`);
  }

  const tagSegment = tag === `v${version}` ? "v#{version}" : tag;
  const lines = [
    'cask "concurrent" do',
    `  version "${version}"`,
    `  sha256 "${sha256}"`,
    "",
    `  url "https://github.com/${repo}/releases/download/${tagSegment}/Concurrent-#{version}-arm64.dmg"`,
    '  name "Concurrent"',
    '  desc "Orchestrate local and remote AI coding agents"',
    `  homepage "https://github.com/${repo}"`,
    "",
    "  depends_on arch: :arm64",
    '  depends_on macos: ">= :ventura"',
    "",
    '  app "Concurrent.app"',
    '  binary "#{appdir}/Concurrent.app/Contents/Resources/bin/concurrent"',
  ];

  if (!signed) {
    lines.push(
      "",
      "  postflight do",
      '    system_command "/usr/bin/xattr",',
      '                   args: ["-dr", "com.apple.quarantine", "#{appdir}/Concurrent.app"],',
      "                   sudo: false,",
      "                   must_succeed: false,",
      "                   print_stderr: false",
      "  end",
    );
  }

  lines.push(
    "",
    "  zap trash: [",
    '    "~/Library/Application Support/Concurrent",',
    '    "~/Library/Caches/com.madebydev.concurrent.desktop",',
    '    "~/Library/Caches/com.madebydev.concurrent.desktop.ShipIt",',
    '    "~/Library/Preferences/com.madebydev.concurrent.desktop.plist",',
    '    "~/Library/Saved Application State/com.madebydev.concurrent.desktop.savedState",',
    "  ]",
    "end",
    "",
  );

  return lines.join("\n");
}

function parseArgs(argv) {
  const args = {
    version: "",
    tag: "",
    repo: process.env.GITHUB_REPOSITORY || "chof64/concurrent",
    sha256: "",
    checksumsPath: "",
    outputPath: "",
    signed: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--version") {
      args.version = argv[++index] ?? "";
    } else if (arg === "--tag") {
      args.tag = argv[++index] ?? "";
    } else if (arg === "--repo") {
      args.repo = argv[++index] ?? "";
    } else if (arg === "--sha256") {
      args.sha256 = (argv[++index] ?? "").toLowerCase();
    } else if (arg === "--checksums") {
      args.checksumsPath = argv[++index] ?? "";
    } else if (arg === "--output") {
      args.outputPath = argv[++index] ?? "";
    } else if (arg === "--signed") {
      args.signed = true;
    } else if (arg === "--unsigned") {
      args.signed = false;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!args.version) {
    throw new Error(
      "Usage: node scripts/render-homebrew-cask.mjs --version <version> (--sha256 <hex> | --checksums <file>) [--tag <tag>] [--repo <owner/repo>] [--signed|--unsigned] [--output <path>]",
    );
  }

  if (!args.sha256) {
    if (!args.checksumsPath) {
      throw new Error("Either --sha256 or --checksums is required");
    }
    const assetName = `Concurrent-${args.version}-arm64.dmg`;
    args.sha256 = extractAssetSha256(fs.readFileSync(args.checksumsPath, "utf8"), assetName);
  }

  return args;
}

if (isMainModule(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const cask = renderHomebrewCask({
    version: args.version,
    sha256: args.sha256,
    tag: args.tag || `v${args.version}`,
    repo: args.repo,
    signed: args.signed,
  });
  if (args.outputPath) {
    fs.mkdirSync(path.dirname(args.outputPath), { recursive: true });
    fs.writeFileSync(args.outputPath, cask);
  } else {
    process.stdout.write(cask);
  }
}
