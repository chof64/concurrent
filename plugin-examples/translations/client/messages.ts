// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defineTranslations } from "@chof64/concurrent-plugin/client";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";

export const messages = defineTranslations({ resources: { en, "zh-CN": zhCN } });
