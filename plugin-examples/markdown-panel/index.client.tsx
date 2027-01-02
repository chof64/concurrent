// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginClientContext } from "@chof64/concurrent-plugin/client";
import { RichMarkdownPanel } from "./client/rich-markdown";

export default function contribute(client: PluginClientContext) {
  client.addFilePanel({
    id: "rich-markdown",
    title: "Rich Markdown",
    icon: "FileType",
    files: { extensions: ["md", "markdown"] },
    Component: RichMarkdownPanel,
  });
  return () => {};
}
