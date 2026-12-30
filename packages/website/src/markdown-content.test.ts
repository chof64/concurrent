// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { groupTranslations, inLocale } from "~/markdown-content";

describe("groupTranslations", () => {
  it("groups English markdown modules and returns them in English", () => {
    const [cli, why] = groupTranslations({
      "docs/cli.md": "CLI",
      "docs/why.md": "Why",
    });

    expect(cli).toEqual({ path: "docs/cli.md", sources: { en: "CLI" } });
    expect(inLocale(cli, "en")).toEqual({ raw: "CLI", locale: "en" });
    expect(inLocale(why, "en")).toEqual({ raw: "Why", locale: "en" });
  });

  it("treats a dotted name that is not a site language as English", () => {
    const groups = groupTranslations({ "posts/v0.1.md": "v0.1", "posts/notes.fr.md": "Notes" });

    expect(groups.map((group) => group.path)).toEqual(["posts/v0.1.md", "posts/notes.fr.md"]);
  });
});
