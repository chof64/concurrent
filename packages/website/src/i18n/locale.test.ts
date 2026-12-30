// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { pageMeta } from "~/meta";
import { localeFromParam, localizePath, splitLocalePath } from "./locale";

describe("locale paths", () => {
  it("keeps English paths unprefixed with query and hash intact", () => {
    expect(splitLocalePath("/plugins/all?q=dark#top")).toEqual({
      locale: "en",
      path: "/plugins/all?q=dark#top",
    });
    expect(localizePath("/docs/cli?x=1", "en")).toBe("/docs/cli?x=1");
    expect(localizePath("/", "en")).toBe("/");
  });

  it("leave files, endpoints, and external links alone", () => {
    for (const path of ["/docs/cli.md", "/llms.txt", "/api/download", "https://x.dev/a", "#top"]) {
      expect(localizePath(path, "en")).toBe(path);
    }
  });

  it("never spell English in a URL", () => {
    expect(localeFromParam(undefined)).toBe("en");
    expect(localeFromParam("en")).toBeNull();
    expect(localeFromParam("fr")).toBeNull();
  });
});

describe("pageMeta", () => {
  it("is canonical to itself and lists English as x-default", () => {
    const { meta, links } = pageMeta({
      title: "CLI",
      description: "Description",
      path: "/docs/cli",
      locale: "en",
    });

    expect(links).toEqual([
      { rel: "canonical", href: "https://paseo.sh/docs/cli" },
      { rel: "alternate", hrefLang: "en", href: "https://paseo.sh/docs/cli" },
      { rel: "alternate", hrefLang: "x-default", href: "https://paseo.sh/docs/cli" },
    ]);
    expect(meta).toEqual(
      expect.arrayContaining([
        { property: "og:locale", content: "en_US" },
        { property: "og:url", content: "https://paseo.sh/docs/cli" },
        { name: "twitter:title", content: "CLI" },
      ]),
    );
  });
});
