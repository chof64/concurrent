// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { ToolCallDetail, McpToolIdentity } from "@chof64/concurrent-protocol/agent-types";
import { getPaseoToolTargetAgentId } from "@chof64/concurrent-protocol/paseo-tool-presentation/index";
import { useSessionStore } from "@/stores/session-store";

/** Title of the agent a Paseo tool call acts on, when this host knows it. */
export function useTargetAgentTitle(input: {
  serverId: string | undefined;
  toolName: string;
  mcp?: McpToolIdentity;
  detail: ToolCallDetail | undefined;
}): string | undefined {
  const agentId = getPaseoToolTargetAgentId(input.toolName, input.detail, input.mcp);
  const { serverId } = input;
  return useSessionStore((state) => {
    if (!serverId || !agentId) return undefined;
    const session = state.sessions[serverId];
    const agent = session?.agents.get(agentId) ?? session?.agentDetails.get(agentId);
    return agent?.title ?? undefined;
  });
}
