// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { PluginAttachmentSearchPayload, RpcInput } from "@chof64/concurrent-plugin";
import { searchIssuesRpc } from "../shared/issues";
import { createLinearIssueSearch } from "./linear";

export async function searchIssues({
  query,
}: RpcInput<typeof searchIssuesRpc>): Promise<PluginAttachmentSearchPayload> {
  const linear = createLinearIssueSearch({ apiKey: process.env.LINEAR_API_KEY ?? "" });
  return linear.search(query);
}
