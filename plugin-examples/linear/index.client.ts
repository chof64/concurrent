// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginClientContext } from "@chof64/concurrent-plugin/client";
import { issueAttachments } from "./shared/issues";

export default function contribute(client: PluginClientContext) {
  client.addAttachmentSource(issueAttachments);
  return () => {};
}
