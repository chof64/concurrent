// Modified in 2026 for Concurrent (@chof64/concurrent)
import { createInstance, type i18n, type TFunction } from "i18next";
import { brandPostProcessor } from "./brand-post-processor";
import en from "./resources/en.json";
import { DEFAULT_LOCALE, type Locale } from "./locale";

function createI18n(locale: Locale): i18n {
  const instance = createInstance({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [DEFAULT_LOCALE],
    postProcess: ["brand"],
    resources: {
      [DEFAULT_LOCALE]: { translation: en },
    },
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  }).use(brandPostProcessor);
  void instance.init();
  return instance;
}

const INSTANCES: Record<Locale, i18n> = {
  en: createI18n("en"),
};

/** The instance for `LocaleProvider`; the `~/i18n` module does not export it. */
export function getI18n(locale: Locale): i18n {
  return INSTANCES[locale];
}

/** Interface copy for code that runs outside React, such as route `head` functions. */
export function getTranslator(locale: Locale): TFunction {
  return INSTANCES[locale].t;
}
