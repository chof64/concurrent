// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { applyBrandName } from "./brand-post-processor";
import { i18n } from "./i18next";

describe("brand post-processor", () => {
  it("replaces user-facing Paseo brand mentions across punctuation and scripts", () => {
    expect(applyBrandName("Welcome to Paseo")).toBe("Welcome to Concurrent");
    expect(applyBrandName("This will remove the project from Paseo. Files stay.")).toBe(
      "This will remove the project from Concurrent. Files stay.",
    );
    expect(applyBrandName("Quitting Paseo...")).toBe("Quitting Concurrent...");
    expect(applyBrandName("relay.paseo.sh (hosted by Paseo)")).toBe(
      "relay.paseo.sh (hosted by Concurrent)",
    );
    expect(applyBrandName("在Paseo中打开")).toBe("在Concurrent中打开");
    expect(applyBrandName("Paseo Desktop")).toBe("Concurrent Desktop");
  });

  it("preserves technical tokens, env vars, domains, and paths", () => {
    expect(applyBrandName("Set by CONCURRENT_LISTEN or --listen")).toBe(
      "Set by CONCURRENT_LISTEN or --listen",
    );
    expect(applyBrandName("Check ~/.paseo and concurrent.json")).toBe(
      "Check ~/.paseo and concurrent.json",
    );
    expect(applyBrandName("Open https://paseo.sh or paseo://new")).toBe(
      "Open https://paseo.sh or paseo://new",
    );
    expect(applyBrandName("Docs at Paseo.sh/docs")).toBe("Docs at Paseo.sh/docs");
  });

  it("applies automatically through the shared i18next instance", () => {
    expect(i18n.t("sidebar.help.appName")).toBe("Concurrent");
  });
});
