// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { AgentPermissionRequest } from "@chof64/concurrent-protocol/agent-types";

/**
 * Pending permission structure
 * Uses actual ACP types instead of any
 */
export interface PendingPermission {
  key: string;
  agentId: string;
  request: AgentPermissionRequest;
}

// Agent info interface is provided by SessionContext's Agent type
