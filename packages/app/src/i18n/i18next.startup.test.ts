// Modified in 2026 for Concurrent (@chof64/concurrent)
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
import { beforeAll, describe, expect, it } from "vitest";

let bundle: string;

// Exercise the bundled entry in a fresh process so the test runner's module cache
// cannot hide startup behavior.
beforeAll(async () => {
  const result = await build({
    entryPoints: [path.join(import.meta.dirname, "i18next.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    external: ["i18next", "react-i18next"],
    write: false,
    plugins: [
      {
        name: "observe-translation-evaluation",
        setup(builder) {
          builder.onLoad(
            { filter: /[/\\]i18n[/\\]resources[/\\][a-z]{2}(?:-[A-Z]{2})?\.ts$/ },
            async ({ path: file }) => ({
              contents: `globalThis.evaluatedLocales.push(${JSON.stringify(path.basename(file, ".ts"))});\n${await readFile(file, "utf8")}`,
              loader: "ts",
            }),
          );
        },
      },
    ],
  });
  bundle = result.outputFiles[0].text;
});

function runStartupProbe() {
  return JSON.parse(
    execFileSync(process.execPath, ["-"], {
      cwd: path.resolve(import.meta.dirname, "../.."),
      encoding: "utf8",
      input: `globalThis.evaluatedLocales = [];
         (function () { ${bundle} })();
         const { i18n } = module.exports;
         console.log(JSON.stringify({
           evaluated: globalThis.evaluatedLocales,
           registered: Object.keys(i18n.store.data),
           language: i18n.language,
           cancel: i18n.t("common.actions.cancel"),
         }));`,
    }),
  );
}

describe("bundled translation startup", () => {
  it("evaluates and registers English on startup", () => {
    expect(runStartupProbe()).toEqual({
      evaluated: ["en"],
      registered: ["en"],
      language: "en",
      cancel: "Cancel",
    });
  });
});
