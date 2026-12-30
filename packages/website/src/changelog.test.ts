// Modified in 2026 for Concurrent (@chof64/concurrent)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { getChangelogReleaseGroups, parseChangelog } from "~/changelog";

describe("parseChangelog", () => {
  it("splits a release into the highlights it leads with and its sections", () => {
    const [release] = parseChangelog(
      [
        "## 0.3.0 - 2026-05-03",
        "",
        "- **Faster diffs:** Diffs load sooner.",
        "",
        "### Added",
        "",
        "- Added a picker",
        "",
        "### Fixed",
        "",
        "- Fixed a crash",
        "",
      ].join("\n"),
      "en",
    );

    expect(release).toEqual({
      version: "0.3.0",
      date: "2026-05-03",
      highlights: "- **Faster diffs:** Diffs load sooner.",
      sections: "### Added\n\n- Added a picker\n\n### Fixed\n\n- Fixed a crash",
      locale: "en",
    });
  });

  it("has no highlights when a release opens with a section", () => {
    const [release] = parseChangelog("## 0.3.0 - 2026-05-03\n\n### Fixed\n\n- One\n", "en");

    expect(release).toMatchObject({ highlights: "", sections: "### Fixed\n\n- One" });
  });
});

/** The cases the app, the website and the release scripts must all split the same way. */
interface ChangelogStructureCases {
  document: string[];
  releases: { version: string; date: string; highlights: string[]; sections: string[] }[];
}

const structureCases: ChangelogStructureCases = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL("../../../scripts/test-support/changelog-structure.json", import.meta.url),
    ),
    "utf8",
  ),
);

describe("the structure every changelog surface shares", () => {
  for (const lineEnding of ["\n", "\r\n"]) {
    it(`splits the shared cases with ${JSON.stringify(lineEnding)} line endings`, () => {
      const releases = parseChangelog(structureCases.document.join(lineEnding), "en");

      expect(
        releases.map((release) => ({
          version: release.version,
          date: release.date,
          highlights: release.highlights,
          sections: release.sections,
        })),
      ).toEqual(
        structureCases.releases.map((release) => ({
          version: release.version,
          date: release.date,
          highlights: release.highlights.join("\n"),
          sections: release.sections.join("\n"),
        })),
      );
    });
  }
});

describe("parseChangelog validation", () => {
  it("refuses a duplicated version", () => {
    expect(() => parseChangelog("## 1.0.0 - 2026-05-01\n## 1.0.0 - 2026-05-01\n", "en")).toThrow(
      "Duplicate changelog version: 1.0.0",
    );
  });
});

describe("the published changelog", () => {
  it("loads release groups from CHANGELOG.md", () => {
    expect(getChangelogReleaseGroups("en").length).toBeGreaterThan(0);
  });
});
