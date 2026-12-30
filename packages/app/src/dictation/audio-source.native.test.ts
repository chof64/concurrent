// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it, vi } from "vitest";
import type { AudioEngineCallbacks } from "@/audio";
import { createNativeAudioEngine, type NativeAudioEngineDeps } from "@/audio/native-audio-engine";
import { createDeferred } from "@/test-utils/deferred";
import { fakeTwoWayAudio } from "@/test-utils/fake-native-audio";
import { AttemptCancelledError } from "@/utils/attempt-guard";
import { createDictationAudioSource } from "./audio-source.native";
import type { DictationAudioSourceConfig } from "./audio-source.types";

function createNativeHarness(
  native: NativeAudioEngineDeps["native"],
  config: DictationAudioSourceConfig,
) {
  let engineCallbacks: AudioEngineCallbacks | null = null;
  const source = createDictationAudioSource(config, {
    createEngine: (callbacks, options) => {
      engineCallbacks = callbacks;
      return createNativeAudioEngine(
        { native, playEncodedAudio: async () => 0 },
        callbacks,
        options,
      );
    },
  });
  return {
    source,
    callbacks: () => {
      if (!engineCallbacks) throw new Error("Expected engine to be created");
      return engineCallbacks;
    },
  };
}

describe("createDictationAudioSource (native)", () => {
  it("emits raw Uint8Array PCM segments and reuses one AudioEngine until destroy()", async () => {
    const fake = fakeTwoWayAudio();
    const segments: Uint8Array[] = [];
    const volumes: number[] = [];
    const pausedStates: boolean[] = [];
    const { source } = createNativeHarness(fake.native, {
      onPcmSegment: (pcm16) => segments.push(pcm16),
      onVolumeChange: (level) => volumes.push(level),
      onPausedChange: (paused) => pausedStates.push(paused),
    });

    await source.start();
    fake.emitChunk(new Uint8Array([0x10, 0x00, 0x20, 0x00]));
    fake.emitVolume(0.6);
    fake.emitInterruption("capture_paused");
    expect(segments[0]).toBeInstanceOf(Uint8Array);
    expect(Array.from(segments[0])).toEqual([0x10, 0x00, 0x20, 0x00]);
    expect(source.getVolume()).toBe(0.6);
    expect(source.isPaused()).toBe(true);

    await source.stop();
    expect(source.getVolume()).toBe(0);
    expect(source.isPaused()).toBe(false);
    expect(fake.calls).toEqual({ initialize: 1, tearDown: 0 });

    await source.start();
    fake.emitChunk(new Uint8Array([0x30, 0x00, 0x40, 0x00]));
    await source.stop();
    expect(Array.from(segments[1])).toEqual([0x30, 0x00, 0x40, 0x00]);
    expect(fake.calls).toEqual({ initialize: 1, tearDown: 0 });

    await source.destroy();
    expect(fake.calls).toEqual({ initialize: 1, tearDown: 1 });
    expect(fake.hasEngine()).toBe(false);
    expect(volumes.at(-1)).toBe(0);
    expect(pausedStates.at(-1)).toBe(false);
  });

  it("serializes stopCapture() -> startCapture(), drains until superseded, and ignores late telemetry during stop", async () => {
    const fake = fakeTwoWayAudio({ holdStop: true });
    const segments: Uint8Array[] = [];
    const onInterruption = vi.fn();
    const { source, callbacks } = createNativeHarness(fake.native, {
      onPcmSegment: (pcm16) => segments.push(pcm16),
      onInterruption,
    });

    await source.start();
    fake.emitVolume(0.75);
    fake.emitInterruption("capture_paused");

    const stopBegins = fake.nextStopBegins();
    const stopA = source.stop();
    await stopBegins;

    // During non-discard stop, late UI telemetry is ignored directly at the controller boundary
    // while in-flight PCM drain frames emitted from the native module still pass through.
    fake.emitVolume(0.95);
    callbacks().onVolumeLevel(0.95);
    callbacks().onCaptureAvailabilityChange?.(false);
    callbacks().onInterruption?.();
    expect(source.getVolume()).toBe(0);
    expect(source.isPaused()).toBe(false);
    expect(onInterruption).not.toHaveBeenCalled();

    fake.emitChunk(new Uint8Array([0x0a, 0x0b]));
    expect(segments.map((chunk) => Array.from(chunk))).toEqual([[0x0a, 0x0b]]);

    // Starting Recording B while A's stop is held synchronously drops A's late drain frames
    // and serializes the native stop before the new start.
    const startB = source.start();
    fake.emitChunk(new Uint8Array([0xaa, 0xbb]));
    expect(segments).toHaveLength(1);

    fake.finishStop();
    await Promise.all([stopA, startB]);
    expect(fake.log).toEqual([
      "start:begin",
      "start:end",
      "stop:begin",
      "stop",
      "start:begin",
      "start:end",
    ]);

    fake.emitChunk(new Uint8Array([0x01, 0x02]));
    expect(segments.map((chunk) => Array.from(chunk))).toEqual([
      [0x0a, 0x0b],
      [0x01, 0x02],
    ]);

    // Active interruption resets state and invokes onInterruption once.
    fake.emitVolume(0.5);
    fake.emitInterruption("blocked");
    expect(source.getVolume()).toBe(0);
    expect(source.isPaused()).toBe(false);
    expect(onInterruption).toHaveBeenCalledTimes(1);

    await source.destroy();
  });

  it("rejects cancelled start() with AttemptCancelledError on both discard and non-discard stop()", async () => {
    for (const discard of [false, true]) {
      const fake = fakeTwoWayAudio({ holdStart: true });
      const { source } = createNativeHarness(fake.native, { onPcmSegment: () => {} });

      const startBegins = fake.nextStartBegins();
      const startPromise = source.start();
      await startBegins;

      await source.stop({ discard });
      fake.finishStart();

      await expect(startPromise).rejects.toThrow(AttemptCancelledError);
      expect(fake.isRecording()).toBe(false);
      await source.destroy();
    }
  });

  it("drops in-flight frames synchronously before discard settles and aborts stop drain on stop({ discard: true })", async () => {
    const fake = fakeTwoWayAudio({ holdStop: true });
    const segments: Uint8Array[] = [];
    const { source } = createNativeHarness(fake.native, {
      onPcmSegment: (pcm16) => segments.push(pcm16),
    });

    await source.start();
    const stopBegins = fake.nextStopBegins();
    const drainingStop = source.stop();
    await stopBegins;

    const midDiscardStop = source.stop({ discard: true });
    fake.emitChunk(new Uint8Array([0xfe, 0xed]));
    await Promise.all([midDiscardStop, drainingStop]);

    expect(segments).toEqual([]);
    expect(fake.isRecording()).toBe(false);

    // Direct discard stop also drops frames synchronously before cleanup settles.
    await source.start();
    const directDiscardStop = source.stop({ discard: true });
    fake.emitChunk(new Uint8Array([0xde, 0xad]));
    await directDiscardStop;
    expect(segments).toEqual([]);
    expect(fake.isRecording()).toBe(false);
    await source.destroy();
  });

  it("releases live cleanup on native interruption and serializes next start() behind it", async () => {
    const fake = fakeTwoWayAudio();
    const events: string[] = [];
    const unmuteGate = createDeferred<void>();
    const onInterruption = vi.fn(() => events.push("interruption"));

    const { source } = createNativeHarness(fake.native, {
      onPcmSegment: () => {},
      onInterruption,
      onCaptureLive: () => {
        events.push("live");
        return async () => {
          events.push("unmute:start");
          await unmuteGate.promise;
          events.push("unmute:done");
        };
      },
    });

    await source.start();
    fake.emitChunk(new Uint8Array([0x10, 0x00]));
    fake.emitInterruption("blocked");
    expect(events).toEqual(["live", "unmute:start", "interruption"]);
    expect(onInterruption).toHaveBeenCalledTimes(1);

    // Next start() waits for the interruption's unmute cleanup to settle.
    const nextStart = source.start();
    await Promise.resolve();
    expect(fake.log).toEqual(["start:begin", "start:end"]);
    unmuteGate.resolve();
    await nextStart;
    expect(events).toEqual(["live", "unmute:start", "interruption", "unmute:done"]);
    expect(fake.log).toEqual(["start:begin", "start:end", "start:begin", "start:end"]);
    await source.destroy();
  });
});
