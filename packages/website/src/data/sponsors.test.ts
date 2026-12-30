// Modified in 2026 for Concurrent (@chof64/concurrent)
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SPONSORS, SPONSOR_CONTACT_HREF, sponsorHref } from "./sponsors";

const WEBSITE_PUBLIC = fileURLToPath(new URL("../../public", import.meta.url));

const ACME = {
  name: "Acme",
  url: "https://acme.dev",
  logo: { onDark: "", onLight: "" },
  description: "",
};

describe("sponsorHref", () => {
  it("tags a website link with the surface it is shown on", () => {
    expect(sponsorHref(ACME, "website", "docs-footer")).toBe(
      "https://acme.dev/?utm_source=paseo&utm_medium=website&utm_campaign=sponsor&utm_content=docs-footer",
    );
  });

  it("tags a link outside the website with its channel only", () => {
    expect(sponsorHref(ACME, "x")).toBe(
      "https://acme.dev/?utm_source=paseo&utm_medium=x&utm_campaign=sponsor",
    );
  });
});

describe("SPONSORS", () => {
  it.each(SPONSORS)("ships both logo inks for $name", (sponsor) => {
    expect(existsSync(`${WEBSITE_PUBLIC}${sponsor.logo.onDark}`)).toBe(true);
    expect(existsSync(`${WEBSITE_PUBLIC}${sponsor.logo.onLight}`)).toBe(true);
  });
});

describe("SPONSOR_CONTACT_HREF", () => {
  it("opens an email to Mo about sponsorship", () => {
    expect(SPONSOR_CONTACT_HREF).toBe("mailto:mo@paseo.sh?subject=Paseo%20sponsorship");
  });
});
