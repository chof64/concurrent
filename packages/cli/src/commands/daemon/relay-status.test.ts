// Modified in 2027 for Concurrent (@chof64/concurrent)
import { DEFAULT_RELAY_ENDPOINT } from "@chof64/concurrent-protocol/relay-endpoints";
import { describe, expect, it } from "vitest";
import { describeRelayStatus } from "./relay-status.js";

const hosted = {
  enabled: true,
  endpoint: DEFAULT_RELAY_ENDPOINT,
  publicEndpoint: DEFAULT_RELAY_ENDPOINT,
  useTls: true,
  publicUseTls: true,
};

describe("describeRelayStatus", () => {
  it("counts the clients connected through the relay", () => {
    expect(describeRelayStatus({ ...hosted, state: "connected", connectedClientCount: 2 })).toBe(
      "relay: connected\n  connected clients: 2",
    );
  });

  it("says only that the relay is on for a host that reports no connection state", () => {
    expect(describeRelayStatus(hosted)).toBe("relay: enabled");
    expect(describeRelayStatus({ ...hosted, enabled: false })).toBe("relay: off");
  });
});
