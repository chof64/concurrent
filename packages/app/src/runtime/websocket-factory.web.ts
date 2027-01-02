// Modified in 2027 for Concurrent (@chof64/concurrent)
import { defaultWebSocketFactory } from "@chof64/concurrent-client/internal/daemon-client-websocket-transport";
import type { WebSocketFactory } from "@chof64/concurrent-client/internal/daemon-client-transport-types";

export function createAppWebSocketFactory(): WebSocketFactory {
  return defaultWebSocketFactory;
}
