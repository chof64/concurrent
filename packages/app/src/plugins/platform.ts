// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginHostProps } from "@chof64/concurrent-plugin/client";
import { Platform } from "react-native";

/** The platform plugins see in `layout.platform`. */
export function resolvePluginPlatform(): PluginHostProps["layout"]["platform"] {
  if (Platform.OS === "ios") return "ios";
  if (Platform.OS === "android") return "android";
  return "web";
}
