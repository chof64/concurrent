// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { DaemonClient } from "@chof64/concurrent-client/internal/daemon-client";
import { planTimelineTailFetch } from "./timeline-sync-plan";

interface TimelineReplacementFetch {
  fetchAgentTimeline: DaemonClient["fetchAgentTimeline"];
}

export function requestTimelineReplacement(
  client: TimelineReplacementFetch,
  agentId: string,
): ReturnType<DaemonClient["fetchAgentTimeline"]> {
  return client.fetchAgentTimeline(agentId, planTimelineTailFetch());
}
