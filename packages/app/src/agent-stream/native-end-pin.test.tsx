// @vitest-environment jsdom
// Modified in 2026 for Concurrent (@chof64/concurrent)

import { render } from "@testing-library/react";
import { createRef } from "react";
import { type ScrollView, View } from "react-native";
import { describe, expect, it, vi } from "vitest";
import {
  END_PIN_FOLLOWS_VIEWPORT_RESIZE as DEFAULT_END_PIN_FOLLOWS_VIEWPORT_RESIZE,
  EndPinnedScrollView,
  resolveInitialEndPinMode,
} from "./native-end-pin";
import { schedulePostCommitTask } from "./post-commit-task";

describe("native-end-pin (default)", () => {
  it("reports native initial end-pinning only on Android and never synchronous", () => {
    expect(resolveInitialEndPinMode("android")).toBe("native");
    expect(resolveInitialEndPinMode("ios")).toBe("none");
    expect(resolveInitialEndPinMode("web")).toBe("none");
    expect(DEFAULT_END_PIN_FOLLOWS_VIEWPORT_RESIZE).toBe(false);
  });

  it("renders dummy anchor views for initial and following modes and omits them when off", () => {
    const child = <View testID="row" />;

    const { container, rerender } = render(
      <EndPinnedScrollView endPinMode="initial">{child}</EndPinnedScrollView>,
    );
    expect(container.querySelector("#paseo-initial-end-pin")).not.toBeNull();
    expect(container.querySelector("#paseo-end-pin")).toBeNull();

    rerender(<EndPinnedScrollView endPinMode="following">{child}</EndPinnedScrollView>);
    expect(container.querySelector("#paseo-end-pin")).not.toBeNull();
    expect(container.querySelector("#paseo-initial-end-pin")).toBeNull();

    rerender(<EndPinnedScrollView endPinMode="off">{child}</EndPinnedScrollView>);
    expect(container.querySelector("#paseo-initial-end-pin")).toBeNull();
    expect(container.querySelector("#paseo-end-pin")).toBeNull();
  });
});

describe("post-commit committed content size reporting", () => {
  const ADAPTERS = [
    { name: "default", Component: EndPinnedScrollView, width: 390, height: 640 },
  ] as const;

  it("runs in a post-commit microtask ahead of macrotasks and cancels cleanly", async () => {
    const order: string[] = [];
    setTimeout(() => order.push("macrotask"), 0);
    const cancelFirst = schedulePostCommitTask(() => order.push("first"));
    const cancelSecond = schedulePostCommitTask(() => order.push("second"));

    cancelFirst();
    expect(order).toEqual([]);

    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(order).toEqual(["second", "macrotask"]);
    cancelSecond();
  });

  it.each(ADAPTERS)(
    "forwards callback refs cleanly on $name scroll view",
    ({ name, Component }) => {
      const callbackRef = vi.fn();
      const rendered = render(
        <Component ref={callbackRef} endPinMode="initial">
          <View testID={`${name}-row`} />
        </Component>,
      );

      expect(callbackRef).toHaveBeenCalledWith(expect.any(Object));
      rendered.unmount();
      expect(callbackRef).toHaveBeenLastCalledWith(null);
    },
  );

  it.each(ADAPTERS)(
    "reports committed inner content size in initial mode only on $name and cancels on unmount",
    async ({ name, Component, width, height }) => {
      const onContentSizeChange = vi.fn();
      const ref = createRef<ScrollView>();
      const { rerender, unmount } = render(
        <Component ref={ref} endPinMode="initial" onContentSizeChange={onContentSizeChange}>
          <View testID={`${name}-row`} />
        </Component>,
      );

      const inner = (
        ref.current as unknown as { getInnerViewRef?: () => HTMLElement | null } | null
      )?.getInnerViewRef?.();
      expect(inner).not.toBeNull();
      vi.spyOn(inner!, "getBoundingClientRect").mockReturnValue({
        width,
        height,
        top: 0,
        left: 0,
        bottom: height,
        right: width,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });

      // Not called synchronously inside commit; fires in the post-commit microtask.
      expect(onContentSizeChange).toHaveBeenCalledTimes(0);
      await new Promise<void>((resolve) => queueMicrotask(resolve));
      expect(onContentSizeChange).toHaveBeenCalledTimes(1);
      expect(onContentSizeChange).toHaveBeenCalledWith(width, height);

      // Switching to following does not schedule another post-commit read.
      rerender(
        <Component ref={ref} endPinMode="following" onContentSizeChange={onContentSizeChange}>
          <View testID={`${name}-row`} />
        </Component>,
      );
      await new Promise<void>((resolve) => queueMicrotask(resolve));
      expect(onContentSizeChange).toHaveBeenCalledTimes(1);

      // Re-entering initial schedules a microtask that cancels cleanly on unmount before draining.
      rerender(
        <Component ref={ref} endPinMode="initial" onContentSizeChange={onContentSizeChange}>
          <View testID={`${name}-row`} />
        </Component>,
      );
      unmount();
      await new Promise<void>((resolve) => queueMicrotask(resolve));
      expect(onContentSizeChange).toHaveBeenCalledTimes(1);
    },
  );
});
