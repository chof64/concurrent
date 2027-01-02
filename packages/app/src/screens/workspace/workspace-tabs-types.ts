// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { WorkspaceTabTarget } from "@/workspace-tabs/model";

export interface WorkspaceTabDescriptor {
  key: string;
  tabId: string;
  kind: WorkspaceTabTarget["kind"];
  target: WorkspaceTabTarget;
  state?: import("@chof64/concurrent-protocol/agent-types").JsonValue;
}
