// Modified in 2026 for Concurrent (@chof64/concurrent)
import { hexColorWithAlpha } from "@/utils/color";

export const DESKTOP_SPLASH_LOGO_SIZE = 96;
// On iOS/Android this screen sits under the launch splash and takes over when it fades, so its logo
// matches the launch logo: 135dp wide, which the glyph reaches at this SVG size.
export const MOBILE_SPLASH_LOGO_SIZE = 182;
export const SPLASH_SHIMMER_PEAK_WIDTH = 120;
export const SPLASH_SHIMMER_DURATION_MS = 1800;

// Shared desktop shimmer wave contrast and spacing (trough at ~53.3% opacity, ±10% around peak).
export const SPLASH_SHIMMER_TROUGH_ALPHA = 0.533;
export const SPLASH_SHIMMER_WAVE_TROUGH_OFFSET_RATIO = 0.1;

export interface StartupSplashLogoProps {
  color: string;
}

export interface SplashShimmerStop {
  positionPercent: number;
  alpha: number;
}

function roundPercent(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatLinearGradient(color: string, stops: readonly SplashShimmerStop[]): string {
  const renderedStops = stops.map(
    (stop) => `${hexColorWithAlpha(color, stop.alpha)} ${stop.positionPercent}%`,
  );
  return `linear-gradient(90deg, ${renderedStops.join(", ")})`;
}

export function getSplashShimmerWaveWidth(
  logoSize: number,
  peakWidth: number = SPLASH_SHIMMER_PEAK_WIDTH,
): number {
  return logoSize + peakWidth * 2;
}

export const DESKTOP_SPLASH_SHIMMER_WAVE_WIDTH = getSplashShimmerWaveWidth(
  DESKTOP_SPLASH_LOGO_SIZE,
  SPLASH_SHIMMER_PEAK_WIDTH,
);

/** Builds the 90deg linear-gradient string for the Web/Electron CSS background-position sweep. */
export function buildWebSplashShimmerGradient(color: string): string {
  const troughOffsetPct = roundPercent(SPLASH_SHIMMER_WAVE_TROUGH_OFFSET_RATIO * 100);
  return formatLinearGradient(color, [
    { positionPercent: 0, alpha: 1 },
    { positionPercent: roundPercent(50 - troughOffsetPct), alpha: SPLASH_SHIMMER_TROUGH_ALPHA },
    { positionPercent: 50, alpha: 1 },
    { positionPercent: roundPercent(50 + troughOffsetPct), alpha: SPLASH_SHIMMER_TROUGH_ALPHA },
    { positionPercent: 100, alpha: 1 },
  ]);
}
