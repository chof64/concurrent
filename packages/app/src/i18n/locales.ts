// Modified in 2026 for Concurrent (@chof64/concurrent)
export type SupportedLocale = "en";
export type AppLanguage = "system" | SupportedLocale;

export const DEFAULT_LOCALE: SupportedLocale = "en";

const SUPPORTED_LANGUAGES = new Set<AppLanguage>(["system", "en"]);

export function parseAppLanguage(value: unknown): AppLanguage | null {
  return typeof value === "string" && SUPPORTED_LANGUAGES.has(value as AppLanguage)
    ? (value as AppLanguage)
    : null;
}

export function resolveSupportedLocale(
  _language: AppLanguage,
  _systemLocales: readonly string[],
): SupportedLocale {
  return DEFAULT_LOCALE;
}
