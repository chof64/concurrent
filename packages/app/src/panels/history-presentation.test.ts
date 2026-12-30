// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { resolveHistoryPresentation } from "./history-presentation";

function resolve(overrides: Partial<Parameters<typeof resolveHistoryPresentation>[0]> = {}) {
  return resolveHistoryPresentation({
    isNative: true,
    isInitialHistoryLoading: false,
    hasDraft: false,
    showHistorySyncError: false,
    isHistoryUnavailable: false,
    showHistorySyncOverlay: false,
    isSwitchCovering: false,
    awaitsHostHistory: false,
    isRevealed: false,
    ...overrides,
  });
}

describe("resolveHistoryPresentation", () => {
  describe("on native (Android and iOS)", () => {
    it("waits for placement and shows initial-fill overlay on Commit 1 when uncovered", () => {
      const presentation = resolve({
        isNative: true,
        isInitialHistoryLoading: false,
        isSwitchCovering: false,
        isRevealed: false,
      });

      expect(presentation).toEqual({
        isInitialHistoryHidden: true,
        isHistoryShown: false,
        suppressInitialHide: false,
        showInitialHistoryOverlay: true,
        showsSyncStatus: false,
      });
    });

    it("reveals once the list reports placement", () => {
      const presentation = resolve({
        isNative: true,
        isInitialHistoryLoading: false,
        isRevealed: true,
      });

      expect(presentation).toEqual({
        isInitialHistoryHidden: false,
        isHistoryShown: true,
        suppressInitialHide: false,
        showInitialHistoryOverlay: false,
        showsSyncStatus: true,
      });
    });

    it("suppresses LegendList hide and skips duplicate local overlay when the switch cover is up", () => {
      const presentation = resolve({
        isNative: true,
        isInitialHistoryLoading: false,
        isSwitchCovering: true,
        awaitsHostHistory: false,
        isRevealed: false,
      });

      expect(presentation).toEqual({
        isInitialHistoryHidden: true,
        isHistoryShown: false,
        suppressInitialHide: true,
        showInitialHistoryOverlay: false,
        showsSyncStatus: false,
      });
    });

    it("does not wait for placement when there is no history to place", () => {
      expect(resolve({ hasDraft: true }).showInitialHistoryOverlay).toBe(false);
      expect(resolve({ showHistorySyncError: true }).showInitialHistoryOverlay).toBe(false);
      expect(resolve({ isHistoryUnavailable: true }).showInitialHistoryOverlay).toBe(false);
      expect(resolve({ isHistoryUnavailable: true }).showsSyncStatus).toBe(false);
      expect(resolve({ isHistoryUnavailable: true, isRevealed: true }).isHistoryShown).toBe(false);
    });
  });

  describe("on web", () => {
    it("shows the initial overlay only while initial history is loading", () => {
      expect(
        resolve({
          isNative: false,
          isInitialHistoryLoading: false,
        }),
      ).toEqual({
        isInitialHistoryHidden: false,
        isHistoryShown: true,
        suppressInitialHide: false,
        showInitialHistoryOverlay: false,
        showsSyncStatus: true,
      });

      expect(
        resolve({
          isNative: false,
          isInitialHistoryLoading: true,
        }),
      ).toEqual({
        isInitialHistoryHidden: true,
        isHistoryShown: false,
        suppressInitialHide: false,
        showInitialHistoryOverlay: true,
        showsSyncStatus: false,
      });
    });
  });
});
