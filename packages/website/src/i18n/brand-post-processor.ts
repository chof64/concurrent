import type { PostProcessorModule } from "i18next";

export const BRAND_NAME = "Concurrent";

/**
 * Rewrites user-facing "Paseo" brand mentions to "Concurrent" at translation time
 * so the fork avoids modifying upstream locale JSON files and stays easy to merge.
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
