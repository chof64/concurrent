// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { DaemonClient } from "@chof64/concurrent-client/internal/daemon-client";
import type { SessionOutboundMessage } from "@chof64/concurrent-protocol/messages";

export interface MessageCollector {
  messages: SessionOutboundMessage[];
  clear: () => void;
  unsubscribe: () => void;
}

export function createMessageCollector(client: DaemonClient): MessageCollector {
  const messages: SessionOutboundMessage[] = [];
  const unsubscribe = client.subscribeRawMessages((message) => {
    messages.push(message);
  });
  return {
    messages,
    clear: () => {
      messages.length = 0;
    },
    unsubscribe,
  };
}
