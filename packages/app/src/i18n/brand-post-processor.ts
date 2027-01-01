// Modified in 2026 for Concurrent (@chof64/concurrent)
import type { PostProcessorModule } from "i18next";

export const BRAND_NAME = "Concurrent";

/**
 * Rewrites user-facing "Paseo" brand mentions to "Concurrent" at translation time
 * so the fork avoids touching upstream locale files and stays easy to merge.
 *
 * Technical tokens (URLs, domains like `concurrent.invalid`, `concurrent://`, `CONCURRENT_*` env vars,
 * `~/.concurrent`, `concurrent.json`, and scoped packages) are preserved intact.
 */
const BRAND_MENTION_PATTERN = /(?<![/:@_-])(?<!\.[A-Za-z0-9])\bPaseo\b(?![/:@_-]|\.[A-Za-z])/g;

export function applyBrandName(value: string): string {
  if (!value.includes("Paseo")) {
    return value;
  }
  return value.replace(BRAND_MENTION_PATTERN, BRAND_NAME);
}

export const brandPostProcessor: PostProcessorModule = {
  type: "postProcessor",
  name: "brand",
  process(value: string): string {
    return applyBrandName(value);
  },
};
