// Modified in 2026 for Concurrent (@chof64/concurrent)
import { beforeAll, describe, expect, it } from "vitest";
import { i18n } from "@/i18n/i18next";
import { attachmentSearchEmptyText, attachmentSourceMenuLabel } from "./presentation";

beforeAll(async () => {
  if (!i18n.isInitialized) {
    await i18n.init();
  }
});

describe("plugin attachment source menu label", () => {
  it("names the source after the attach verb", () => {
    expect(attachmentSourceMenuLabel(i18n.t, "Annotation")).toBe("Attach Annotation");
  });
});

describe("plugin attachment picker empty text", () => {
  it("shows searching and no-results states", () => {
    expect(attachmentSearchEmptyText(i18n.t, { error: null, isFetching: true })).toBe("Searching…");
    expect(attachmentSearchEmptyText(i18n.t, { error: null, isFetching: false })).toBe(
      "No results",
    );
  });

  it("shows the search error message instead of an empty state", () => {
    expect(
      attachmentSearchEmptyText(i18n.t, {
        error: new Error("Plugin host is offline"),
        isFetching: false,
      }),
    ).toBe("Plugin host is offline");
  });
});
