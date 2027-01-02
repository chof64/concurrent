// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeviceEventEmitter } from "react-native";
import { subscribeToNetworkRecovery as subscribeWeb } from "./network-change-listener.web";

afterEach(() => {
  vi.useRealTimers();
  DeviceEventEmitter.removeAllListeners("networkDidChange");
});

describe("subscribeToNetworkRecovery", () => {
  it("is a clean no-op on mobile default while active", async () => {
    const { subscribeToNetworkRecovery: subscribeDefault } = await vi.importActual<
      typeof import("./network-change-listener")
    >("./network-change-listener.ts");
    vi.useFakeTimers();
    const onRecovery = vi.fn();
    const unsubscribe = subscribeDefault(onRecovery);

    window.dispatchEvent(new Event("online"));
    DeviceEventEmitter.emit("networkDidChange");
    vi.advanceTimersByTime(1000);
    expect(onRecovery).not.toHaveBeenCalled();

    unsubscribe();
    expect(onRecovery).not.toHaveBeenCalled();
  });

  it("invokes callback on window online event and stops after unsubscribe on web", () => {
    const onRecovery = vi.fn();
    const unsubscribe = subscribeWeb(onRecovery);

    window.dispatchEvent(new Event("offline"));
    expect(onRecovery).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("online"));
    expect(onRecovery).toHaveBeenCalledTimes(1);

    unsubscribe();
    window.dispatchEvent(new Event("online"));
    expect(onRecovery).toHaveBeenCalledTimes(1);
  });
});
