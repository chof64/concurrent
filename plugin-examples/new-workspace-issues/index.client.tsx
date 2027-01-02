// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginClientContext } from "@chof64/concurrent-plugin/client";
import { IssueField } from "./client/issue-field";

export default function contribute(client: PluginClientContext) {
  client.addNewWorkspaceItem({ id: "issue", Component: IssueField });
  return () => {};
}
