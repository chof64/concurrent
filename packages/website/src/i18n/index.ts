// Modified in 2026 for Concurrent (@chof64/concurrent)
export {
  DEFAULT_LOCALE,
  OPEN_GRAPH_LOCALES,
  LOCALES,
  type Locale,
  isLocale,
  isPagePath,
  languageAlternates,
  localeFromParam,
  localeParam,
  localizePath,
  routeLocale,
  splitLocalePath,
  withLocalePrefix,
} from "./locale";
export { getTranslator } from "./translator";
export { LocaleProvider, useLocale, useLocalizePath } from "./react";
export { formatDate, formatNumber } from "./format";
