// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginClientContext } from "@chof64/concurrent-plugin/client";
import { DisplaySettings } from "./client/display-settings";

export default function contribute(client: PluginClientContext) {
  client.addSettingsScreen({
    id: "display",
    title: "Display",
    icon: "SlidersHorizontal",
    Component: DisplaySettings,
  });
  client.addCommandCenterItem({
    id: "settings",
    title: "Configure agent monitor",
    icon: "Settings",
    context: "global",
    onSelect({ openSettings }) {
      openSettings("display");
    },
  });
  return () => {};
}
